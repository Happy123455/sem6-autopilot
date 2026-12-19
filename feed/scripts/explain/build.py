"""Build the topic explainers for the unit mind maps (feed/web/public/planner/explain.js plays them).

For each topic module (drcs_u4.py, ...): the SVG drawing, the beats (one narrated sentence each and what moves
during it), and the voice: Kokoro am_michael, the explainer videos' voice, cached by text so only changed
topics are spoken again. Writes web/public/planner/explain/<subject>-u<unit>.json and audio/<key>.m4a
(bundled into the phone app, so they play offline).

Run with the TTS venv:  ../../../tts/venv/bin/python build.py drcs_u4 [--only key,key] [--no-voice]
"""
import hashlib
import importlib
import json
import os
import re
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
FEED = os.path.abspath(os.path.join(HERE, "..", ".."))
PROJ = os.path.abspath(os.path.join(FEED, ".."))
OUT = os.path.join(FEED, "web", "public", "planner", "explain")
VOICE, SPEED = "am_michael", 1.05
LEAD, GAP, TAIL = 0.35, 0.3, 0.8
sys.path.insert(0, os.path.join(PROJ, "tts"))
sys.path.insert(0, HERE)

PH_FIX = [("kˈeɪ ɐ", "kˈeɪ ˈeɪ"), ("ɹˈæŋkaɪn", "ɹˈæŋkɪn"), (" lˈæk", " lˈɑːk")]
SAY_MORE = [("αc,min", "alpha c minimum"), ("αc", "alpha c"), ("M0", "M nought"), ("βs", "beta s"), ("fck", "f c k"),
            ("Fe415", "F E four fifteen"), ("M20", "M twenty"), ("IS 456", "I S four fifty-six"), ("cl.", "clause"),
            ("kN/m²", "kilonewtons per square metre"), ("kN·m", "kilonewton metres"), ("N/mm²", "newtons per square millimetre"),
            ("%", " percent"), ("≈", "about"), ("×", "times"), ("÷", "divided by"), ("→", ","),
            ("d/2", "d by 2"), ("L/d", "span over depth")]


def spoken(s):
    from script import SAY
    for a, b in SAY_MORE + SAY:
        s = s.replace(a, b)
    return re.sub(r"\s+", " ", s).strip()


def voice(key, lines, kokoro):
    """lines: [(display, spoken)]. Returns (m4a path, hash, beats [[t0, t1]], duration)."""
    import numpy as np
    import soundfile as sf
    h = hashlib.sha1(json.dumps([VOICE, SPEED, LEAD, GAP, TAIL, [s for _, s in lines]]).encode()).hexdigest()[:10]
    meta_p = os.path.join(OUT, "audio", key + ".json")
    m4a = os.path.join(OUT, "audio", key + ".m4a")
    try:
        meta = json.load(open(meta_p))
        if meta["h"] == h and os.path.exists(m4a):
            return meta
    except Exception:
        pass
    sr = 24000
    parts, t, beats = [np.zeros(int(LEAD * sr), dtype=np.float32)], LEAD, []
    for i, (_, say) in enumerate(lines):
        ph = kokoro.tokenizer.phonemize(say, "en-us")
        for a, b in PH_FIX:
            ph = ph.replace(a, b)
        x, sr = kokoro.create(ph, voice=VOICE, speed=SPEED, lang="en-us", is_phonemes=True)
        x = x.astype(np.float32)
        idx = np.where(np.abs(x) > 0.008)[0]
        if len(idx):
            x = x[max(0, idx[0] - int(0.03 * sr)): min(len(x), idx[-1] + int(0.06 * sr))]
        t0 = t
        t += len(x) / sr
        gap = TAIL if i == len(lines) - 1 else GAP
        parts += [x, np.zeros(int(gap * sr), dtype=np.float32)]
        beats.append([round(t0 - (0.15 if i else LEAD), 3), round(t + gap, 3)])
        t += gap
    audio = np.concatenate(parts)
    audio = audio / (np.max(np.abs(audio)) or 1) * 0.89
    with tempfile.TemporaryDirectory() as tmp:
        wav = os.path.join(tmp, "a.wav")
        sf.write(wav, audio, sr, subtype="PCM_16")
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-af", "loudnorm=I=-16:TP=-1.5:LRA=11",
                        "-ac", "1", "-c:a", "aac", "-b:a", "56k", m4a], check=True)
    beats[0][0] = 0
    meta = {"h": h, "beats": beats, "dur": round(len(audio) / sr, 3)}
    json.dump(meta, open(meta_p, "w"))
    return meta


def guess(lines):
    """Timing without a voice (--no-voice): about 0.4 s a word."""
    t, beats = 0.3, []
    for d, _ in lines:
        n = len(d.split()) * 0.4 + 0.6
        beats.append([round(t, 2), round(t + n, 2)])
        t += n
    return {"h": "", "beats": beats, "dur": round(t + 0.5, 2)}


def main():
    mod = importlib.import_module(sys.argv[1])
    only = None
    if "--only" in sys.argv:
        only = set(sys.argv[sys.argv.index("--only") + 1].split(","))
    novoice = "--no-voice" in sys.argv
    os.makedirs(os.path.join(OUT, "audio"), exist_ok=True)
    kokoro = None
    if not novoice:
        from kokoro_onnx import Kokoro
        kokoro = Kokoro(os.path.join(PROJ, "models", "kokoro-v1.0.onnx"), os.path.join(PROJ, "models", "voices-v1.0.bin"))
    out_p = os.path.join(OUT, f"{mod.SUBJECT}-u{mod.UNIT}.json")
    old = {}
    try:
        old = json.load(open(out_p)).get("topics", {})
    except Exception:
        pass
    topics = {}
    for tp in mod.TOPICS:
        key = tp["key"]
        lines = [(b[0], spoken(b[0])) if isinstance(b[0], str) else (b[0][0], b[0][1]) for b in tp["beats"]]
        if only and key not in only and key in old:
            topics[key] = old[key]
            continue
        meta = guess(lines) if novoice else voice(key, lines, kokoro)
        topics[key] = {"title": tp["title"], "svg": tp["svg"], "dur": meta["dur"],
                       "audio": f"explain/audio/{key}.m4a?v={meta['h']}" if meta["h"] else None,
                       "beats": [{"say": d, "t": meta["beats"][i], "do": tp["beats"][i][1]} for i, (d, _) in enumerate(lines)]}
        print(f"{key}: {meta['dur']:.1f} s, {len(lines)} beats", flush=True)
    json.dump({"subject": mod.SUBJECT, "unit": mod.UNIT, "topics": topics, "bytopic": getattr(mod, "BYTOPIC", {})},
              open(out_p, "w"), ensure_ascii=False, separators=(",", ":"))
    print("wrote", out_p, f"{os.path.getsize(out_p) // 1024} KB,", f"{sum(t['dur'] for t in topics.values()) / 60:.1f} min")


if __name__ == "__main__":
    main()
