---
name: syllabus-explainer
description: Make a narrated motion-graphic explainer video for one unit of the owner's B.Tech Civil syllabus (DRCS 2301CV601 or PPV 2301CV602), from script to finished MP4. Use whenever the owner asks for a new unit video, a script for one, or changes to how these videos are made.
---

# Syllabus explainer videos

These videos are for a B.Tech Civil semester 6 student revising for MCQs. Each video is one
syllabus unit. It is an **explainer, not a calculation video**: by the end, the viewer should
understand why every rule exists, and the numbers should feel obvious.

Read these before starting:
- `references/style.md`: how to explain and how to tell the story (with good and bad examples).
- `references/script-rubric.md`: how to score a script; every scene must reach 95.
- `references/pipeline.md`: voice, Remotion, check frames, render, loudness, delivery.

## Ground rules (from the owner, never break them)

1. **Topics come only from the two PDFs in `syllabus/`.** Read the unit's line in the PDF first
   and cover every topic it lists. Nothing outside it. No Internet of Things until the owner
   confirms that syllabus.
2. **One unit at a time, only when asked.** Don't build ahead, and don't remake finished
   videos unless asked.
3. **Script first, then stop.** Show the owner the script with its scores, and animate only
   after they say go. A wrong script costs hours of rendering.
4. **Voice:** Kokoro `am_michael`, speed 0.95. Calm. (Short-style videos use 1.05, the owner's choice.)

## Which style?

The owner sent three YouTube shorts after PPV Unit 5 and asked for "a try, it fails, understand
what failed, try a different strategy… short and good, without too much UI… just so real". PPV
Unit 5 was remade that way (`PPV-U5S`, 3:56). Until the owner says which is the default, ask
before writing a new script: **short** (see "Short style" in CLAUDE.md: no panels, second person,
sunlit world, 2–4-word captions, ~4 min, voice 1.05, one quiz question) or **long** (the rest of
this file: 8–10 min with a money panel and recap card). In the short style, "What every video
has" below does not apply; the rubric, the one-world rule and intent-over-numbers still do.
In the short style, a unit becomes **several shorts**, each one a story whose topics follow from
each other (owner's feedback: the one-video Unit 5 short felt cluttered and forced). Group the
topics freely; together the shorts must cover the syllabus line.

## Workflow

1. **Read the syllabus line** for the unit. List its topics; this is the coverage checklist.
2. **Pick one environment** for the whole video: one plot, one structure, one street. Every
   topic has to happen there (see `style.md`, "One world").
3. **Find the costly mistakes.** For each topic, ask what goes wrong, and what it costs, if
   you don't know it. That mistake opens the topic.
4. **Write the script** in `drafts/<SUBJECT>_Unit<N>_script.md`. Each scene has:
   - a short "on screen" line;
   - the narration;
   - a one-sentence takeaway (the Feynman test).
   Exact numbers go only on the recap card.
5. **Score every scene** with `script-rubric.md`. Rewrite and re-score until each is ≥ 95. Put
   the score table at the top of the draft, including first-draft scores and what changed.
6. **Send the draft to the owner** and wait for their go-ahead.
7. **Build it:**
   - narration into `tts/script.py`, then voice and timing;
   - scenes in `explainer/src/`;
   - check frames, render, normalise.
   See `pipeline.md`.
8. **Deliver:**
   - the MP4 into `videos/` and to the owner;
   - add a chapters file (`videos/<name>_chapters.txt`, one `m:ss Title` line per scene);
   - update CLAUDE.md's status table and its list of facts to double-check.

## What every video has

- **A cold open** of 10–15 s: the costly mistake happens before the title appears.
- **One environment** from start to finish, with scenes crossfading (`fadeOnly`).
- **A running money panel** (site diary or cost sheet): every failure adds a row with its cost.
- **Pause and guess**, two or three times per video: before a fix is revealed, ask "What would
  you do?", then hold `[pause 2.5]` with the question on screen.
- **"Don't mix these up" cards** for terms the exam likes to swap (e.g. prime cost vs
  provisional sum, soft storey vs weak storey). Show both side by side, with one sentence each.
- **One everyday analogy** for each hard idea (e.g. bar weight goes with diameter squared,
  like pizza: a double-size pizza is four times the pizza).
- **A recap card** with the exact MCQ numbers. This is the only place numbers pile up.
- **A light quiz, not a focus:** two or three quick questions inside the recap, each with
  `[pause 2]` and a one-line answer. Keep the whole quiz under about 30 seconds; the
  explaining matters more.
- **A "Next →" chip** naming the next unit.
- **Length 8–10 min.** If a script runs over about 1,400 words, cut detail, not ideas.

## Colour meanings (same in every video)

| Colour | Meaning |
|---|---|
| red (`C.load`) | failure, cost, wrong try |
| green (`C.good`) | the fix, what works |
| yellow (`C.accent`) | the key idea, the takeaway |
| blue (`C.blue`) | neutral information, dimensions |

## Before calling a video done

- Every syllabus topic is in it (tick the checklist).
- Every scene's score is ≥ 95, and the owner approved the script.
- The check frames have been looked at: no label behind a panel, no text over the title, no
  leftover labels, nothing structurally pointless in 3D.
- Anything taken from memory rather than the code book is listed in CLAUDE.md under "Facts to
  double-check", and mentioned to the owner.
