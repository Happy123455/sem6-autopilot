#!/usr/bin/env python3
"""
Lecture AI: works out which lecture a recording really is, gives it a title,
and files it into ~/College_Lectures/<Subject>/.

Everything runs locally on the Mac:
  * ffmpeg      cuts three short excerpts (≈ 3.5 min total) out of the recording
  * Whisper     (openai-whisper, "small" model) transcribes the excerpts
  * Ollama      (qwen3:8b) decides the subject + writes a topic title
  * timetable_cv6.json gives the scheduled subject for that time as a strong hint

If Ollama is unavailable, a keyword scorer is used. If there is no usable speech,
the scheduled subject is kept and the title says so.

Usage (CLI):
  python3 lecture_ai.py <file.m4a> [...]          # process and file recordings
  python3 lecture_ai.py --dry-run <file.m4a>       # show decision, move nothing
  python3 lecture_ai.py --slot "2026-12-07 08:45"  # show which slot a time falls in
  python3 lecture_ai.py --dry-run --at "2026-12-07 08:45" <file>   # pretend it was recorded then
"""

import datetime as dt
import json
import os
import queue
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import urllib.request
from pathlib import Path

HUB_DIR = Path(__file__).resolve().parent
TIMETABLE_PATH = HUB_DIR / "timetable_cv6.json"

BASE_DIR = Path(os.environ.get("LECTURE_STORAGE_DIR", str(Path.home() / "College_Lectures")))
STATE_DIR = Path.home() / "Library" / "Application Support" / "LectureSync"
INBOX_DIR = STATE_DIR / "inbox"
LEDGER_PATH = STATE_DIR / "ai_ledger.json"
LOG_PATH = STATE_DIR / "lecture_ai.log"

OLLAMA_URL = os.environ.get("LECTURE_OLLAMA_URL", "http://127.0.0.1:11434")
OLLAMA_MODEL = os.environ.get("LECTURE_OLLAMA_MODEL", "qwen3:8b")
WHISPER_MODEL = os.environ.get("LECTURE_WHISPER_MODEL", "small")
WHISPER_LANGUAGE = os.environ.get("LECTURE_WHISPER_LANGUAGE", "en")

EXCERPT_SECONDS = 60          # length of each excerpt fed to Whisper
EXCERPT_POSITIONS = (0.12, 0.30, 0.48, 0.66, 0.84)  # 5 min sampled across the lecture
MIN_WORDS_FOR_AI = 25         # below this the transcript is treated as "no speech"
SWITCH_CONFIDENCE = 60        # AI confidence needed to pick another option printed in the same cell
SWITCH_CONFIDENCE_FAR = 75    # ...and to pick a subject NOT in that cell (a real swap)
SWITCH_MIN_KEYWORDS = 2       # a far swap also needs this many keyword hits for the new subject

# Optional hooks set by server.py:
#   SOURCE_TEXT_PROVIDER(path, original_name) -> lecture text from NotebookLM, or None
#   AFTER_FILED_HOOK(info) -> called after the file is renamed/filed (renames the NotebookLM source)
SOURCE_TEXT_PROVIDER = None
AFTER_FILED_HOOK = None

DAY_ABBR = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

for d in (STATE_DIR, INBOX_DIR):
    d.mkdir(parents=True, exist_ok=True)

_ledger_lock = threading.Lock()
_process_lock = threading.Lock()


# ─────────────────────────────── helpers ────────────────────────────────

def log(msg):
    line = f"[{time.strftime('%Y-%m-%d %H:%M:%S')}] {msg}"
    print(line, flush=True)
    try:
        with open(LOG_PATH, "a") as f:
            f.write(line + "\n")
    except Exception:
        pass


def find_bin(name, extra=()):
    """launchd starts us with a tiny PATH, so look in the usual places too."""
    found = shutil.which(name)
    if found:
        return found
    for cand in list(extra) + [f"/opt/homebrew/bin/{name}", f"/usr/local/bin/{name}"]:
        if Path(cand).exists():
            return cand
    return None


