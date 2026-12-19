# UMS e-notes

`ums_enotes.py` logs in to Darshan UMS and downloads the faculty's e-notes and presentations for DRCS, PPV,
BAD (Basic Architectural Design), BUM (Building Utilities Management) and ES (Entrepreneurship) into
`feed/data/ums/<DRCS|PPV|BAD|BUM|ES>/<Unit N|General>/`. The syllabus map lists them under each unit
(the server gives the list at `/api/ums-notes` and the files at `/ums/...`; see `server/ums.mjs`).

- Subjects: `config.json`. `match` is the course code or name; after login the script goes dashboard → LMS pages and finds
  each subject's content list itself (`find_subject_pages`), then remembers it in `data/ums/subject_pages.json`. It looks
  again while one is missing or when a remembered page stops opening. `url` is only a fallback. GPSC Civil is ignored
  (`ignore_subjects`). To add a subject: one entry with `key`, `name`, `dir`, `match`, and an `<article data-subject="key">` in map.html.
- Login ID: `config.json`. The password is only in the macOS Keychain
  (service `darshanums`, account = login ID). Never put it in a file.
- E-notes always; a presentation only when no e-note covers the same unit or topic; IS codes skipped.
- Already-downloaded files are skipped (`data/ums/notes.json`); a re-upload with a new date replaces the old copy.
- Title, unit, upload date, faculty name and any description in the row are kept. A subject with nothing posted is
  recorded as checked; an empty or missing page never deletes what was downloaded before.
- Log: `data/ums/ums.log` (it also names what was not taken, such as assignments).

```bash
security add-generic-password -s darshanums -a "$(python3 -c 'import json;print(json.load(open("config.json"))["login_id"])')" -w
.venv/bin/python ums_enotes.py          # download what's new
.venv/bin/python ums_enotes.py --list   # list only
.venv/bin/python ums_enotes.py --show   # watch the browser (for debugging)
```

The venv is Python 3.12 with `playwright` and `beautifulsoup4`; it drives the installed Google Chrome.

## Automatic runs

The Syllabus Shorts server runs it itself (`server/ums.mjs`), so there is no separate launchd job or
extra permission: 3 minutes after the server starts, then an hourly look that logs in only when the last
run is 12 hours old (`data/ums/last_run.json`). While no password is in the Keychain it just checks again
next hour, without contacting UMS. To run it now, use the command above.

## Unit mind maps (planner/unitmap.html)

After each check, `enote_mindmap.py` turns the e-note PDFs into `data/ums/mindmap/`: every slide as a
1920 px WebP (20–90 KB) plus a thumbnail, the slide text with positions (PDF text + Apple Vision OCR of
pictures, for search and highlighting), and the trees in `mindmap.json`. Only new or changed PDFs are read.

- Outlines: `outlines/drcs.json` (hand-made from the slides: titles, slide ranges, theory / sum, and the
  syllabus topic each part is scored by). A deck that isn't there gets an outline from its slide titles
  and divider slides, matched to syllabus topics by words. It's usable but rough, so add a hand outline
  when the faculty posts a new deck.
- Score 0–100 per node (in the page): quiz and flashcard results weigh most; shorts and explainers watched
  count up to 45; a lecture taught adds 8; your own mark (Don't know 10 / Shaky 50 / Know it 90) counts 60%;
  slides you've opened add up to 10. Parents average their parts. Marks and "read" slides are in
  localStorage `sem6-enote-marks`, synced with the Mac like the planner's marks.
- PowerPoint decks (.pptx/.ppt) work too: `pptx_pdf.py` turns them into a PDF with Quick Look (`qlmanage`) and the
  scraper's headless Chrome (no LibreOffice, no extra macOS permission), kept in `data/ums/mindmap/pdf/`.
  One slide at a time, because Quick Look mixes up shapes between slides of a whole deck; turned and mirrored pictures are
  put right; photos are brought down to 1920 px. Real decks went from 8–43 MB to 3–12 MB. It also mends what Quick Look gets wrong:
  table headers with their own colours, list numbers pushed off the slide, SmartArt (PowerPoint's saved drawing is used), and
  text wider than its box. Not perfect: Roboto becomes Arial Narrow and animation steps all show at once.
  After changing how slides look, bump `CONVERT_V` in `enote_mindmap.py` so decks are converted again. The phone gets the PDF, not the PowerPoint.
- The automatic outline of a deck uses the PowerPoint's own slide titles and section-header slides (`pptx_pdf.titles`).
- BAD, BUM and ES have no topic list in the feed, so their mind maps have units named as on UMS, no syllabus scores, and a
  "General" tab for files under no unit.
- Slide viewer: pinch or double-tap to zoom (to 6×), drag to move, swipe to change slide at normal size.
- "🖼 Slides" mode (on by default, remembered per device): every topic box shows its own slides as a stitched grid
  of thumbnails; tap one to open it. A folded branch shows its first few and a "+N" tile that opens it.
- PPV: `outlines/ppv.json` has only the theory / sum tags so far. Until UMS posts PPV notes, the map's PPV section shows
  the old GTU 2170610 material plus mind-map links for the 5 syllabus units. Once any PPV item is on UMS it switches by
  itself to the 2301CV602 PDF's units, books and outcomes (`data-until-ums` / `data-with-ums` in map.html).
- The syllabus map links each DRCS unit to `unitmap.html?s=drcs&u=N`. The phone app bundles the planner
  pages, so after changing them rebuild the APK (README: Phone app).

- Topic explainers: nodes with `"x": key` in the outline get a ▶ badge that plays a narrated
  animated explainer (see `../explain/README.md`). DRCS Unit 4 and PPV Unit 4 have them.

## Syllabus PDF, assignments and lab manuals (18 Dec 2026)

- Each subject's syllabus PDF is under its **Introduction** section, "Syllabus" button. `get_syllabus` saves it as
  `data/ums/<SUBJECT>/Info/Syllabus.pdf` (looked at again every 14 days) and `subject_info.py` reads credits, hours, marks,
  units and topics from it.
- Assignments go to `<SUBJECT>/Assignments/`, lab manuals to `<SUBJECT>/Lab/`. They are listed, but get no mind map.
- `skip_titles` in config.json also skips the ES "Syllabus Orientation" deck.
- UMS is down every night 23:55-00:30: nothing is checked 23:45-00:40. A failed check is tried again after 2 hours; a
  wrong password (exit code 3) only after 12.
