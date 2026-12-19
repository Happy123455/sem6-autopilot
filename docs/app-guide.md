# Syllabus explainer videos

Narrated motion-graphic videos, one per syllabus unit, for two semester-6 subjects:

- **DRCS:** Design of Reinforced Concrete Structures (2301CV601). Units 1–5 are done.
- **PPV:** Professional Practices and Valuation (2301CV602). Units 1–5 are done.

`CLAUDE.md` has the full status, the rules and how the code is laid out. Finished MP4s go in
`videos/`.

## Set up on a Mac (once)

You need Homebrew (https://brew.sh). Then install Node.js, ffmpeg and Python:

```bash
brew install node ffmpeg python
```

Install the video project's packages:

```bash
cd explainer && npm install
```

## Preview and render

Open Remotion Studio in your browser to scrub through any video:

```bash
npm run dev
```

Render a video to `explainer/out/` (run inside `explainer/`):

```bash
npm run render:ppv4
```

The scripts are `render:u1` to `render:u5` for DRCS and `render:ppv1` to `render:ppv5` for PPV.
The 3D videos use your Mac's GPU (`--gl=angle`). This is much faster than the cloud, which has
no GPU.

Even out the volume, from the main folder:

```bash
tools/normalize_audio.sh explainer/out/PPV_Unit4.mp4 videos/PPV_Unit4_Construction_Economics.mp4
```

## Voice (only if you change the narration)

The narration WAVs are already in `explainer/public/audio/`. To regenerate them you need the
Kokoro model files (about 340 MB). Download `kokoro-v1.0.onnx` and `voices-v1.0.bin` from the
kokoro-onnx releases page (https://github.com/thewh1teagle/kokoro-onnx/releases, under
"model-files-v1.0") and put them in `models/`.

Create the Python environment:

```bash
python3 -m venv tts/venv
```

```bash
tts/venv/bin/pip install -r tts/requirements.txt
```

Edit `tts/script.py`, then regenerate one video's audio and timing:

```bash
cd tts && venv/bin/python gen.py ppv_u5
```

## Syllabus Shorts: watch on your phone

`feed/` is a small app that plays your videos as a vertical, swipeable feed: one clip per
syllabus topic, filtered by subject and unit. It records which seconds you watched and shows how
much of each topic you've seen. After every 3 videos it may slot in a one-tap quiz card on a topic
you've already watched, and brings topics back for review after 1, 3, 7, 16 and 35 days.

It picks each next card from what you've done, and says why above the title: the next part of the
story, a topic you haven't started, one you left half-way ("Finish: … · 40 s left", which starts at
the first second you missed), or a review that's due. Swiping past a clip within 3 seconds keeps that
topic away for the next 5 cards. When the app opens it picks up where you left off. When a unit is
all seen you get a "complete" card, then the recap, reviews and the short's clips.
Everything stays on this Mac, in `feed/data/feed.db`.

The quiz questions are drafts in `feed/data/quiz/` (one file per unit; the first option is the right
one, and the app shuffles them). Open **My progress → Check the draft quiz questions** to keep or drop
each one. Only the ones you keep appear in the feed.