FFMPEG = find_bin("ffmpeg")
FFPROBE = find_bin("ffprobe")
OLLAMA = find_bin("ollama", ["/Applications/Ollama.app/Contents/Resources/ollama"])
WHISPER = find_bin("whisper", [
    "/Library/Frameworks/Python.framework/Versions/3.11/bin/whisper",
    "/Library/Frameworks/Python.framework/Versions/3.12/bin/whisper",
    "/Library/Frameworks/Python.framework/Versions/3.13/bin/whisper",
])


def load_timetable():
    with open(TIMETABLE_PATH) as f:
        return json.load(f)


def not_taken(subject, timetable=None):
    """A subject on the timetable the owner did NOT choose (timetable "not_taken": CC&B, CE&T, HCT, TETP)."""
    tt = timetable or load_timetable()
    return bool(subject) and (subject in (tt.get("not_taken") or []) or no_processing(subject, tt))


def no_processing(subject, timetable=None):
    """Software Training (timetable "no_processing"): like a free lecture (owner, 15 Dec 2026). A recording made in it
    is only kept on the Mac: no NotebookLM, no transcription, no infographic, Short or upload."""
    tt = timetable or load_timetable()
    return bool(subject) and subject in (tt.get("no_processing") or [])


def notify(title, message, subtitle=""):
    def esc(s):
        return s.replace("\\", "\\\\").replace('"', '\\"')
    script = f'display notification "{esc(message)}" with title "{esc(title)}"'
    if subtitle:
        script += f' subtitle "{esc(subtitle)}"'
    try:
        subprocess.run(["osascript", "-e", script], timeout=10, capture_output=True)
    except Exception:
        pass


def safe_filename(text, max_len=80):
    text = re.sub(r"[\\/:*?\"<>|\n\r\t]+", " ", text)
    text = re.sub(r"\s+", " ", text).strip(" .-")
    return text[:max_len].rstrip(" .-") or "Untitled"


# ─────────────────────────────── ledger ─────────────────────────────────

def _read_ledger():
    try:
        with open(LEDGER_PATH) as f:
            return json.load(f)
    except Exception:
        return {}


def _write_ledger(data):
    tmp = LEDGER_PATH.with_suffix(".tmp")
    with open(tmp, "w") as f:
        json.dump(data, f, indent=2)
    tmp.replace(LEDGER_PATH)


def already_processed(original_name):
    with _ledger_lock:
        return original_name in _read_ledger()


def record_in_ledger(original_name, entry):
    with _ledger_lock:
        data = _read_ledger()
        data[original_name] = entry
        _write_ledger(data)


def next_lecture_number(subject_short):
    with _ledger_lock:
        data = _read_ledger()
    n = sum(1 for e in data.values() if e.get("subject") == subject_short and not e.get("skipped"))
    return n + 1


# ───────────────────────── when was it recorded? ────────────────────────

def probe(path):
    if not FFPROBE:
        return {}
    try:
        out = subprocess.run(
            [FFPROBE, "-v", "quiet", "-print_format", "json", "-show_format", str(path)],
            capture_output=True, text=True, timeout=30,
        ).stdout
        return json.loads(out).get("format", {})
    except Exception:
        return {}


def duration_seconds(path):
    try:
        return float(probe(path).get("duration", 0))
    except Exception:
        return 0.0


QUIET_DB = -40.0   # average loudness below this = the phone was too far away or covered
                   # (a voice a couple of metres from the phone averages about -25 to -30 dB)


def mean_volume(path):
    """Average loudness of the whole recording in dB (None if ffmpeg is missing)."""
    if not FFMPEG:
        return None
    try:
        err = subprocess.run([FFMPEG, "-hide_banner", "-nostats", "-i", str(path), "-af", "volumedetect",
                              "-f", "null", "-"], capture_output=True, text=True, timeout=300).stderr
        m = re.search(r"mean_volume:\s*(-?[\d.]+) dB", err)
        return float(m.group(1)) if m else None
    except Exception:
        return None


