"""Short narration for the News tab's stories, in the same voice as the videos (Kokoro am_michael).

Usage: venv/bin/python news_tts.py <in.json> <out_dir> [speed]
in.json: [{"id": "...", "lines": ["sentence", "sentence", "sentence"]}, ...]
Writes <out_dir>/<id>.m4a (AAC, mono, small) and prints one JSON object to stdout:
{"<id>": {"file": "<id>.m4a", "starts": [seconds each line starts], "dur": seconds}, ...}
"""
import json, os, re, subprocess, sys
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro
from script import SAY

HERE = os.path.dirname(os.path.abspath(__file__))
src, out_dir = sys.argv[1], sys.argv[2]
speed = float(sys.argv[3]) if len(sys.argv) > 3 else 1.08
voice = "am_michael"
LEAD, GAP, TAIL = 0.15, 0.3, 0.4
k = Kokoro(os.path.join(HERE, "../models/kokoro-v1.0.onnx"), os.path.join(HERE, "../models/voices-v1.0.bin"))
EMOJI = re.compile("[\U0001F000-\U0001FAFF☀-➿️‍←-⇿⬀-⯿]+")


def spoken(s):
    s = EMOJI.sub("", s).strip()
    s = re.sub(r"₹\s?([\d,.]+)\s*(crore|lakh|lakhs)?", lambda m: f"{m.group(1)} {m.group(2) or ''} rupees".replace("  ", " "), s)
    s = re.sub(r"\bIS\s?(\d{3,5})\b", r"I S \1", s)  # IS 1893 → "I S 1893"
    s = s.replace("%", " percent").replace("&", " and ")
    for a, b in SAY:
        s = s.replace(a, b)
    if s and s[-1] not in ".!?":
        s += "."
    return s


def trim(x, sr, thr=0.008):
    idx = np.where(np.abs(x) > thr)[0]
    if len(idx) == 0:
        return x
    return x[max(0, idx[0] - int(0.03 * sr)):min(len(x), idx[-1] + int(0.06 * sr))]


os.makedirs(out_dir, exist_ok=True)
result = {}
for item in json.load(open(src)):
    sr = 24000
    parts = [np.zeros(int(LEAD * sr), dtype=np.float32)]
    t, starts = LEAD, []
    lines = [spoken(x) for x in item["lines"] if spoken(x)]
    if not lines:
        continue
    for i, line in enumerate(lines):
        samples, sr = k.create(line, voice=voice, speed=speed, lang="en-us")
        samples = trim(samples.astype(np.float32), sr)
        starts.append(round(t, 2))
        parts.append(samples)
        t += len(samples) / sr
        gap = TAIL if i == len(lines) - 1 else GAP
        parts.append(np.zeros(int(gap * sr), dtype=np.float32))
        t += gap
    wav = os.path.join(out_dir, f"{item['id']}.wav")
    m4a = os.path.join(out_dir, f"{item['id']}.m4a")
    sf.write(wav, np.concatenate(parts), sr)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-ac", "1", "-c:a", "aac", "-b:a", "48k", m4a], check=True)
    os.remove(wav)
    result[item["id"]] = {"file": f"{item['id']}.m4a", "starts": starts, "dur": round(t, 2)}
print(json.dumps(result))