**Every question points to where it comes from.** `npm run clips` also writes `feed/data/lines.json`
(every narrated sentence with its video, scene and second), and the server matches each question to
the sentence that teaches its answer (`feed/server/quizlink.mjs`: the answer's words count most;
recap and intro scenes count less, so the teaching sentence wins over the recap's "quick check").
When the match is wrong, pin it in the question with `"src": "ppv_u1.units#6"` (video id, scene,
sentence number). The quiz card has a **🤷 I don't know** button; after it, or a wrong answer, the card
shows "📍 video · m:ss: “the sentence”" and the next reel starts in that video a moment before that
sentence. The question check list shows the same line under each question, so you can check that
every question really comes from your videos.

**It looks and works like the YouTube app** (`feed/web/src/Yt.tsx`, `Watch.tsx`, the last part of `styles.css`):
YouTube's dark colours and grey chips; on Home the top bar slides away as you scroll down and comes back
when you scroll up; every card has a ⋮ menu (Like, Love it, The best, Not interested, Share, Open in
YouTube); shorts shelves have the title on the thumbnail. On the watch page your own videos get YouTube's
player controls: tap to show them, play / pause in the middle, ⟲ / ⟳ or a double-tap on either side for
10 s, a red bar with gaps between chapters that you can drag, the time and chapter name, full screen,
an Autoplay switch, ⌄ to go back, and an "Up next" card with a countdown ring at the end. Under the
player: the title with "...more" (the description), the channel row, and a row of pills
(👍 | 👎, Love, The best, Share, YouTube, Chapters), a Comments card for YouTube videos, then Up next
as big cards. In Shorts your own clips get the action rail up the right side (Like, Dislike, Love, More)
with the channel and title bottom left. YouTube's own player can't have anything drawn over it (YouTube's
rules), so for YouTube shorts the same buttons (like with its count, dislike, comments, ⋯) sit in the
strip just under the video instead, and YouTube videos on the watch page keep YouTube's own controls.

**History and playlists, like YouTube's** (`feed/web/src/Library.tsx`, `libstore.ts`; tables `playlists` and
`history_hide` in `feed.db`). The You tab starts with a History shelf and a Playlists shelf. **History → View all**
lists everything you watched, newest first, grouped Today / Yesterday / weekday / date, with Shorts in their own shelf
for each day; search it, remove one thing (⋮ → Remove from watch history), or clear it all (⋮ at the top). It's
worked out from the seconds you watched, so it's the same on the phone and the laptop, and removing something only
hides it: the seconds still count towards your progress, and it comes back if you watch it again.
**Playlists:** ⋮ on any video (Home, Up next, History) has Save to Watch later and Save to playlist ("Save video to…"
with a tick per playlist and New playlist); the watch page has a Save pill and the Shorts "…more" sheet has both.
Liked videos is made from your 👍 😍 🔥. A playlist page has Play all and Shuffle; ⋮ on a row moves it to the top or
bottom or removes it; ⋮ at the top renames or deletes the playlist. Playing a playlist goes through it in order on the
watch page, shorts included, with a "Playlist · 2 / 9 · Next: …" bar under the actions that opens the whole list, and it
moves on at the end even with Autoplay off, like YouTube. Playlists sync through the Mac (newest change wins).

**Gestures, full screen, Back and the mini player, like the YouTube app** (`feed/web/src/screen.ts`; native side
`ScreenPlugin.java` and `MainActivity.java`).
- **Swipe up** on a playing video → true full screen: status and navigation bars hidden, and the phone turns to
  landscape (a vertical video stays upright). **Swipe down** leaves full screen; swipe down again minimises it. The ⛶
  button does the same, and turning the phone does it too when auto-rotate is on.
- **Back** steps back through the app, newest first: a menu or sheet → full screen → the video page (into the mini
  player) → History or a playlist → the Home tab → only then does the app go to the background (it keeps its state).
- **Mini player:** leaving a video page while one of our own videos plays keeps it playing in a bar above the bottom
  tabs (video, title, play/pause, ✕, a red progress line). Tap it to open the page again; swipe it down or tap ✕ to
  close it. Autoplay carries on inside it.
- **YouTube videos are the exception.** YouTube's rules forbid drawing anything over its player and require it to be
  at least 200 × 200, so there's no swipe over it and no mini player: Back closes it. Turning the phone sideways
  (auto-rotate on) still gives full screen.

**More shorts, less reviewing.**
- **1M+ views skip Review.** A short with a million views is approved by itself once the AI check confirms it teaches
  its syllabus topic (the check runs on 1M+ shorts first). Views alone aren't enough: "filling" also finds dental videos.
  On Curate these show "auto: 1M+ views"; reject any you don't want as usual.
