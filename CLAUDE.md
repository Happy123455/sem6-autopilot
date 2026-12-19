# DRCS explainer videos

Motion-graphic explainer videos with a calm narrated voice, one per syllabus unit, made by a
B.Tech Civil semester 6 student to study and revise for MCQs. Built with Remotion (React →
MP4), Three.js for the 3D units, and Kokoro text-to-speech for the voice.

## Ground rules from the owner

To make a new video, use the `syllabus-explainer` skill (`.claude/skills/syllabus-explainer/`):
it has the workflow, the explaining rules with examples, the script rubric and the build steps.


- Only make videos from the two syllabus PDFs in `syllabus/`: DRCS (2301CV601) and PPV
  (2301CV602). Don't spend effort on anything outside them.
- No Internet of Things videos: IoT isn't on the class timetable (CV-6, from 7 Dec 2026). The owner
  is in Batch 2 and takes Basic Architectural Design and Building Utilities Management as electives;
  the timetable is in the feed app's syllabus map (`feed/web/public/planner/map.html`).
- Build one unit at a time, when asked. Don't build ahead.
- Voice: Kokoro `am_michael` (calm male, American), speed 0.95.
- Use the storytelling style below. The owner asked for it specifically, and refined it after
  Unit 4 (see "Storytelling style": the Unit 5 rules apply to every new video).

## Status

| Video | Style | Status |
|---|---|---|
| DRCS Unit 1: Structural layout and design | 2D | done |
| DRCS Unit 2: Retaining wall | 2D | done |
| DRCS Unit 3: Water tanks | 3D | done |
| DRCS Unit 4: Flat slab | 3D | done |
| DRCS Unit 5: Earthquake resistant design | 3D, one continuous site | done |
| PPV Unit 1: Introduction to estimation | 3D, one house plot (`ppvw.tsx`) | done |
| PPV Unit 2: Quantities of structural elements | 3D, same plot (`ppv2w.tsx`) | done |
| PPV Unit 3: Civil work specification and rate analysis | 3D, same plot: the compound wall (`ppv3w.tsx`) | done (script `drafts/PPV_Units_3_4_script.md`) |
| PPV Unit 4: Construction economics | 3D, same plot: the roof, time line, contractor's yard, access road (`ppv4w.tsx`) | done (7:43, a little under the 8-minute target) |
| PPV Unit 5: Valuation | 3D, same plot, year 20: sale, valuer's walk-round, letting (`ppv5w.tsx`) | done (9:24; script `drafts/PPV_Unit5_script.md`) |
| PPV Unit 5: Valuation (short) | 3D, same plot in daylight, no panels, YouTube-shorts style (`ppv5sw.tsx`, `ppv5s.tsx`) | done (3:56; script `drafts/PPV_Unit5_short_script.md`; voice speed 1.05) |
| PPV Unit 4 short A: The roof | short style, daylight plot: leaking roof, coating vs membrane, time line over the street (`ppv4s.tsx`) | done (2:15; script `drafts/PPV_Unit4_shorts_script.md`) |
| PPV Unit 4 short B: The mixer | short style, split screen: you buy (left) and you hire (right), five years lived three times (`ppv4sb.tsx`) | done (2:24, voice 1.10; script `drafts/PPV_Unit4_shorts_script.md`) |
| PPV Unit 4 short C: The crossing | short style, canal crossing; split screen: no crossing vs culvert, then culvert vs bridge (`ppv4sc.tsx`) | done (2:00, voice 1.10; script `drafts/PPV_Unit4_shorts_script.md`) |

Finished videos are in `videos/`.

## Short style (owner's request after PPV Unit 5, from the three shorts they sent)

The owner asked for Unit 5 again "like a try and then it fails, understand what fails, then try
again with a different strategy… short and good, easy to understand without too much UI… just so
real". The short version (`PPV-U5S`) works this way; ask the owner which style to use for the next
unit until they say this one is the default.

- **No UI at all.** No ledger, panels, tags, title card, recap card or "Next" chip. Only small
  floating amounts (₹14 lakh) and a few plain words next to things.
- **Second person.** "Imagine you've owned this house…", "So you…". One unbroken chain: each
  mistake leads straight into the next topic.
- **Real, sunlit world.** `DayWorld`: sky gradient, sun (can swing for time-lapse), grass, people
  who walk. Ideas are shown as objects: money is a pile of note bundles that grows and shrinks.