def recording_start(path, original_name=None, hint_epoch_ms=None):
    """Best guess of the local start time of a recording."""
    name = original_name or Path(path).name

    # 1. Sent by the phone (Wi-Fi upload header)
    if hint_epoch_ms:
        try:
            return dt.datetime.fromtimestamp(int(hint_epoch_ms) / 1000), "phone"
        except Exception:
            pass

    # 2. New phone file names carry the start time: ..._2026-12-07_Monday_0745.m4a
    m = re.search(r"(\d{4}-\d{2}-\d{2})_[A-Za-z]+_(\d{2})(\d{2})", name)
    if m:
        return dt.datetime.strptime(f"{m.group(1)} {m.group(2)}:{m.group(3)}", "%Y-%m-%d %H:%M"), "filename"

    # 3. MP4 creation_time from Android's MediaRecorder (UTC). Android stamps it when the
    #    recording STOPS (checked against phone file times), so subtract the duration.
    fmt = probe(path)
    ct = (fmt.get("tags") or {}).get("creation_time")
    if ct:
        try:
            utc = dt.datetime.strptime(ct[:19], "%Y-%m-%dT%H:%M:%S").replace(tzinfo=dt.timezone.utc)
            if utc.year >= 2020:
                end = utc.astimezone().replace(tzinfo=None)
                return end - dt.timedelta(seconds=float(fmt.get("duration", 0) or 0)), "mp4-tag"
        except Exception:
            pass

    # 4. File mtime is when recording stopped (adb pull -a keeps it)
    try:
        end = dt.datetime.fromtimestamp(Path(path).stat().st_mtime)
        dur = float(fmt.get("duration", 0) or 0)
        return end - dt.timedelta(seconds=dur), "mtime"
    except Exception:
        return dt.datetime.now(), "now"


# One-day changes to the timetable (a teacher away, another subject taught in that period), edited from the
# planner's day card (feed mcq.html) or by hand. The weekly timetable itself never changes for them.
# {"overrides": [{"date": "2026-12-10", "start": "07:45", "subject": "BAD", "faculty": "SGG", "note": "..."}]}
# subject "" = class cancelled (free period). A start with no slot that day adds a class (needs "end").
OVERRIDES_PATH = BASE_DIR / "timetable_overrides.json"


def load_overrides():
    try:
        with open(OVERRIDES_PATH) as f:
            return json.load(f).get("overrides") or []
    except Exception:
        return []


def _lab(slot, tt):
    """A period marked "Lab" for one day in the planner (owner, 18 Dec 2026): the class only does its lab work, nothing is
    taught, so a recording is just kept (subject LAB, in no_processing) and takes no lecture number. A tutorial marked
    "Lecture" needs nothing here: it is processed the same way, one infographic per 50 minutes."""
    o = slot.get("override") or {}
    if o.get("type") != "Lab" or no_processing(slot["mine"], tt):
        return slot
    name = tt["subjects"].get(slot["mine"], {}).get("name", slot["mine"])
    return {**slot, "mine": "LAB", "options": ["LAB"], "override": {**o, "who": f"{name} lab"}}


def day_slots(date, timetable=None):
    """The slots of one calendar day, with that day's overrides applied."""
    tt = timetable or load_timetable()
    iso = date.strftime("%Y-%m-%d")
    day = DAY_ABBR[date.weekday()]
    ov = {o["start"]: o for o in load_overrides() if o.get("date") == iso and o.get("start")}
    out = []
    for s in tt["slots"]:
        if s["day"] != day:
            continue
        o = ov.pop(s["start"], None)
        if o is None:
            out.append(s)
        elif o.get("subject"):
            out.append(_lab({**s, "mine": o["subject"], "options": [o["subject"]], "override": o}, tt))
    for o in ov.values():   # a class added where the timetable has none
        if o.get("subject") and o.get("end"):
            out.append(_lab({"day": day, "start": o["start"], "end": o["end"], "mine": o["subject"],
                             "type": o.get("type", "Lecture"), "options": [o["subject"]], "override": o}, tt))
    return [{**s, "date": iso} for s in sorted(out, key=lambda s: s["start"])]