- **Channel scans.** Channels you approved two or more shorts from (or liked one from) have their latest 200 uploads read
  every two weeks, for about 10 quota units each (a topic search costs 302). A video is kept only if its title names a
  syllabus topic. Scans run first in the queue, then your queued searches, then topic searches, thinnest topics first.

**Your YouTube taste.** `feed/data/taste.json` sums up what you watch and like on YouTube. It was read from your
YouTube export (`~/Downloads/Takeout`, 137,694 watches since 2020, 6,355 likes, 7,868 searches) and from your history,
likes, home feed and subscriptions in Chrome on 5 Dec 2026. Only this summary is kept. It does two things:
- **Ranks.** Every short is matched against your interests (words in its title) and favourite channels; a match lifts it
  (up to +3) and 🎯 under "…more" says why. Home has a "🎯 In your YouTube style" row.
- **Searches in your style.** `masala` in the file is a list of syllabus topic × interest searches (e.g. "punching shear
  collapse parking garage" = flat slab shear × failures). They use the same rule as topic searches: a short is kept only
  if its title or tags name the topic, so every find is syllabus. They queue ahead of everything (101 units each) and run
  after the 1:30 pm reset; finds land in Review marked "your taste: …".
- **You → Your YouTube taste** shows the profile; tap an interest to turn it off (it stops ranking and searching), "?"
  says where it came from. To rebuild it from a newer export, ask Claude to read the new Takeout file.

**Comments.** On a YouTube short, 💬 (next to 👍) opens "…more" at the short's top comments, as YouTube
ranks them: name, age, likes, replies; tap a long one to read it all. The Mac fetches them
(`/api/yt/comments/<id>`, 1 quota unit) and keeps them a week in `feed.db`, so they're cheap and show
offline once seen. YouTube's community posts can't be shown: YouTube's API has no way to read them.

**The app works like YouTube** (its own name and colours), with four tabs at the bottom:
**Home** (Continue watching, Up next in your syllabus, a Shorts row, your full videos, then every
topic; the search icon and the filter button give YouTube's filters: upload date, type, from, duration,
watched, 3D / HD / trending, and sort by relevance, upload date, view count or rating), **Shorts**
(full-screen feed that goes to the next card by itself when a clip ends or a quiz is answered;
"Auto off" turns that off), **Review** (the YouTube shorts the search found, one per screen, with big
Approve and Reject buttons) and **You** (progress, quiz check, YouTube search). Tapping a video opens
a watch page: the player at the top, a bar split into chapters, the chapter list, and Up next with
Autoplay; the next chapter starts by itself, and the next video after a 4-second countdown. A vertical
YouTube short opens in the Shorts player.

On a computer's browser (900 px wide or more) it looks like YouTube on the web: a masthead with the
menu button, the logo (back to Home) and the search box, and a left menu (Home, Shorts, Review; Study:
MCQ planner, Syllabus map, My progress, Continue watching; Explore: Trending, 3D animated, Most viewed;
then each unit of DRCS and PPV). The menu button folds it to icons. The watch page puts Up next beside
the player. On a phone it stays simple: five tabs at the bottom (Home, Shorts, Review, Planner, You), plus News
from the newspaper icon at the top of Home.

**Planner tab:** tap a DRCS or PPV unit on the MCQ planner's mind map and its panel has **Revise with shorts**:
the unit's topics with seen / not seen / missed-quiz, "▶ My weak spots" (topics not seen, half seen, a missed or
due quiz) and "▶ Whole unit"; each opens Shorts with just those clips and shorts. On a phone the map fits the
screen (🔍 Zoom makes it bigger) and the panel scrolls into view when you tap a unit.
The Sem 6 MCQ Planner and the Semester 6 Syllabus Map (copies of the two claude.ai
artifacts, in `feed/web/public/planner/`). The planner's marks are saved on the Mac (`/api/kv`, through
`mac-store.js`), so the phone and the computer show the same marks; the syllabus map's ticks are synced the same way.

