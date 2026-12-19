"""Narration for the README tour: one WAV per scene + src/timing.json (same format as tts/gen.py).
Run with the voice environment from tts/:  ../tts/venv/bin/python voice.py [folder with the Kokoro models]"""
import json, sys
from pathlib import Path
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

HERE = Path(__file__).resolve().parent
MODELS = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE.parent / "models"
FPS, LEAD, GAP, TAIL, SPEED = 30, 0.5, 0.28, 0.7, 1.02
SCENES = {
    "intro": ["This is a semester of civil engineering that mostly runs itself.",
              "I go to class. My phone records the lecture. After that, I don't touch anything."],
    "lecture": ["The recording lands on my Mac. The hub looks at the timetable, works out which subject it was, and files it.",
                "Notebook L M reads it. Out come an infographic, flashcards, the homework, and the exam hints.",
                "Then it makes a short video of the lecture, and the hub uploads that to YouTube. About twenty-five minutes, and nobody at the keyboard."],
    "lms": ["Notes get posted on the university portal, if you remember to look.",
            "So twice a day, the Mac logs in, checks all five subjects, and takes only what's new.",
            "The slides become a searchable mind map of the unit, coloured by how well I know each topic."],
    "algo": ["Then there's my own YouTube feed, where every video is on the syllabus.",
             "A short earns points for naming the topic, for views, for likes, for 3D animation, and a little for my taste.",
             "Then Gemini watches it, and answers one question: does this really teach it?",
             "Three thousand two hundred found. About half got in. I approved seventy-three by hand."],
    "learn": ["And it keeps learning from me.",
              "If I skip one kind of video, it comes less often. If I get a question wrong, the lesson that answers it comes next.",
              "Does the guess work? The shorts it scored lowest, I skipped twice as often as the ones it scored highest."],
    "make": ["Some topics need more than a short.",
             "So there's a narrated explainer for every unit of two subjects, a water tank that boxes the wind, and a game where you hold up a retaining wall."],
    "outro": ["It's on my laptop, my phone, and my watch.", "I go to class. The rest is already done."],
}
SHOW = [("Notebook L M", "NotebookLM"), ("3D", "3D")]
k = Kokoro(str(MODELS / "kokoro-v1.0.onnx"), str(MODELS / "voices-v1.0.bin"))
(HERE / "public/audio").mkdir(parents=True, exist_ok=True)
out = []
for sid, lines in SCENES.items():
    sr, t = 24000, LEAD
    parts, beats, ends, caps = [np.zeros(int(LEAD * sr), np.float32)], [], [], []
    for i, line in enumerate(lines):
        x, sr = k.create(line.replace("3D", "three D"), voice="am_michael", speed=SPEED, lang="en-us")
        x = x.astype(np.float32); on = np.where(np.abs(x) > 0.008)[0]
        x = x[max(0, on[0] - 700): on[-1] + 1400]
        beats.append(round(t * FPS)); t += len(x) / sr; ends.append(round(t * FPS))
        for a, b in SHOW: line = line.replace(a, b)
        caps.append(line)
        gap = TAIL if i == len(lines) - 1 else GAP
        parts += [x, np.zeros(int(gap * sr), np.float32)]; t += gap
    a = np.concatenate(parts); a = a / np.max(np.abs(a)) * 0.89
    sf.write(HERE / f"public/audio/{sid}.wav", a, sr, subtype="PCM_16")
    out.append({"id": sid, "dur": int(np.ceil(len(a) / sr * FPS)), "beats": beats, "ends": ends, "caps": caps})
    print(sid, round(len(a) / sr, 1), "s")
(HERE / "src/timing.json").write_text(json.dumps(out, indent=1, ensure_ascii=False))
print("total", sum(s["dur"] for s in out) / FPS)
