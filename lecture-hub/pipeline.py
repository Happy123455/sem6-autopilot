"""The whole run, start to finish: every lecture of the batch through arrival, infographic, NotebookLM Short and
YouTube upload, with one estimate of the time left (owner's request, 10 Dec 2026).

The hub records how long each part really took (timing's step store, keys below), so the estimate learns.
status() simulates what is left: lectures go through NotebookLM one at a time; each Short is drawn by
NotebookLM alongside (about 6 min, started early in its lecture's chain); each upload follows its Short.
A run starts when the first lecture of a batch shows up and ends when nothing is left; the last run's
length stays visible for an hour.
"""
import json
import time
from pathlib import Path

import lecture_ai
import timing

RUN_FILE = lecture_ai.BASE_DIR / ".pipeline_run.json"
# first guesses (seconds) until real times are recorded; from 10 Dec 2026: lectures every ~3.5 min,
# Shorts ~6 min, uploads ~1 min
GUESS = {"arrival_total": 85, "chain_total": 130, "short_total": 380, "youtube_total": 70}
SHORT_AFTER = 60          # a Short starts about this long into its lecture's infographic chain
COLLECT = 60              # the collector looks for finished Shorts every minute


def est(key):
    past = timing._load()["steps"].get(key) or []
    if past:
        past = sorted(past)
        return past[len(past) // 2]
    return GUESS[key]


def record(key, secs):
    if secs and secs > 0:
        timing._record_step(key, secs)


def _load_run():
    try:
        return json.loads(RUN_FILE.read_text())
    except Exception:
        return {}


def _save_run(r):
    try:
        RUN_FILE.write_text(json.dumps(r, ensure_ascii=False))
    except Exception:
        pass


def short_name(stem):
    return " ".join(stem.split(" - ")[0].split()[:2])      # "BAD L01 - Interior…" -> "BAD L01"


def status(jobs, sidecars, youtube_on, now_run=None, unit_known=lambda f: True, queue=None, queue_from=(17, 15)):
    """jobs: the hub's JOBS; sidecars: [(final_path, sidecar dict)] of recent lectures;
    now_run: timing.snapshot(); queue: the NotebookLM queue (when each queued lecture runs again).
    Returns the dict the app and planner show."""
    now = time.time()
    retry_at = {Path(x["path"]).stem: (x.get("next_try", 0), x.get("tries", 0)) for x in (queue or [])}
    lt = time.localtime(now)
    before_from = (lt.tm_hour, lt.tm_min) < tuple(queue_from)
    arr, chain, sh, yt = est("arrival_total"), est("chain_total"), est("short_total"), est("youtube_total")
    t = 0.0                    # seconds from now when NotebookLM's line is free
    short_ready = []           # (seconds from now, name) a Short will be saved
    parts = {}                 # name -> {"img": state, "short": state, "yt": state}
    notes = []

    # 1. lectures in NotebookLM's line (the hub's jobs, in the order they came)
    by_stem = {f.stem: d for f, d in sidecars}
    line = [(s, j) for s, j in sorted(jobs.items(), key=lambda kv: kv[1].get("at", 0))
            if j.get("state") not in ("done", "failed") and "YouTube" not in (j.get("msg") or "")
            and "Short" not in (j.get("msg") or "")]        # saving a finished Short isn't the lecture line
    keep = []
    for stem, j in line:
        if j.get("state") == "queued":
            nt, tries = retry_at.get(stem, (0, 0))
            if tries == 0 and before_from:      # waits for the 17:15 run: not part of this run's time
                notes.append(f"{short_name(stem)}: waits for the {queue_from[0]}:{queue_from[1]:02d} run ({j.get('msg') or 'queued'})")
                continue
            if nt > now:
                notes.append(f"{short_name(stem)}: infographic failed, tries again at {time.strftime('%H:%M', time.localtime(nt))}")
        keep.append((stem, j))
    line = keep
    for stem, j in line:
        nm = short_name(stem)
        running = j.get("state") not in ("waiting", "queued")
        if j.get("state") == "queued":
            t = max(t, retry_at.get(stem, (0, 0))[0] - now)   # it can't start before its retry time
        el = now - j.get("at", now) if running else 0
        rem = max(20, chain - el)
        scd = by_stem.get(stem) or {}
        if scd.get("short") or scd.get("short_pending") or scd.get("no_short"):
            pass                                   # its Short is already on its way (counted below)
        elif running and el < SHORT_AFTER:
            short_ready.append((t + (SHORT_AFTER - el) + sh + COLLECT, nm))
        elif not running:
            short_ready.append((t + SHORT_AFTER + sh + COLLECT, nm))
        t += rem
        parts.setdefault(nm, {})["img"] = "now" if running else "wait"
    # a recording being filed right now (Whisper, title) that has no job yet
    if now_run and now_run.get("active") and not line:
        el = now - (now_run.get("run_start") or now)
        rem = max(20, arr + chain - el)
        short_ready.append((max(0, arr - el) + SHORT_AFTER + sh + COLLECT, "new"))
        t += rem
        parts.setdefault("new", {})["img"] = "now"

    # 2. Shorts NotebookLM is drawing, and saved Shorts waiting to go to YouTube
    uploads = []
    for final, d in sidecars:
        nm = short_name(final.stem)
        p2 = d.get("short2_pending")          # a tutorial's Part 2 Short (saved locally, not uploaded)
        if p2 and p2.get("state") == "started" and not d.get("no_short"):
            short_ready.append((max(30, p2.get("at", now) + sh - now) + COLLECT, nm + " part 2"))
            parts.setdefault(nm + " part 2", {})["short"] = "now"
        p = d.get("short_pending")
        if p and not d.get("no_short"):
            if p.get("state") == "started":
                short_ready.append((max(30, p.get("at", now) + sh - now) + COLLECT, nm))
                parts.setdefault(nm, {})["short"] = "now"
            elif p.get("state") == "later":
                notes.append(f"{nm}: NotebookLM makes its Short after 6 pm")
            continue
        if d.get("short") and not d.get("short_yt") and youtube_on and not d.get("no_youtube"):
            j = jobs.get(final.stem) or {}
            if j.get("state") == "failed" and "YouTube" in (j.get("msg") or ""):
                notes.append(f"{nm}: {j.get('msg')}")
                continue
            if unit_known(final):
                busy = "YouTube" in (j.get("msg") or "") and j.get("state") not in ("done", "failed")
                # an upload already going counts down from when it began (not a fresh minute every update)
                uploads.append((-min(yt - 10, now - j.get("at", now)) if busy else 0, nm))
                parts.setdefault(nm, {})["yt"] = "wait"
            else:
                notes.append(f"{nm}: uploads once it's linked to a syllabus unit")
    for when, nm in short_ready:
        parts.setdefault(nm, {}).setdefault("short", "wait")
        if youtube_on and not nm.endswith(" part 2"):
            uploads.append((when, nm))
            parts[nm].setdefault("yt", "wait")

    # 3. uploads one after another, each when its Short is saved
    yt_t = float("-inf")
    for when, nm in sorted(uploads):
        yt_t = max(yt_t, when) + yt
    yt_t = max(0.0, yt_t)
    remaining = max(t, max([w for w, _ in short_ready] or [0]), yt_t)

    step = (now_run or {}).get("label") if (now_run or {}).get("active") else ""
    cur = next((short_name(st) for st, j in line if j.get("state") not in ("waiting", "queued")), "")
    if line:
        if not cur and all(j.get("state") == "queued" for _, j in line):
            label = f"Waiting to retry {len(line)} infographic{'s' if len(line) > 1 else ''}"
        else:
            label = (cur + ": " if cur else "") + (step or "in NotebookLM") + (f" · {len(line) - 1} more after it" if len(line) > 1 else "")
    elif short_ready:
        label = f"NotebookLM is drawing {len(short_ready)} Short{'s' if len(short_ready) > 1 else ''}"
    elif uploads:
        label = f"Uploading {len(uploads)} Short{'s' if len(uploads) > 1 else ''} to YouTube (unlisted)"
    else:
        label = step or "Working"

    # the run: starts with the first lecture of a batch, ends when nothing is left
    r = _load_run()
    if remaining > 0:
        if not r.get("start") or r.get("end"):
            r = {"start": now, "names": []}
        r["names"] = sorted(set(r.get("names", [])) | {n for n in parts if n != "new"})
        r["eta"] = now + remaining
        _save_run(r)
        elapsed = now - r["start"]
        return {"active": True, "started": r["start"], "elapsed": round(elapsed), "remaining": round(remaining),
                "pct": round(100 * elapsed / max(1, elapsed + remaining)), "lectures": len(r["names"]),
                "busy_now": {"lectures": sum(1 for v in parts.values() if "img" in v),
                             "shorts": sum(1 for v in parts.values() if v.get("short")),
                             "uploads": sum(1 for v in parts.values() if v.get("yt"))},
                "label": label,
                "notes": notes, "at": now}
    if r.get("start") and not r.get("end"):
        r["end"] = now
        _save_run(r)
    last = None
    if r.get("end") and now - r["end"] < 3600:
        last = {"took": round(r["end"] - r["start"]), "ended": r["end"], "lectures": len(r.get("names", []))}
    return {"active": False, "last": last, "notes": notes, "at": now}