**YouTube shorts:** search from **You → Find YouTube shorts**, approve on the **Review** tab. The Mac searches YouTube for one
topic at a time (syllabus words only; the queries are in `feed/data/yt_queries.json`), you watch each
candidate there and approve or reject it, and only approved ones appear in the feed, after you've seen
a unit's own clips. They play in YouTube's own player and are never downloaded. This needs your
YouTube Data API key in `feed/.env`; the Curate screen shows the one-line command that saves it
without showing it.

Each topic gets three searches (the most relevant shorts, the most-viewed 3D / animated ones, and
"how … works 3D animation" stories in the style of the three reference shorts, e.g. "How Ancient
Engineers Built Anji Bridge"), about 300 of the 10,000 free daily quota units, so about 32 topics a
day; up to 20 are kept per topic. English is ranked first; Hindi and Gujarati are kept, a little lower.

**AI check** (`feed/server/ai.mjs`): with `GEMINI_API_KEY` in `feed/.env`, Gemini watches each found
short from its YouTube link (nothing is downloaded; only the link and the syllabus topic names are sent)
and says which topic it really teaches, how clearly (1–10), its style (animated explainer, whiteboard,
talking head…) and its spoken language. Clear matches (teaches it, confidence ≥ 0.7, clarity ≥ 6) go
into the feed by themselves; clear misses are rejected; the rest wait on the Review tab with the AI's
note. Shorts of someone solving a paper or a numerical by hand are rejected, and ones over 3 years old
are never approved by themselves (they wait on Review). The Review tab shows 3D / animated, well-viewed
shorts first. Google's free tier allows about 20 checks per model per day; the server moves through the
Flash and Flash-Lite models (about ten), so roughly 150–200 checks a day, and carries on the next day. `GEMINI_MODEL` picks another model.
Videos start playing by themselves, muted, like YouTube; the first tap anywhere turns the sound on. "Search the topics not
searched yet" queues them on the Mac: the server searches as many as today's quota allows and carries
on by itself after the quota resets at midnight Pacific time (1:30 pm in India), as long as it's running. Shorts with under 1,000 views,
under 10 seconds, off-syllabus subjects (finance, school boards), titles that don't name the topic,
or languages other than English, Hindi and Gujarati (`_languages` in `yt_queries.json`) are left out.
The rest are ranked by relevance, views, likes, trending (views per day), 3D animation, HD and
captions, and each one shows those on the Curate screen.

Start it (the first time, run `npm install` inside `feed/`):

```bash
cd feed && npm run serve
```

Or click **Syllabus Shorts** in the Dock, on the Desktop, or from Spotlight (⌘ Space, type "Syll", Return).
It starts the server if it isn't running and opens the app in the browser; the server keeps running in
the background (log in `feed/data/server.log`). The first click may ask whether it can use the Downloads
folder: allow it. To rebuild the launcher (after moving the project), run `feed/scripts/launcher/make_app.sh`.
To stop the server: `pkill -f "node server/server.mjs"`.

It prints two addresses. Open the "on your phone" one in your phone's browser; the phone has to be
on the same Wi-Fi as the Mac. The first time, macOS may ask whether `node` can accept incoming
connections: allow it. In the phone's browser, **Share → Add to Home Screen** opens it like an app.

**Spicy shorts** (`_spicy` in `feed/data/yt_queries.json`): 16 searches for fun, current videos that still
show a syllabus idea at work: GTA 5 / GTA 6 cities and physics, AI in structural design and estimating,
viral collapses (parking decks, tanks, landslides), shake tables, 3D-printed and record buildings,
megaproject costs. They run weekly, ahead of the topic searches, English only, 10,000+ views. The AI
check asks for a real link to a topic rather than a lesson (approve: confidence ≥ 0.6, clarity ≥ 5, not
someone solving a paper). They get their own shelf on Home ("Spicy"), a Spicy item in the left menu and
filter, and one about every 5th card in Shorts (never in the middle of a topic's parts).

**News** (`feed/server/news.mjs`, searches in `feed/data/news_queries.json`): every 3 hours the Mac
searches Bing News's public RSS feed (India, English, newest first; personal use in a feed reader is what
its terms allow) for each unit's words (AI in design, collapses, 3D printing, seismic codes, cost
overruns, cement prices, valuation…). Gemini reads the new headlines in one batch and keeps the accurate
ones that connect to the syllabus (score 5/10 and up), and for each writes an emoji, one line on why it
matters, three short "glance" beats (what happened, how or why, the syllabus idea) and which animated
scene fits (quake, collapse, 3D printing, AI, money, prices, bridge, road, tank, retaining wall, slab,
tower, robot, house, water, code). Each kept story's photo (the article's own preview image, else Bing's
thumbnail) is copied to the Mac at 640 px (`feed/data/news_img/`).
Every card shows the photo and emoji; tapping one opens **Glance**: full screen, the photo drifting in, the
little animated scene, and the three beats popping in as a short narration reads them out, then on to the
next story when it ends (tap to pause, swipe for the next, 🔊/🔇 at the top turns the voice off, "Read the
article" opens it). The narration is three spoken sentences the AI writes with the beats, read by Kokoro in
the videos' voice (`am_michael`, speed 1.08; `tts/news_tts.py`), about 5–10 s and 100 KB a story, made on
the Mac after each news fetch (`feed/data/news_audio/`). With no Mac, Glance runs silent on a timer. "Play all" plays the whole list. Home
has an "In the news" row; the News page (left menu, or the newspaper icon on a phone) has unit and kind
filters. Only the search words go to Bing, only headlines to the AI, and only article pages are read for photos.

Watching on the Review tab counts as watching, like anywhere else.

**Likes:** every short, clip and video has 👎 not for me · 👍 like · 😍 love · 🔥 the best (tap again to clear;
kept on the device and synced, newest wins). Likes lift shorts from the same channel, topic and style in Home
and Shorts, add a "Because you liked" row to Home, and hide anything marked 👎. "Your likes" is a sort option
in the filters. From your likes the Mac also suggests searches ("More shorts from <channel>", plus a few
searches Gemini suggests from the titles you liked); they wait as a "More like what you liked?" card on the
YouTube shorts screen, and nothing is searched until you tap **Yes, search** (each costs about 100 quota units;
what it finds waits on Review). The card is on Home too. A yes when today's quota is used up is saved and
runs first after the reset; queued topic searches for topics you liked run before the others.

**Shorts look like YouTube Shorts:** the short fills the screen under the top bar, with a slim strip below it:
the title, views (or for your own clips: new / seen, unit), a one-tap 👍 and **…more**. "…more" shrinks the
player to the top and opens the description: the full title, views, likes and upload date, the unit and topic,
the full 👎 · 👍 · 😍 · 🔥 rating, how much you've watched, "Open on YouTube" and "Remove from my feed". Nothing of
ours is drawn over YouTube's player (its terms don't allow it). Moving on by itself (Auto) waits while the
description is open or for 4 s after you last touched the screen. A YouTube short counts as ended on YouTube's
own "ended" signal (it used to wait for the length the search reported, which was often a little off, so Auto
sometimes never moved on). A short still loading when you swipe away is stopped, so it can't play unseen under
the next one.