- **Captions:** 2–4 words at a time, big, white with a dark outline, centred; each new term in
  yellow once, right after you've seen why it exists (`TERMS` in `ppv5sw.tsx`).
- **About 4 minutes** (≈ 600 words), voice speed 1.05. Ends on one quiz question, a pause, the answer.
- **Owner's feedback on the Unit 5 short:** "a little cluttered", and it felt like every topic was
  jammed in because it had to be. So: **don't force every topic into one video.** Group the
  unit's topics into stories that flow; a topic that doesn't fit gets its own short (or joins
  another group it fits). The set of shorts must still cover the whole syllabus line. Keep each
  short to one story, 4–6 beats, about 1½–2½ minutes, one picture per beat, and at most one
  floating amount on screen at a time. You have creative freedom over the grouping.
  First used for PPV Unit 4 (`drafts/PPV_Unit4_shorts_script.md`: roof, mixer and crossing shorts).
- **Owner's feedback on the Unit 4 roof short (A):** make it faster and talk a little more (voice
  1.10, short gaps: `GAPS=0.35,0.2,0.6` for `gen.py`); "sometimes I lose track", so keep one picture
  the whole way and say who's winning at the end of every beat; name a term right after its
  demonstration, not later; and show money so it can be followed: A's "pile flies to the bank and
  grows" lost them. Money stays in front of you (piles standing on the year they're paid; a pile
  in a glass case marked 8% that visibly grows as it walks along the years).
- **Owner's feedback on the first mixer short:** still hard to follow from 0:15. What works: let them
  *live* it. Split screen, one window per choice, a YEAR counter, the work being done and the money
  going in and out each year, then replay the same years with the next factor. Rebuilt that way.

## Storytelling style (from Unit 5 on)

The owner's feedback after Unit 4. Their favourite part so far was Unit 3's tank classification:
one object stays put, things get added and removed, it fails, and the next change comes only
from that failure. Every new video works that way:

- **One environment for the whole video.** Same plot, same structure, same camera world from
  the first scene to the recap. Scenes only crossfade (`fadeOnly` on `Explainer`), and the
  camera and the building's state match at each scene boundary. Never cut to a new setting,
  but don't drop a syllabus topic to make it fit.
- **No "version 1 / 2 / 3", no "problem → solution" framing.** It should feel raw: we're just
  building and using the thing; when something breaks, we work out a fix from what broke.
  Narration says things like "Year two…", "First try:…", "That cracked. So…".
- **Every new idea is paid for.** Before introducing something, show what it cost when it was
  missing: a repair bill, families moved out for weeks, a condemned floor. Real, short- or
  long-term, not over-dramatic. Unit 5 keeps a SITE DIARY panel with years, ₹ costs and a
  running REPAIR BILLS total.
- **Accurate 3D, nothing pointless.** No parts that make no structural sense (e.g. a column
  capital sticking out into nothing). Shapes should be right enough that they don't confuse.

## Explaining: intent over numbers (owner's feedback after Unit 5)

Unit 5's base-shear stretch (2:35–4:53) lost the owner: about twelve numbers and two formulas
read aloud in two minutes, and no reason given for 1.5 / 1.2 / 1.0, 0.075, 0.55 s or 2.5. The
end of Unit 5 (irregularities, recap) worked: quick, common sense, to the point. So:

- **This is an explainer, not a calculation video.** No worked sums in the narration.
- **Intent before number.** Explain a number so well that the number itself stops mattering:
  why it exists and where it came from. Example: importance factor 1.5 = "a hospital must keep
  working the night of the earthquake, so design it as if the quake were half as strong
  again; 1 is an ordinary building". If a number's reason can't be said simply, leave it out
  of the narration and put it on the recap card.
