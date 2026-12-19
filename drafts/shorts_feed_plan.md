# Syllabus Shorts: a personal study feed (plan)

**Status:** M0–M4 are built and tested (`feed/`, see the README). M5 is still a plan.
M2 as built: 224 draft questions in `feed/data/quiz/*.json` (first option is the right one; the app
shuffles). You keep or drop each one on the app's question-check screen; only kept ones appear.
M3 as built (`feed/web/src/recommend.ts`): the feed decides one card at a time, as section 4 says,
with one addition: the next clip of the video you're on comes first ("Next in the story"), so a unit
plays in its story order and the half-watched or skipped topics come back after it. A new unit is
announced when several units are in the feed, and the short's clips come after a unit is all seen.
M4 as built (`feed/server/youtube.mjs`, `feed/web/src/Curate.tsx`, `feed/web/src/youtube.ts`): searches run
on the Mac's server, not a separate script; one search per topic from `feed/data/yt_queries.json`; up to
12 candidates kept per search; approved shorts are kept apart from your own clips, so they never count
towards seen %, and appear after a unit is all seen as "Another take: …" (or as a topic's only clip if
you have none for it). No split second yet. A "Remove it from the feed" link sits under each one.
Quality (added after the first test): two searches per topic (relevance, and "3D animation" by view
count); hard filters (≥ 1,000 views, ≥ 10 s, names the topic, not finance or school-board, English /
Hindi / Gujarati); score = relevance + log(views) + like rate + views per day + 3D / animation + tech +
HD + captions + your channel history. Every stored short is re-scored at the weekly refresh.
YouTube-style app (owner's request after M4): Home / Shorts / Review / You tabs (`App.tsx`, `Home.tsx`,
`Watch.tsx`, `Review.tsx`, `catalog.ts`); YouTube's search filters on Home; a watch page with chapters, a
chapter-split seek bar, Up next and Autoplay; the Shorts feed builds two cards ahead, loads near
thumbnails at once and scrolls on by itself; approving is one tap on the Review tab.
Automatic (owner's request after the YouTube-style app): three searches per topic (the third aims at the
style of the owner's three reference shorts: English, 3D-animated "how engineers built X" stories), up to
20 kept per topic, English ranked first (Hindi kept). An AI check (`feed/server/ai.mjs`, Gemini, from the
YouTube link; rotates Flash models when one is busy) files each short under the topic it really teaches,
rates clarity 1–10, style and language, and approves clear matches and rejects clear misses by itself; only
unclear ones wait on the Review tab. Videos autoplay muted; the first tap turns the sound on.

## The idea in one paragraph

A vertical, swipeable feed like YouTube Shorts that only ever shows DRCS (2301CV601) and PPV
(2301CV602), filtered by subject and unit. It shows your own explainer videos, cut into one clip
per topic, plus third-party shorts that you have approved. It records which clips you watched,
how much of each, and which seconds. From that, plus a few one-tap quiz cards, it keeps a map of
every syllabus topic: *not started → partly seen → seen → recalled → solid*. Then it picks the
next card from that map instead of from an algorithm you can't control.

---

## 1. Content sources

### 1a. Your own videos (no API key needed)

- `explainer/src/timing/<video>.json` has every scene's length in frames. A scene starts at
  **Σ (dur − 16)** over the scenes before it, because each transition overlaps by 16 frames. I
  checked this against the chapters files and it matches exactly. For example, PPV U5 "Sinking
  fund" starts at 1:58 in both.
- Each scene becomes **one feed clip**. It's the same MP4, played from its start second to its end
  second, so nothing is re-rendered or cut. Most scenes are 40–90 s, which is short length. DRCS
  U5's long scenes (up to 2 min) can be split at a sentence boundary, using `beats`.
- Every scene also has sentence-level `beats`. So when one scene covers two syllabus topics (PPV U5
  `wear` = depreciation + obsolescence), the split can be made at the exact sentence. **That way
  every second of your own videos is tagged to one topic.** The intro is tagged to the unit as a
  whole. The recap is tagged to every topic in the unit and is shown as a review card.
- The tags live in one hand-written file, `feed/data/topics.json`. It holds the syllabus topic
  list (Appendix A has the draft), plus a short table of scene id → topic, with a sentence index
  where a scene is split. A small script turns that and the timing JSON into clip start and end
  seconds.

**Two things to know:**
- Only the two PPV Unit 5 MP4s are on this Mac right now. The other nine videos (DRCS 1–5, PPV
  1–4) weren't carried over from the cloud and need re-rendering with the existing
  `npm run render:*` scripts, on your Mac's GPU, in the background. The feed can start with PPV
  Unit 5 while the rest render.
- All the videos are 16:9 (1920×1080). In a vertical feed they play letterboxed across the
  middle of the screen, or full-screen if you turn the phone sideways. True 9:16 versions would
  mean re-laying out every scene in Remotion. That's possible later, but it's a big job, so it
  isn't in this plan.

### 1b. Third-party YouTube Shorts (needs your API key)

- **Finding them:** a small script on the Mac calls the YouTube Data API v3 `search.list` with
  `type=video`, `videoDuration=short` (under 4 min), `videoEmbeddable=true`, and a query built
  from one syllabus topic (e.g. "sinking fund valuation civil engineering", "punching shear flat
  slab"). Then `videos.list` gets the duration, title, description, tags, channel and whether the
  video has captions.
- **API key:** you create it yourself in Google Cloud Console (YouTube Data API v3, restricted to
  that API). I'll ask you for it when we reach that step; I won't make one up. It stays in a
  local `.env` file on the Mac, is used only by the curation script, and never reaches the phone
  or the page.
- **Storage:** only the video ID, title, channel, duration, thumbnail URL and your tags. The
  videos are **never downloaded**, because YouTube's terms don't allow it. They're always played
  through YouTube's own embedded player, on the `youtube-nocookie.com` host.
- **YouTube's rule on stored data:** metadata from the API has to be refreshed or deleted within
  30 days. A weekly `videos.list` refresh does this (1 quota unit per 50 videos, so almost free).
  It also drops shorts that have since been deleted, made private, or had embedding turned off.
- **Tagging (subject → unit → topic):** each topic in `topics.json` gets a few synonyms
  ("YP", "years purchase", "years' purchase"). The script scores each candidate on its title,
  description and tags, and suggests the best topic. **Captions:** the official API only lets the
  video's owner download captions, so third-party captions can't be fetched. Tags are guessed from
  the title, description and tags only. That's an estimate, which is why you approve every short.
- **You approve:** a *Curate* screen shows each candidate's thumbnail, title, channel, suggested
  topic and length. You tap **Approve**, **Reject** or **Change topic**. For a short that covers
  two topics you can optionally set a split second. Nothing reaches the feed without your
  approval. Channels you approve often rank higher next time. Ones you reject often stop showing
  up.

---

## 2. Watch tracking

One record per clip: a small array with **one counter per second** (how many times you've seen
that second). It tells you what you watched, how much, which parts, and which parts you replayed.

| Player | How the seconds are read |
|---|---|
| Your MP4s | HTML5 `<video>`, `timeupdate` event (fires about 4× a second), plus `seeking`/`seeked` |
| YouTube shorts | IFrame Player API: `onStateChange` starts or stops a 1-second timer while the state is PLAYING, and the timer reads `getCurrentTime()` |

The rules are the same for both players:
- A second counts only while the video is **playing and the page is visible** (`visibilitychange`).
  A tab left playing in the background or a locked screen doesn't count.
- If the gap between two readings is ≤ 3 s, every second in between is marked. This covers 1.5×
  and 2× speed. A bigger jump is a seek, so nothing is marked.
- Each viewing also writes a small event (clip, from, to, time, speed). This gives a history:
  "watched sinking fund 3 days ago, twice".
- Swiping away within 3 s is saved as a **skip**, not a view.

**Where it's stored:** SQLite on the Mac (`feed/data/feed.db`), because the MP4s and the curation
script are there anyway. On the phone, events first go into an IndexedDB outbox and are sent to
the Mac every few seconds. If Wi-Fi drops, nothing is lost: the outbox sends them later.

---

## 3. The knowledge model

Watching isn't knowing, so the app keeps **two separate scores per topic** instead of one magic
number.

**Seen %:** the watched share of the seconds tagged to that topic.
- It's worked out **per clip**, and the topic takes the **best clip**. That's usually your own
  video, which is the reference.
- If seconds from *all* clips were pooled instead, approving a new short would lower your score
  for a topic you already know. That would be wrong.
- Other shorts on the same topic still show as "also seen in 2 other shorts". That's repetition,
  which helps, but it doesn't change the score.

**Recall:** one-tap quiz cards appear in the feed. Each is a question with 2–4 options. You tap,
and it shows right or wrong with a one-line reason.
- Questions are drafted by me from your scripts and recap cards (`tts/script.py`, `drafts/`),
  about 3 per topic (≈ 200 in all), each tagged to one topic.
- You check them before they go in. Facts listed under "Facts to double-check" in CLAUDE.md are
  marked for you to check against your notes.

**Status ladder** (what the progress screen shows per topic):

| Status | Rule |
|---|---|
| Not started | Seen < 10% |
| Partly seen | Seen 10–80% |
| Seen | Seen ≥ 80%, not quizzed yet (or the last answer was wrong) |
| Recalled | Last quiz answer right |
| Solid | Right again at a review ≥ 7 days later |

**Spaced repetition (Leitner boxes):**
- Each quizzed topic sits in a box with a review gap: 1 → 3 → 7 → 16 → 35 days.
- Right answer: move up one box. Wrong answer: back to box 1, and the topic's clip comes back
  into the feed.
- A topic past its review date shows as "due". That makes the map honest about forgetting.

**Unit and subject scores:** each topic counts equally within its unit. Every unit is 20% of
the paper in both syllabi, so the units count equally too. The progress screen shows, per unit:
"Seen 70% · Recalled 40% · 3 due".

---

## 4. The recommender

The order is fixed and easy to explain. Each card shows one small line saying why it's there
("New: Sinking fund", "Finish: Intze tank, 40 s left", "Review due: Easement").

Within the subject and unit you've chosen:

1. **Not-started topics**, in syllabus order. Your own clip comes first, then the
   highest-rated approved short.
2. **Partly seen topics.** For your own clip, it resumes at the first unwatched second. For a
   short, it may pick a *different* short on the same topic, for variety.
3. **Topics due for review.** A quiz card first; if you get it wrong, a clip on that topic
   follows.

Mixed in:
- **After every 3 videos, one quiz card.** It uses a due review if there is one. Otherwise it
  tests a topic you watched at least two cards ago, never the one you just watched: a short gap
  makes it a real test of recall.
- **Never the same topic twice in a row.** A skipped topic is pushed back 5 cards. It's never
  marked as known.
- **When a unit is done,** you see a "Unit complete" card, then only reviews, plus any approved
  shorts you haven't seen yet, as extra repetition.

With no unit filter, it works through the units in order: the earliest unit with work left comes
first.

---

## 5. Platform and tech stack

**Recommended:** a small local web app.
- The Mac serves it over home Wi-Fi.
- The phone opens `http://<mac-ip>:5173` in the browser and adds it to the home screen.
- The Mac has to be on and on the same Wi-Fi.

| Part | Choice | Why |
|---|---|---|
| App | Vite + React + TypeScript | Same stack as `explainer/`, nothing new to learn |
| Swipe feed | CSS scroll-snap (`scroll-snap-type: y mandatory`) | No library needed. One player is live at a time, the next one is preloaded |
| Server | Node + Express, in `feed/server/` | Serves the app, streams the MP4s (with Range requests, so seeking works), and has a small JSON API |
| Storage | SQLite (`better-sqlite3`) on the Mac, IndexedDB outbox on the phone | One file to back up. Survives browser data being cleared on the phone |
| Curation | `feed/scripts/curate.ts`, using plain `fetch` to the Data API | The API key stays on the Mac |
| Backup | Export / import everything as one JSON file | Easy to move or reset |

**Why not a "real" installable PWA right away:**
- Service workers (needed for offline use and a proper install) only run on HTTPS or
  `localhost`. They don't run on `http://192.168.x.x`.
- Getting HTTPS on a home network means installing a certificate on the phone, or hosting the app
  online.
- Hosting online would also mean hosting ~1 GB of MP4s. One neat way around that: upload your own
  videos to YouTube as **unlisted**. Then both kinds of clip use the same YouTube player, and the
  app could be a static site on free hosting, usable anywhere.
- That's a later option (M5), not where to start.

**Update (Dec 2026): the Android app.** The owner wanted the feed on the phone in college too, away
from the Mac, with the laptop and phone always in step. Built as a Capacitor wrapper (`feed/android/`)
around the same web app, offline-first: the app finds the Mac (saved address, USB `adb reverse`,
`.local`, subnet scan of `/api/ping`), keeps every API response in IndexedDB, copies the owner's own
MP4s and thumbnails to the phone, and queues every change in an outbox with its time (`at`); the Mac
keeps the newest change (`/api/kv`, `/api/qcheck`, `/api/yt/decide` ignore older ones). Same update
added Spicy shorts (games, AI, viral builds tied to a topic) and an AI-read News page from Google News.

**Folder layout** (new, next to `explainer/`):

```
feed/
  data/topics.json        syllabus topics + scene→topic map + synonyms
  data/quiz.json          quiz bank (reviewed by you)
  data/feed.db            SQLite: clips, watch seconds, events, answers, review boxes
  server/                 Express: static app, MP4 streaming, /api/*
  web/                    React app: Feed, Progress, Curate, Settings
  scripts/build_clips.ts  timing JSON + topics.json → own clips
  scripts/curate.ts       YouTube search + metadata refresh (needs .env key)
```

**Privacy:**
- Everything stays on your Mac and phone.
- The only calls to outside services are YouTube searches (syllabus terms only, nothing about you)
  and the YouTube player itself. The player is loaded from `youtube-nocookie.com`, which
  limits cookies.

---

## 6. Milestones

| # | What you get | Needs from you | Size |
|---|---|---|---|
| **M0** | `topics.json`: every syllabus phrase as a topic, each mapped to scenes in your videos. Any syllabus topic with no clip is listed as a gap | 10 min to check the topic list | ½ day |
| **M1** | Your own videos as a swipe feed on your phone: subject and unit filter chips, per-second tracking, and a progress screen showing Seen % per topic. Starts with PPV U5; the other 9 videos re-render in the background | Phone and Mac on the same Wi-Fi | 1–2 days |
| **M2** | Quiz cards + Leitner reviews + the Recalled and Solid statuses | Check the ≈ 200 questions (can be done unit by unit) | 1–2 days |
| **M3** | The full recommender with the "why this card" line, resume-where-you-left-off, and skip handling | Nothing | ½–1 day |
| **M4** | YouTube shorts: search script, Curate screen, IFrame player tracking, weekly refresh | **Your API key**, and time to approve shorts | 2 days |
| **M5** (optional) | Works away from home: HTTPS, a real PWA, your videos as unlisted YouTube uploads | Your decision on hosting | 1 day |

M1–M3 are useful on their own, with no API key and no third-party content. M4 adds variety on
top.

---

## 7. Honest limits

- **Third-party quality can't be checked automatically.**
  - The script can filter on length, embeddable, has captions, views and like ratio, and channels
    you've trusted before.
  - None of that proves a short is *correct*. A popular short can still quote the wrong IS clause.
  - Only your approval, plus a "remove" tap in the feed, keeps the feed clean.
- **The API has a daily quota.** The default is 10,000 units a day.
  - One `search.list` costs 100 units, so that's **at most about 100 searches a day**.
  - Seeding ~70 topics × 1–2 queries takes 1–2 days. After that, the weekly refresh costs almost
    nothing.
- **Topic tags for third-party shorts are estimates.** They come from the title, description and
  tags only, because the API won't hand over other people's captions. They're tagged at the
  level of the whole short unless you set a split. Only your own videos have exact per-second
  topics.
- **Seen % is not knowledge,** and quiz recall only measures *these* questions, not exam
  readiness. The two scores are kept apart so neither one is mistaken for the other.
- **Only watching inside this app counts.** Shorts watched in the YouTube app itself aren't seen.
- **Embedded YouTube players can't be fully controlled.** YouTube's branding and an end screen may
  show. Some creators turn embedding off, and those shorts can't be used at all. The app won't
  put anything over the player, because YouTube's rules don't allow it.
- **The Mac has to be on** for the phone to use the app, until M5.
- **Your videos are landscape** in a portrait feed (see 1a).

---

## Appendix A: draft topic list (checked against your videos in M0)

Scene ids are from `explainer/src/timing/`. A "?" marks a topic where I need to check, in M0,
which sentences cover it.

**DRCS U1 Structural layout and design**: loads as per IS (`loads`) · lateral loads, wind and
seismic (`seismic`) · distribution and flow of loads (`flow`) · load combinations (`combos`) ·
structural layout guidelines (`layout`) · analysis, design and detailing of a G+3 frame (`g3`)

**DRCS U2 Retaining wall**: types, behaviour and use (`types`) · earth pressure (`rankine`) ·
stability criteria (`stability`) · cantilever wall design and detailing (`cantilever`) ·
counterfort wall (`counterfort`) · various ground conditions (`ground`)

**DRCS U3 Water tanks**: classification (`classify`) · method of analysis (?) · permissible
stresses and codal provisions (`stress`) · circular underground tank (`circular`, `underground`) ·
rectangular underground tank (`rect`, `underground`) · Intze tank (`intze`)

**DRCS U4 Flat slab**: why flat slabs (`why`) · direct design method (`ddm`) · column and middle
strip moments (`strips`) · moment and shear transfer to columns (`transfer`) · shear check
(`shear`) · limitations of DDM, equivalent frame method (`efm`)

**DRCS U5 Earthquake resistant design**: design philosophy (`philosophy`) · seismic coefficient
method (`coeff`, `dist`) · four virtues: strength, stiffness, ductility, configuration (`stiff`
and others, ?) · capacity design (`capacity`) · ductile detailing, IS 13920 (`ductile`) ·
structural irregularities (`vertical`, `plan`)

**PPV U1 Introduction to estimation**: definition (`intro`) · measurement units (`units`) ·
types of approximate estimates (`approx`) · measurement and abstract sheets (`sheets`) ·
estimation terms (`terms`) · centre line and long wall–short wall methods (`walls`) · accuracy
and deductions, IS 1200 (`is1200`)

**PPV U2 Quantities of structural elements**: foundation (`foundation`) · column, beam, slab
(`frame`) · staircase and lintel (`stair`) · reinforcement quantity (`steel`) · bar bending
schedule (`bbs`) · cutting and filling for road and canal (`earth`) · asphalt road and culvert
(`road`)

**PPV U3 Specification and rate analysis**: definition, objectives, importance (`spec`) · types
of specification and drafting (`types`) · specification of materials (`materials`) ·
specification of works (`works`) · schedule of rates vs market rate (`sor`) · rate analysis
definition and factors (`rate`) · manpower and material for a given quantity (`quantities`) ·
overheads and profit (`overheads`)

**PPV U4 Construction economics**: economic decision making (`decide`) · time value of money
(`tvm`) · cash flow diagram (`cfd`) · equivalence (`equiv`) · taxation (`tax`) · inflation
(`inflation`) · public projects (`public`) · benefit cost ratio (`bc`)

**PPV U5 Valuation**: value, price, cost (`vpc`) · depreciation and obsolescence (`wear`, split
by sentence) · sinking fund (`sink`) · types of value and factors affecting value (`types`, ?) ·
land, leasehold and freehold (`land`) · easements (`ease`) · rent and standard rent (`rent`) ·
gross income, outgoings, net income (`income`) · capitalized value, years' purchase, valuation
tables (`cap`) · methods of valuation and estimating values (`methods`). The PPV U5 short
(`ppv_u5s`) maps onto the same topics as a second source.

---

## Question for you

**What should I build first?** My suggestion is **M0 + M1**: your own videos as a swipe feed on
your phone, with per-second tracking and a topic map. It needs no API key, and it shows whether
the tracking and the map feel right before we add quizzes and YouTube shorts. The other choice
is to start with **M4**, finding and approving YouTube shorts, if variety matters most to you.