**Swiping through a list:** a short opened from a Home row or from search/filter results plays in Shorts with
that list as the swipe order ("Shorts · 3 of 9"; the chip at the top, ✕, goes back to your normal feed). The
filter button in Shorts gives the same filters as Home and turns the feed into the matching list.

**Review tab:** three tabs. *To watch* (one per screen; swiping past without deciding files it under *Seen,
undecided*, so nothing slips by), *Seen, undecided*, and *⚡ Quick* for shorts with over a million views: a
grid of thumbnails to approve or reject without watching. Reject is on the left, Approve on the right, and an
auto-scroll after a decision waits for the card to settle (it used to skip one). The YouTube shorts screen
(You → YouTube shorts) can sort by syllabus order, score, views, like %, newest, oldest, length or your likes.

**Units open into topics:** choosing a unit on Home slides in a row of its topics (and in the left menu on a
computer, the unit unfolds into them); a topic narrows Home and Review to it. On the You tab each unit opens
with each topic's own videos and YouTube shorts as thumbnails. "Count YouTube shorts in my progress" (You tab,
on by default) adds approved shorts you watch to the topic bars: each one watched to the end counts as half a
topic (shown as a thin red line under the bar).

**Your time (digital wellbeing, You tab):** time in the app is counted every 5 s while it's on screen, per
tab, and synced like watching (`usage` table). The card shows today's total, a 7-day bar chart (green: your
own videos), time per tab, own videos vs YouTube, the daily average and a study streak (days in a row with 5+
minutes of your own videos). An optional daily limit shows a gentle note once you pass it; nothing is blocked.