- **Formulas: show the idea, don't read symbols.** At most one per topic, built from the
  picture (e.g. "weight goes with diameter squared: double the bar, four times the weight";
  162 is just steel's density and π packed together). Exact formulas and thresholds go on the
  MCQ recap card.
- **Get to the point fast.** Each scene's point within its first two sentences; one idea per
  sentence; common sense first (the obvious try → what it costs → the rule follows).
- **Feynman test.** After one watch, could a classmate explain the topic back in a sentence?
- **Target 8–10 minutes a unit.** Unit 5 ran 15 and dragged where it got into numbers.
- **Self-rate the script before building anything.** Score each scene 1–100 for how easy and
  how good the explanation is; rewrite and re-score until every scene is at least 95. Show the
  owner the script and the scores before animating.

(The "derive formulas slowly, by trial and error" rule from Unit 5 still holds for the idea
behind a formula, but stop at the idea: no symbol-by-symbol derivations.)

Units 1–4 used the older style below and were left as they are, at the owner's request.

### Older style (Units 1–4)

Teach the way an engineer would discover it. Build the obvious version first, show it fail,
then upgrade step by step. Narration says "Version one… / Upgrade…". On screen:

- an UPGRADE LOG panel (`Log`) whose rows build up: version (blue), failure (red ✗), upgrade (green ↑)
- big ✗ / ↑ stamps (`Stamp`) at the moment something fails or gets fixed, with a short camera shake on failures
- labels pinned to 3D points (`Tag` + `projector`), formula cards on the side
- a recap scene with the MCQ numbers, and a "Next →" chip

Example (Unit 2): a plain cantilever wall → water builds up behind it → add drainage → it slides
→ add a shear key → and so on.

## Layout

```
CLAUDE.md, README.md
syllabus/          the two syllabus PDFs (the only source of topics)
videos/            finished, loudness-normalised MP4s
explainer/         Remotion project
  src/Root.tsx     registers the DRCS-U1 … DRCS-U5 and PPV-U1 … PPV-U5 compositions
  src/Video.tsx    Explainer: chains scenes with 16-frame transitions (`fadeOnly` = plain crossfades)
  src/kit.tsx      palette C, fonts, useS() timing hook, SVG helpers, Stage (header, captions, audio)
  src/u1.tsx u2.tsx           Units 1–2 (2D SVG)
  src/k3.tsx                  3D kit: World, camera rig, projector, Box/BoxB/Rod/Arrow3/Rev/Hoop/Drops,
                              overlays Ov/Tag/Log/Stamp/Title/Method
  src/u3.tsx u3b.tsx          Unit 3 (water tanks)
  src/u4.tsx u4b.tsx          Unit 4 (flat slab): Floor, DPanel, ArcArrow, SecPoly section faces
  src/u5w.tsx                 Unit 5 shared world: the G+3 frame (Building), Site, quake() motion,
                              Diary (site diary + repair bills), Virtues chips, Note (working-it-out card)
  src/u5a.tsx u5b.tsx         Unit 5 scenes 1–5 and 6–10 (earthquake resistant design)
  src/ppvw.tsx                PPV shared world: the house (House/Layer, wall openings), street,
                              neighbour, hostel, shed, bank, SITE LEDGER, Ask, MixUp, Sheet, Say cards
  src/ppv1a.tsx ppv1b.tsx     PPV Unit 1 scenes 1–4 and 5–8 (introduction to estimation)
  src/ppv2w.tsx               PPV Unit 2 additions: porch frame, cut-away footing, dog-leg stair, lintels,
                              hill + access road (cut/fill), canal and banks, culvert, mixer truck, LEDGER2
  src/ppv2a.tsx ppv2b.tsx     PPV Unit 2 scenes 1–5 and 6–9 (quantities of structural elements)
  src/ppv3w.tsx               PPV Unit 3 additions: compound wall (Wall: stack vs English bond, damp,
                              crumbling, cracked panel), brick yard, bench, site office, head office
  src/ppv3a.tsx ppv3b.tsx     PPV Unit 3 scenes 1–5 and 6–10 (specification and rate analysis)
  src/ppv4w.tsx               PPV Unit 4 additions: roof finishes (coating/membrane), leak, the 3D time
                              line (Rail, Flow arrows, Stack of notes), contractor's yard and mixers,
                              tractor, bus, farmland, council board, dust, ghost bridge, LEDGER4
  src/ppv4a.tsx ppv4b.tsx     PPV Unit 4 scenes 1–5 and 6–10 (construction economics)
  src/ppv5w.tsx               PPV Unit 5 additions: Bg5 (year-20 world: neighbour, hostel, factory behind the
                              canal), FOR SALE / TO LET board, valuer, neighbour's worn path, shop plot, LEDGER5
  src/ppv5a.tsx ppv5b.tsx     PPV Unit 5 scenes 1–6 and 7–12 (valuation)
  src/ppv5sw.tsx              PPV Unit 5 short: daylight world (DayWorld, Street, Home), walking people (Man, Actor),
                              note piles (Notes, Fly, Stream), props, plain captions, ShortExplainer (no panels)
  src/ppv5s.tsx               PPV Unit 5 short: the 12 beats (composition PPV-U5S, `npm run render:ppv5s`)
  src/ppv4s.tsx               PPV Unit 4 short A (the roof): rain streaks, leak, 3D time line (Rail, Down arrows,
                              coats sliding to year 0), annual-worth arrows (composition PPV-U4A, `npm run render:ppv4a`)
  src/ppv4sb.tsx              PPV Unit 4 short B (the mixer): split screen (Half crops the middle 960 px of a full canvas),
                              year-by-year money model (state/bals), bank case, jobs, TAX/HIRE boards (PPV-U4B, `npm run render:ppv4b`)
  src/ppv4sc.tsx              PPV Unit 4 short C (the crossing): canal, track, fields, market, culvert/bridge with ramps, traffic
                              (tractor, bus, truck), rain, dust, benefit/disbenefit/cost note piles, split screen (PPV-U4C, `npm run render:ppv4c`)
  src/timing/*.json           per-scene timing written by tts/gen.py
  public/audio/<video>/*.wav  narration, one file per scene
tts/script.py      all narration text (VIDEOS dict) and pronunciation fixes (SAY)
tts/gen.py         makes the WAVs and the timing JSON
models/            Kokoro model files (downloaded, see README)
tools/             pick_frames.py, contact_sheet.py, normalize_audio.sh
```

## Making a new unit

1. Write the narration in `tts/script.py`: video id → scenes → sentences. A sentence can be
   `[display text, spoken text]` when symbols need to be read out (formulas, Greek letters).
   Add pronunciation fixes to `SAY` (text) or `PH_FIX` in `gen.py` (phonemes).
2. Generate voice and timing: `cd tts && venv/bin/python gen.py drcs_u5`. This writes
   `explainer/public/audio/drcs_u5/*.wav` and `explainer/src/timing/drcs_u5.json`
   (per scene: `dur`, `beats` = frame each sentence starts, `ends`, `caps`).
3. Write one React component per scene and register them in `Root.tsx` (a `SceneDef` map,
   an `Explainer` wrapper, a `<Composition>`). 3D scenes use `html: true`. Sync animation to the
   narration with `useS()`: `at(i, frac)` is a frame inside sentence i; `pi(i, frac, dur)` is
   0→1 progress from there; `win` and `win3` give fade-in/fade-out windows.
4. Check frames before a full render. From the repo root:
   `python3 tools/pick_frames.py drcs_u4 "why:3@0.7,4@0.5;ddm:0@0.6"` prints frame numbers
   and writes `names_drcs_u4.txt`. Render those frames from `explainer/` with
   `npx remotion render DRCS-U4 ../stills/u4 --sequence --frames=<list> --image-format=jpeg --concurrency=1`,
   then `python3 tools/contact_sheet.py stills/u4 names_drcs_u4.txt stills/u4s 6` and look at the sheets.
5. Render (`npm run render:u4` in `explainer/`) and normalise loudness:
   `tools/normalize_audio.sh explainer/out/DRCS_Unit4.mp4 videos/DRCS_Unit4_Flat_Slab.mp4`
   (two-pass loudnorm to −16 LUFS, then a −2 dBFS peak limiter, AAC 192k).

## Gotchas

- Animate only from `useCurrentFrame()` (through `useS`). Never use `useFrame` from react-three-fiber.
- Instanced meshes: set their matrices in `useLayoutEffect`.
- Materials are keyed on transparent vs opaque (`key={o < 0.999 ? "t" : "o"}`). Three.js ignores
  a later transparency switch otherwise, and fades snap instead of fading.
- Geometry rebuilt every frame (bending panels, columns) must be disposed in a `useEffect` cleanup.
- Render check stills with `--concurrency=1`: out-of-order frames across several tabs can show
  stale overlays. Full renders are fine.
- Loudness: loudnorm's second pass falls back to dynamic mode when the voice is quiet, and its gain
  can overshoot right after a long pause (PPV Unit 4's quiz pause hit +3.4 dBTP). The limiter after
  it in `normalize_audio.sh` catches this; check the printed true peak is below −1 dBTP.
- GPU flag: on a Mac use `--gl=angle` (already in the npm scripts). In a Linux or cloud container
  without a GPU, use `--gl=swangle` (works, but slow: about 3 fps).

## Facts to double-check against the owner's notes

The code PDFs couldn't be downloaded when these were made, so these came from memory:

- IS 3370 permissible steel stress for water tanks: 130 N/mm² (2009 code) vs 150 in older
  texts, both against 230 in normal buildings (Unit 3).
- IS 456 end-span moment coefficients with αc on the Unit 4 direct-design-method card.
- Unit 5 uses IS 1893 (Part 1):2016, the code in force. (A 2025 revision with a new Zone VI
  was issued and then withdrawn in March 2026.) Worth checking against the owner's notes:
  - IS 13920 hook extension: 135° hooks with 6d but not less than 65 mm.
  - IS 13920 beam hoop spacing near the support: d/4, 6φ (some texts say 8φ) and 100 mm.
  - IS 1893 mass irregularity at 150% of the adjacent floor; vertical geometry at 125%.
  - Soft storey wording: lateral stiffness less than that of the storey above (the 2016 code);
    older texts quote 70% of the storey above or 80% of the average of three above.
- PPV Unit 1 (IS 1200 measurement rules), worth checking against the owner's notes:
  - Plaster: no deduction for openings up to 0.5 m²; for 0.5–3 m² deduct one face only;
    above 3 m² deduct both faces (and add jambs, soffits and sills).
  - Brickwork and concrete: no deduction for openings up to 0.1 m².
  - Contingencies 3–5% of the estimate; work-charged establishment 1.5–2%.
- PPV Unit 2 recap card (standard textbook values; check against the owner's notes):
  - Bend deductions 45° → 1d, 90° → 2d, 135° → 3d; 180° hook ≈ 9d; crank adds 0.42 × its height.
  - Steel weight d²/162 kg/m; lintel bearing about 150 mm each end.
  - Average end area (A₁ + A₂)/2 × L; prismoidal L/6 (A₁ + 4Aₘ + A₂); frustum h/3 (A₁ + A₂ + √(A₁A₂)).
- PPV Unit 3 recap card (standard textbook values; check against the owner's notes):
  - Good brick: rings when struck, no nail mark, absorbs at most 20% of its weight in 24 h.
  - Brickwork: soak bricks, joints about 10 mm, staggered; cure at least 7 days.
  - About 500 bricks per m³ (20 × 10 × 10 cm with the joint).
  - Wet mortar about 0.25–0.30 m³ per m³ of brickwork; dry volume = 1.27–1.33 × wet.
  - 1 bag of cement = 50 kg ≈ 0.035 m³; overheads and profit about 15%; water charges about 1–1.5%.
- PPV Unit 4 (formulas are standard; the money figures are made-up teaching examples):
  - Example rates: bank interest 8%, inflation 6%, income tax 30%.
  - After-tax: tax = rate × (income − depreciation − interest).
  - Inflation: (1 + i) = (1 + i′)(1 + f), so the real rate i′ ≈ i − f.
  - Benefit cost ratio = PW(benefits − disbenefits) / PW(costs); this is the "modified" form some
    texts write as (B − D − O&M)/C. Accept at B/C ≥ 1; between two plans, use ΔB/ΔC ≥ 1.
- PPV Unit 5 (made-up teaching figures, consistent with Unit 4's 8% interest and 6% price rise):
  - Easement by prescription after 20 years of open, uninterrupted use (Indian Easements Act, 1882).
  - Standard rent = fair return on land and building + outgoings; the exact rule differs between
    states' Rent Acts.
  - Recap card: straight line D = (C − S)/n; constant % p = 1 − (S/C)^(1/n); sinking fund instalment
    S·i/[(1 + i)ⁿ − 1]; YP = 1/i, or 1/(i + sinking fund factor) for a limited life; 99-year long lease.
  - The draft said the membrane is "about a lakh" by year 23; at 6% a year ₹65,000 grows to about
    ₹1.56 lakh, so the narration says "about one and a half lakh" and the sinking fund "under six
    thousand" (≈ ₹5,700 a year at 8% for 15 years).
