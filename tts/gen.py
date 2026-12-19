"""Generate narration WAVs per scene and a timing file for Remotion.
Usage: python gen.py <video_id> [voice] [speed]
Writes explainer/public/audio/<video>/<scene>.wav and explainer/src/timing/<video>.json
A line "[pause 2.5]" in a scene adds 2.5 s of silence as its own beat (empty caption).
"""
import json, os, re, sys
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro
from script import SAY, VIDEOS

HERE = os.path.dirname(os.path.abspath(__file__))
PROJ = os.path.join(HERE, "..", "explainer")
FPS = 30
LEAD, GAP, TAIL = 0.6, 0.38, 1.0  # seconds of silence
# GAPS="0.35,0.2,0.6" in the environment overrides them (faster-paced shorts).
if os.environ.get("GAPS"):
    LEAD, GAP, TAIL = (float(x) for x in os.environ["GAPS"].split(","))

vid = sys.argv[1]
voice = sys.argv[2] if len(sys.argv) > 2 else "am_michael"
speed = float(sys.argv[3]) if len(sys.argv) > 3 else 0.95

k = Kokoro(os.path.join(HERE, "../models/kokoro-v1.0.onnx"), os.path.join(HERE, "../models/voices-v1.0.bin"))


# Phoneme fixes: "K a" should be "kay ay", and Rankine is said "RANG-kin".
PH_FIX = [("kˈeɪ ɐ", "kˈeɪ ˈeɪ"), ("ɹˈæŋkaɪn", "ɹˈæŋkɪn"), ("ɪntsi", "ˈɪntsə"),
          # Unit 5: letters read as letters (S a, M A, A h, T a) and "lakh" said the Indian way.
          ("ˈɛs ɐ baɪ", "ˈɛs ˈeɪ baɪ"), ("ˈɛm ɐ plˈʌs", "ˈɛm ˈeɪ plˈʌs"), ("ɐ ˈeɪtʃ", "ˈeɪ ˈeɪtʃ"), ("tˈiː ɐ", "tˈiː ˈeɪ"), (" lˈæk", " lˈɑːk")]


def spoken(s):
    for a, b in SAY:
        s = s.replace(a, b)
    s = re.sub(r"\bRC\b", "R C", s)
    return s


def trim(x, sr, thr=0.008):
    idx = np.where(np.abs(x) > thr)[0]
    if len(idx) == 0:
        return x
    a = max(0, idx[0] - int(0.03 * sr))
    b = min(len(x), idx[-1] + int(0.06 * sr))
    return x[a:b]


out_audio = os.path.join(PROJ, "public", "audio", vid)
os.makedirs(out_audio, exist_ok=True)
os.makedirs(os.path.join(PROJ, "src", "timing"), exist_ok=True)

scenes = []
for sid, lines in VIDEOS[vid]["scenes"]:
    sr = 24000
    parts = [np.zeros(int(LEAD * sr), dtype=np.float32)]
    t = LEAD
    beats, ends, caps = [], [], []
    for i, line in enumerate(lines):
        # "[pause 2.5]" = silence (for "pause and guess" moments and quiz answers); it gets its own beat.
        m = re.fullmatch(r"\[pause ([\d.]+)\]", line) if isinstance(line, str) else None
        if m:
            d = float(m.group(1))
            beats.append(round(t * FPS)); t += d; ends.append(round(t * FPS)); caps.append("")
            parts.append(np.zeros(int(d * sr), dtype=np.float32))
            continue
        disp, say = (line[0], line[1]) if isinstance(line, list) else (line, spoken(line))
        ph = k.tokenizer.phonemize(say, "en-us")
        for a, b in PH_FIX:
            ph = ph.replace(a, b)
        samples, sr = k.create(ph, voice=voice, speed=speed, lang="en-us", is_phonemes=True)
        samples = trim(samples.astype(np.float32), sr)
        beats.append(round(t * FPS))
        t += len(samples) / sr
        ends.append(round(t * FPS))
        caps.append(disp)
        parts.append(samples)
        gap = TAIL if i == len(lines) - 1 else GAP
        parts.append(np.zeros(int(gap * sr), dtype=np.float32))
        t += gap
    audio = np.concatenate(parts)
    peak = np.max(np.abs(audio)) or 1.0
    audio = audio / peak * 0.89
    sf.write(os.path.join(out_audio, sid + ".wav"), audio, sr, subtype="PCM_16")
    dur = int(np.ceil(len(audio) / sr * FPS))
    scenes.append({"id": sid, "dur": dur, "beats": beats, "ends": ends, "caps": caps})
    print(f"{sid}: {dur / FPS:.1f}s, {len(lines)} lines", flush=True)

json.dump({"video": vid, "title": VIDEOS[vid]["title"], "fps": FPS, "scenes": scenes},
          open(os.path.join(PROJ, "src", "timing", vid + ".json"), "w"), indent=1, ensure_ascii=False)
print("total", sum(s["dur"] for s in scenes) / FPS, "s")