### The Android app (phone and Mac kept in sync)

`feed/android/` is the same app wrapped with Capacitor, installed over USB. It carries the whole app,
so it opens and works with no Mac (in college), and syncs whenever the Mac is reachable:

- **Finding the Mac:** the last address that worked, the USB cable (`adb reverse tcp:5180 tcp:5180`
  makes the Mac the phone's `localhost:5180`), the Mac's `.local` name, then a scan of the phone's
  Wi-Fi or hotspot subnet for `/api/ping`. It keeps looking every 25 s. The chip at the top says
  Synced / Offline; **You → Phone and Mac** shows the details.
- **Offline:** everything read from the Mac (videos list, progress, quiz, review list, news) is kept on
  the phone; your own videos and thumbnails are copied to the phone (about 800 MB, a toggle on the You
  tab). Watching, quiz answers, Review decisions, quiz-check marks, news read and the planner and
  syllabus-map marks wait in an outbox and go to the Mac when it's back, each with the time it was
  done, so the newest change wins on either device. Progress is re-read every minute, so watching on
  the laptop shows up on the phone and back.
- Without the Mac, YouTube shorts still play and News comes straight from Bing News (not AI-read, no narration);
  the searches and the AI check run on the Mac only.
- **USB sync is automatic:** while the server runs it checks for the phone every 3 s and runs `adb reverse`
  as soon as it's plugged in (USB debugging on); the app checks the cable every 5 s while offline, so it syncs
  within seconds of plugging in. `/api/usb` shows the linked phone.
- College Wi-Fi often blocks phone-to-laptop traffic. If the chip stays Offline there, turn on the
  phone's hotspot and join it from the Mac; the app scans the hotspot's subnet too. Or plug in the cable.

Rebuild and install (phone plugged in, USB debugging on):

```bash
cd feed && npm run build && npx cap sync android
```

```bash
cd feed/android && JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home" ./gradlew assembleDebug
```

```bash
adb install -r feed/android/app/build/outputs/apk/debug/app-debug.apk && adb reverse tcp:5180 tcp:5180
```

- When a new video lands in `videos/`, run `npm run clips` inside `feed/` (it also rebuilds
  `data/lines.json`, which the quiz uses to find each question's source).
- A new video or short also needs an entry in `feed/data/topics.json` that says which scenes
  teach which topic.
- `feed/scripts/render_missing.sh` re-renders any unit video that's missing from `videos/`.

## Using it with Claude

- **Claude Code on your Mac:** open this folder from the Code tab of the Claude desktop app, or
  run `claude` in a terminal inside it. On this Mac, build `tts/venv` with Python 3.12
  (`/opt/homebrew/bin/python3.12 -m venv tts/venv`): the voice packages don't install on 3.15. `CLAUDE.md` and the `syllabus-explainer` skill in
  `.claude/skills/` give Claude the full context: the rules, the storytelling style, the
  pipeline, and what's done. A new unit starts with "make PPV Unit 5" (the script is already
  drafted, so just say go).
- **Remotion skills (optional):** run `npx remotion skills add` inside `explainer/`.
