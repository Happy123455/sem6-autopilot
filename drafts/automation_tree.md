# The "do nothing" semester: build tree

Status: ✅ exists · 🟡 partly there · ⬜ to build. Build one leaf at a time.

```
SEM 6 AUTOPILOT
│
├── 0. FOUNDATION (shared by everything)
│   ├── 0.1 ✅ Syllabus map (DRCS, PPV, BAD, BUM, ES): feed/web/public/planner/map.html
│   ├── 0.2 ⬜ My profile: roll no, batch, division (stored locally only)
│   ├── 0.3 ⬜ Subject switch: which subject the autopilot handles (start with ONE)
│   └── 0.4 🟡 Phone link: feed app on Android + adb reverse ✅ → push notifications ⬜
│
├── 1. ASSIGNMENT INTAKE  (the "they add assignment" moment)
│   ├── 1.1 ⬜ Source watcher: where do assignments appear? (Classroom / WhatsApp / portal / photo of board)
│   ├── 1.2 ⬜ Parser: question list, subject, unit, due date
│   └── 1.3 ⬜ Classifier: each question → theory / numerical / roll-no based / needs diagram
│
├── 2. ANSWER ENGINE
│   ├── 2.1 ⬜ Theory answers: from syllabus + lecture-hub notes, exam-length, point-wise
│   ├── 2.2 ⬜ Numericals: step-by-step solution, calculation checked by code (not by the model)
│   ├── 2.3 ⬜ Roll-number questions: put my roll-no digits into the given values, re-solve
│   ├── 2.4 ⬜ Diagrams: clean labelled vector drawing per question
│   └── 2.5 ⬜ Checker: units, IS-code values, answers match between steps
│
├── 3. PACKAGING
│   ├── 3.1 ⬜ Assignment PDF: questions + answers in the order asked
│   ├── 3.2 ⬜ Dot-to-dot diagrams: drawing → numbered dots only, labels as light text
│   ├── 3.3 ⬜ "Learn it" link: each question → the matching video / short / infographic
│   └── 3.4 ⬜ Notification: "PPV Assignment 3 ready" → opens it
│
├── 4. PRINTING
│   ├── 4.1 ⬜ Printer set up once (Wi-Fi/IPP; Android print service)
│   ├── 4.2 ⬜ Tap notification → printer app with saved settings (A4, sides, copies)
│   └── 4.3 ⬜ One tap prints the PDF, dot-diagram pages included
│
├── 5. LEARNING (YouTube clone = feed app, "Syllabus Shorts")
│   ├── 5.1 ✅ Unit explainer videos (videos/, explainer/)
│   ├── 5.2 ✅ Shorts feed ranked by my taste (feed/data/taste.json)
│   ├── 5.3 ✅ Lecture hub → NotebookLM infographics (localhost:5055)
│   └── 5.4 ⬜ Assignment-driven queue: topics in the new assignment float to the top of the feed
│
└── 6. INTERACTIVE SIMULATIONS
    ├── 6.1 ⬜ Picker: which topics deserve a simulation (e.g. retaining wall sliding, punching shear)
    ├── 6.2 ⬜ Prompt writer: "as a student I want to see/drag/change…" (no code; my model builds it)
    └── 6.3 ⬜ Opens inside the feed app next to the topic's videos
```

## Suggested order

1. 0.2 + 0.3 (profile, one subject) — tiny, unblocks everything
2. 1.1 (decide the source) → 1.2 → 1.3
3. 2.1 → 2.2 → 2.3 → 2.5 → 2.4
4. 3.1 → 3.4 (first end-to-end: assignment appears → notification → PDF)
5. 4.x printing
6. 3.2 dot diagrams, 3.3 + 5.4 learn links
7. 6.x simulations

## Open questions (only you can answer)

- Where do assignments arrive? (Google Classroom, WhatsApp group, college portal, written on the board)
- Which subject first?
- Printer: model, and is it on Wi-Fi?
