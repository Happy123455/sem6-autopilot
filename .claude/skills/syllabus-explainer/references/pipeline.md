# Build pipeline

The paths are relative to the project root (`DRCS_Explainers/`). Video ids look like `drcs_u5`
or `ppv_u1`; composition ids look like `DRCS-U5` or `PPV-U1`.

## 1. Narration → voice and timing

- Add the video to `VIDEOS` in `tts/script.py`: id → title → a list of `(scene_id, [lines])`.
- A line can be any of these:
  - `"text"`: shown and spoken as written;
  - `["shown", "spoken"]`: when symbols need reading out;
  - `"[pause 2.5]"`: 2.5 s of silence as its own beat, with an empty caption (for pause and
    guess, and quiz answers).
- Pronunciation fixes:
  - in text: `SAY` in `script.py`;
  - in phonemes: `PH_FIX` in `tts/gen.py` (e.g. "lakh" said the Indian way, letters read out
    as letters).
- Generate:

  ```bash
  cd tts && venv/bin/python gen.py ppv_u1
  ```

  For a short-style video, pass the voice and speed: `venv/bin/python gen.py ppv_u5s am_michael 1.05`.

  This writes:
  - `explainer/public/audio/<id>/<scene>.wav`;
  - `explainer/src/timing/<id>.json`, which holds per scene: `dur`, `beats` (the frame each
    line starts), `ends` and `caps`.
- Listen to a couple of WAVs for pronunciation before building scenes.

## 2. Scenes (Remotion + Three.js)

- One component per scene. Register them in `explainer/src/Root.tsx`:
  - a `SceneDef` map with `html: true` for 3D scenes;
  - a wrapper `<Explainer timing={T} scenes={S} label="PPV · UNIT 1" fadeOnly />`;
  - a `<Composition>`.
- Sync everything to the narration with `useS()`:
  - `at(i, frac)` is a frame inside line i;
  - `pi(i, frac, dur)` gives 0→1 progress;
  - `win` gives fade-in and fade-out windows.
- Reusable parts:
  - `kit.tsx`: palette `C`, fonts, `useS`, SVG helpers (`Ln`, `Path`, `Arw`, `Tx`, `Card`,
    `Chip`), and `Stage` (header, captions, audio).
  - `k3.tsx`: `World`, `rig` (camera), `projector`, `Box`/`BoxB`/`Rod`/`Arrow3`/`Rev`/`Hoop`/`Drops`,
    and overlays `Ov`/`Tag`/`Stamp`/`Title`.
  - `u5w.tsx` (Unit 5's world), worth copying for a new one-environment unit:
    - `Building` (a parametric RC frame with walls, cracks and hinges), `Site`, `Walkers`;
    - `Diary` (money panel), `Note` (a working-it-out card with struck-through tries),
      `Virtues` (earned chips), `Bill`.
- Make a `<unit>w.tsx` for the new world (shared constants, the structure, the money panel),
  plus scene files `<unit>a.tsx` and `<unit>b.tsx`.

### Gotchas

- Animate only from `useCurrentFrame()` (through `useS`), never `useFrame`.
- Materials are keyed on transparency (`key={o < 0.999 ? "t" : "o"}`), or fades snap.
- Dispose of geometry rebuilt every frame in a `useEffect` cleanup.
- `Tag` labels: with a negative `dx`, the pill is centred on the end point; otherwise it starts
  there. Keep labels clear of:
  - the title (top-left);
  - the virtue/chip row (y ≈ 196);
  - the money panel (x ≥ 1478);
  - captions (bottom).
- Fade every `Tag` out (`o={pi(a) * (1 - pi(b))}`), or it lingers into later beats.

## 3. Check frames before rendering

```bash
python3 tools/pick_frames.py ppv_u1 "intro:0@0.5,2@0.8;walls:3@0.6"
```

This prints frame numbers and writes `names_ppv_u1.txt`. Render each frame with
`--concurrency=1`, then make sheets:

```bash
python3 tools/contact_sheet.py stills/ppv1 names_ppv_u1.txt stills/ppv1s 6
```

Look at every sheet. Fix overlaps, hidden labels and pointless geometry, then re-check those
frames.

## 4. Render, normalise, deliver

- On the Mac:

  ```bash
  cd explainer && npx remotion render PPV-U1 out/PPV_Unit1.mp4 --gl=angle
  ```

  Add an npm script `render:<id>` too.
- In a cloud container without a GPU, use `--gl=swangle`. It's slow (about 4–5 fps) and the
  container can restart. Render in resumable chunks:
  - muted chunks of 3,000 frames with `--frames=a-b --muted`, each recorded as done;
  - the audio once with `--codec=wav`;
  - then join them with ffmpeg concat (`-c:v copy`).
- Normalise loudness to −16 LUFS:

  ```bash
  tools/normalize_audio.sh explainer/out/X.mp4 videos/X_Title.mp4
  ```

  It ends with a peak limiter, because loudnorm's gain can overshoot right after a long
  `[pause]`. Check that the printed true peak is below −1 dBTP.

- Then:
  - write `videos/<name>_chapters.txt`;
  - send the video to the owner;
  - update CLAUDE.md (the status table, and the facts to double-check).