def slot_for(start, timetable=None):
    """Return the timetable slot this recording belongs to (or None), after that day's overrides."""
    tt = timetable or load_timetable()
    mins = start.hour * 60 + start.minute
    best, best_gap = None, 10 ** 9
    for s in day_slots(start, tt):
        sh, sm = map(int, s["start"].split(":"))
        eh, em = map(int, s["end"].split(":"))
        a, b = sh * 60 + sm, eh * 60 + em
        if a - 10 <= mins < b:
            return s
        gap = min(abs(mins - a), abs(mins - b))
        if gap < best_gap:
            best, best_gap = s, gap
    return best if best_gap <= 30 else None


# ───────────────────────────── transcription ────────────────────────────

def make_excerpt(path, duration, out_wav):
    if duration <= EXCERPT_SECONDS * len(EXCERPT_POSITIONS) + 30:
        cmd = [FFMPEG, "-y", "-v", "error", "-i", str(path), "-ac", "1", "-ar", "16000", str(out_wav)]
    else:
        cmd = [FFMPEG, "-y", "-v", "error"]
        for p in EXCERPT_POSITIONS:
            cmd += ["-ss", f"{duration * p:.1f}", "-t", str(EXCERPT_SECONDS), "-i", str(path)]
        n = len(EXCERPT_POSITIONS)
        cmd += ["-filter_complex", "".join(f"[{i}:a]" for i in range(n)) + f"concat=n={n}:v=0:a=1[a]",
                "-map", "[a]", "-ac", "1", "-ar", "16000", str(out_wav)]
    subprocess.run(cmd, check=True, timeout=300)


def transcribe(path, duration):
    if not (FFMPEG and WHISPER):
        log("ffmpeg or whisper not found – skipping transcription")
        return ""
    with tempfile.TemporaryDirectory(prefix="lecture_ai_") as tmp:
        wav = Path(tmp) / "excerpt.wav"
        make_excerpt(path, duration, wav)
        cmd = [WHISPER, str(wav), "--model", WHISPER_MODEL, "--output_format", "txt",
               "--output_dir", tmp, "--fp16", "False", "--verbose", "False",
               "--condition_on_previous_text", "False"]
        if WHISPER_LANGUAGE:
            cmd += ["--language", WHISPER_LANGUAGE]
        # Whisper shells out to `ffmpeg`; launchd's PATH doesn't include Homebrew, so add it
        env = dict(os.environ)
        extra = [str(Path(FFMPEG).parent), "/opt/homebrew/bin", "/usr/local/bin"]
        env["PATH"] = ":".join(extra + [env.get("PATH", "/usr/bin:/bin")])
        t0 = time.time()
        r = subprocess.run(cmd, timeout=1800, capture_output=True, text=True, env=env)
        out_txt = Path(tmp) / "excerpt.txt"
        if r.returncode != 0 or not out_txt.exists():
            raise RuntimeError("whisper failed: " + (r.stderr or r.stdout or "").strip()[-400:])
        txt = out_txt.read_text(errors="ignore").strip()
        log(f"Whisper: {len(txt.split())} words in {time.time() - t0:.0f}s")
        return txt


# ───────────────────────────── classification ───────────────────────────

def keyword_scores(transcript, subjects):
    t = transcript.lower()
    scores = {}
    for short, s in subjects.items():
        score = 0
        for kw in s.get("keywords", []):
            score += len(re.findall(r"\b" + re.escape(kw.lower()) + r"\b", t)) * (2 if " " in kw else 1)
        scores[short] = score
    return scores


def ollama_up():
    try:
        with urllib.request.urlopen(f"{OLLAMA_URL}/api/tags", timeout=3):
            return True
    except Exception:
        return False


