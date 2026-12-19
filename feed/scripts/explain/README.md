# Topic explainers (mind-map ▶)

Short narrated motion-graphic explainers, one per mind-map topic, played from the unit mind
map (`planner/unitmap.html`). Each one is an animated SVG (960 × 540) driven by its voice track:
one sentence = one beat, and each beat lists what moves while it is said.

Done: **DRCS Unit 4 (flat slab)**, 21 topics, 12.3 min; **PPV Unit 4 (construction economics)**,
8 topics, 6.7 min. One unit at a time, when the owner asks.

## Files

- `kit.py`: SVG helpers (`rect`, `line`, `path`, `text`, `arrow`, `curved`, `udl`, `dim`, `chip`,
  `tick_mark`, `topic`). `k="name"` is the handle the beats animate; `h=True` starts it hidden,
  `gr="gr|grx|gry"` starts it at scale 0 (with `data_o="x,y"` as the origin), `dr=True` lets it
  be drawn on. `stroke`, `fill` and `stroke_width` become inline styles, so they beat the CSS classes.
- `drcs_u4.py`, `ppv_u4.py`: one file per unit: `SUBJECT`, `UNIT`, `TOPICS`, `BYTOPIC` (syllabus topic → explainer for
  nodes that only have syllabus topics). Each topic is `(say, actions)` beats; `say` is a string or
  `(shown, spoken)`.
- `build.py`: makes the voice (Kokoro `am_michael`, speed 1.05, the videos' voice) and writes
  `feed/web/public/planner/explain/<subject>-u<unit>.json` plus `explain/audio/<key>.m4a`.
  The voice is cached by its spoken text, so changing drawings or actions costs nothing.
- `feed/web/public/planner/explain.js`: the player (seek-safe: every frame is replayed from the
  start state, the voice is the clock). Actions: `in`, `out`, `op`, `draw`, `grow`/`growx`/`growy`,
  `scale`, `move`, `shake`, `pulse`, `count`, `morph`, `cls`, `uncls`, `text`; each takes a window
  `[a, b]` as fractions of its beat.

## Making a unit

1. Write `<subject>_u<unit>.py` from the e-note, or from the unit's approved video script in `drafts/`
   when there is none. Each topic must make sense on its own, as it can be played alone (follow the CLAUDE.md explaining rules: intent
   before numbers, the obvious try first, one idea per sentence, no sums read aloud; self-rate each
   topic, at least 95).
2. `cd feed/scripts/explain && ../../../tts/venv/bin/python -W ignore build.py drcs_u4`
   (about 7 minutes of Kokoro for a whole unit; `--only key,key` for some topics; `--no-voice` for timing only).
3. A unit with no e-note (all of PPV so far) needs only `BYTOPIC`: its nodes are the syllabus topics.
   Otherwise give the outline nodes their keys: `"x": "<key>"` in `feed/scripts/ums/outlines/<subject>.json`,
   then rebuild the mind map (`cd feed/scripts/ums && .venv/bin/python -W ignore enote_mindmap.py`).
4. Copy `unitmap.html`, `explain.js` and `explain/` into `feed/dist/planner/` (or `npm run build`),
   check the beats, then rebuild the phone app.

To check every beat at once, render the end state of each beat into a contact sheet with headless
Chrome (load the page, `Explain.open([key])`, `Explain.seek(beat.t[1])`, clone `.xp svg`); keep the
player visible while cloning or the arrowheads disappear.

What the owner has watched is kept in `sem6-enote-marks.played` (synced to the Mac like the marks).