def ensure_ollama():
    if ollama_up():
        return True
    if not OLLAMA:
        return False
    log("Starting ollama serve …")
    subprocess.Popen([OLLAMA, "serve"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                     start_new_session=True)
    for _ in range(30):
        time.sleep(1)
        if ollama_up():
            return True
    return False


def ask_ollama(transcript, slot, subjects, start, text_source="whisper"):
    subject_lines = "\n".join(
        f"- {k}: {v['name']} (faculty {', '.join(v['faculty'])}; topics like {', '.join(v['keywords'][:10])})"
        for k, v in subjects.items()
    )
    if slot:
        sched = (f"The timetable says {start:%A} {slot['start']}-{slot['end']} is "
                 f"{slot['mine']} ({subjects[slot['mine']]['name']}, {slot['type']}). "
                 f"Other subjects listed in that same cell: {', '.join(o for o in slot['options'] if o != slot['mine']) or 'none'}.")
    else:
        sched = f"The recording started {start:%A %H:%M}, outside any timetable slot."

    source_label = ("NotebookLM's English summary and topic list of the recording, followed by the start of its "
                    "Gujarati transcript (the lecture is in Gujarati with English technical words; the summary "
                    "may also describe classroom chatter):"
                    if text_source == "notebooklm" else
                    "Transcript excerpts (Whisper, may contain errors, Gujarati words, or classroom noise):")
    prompt = f"""You label college lecture recordings for a 3rd-year Civil Engineering student in India.
Lectures are sometimes swapped at the last minute, so decide from what is actually being taught.
But classroom recordings are noisy: if the excerpts are mostly chatter, attendance, or do not clearly
match one subject's technical content, answer with the timetable subject and a confidence below 50.
Only give 75+ when several clear technical terms of that subject appear.

Subjects (use the short code):
{subject_lines}

{sched}

{source_label}
\"\"\"
{transcript[:6000]}
\"\"\"

Reply with JSON only:
{{"subject": "<short code>",
  "confidence": <0-100, how sure you are of the subject>,
  "title": "<specific topic of this lecture, 3-9 words, Title Case, no subject name, no date>",
  "summary": "<one sentence on what was taught>",
  "reason": "<short: which words/ideas gave it away>"}}"""

    body = json.dumps({
        "model": OLLAMA_MODEL,
        "messages": [{"role": "user", "content": prompt}],
        "format": "json",
        "stream": False,
        "think": False,
        "options": {"temperature": 0.2, "num_ctx": 12288},
    }).encode()
    req = urllib.request.Request(f"{OLLAMA_URL}/api/chat", data=body,
                                 headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=600) as r:
        content = json.loads(r.read())["message"]["content"]
    content = re.sub(r"<think>.*?</think>", "", content, flags=re.S).strip()
    return json.loads(content)


def decide(transcript, slot, start, timetable, text_source="whisper"):
    subjects = timetable["subjects"]
    scheduled = slot["mine"] if slot else None
    words = len(transcript.split())
    kw = keyword_scores(transcript, subjects)
    kw_best = max(kw, key=kw.get) if any(kw.values()) else None

    result = {"scheduled": scheduled, "keyword_scores": {k: v for k, v in kw.items() if v}, "engine": None}

    if words < MIN_WORDS_FOR_AI:
        result.update(subject=scheduled or kw_best or "Unknown", confidence=0, engine="no-speech",
                      title="No Clear Speech Recorded", summary="", reason=f"only {words} words transcribed")
        return result

    ai = None
    if ensure_ollama():
        try:
            ai = ask_ollama(transcript, slot, subjects, start, text_source)
        except Exception as e:
            log(f"Ollama failed: {e}")

    if ai and ai.get("subject") in subjects:
        subj = ai["subject"]
        conf = int(ai.get("confidence") or 0)
        if scheduled and subj != scheduled and not_taken(subj, timetable):   # never re-filed into a subject you didn't choose
            result["ai_wanted"] = f"{subj} ({conf}%) – not one of your subjects, kept timetable"
            subj, conf = scheduled, min(conf, 49)
        # Overriding the timetable needs real evidence. Switching to the other option
        # printed in the same cell is easier than switching to an unrelated subject.
        if scheduled and subj != scheduled:
            in_cell = subj in slot["options"]
            # even the cell's other option needs the transcript's own words to back it: a passing mention
            # (AutoCAD in a flat-slab tutorial) once filed a DRCS tutorial as Software Training (9 Dec 2026)
            ok = (conf >= SWITCH_CONFIDENCE and kw.get(subj, 0) >= max(1, kw.get(scheduled, 0))) if in_cell else (
                conf >= SWITCH_CONFIDENCE_FAR
                and kw.get(subj, 0) >= SWITCH_MIN_KEYWORDS
                and kw.get(subj, 0) > kw.get(scheduled, 0))
            if not ok:
                result["ai_wanted"] = f"{subj} ({conf}%) – not enough evidence, kept timetable"
                subj, conf = scheduled, min(conf, 49)
        result.update(subject=subj, confidence=conf, engine=f"ollama:{OLLAMA_MODEL}",
                      title=ai.get("title") or "", summary=ai.get("summary", ""), reason=ai.get("reason", ""))
    else:
        subj = scheduled
        if kw_best and not not_taken(kw_best, timetable) and (not scheduled or kw[kw_best] >= 3 * max(kw.get(scheduled, 0), 1)):
            subj = kw_best
        result.update(subject=subj or "Unknown", confidence=0, engine="keywords", title="",
                      summary="", reason="Ollama unavailable; keyword match")

    if not result["title"] or result["confidence"] < 40:
        # Don't invent a topic from noise: keep a plain, honest title instead
        result["title"] = (slot["type"] if slot else "Lecture") + " - Topic Unclear"
    return result


# ───────────────────────────── main pipeline ────────────────────────────

def subject_folder(short, timetable):
    s = timetable["subjects"].get(short)
    return BASE_DIR / (f"{s['name']} ({short})" if s else safe_filename(short))


def tag_and_move(src, dest, title, comment):
    """Copy into place with an embedded title tag (falls back to a plain move)."""
    dest.parent.mkdir(parents=True, exist_ok=True)
    if FFMPEG:
        tmp = dest.with_name(dest.stem + ".part.m4a")
        r = subprocess.run([FFMPEG, "-y", "-v", "error", "-i", str(src), "-map", "0", "-c", "copy",
                            "-metadata", f"title={title}", "-metadata", f"comment={comment}",
                            "-movflags", "+faststart", str(tmp)], capture_output=True, timeout=300)
        if r.returncode == 0 and tmp.exists() and tmp.stat().st_size > 0:
            tmp.replace(dest)
            Path(src).unlink(missing_ok=True)
            return
        tmp.unlink(missing_ok=True)
    shutil.move(str(src), str(dest))


_tstate = threading.local()   # did this call start an on-screen timer run? (timing.py)


def _tbegin(original_name):
    import timing   # imported here: timing imports this module
    timing.begin("New lecture · " + original_name,
                 ["loudness", "open", "upload", "nlm_read", "title", "infographic_start", "summary", "infographic_draw"])
    _tstate.began = True


def _tstep(key):
    if getattr(_tstate, "began", False):
        import timing
        return timing.step(key)
    import contextlib
    return contextlib.nullcontext()


def process_file(path, *args, **kwargs):
    """Timed wrapper around _process_file (the on-screen timer starts once the lecture is really new)."""
    _tstate.began = False
    t0 = time.time()
    try:
        return _process_file(path, *args, **kwargs)
    finally:
        if _tstate.began:
            import timing
            _tstate.began = False
            timing.end()
            try:
                import pipeline
                pipeline.record("arrival_total", time.time() - t0)   # whole-run estimate (pipeline.py)
            except Exception:
                pass


def _process_file(path, original_name=None, phone_subject=None, recorded_start_ms=None,
                  dry_run=False, notify_user=True, start_override=None, discard_on_skip=False):
    """Identify, title and file one recording. Returns a dict describing what happened."""
    path = Path(path)
    original_name = original_name or path.name
    timetable = load_timetable()

    with _process_lock:
        if not dry_run and already_processed(original_name):
            log(f"Already processed {original_name}; dropping duplicate copy")
            if path.parent == INBOX_DIR:
                path.unlink(missing_ok=True)
            return {"status": "duplicate", "original": original_name}

        if start_override:
            start, source = start_override, "override"
        else:
            start, source = recording_start(path, original_name, recorded_start_ms)
        dur = duration_seconds(path)
        effective = dt.datetime.strptime(timetable["effective_from"], "%Y-%m-%d")
        if start < effective:
            log(f"{original_name}: recorded {start:%Y-%m-%d}, before CV-6 timetable – filed without AI")
            if not dry_run and path.parent == INBOX_DIR:
                if discard_on_skip:
                    path.unlink(missing_ok=True)
                else:
                    fallback_file(path, phone_subject, original_name)
            return {"status": "before-timetable", "original": original_name}

        slot = slot_for(start, timetable)
        log(f"{original_name}: start {start:%a %Y-%m-%d %H:%M} ({source}), {dur / 60:.0f} min, "
            f"slot={slot['mine'] if slot else '-'}")

        if not dry_run:
            _tbegin(original_name)
        with _tstep("loudness"):
            mean_db = mean_volume(path)
        quiet = mean_db is not None and mean_db < QUIET_DB
        if quiet:
            log(f"🔇 {original_name} is very quiet: {mean_db:.0f} dB average")
            if notify_user and not dry_run:
                notify("🔇 Recording very quiet", f"{original_name}: {mean_db:.0f} dB average",
                       "Phone too far from the teacher, or covered? NotebookLM may reject it")

        transcript, text_source = None, "whisper"
        # a slot of a subject you didn't choose (e.g. CC&B on Wednesday 12:10): nothing goes to NotebookLM
        skip_nlm = bool(slot) and not_taken(slot.get("mine"), timetable)
        rest = bool(slot) and no_processing(slot.get("mine"), timetable)      # Software Training, guest lecture: just keep the file
        if rest:
            log(f"{original_name}: {slot['mine']} period - kept on the Mac, nothing else is done with it")
        elif skip_nlm:
            log(f"{original_name}: {slot['mine']} is not one of your subjects - no NotebookLM upload")
        if SOURCE_TEXT_PROVIDER and not dry_run and not skip_nlm:
            try:
                transcript = SOURCE_TEXT_PROVIDER(path, original_name)
            except Exception as e:
                log(f"NotebookLM text failed: {e}")
            if transcript:
                text_source = "notebooklm"
                log(f"NotebookLM: got {len(transcript)} chars of summary/transcript")
        if not transcript and not rest:
            try:
                with _tstep("transcribe"):
                    transcript = transcribe(path, dur)
            except Exception as e:
                log(f"Transcription failed: {e}")
                transcript = ""

        with _tstep("title"):
            if rest:
                transcript, text_source = "", "none"
                d = {"scheduled": slot["mine"], "keyword_scores": {}, "engine": "timetable", "subject": slot["mine"], "confidence": 100,
                     "title": (slot.get("override") or {}).get("who") or timetable["subjects"].get(slot["mine"], {}).get("name", slot["mine"]), "summary": "",   # who: a guest lecture's company or speaker
                     "reason": "no class work in this period (timetable no_processing)"}
            else:
                d = decide(transcript, slot, start, timetable, text_source)
        subj = d["subject"]
        changed = bool(d["scheduled"] and subj != d["scheduled"])
        lec_no = next_lecture_number(subj)
        title = safe_filename(d["title"], 70)
        sname = timetable["subjects"].get(subj, {}).get("name", subj)
        final_name = f"{subj} L{lec_no:02d} - {title} - {start:%Y-%m-%d %a %H%M}.m4a"
        dest = subject_folder(subj, timetable) / final_name

        info = {
            "status": "ok", "original": original_name, "final_path": str(dest),
            "subject": subj, "subject_name": sname, "lecture_no": lec_no, "title": title,
            "recorded_start": start.isoformat(timespec="minutes"), "start_source": source,
            "duration_min": round(dur / 60, 1), "phone_subject": phone_subject, "text_source": text_source,
            "mean_db": None if mean_db is None else round(mean_db, 1), "quiet": quiet,
            "changed_from_timetable": changed, **{k: v for k, v in d.items() if k not in ("subject", "title")},
            "processed_at": dt.datetime.now().isoformat(timespec="seconds"),
        }
        if not_taken(subj, timetable):
            info["not_taken"] = True   # kept on disk, left out of NotebookLM, the mind map and the feed

        if dry_run:
            info["status"] = "dry-run"
            info["transcript_excerpt"] = transcript[:1500]
            return info

        tag_and_move(path, dest, f"{subj} L{lec_no:02d} – {title}", d.get("summary", ""))
        with open(dest.with_suffix(".ai.json"), "w") as f:
            json.dump({**info, "transcript_excerpt": transcript}, f, indent=2, ensure_ascii=False)
        record_in_ledger(original_name, info)
        log(f"✅ {original_name} → {dest.relative_to(BASE_DIR)}  [{text_source} + {d['engine']}, {d['confidence']}%]")
        try:
            import mindmap      # show the new lecture straight away; the infographic follows later
            mindmap.rebuild()
        except Exception as e:
            log(f"Mind map update failed: {e}")
        if AFTER_FILED_HOOK and not info.get("not_taken"):
            try:
                AFTER_FILED_HOOK(info)
            except Exception as e:
                log(f"After-filed hook failed: {e}")

        if notify_user:
            sub = f"Changed from {d['scheduled']} (timetable)" if changed else sname
            notify("🎓 Lecture identified", f"{subj} L{lec_no:02d} – {title}", sub)
        return info


# ──────────────────────── background queue (server) ─────────────────────

_queue = queue.Queue()
_worker_started = False


def _worker():
    while True:
        args, kwargs = _queue.get()
        try:
            process_file(*args, **kwargs)
        except Exception as e:
            log(f"❌ AI processing failed for {args[0]}: {e}")
            fallback_file(Path(args[0]), kwargs.get("phone_subject"), kwargs.get("original_name"))
        finally:
            _queue.task_done()


def fallback_file(path, phone_subject, original_name=None):
    """If AI processing crashed, still put the recording somewhere visible."""
    if path.exists() and path.parent == INBOX_DIR:
        folder = BASE_DIR / safe_filename(phone_subject or "Unsorted")
        folder.mkdir(parents=True, exist_ok=True)
        shutil.move(str(path), str(folder / (original_name or path.name)))


def enqueue(path, **kwargs):
    global _worker_started
    if not _worker_started:
        threading.Thread(target=_worker, daemon=True, name="lecture-ai").start()
        _worker_started = True
    _queue.put(((str(path),), kwargs))


def pending_count():
    return _queue.qsize()


# ────────────────────────────────── CLI ─────────────────────────────────

def _cli():
    args = sys.argv[1:]
    if not args:
        print(__doc__)
        return
    if args[0] == "--slot":
        start = dt.datetime.strptime(args[1], "%Y-%m-%d %H:%M")
        print(json.dumps(slot_for(start), indent=2))
        return
    dry, at = False, None
    while args and args[0].startswith("--"):
        if args[0] == "--dry-run":
            dry, args = True, args[1:]
        elif args[0] == "--at":
            at, args = dt.datetime.strptime(args[1], "%Y-%m-%d %H:%M"), args[2:]
        else:
            sys.exit(f"unknown option {args[0]}")
    for a in args:
        p = Path(a).expanduser()
        if not dry:
            # Work on a copy in the inbox so the original is never lost mid-way
            staged = INBOX_DIR / p.name
            shutil.copy2(p, staged)
            p = staged
        print(json.dumps(process_file(p, original_name=Path(a).name, dry_run=dry,
                                       start_override=at, discard_on_skip=True), indent=2, ensure_ascii=False))


if __name__ == "__main__":
    _cli()
