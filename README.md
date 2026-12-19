# sem6-autopilot

**Semester 6 of B.Tech Civil, mostly running itself.** I go to class. My phone records the lecture, my Mac turns it into
notes, flashcards and a short video, checks the university portal, finds good YouTube shorts on the syllabus, and decides
what I should watch next.

<a href="docs/media/tour.mp4"><img src="docs/media/tour.webp" alt="Preview of the tour: a phone records a lecture, the week ticks itself off" width="100%"></a>

**[▶ Watch the tour with sound](docs/media/tour.mp4)** (under 2 minutes, narrated)

| 37 lectures | 3,228 shorts | 73 approvals | 956 news stories | 14 explainers + 3 songs |
|:---:|:---:|:---:|:---:|:---:|
| processed into notes | found and scored | were by hand, out of 1,533 | kept out of 2,687 headlines | made for two subjects |

<sub>Counted on 19 December 2026, after the first two weeks of the semester.</sub>

## A day, start to finish

```mermaid
flowchart LR
  P["📱 Phone records<br/>the lecture"] --> H["💻 Lecture hub<br/>finds the subject, files it"]
  H --> N["NotebookLM"]
  N --> I["Infographic"] & F["Flashcards"] & T["Homework and<br/>exam hints"] & S["Short video"]
  S --> Y["YouTube"]
  L["🎓 University portal"] --> M["Mind map of<br/>each unit"]
  G["YouTube search"] --> A["Score, then an<br/>AI watches it"]
  I & F & T & Y & M & A --> X["Syllabus Shorts<br/>Mac · phone · watch"]
```

## 1. Lectures turn into notes by themselves

<img src="docs/media/lecture.webp" alt="A recording is matched to the timetable, then becomes an infographic, flashcards, homework, exam hints and a short video" width="100%">

- The hub compares the recording's time with the timetable, so it knows the subject without being told. One-day changes,
  guest lectures and labs are handled too.
- NotebookLM reads the recording. The hub saves an infographic for each 50 minutes, flashcards, the homework with its
  deadline, and anything the teacher said would come in the exam.
- It then makes a vertical Short, uploads it to my YouTube channel as unlisted, puts it in that unit's playlist, and
  schedules it to go public two days later.
- If a step fails, it retries a few times, then stops and says why.

**Typical time: about 25 minutes**, with nobody at the keyboard.

## 2. The university portal checks itself

<img src="docs/media/lms.webp" alt="Twice a day the Mac logs in, checks five subjects, downloads only what is new, and builds a mind map" width="100%">

- Twice a day the Mac logs in and opens all five subjects.
- It downloads only what's new: notes, slides, assignments, lab manuals and the syllabus. Duplicates and code books I
  already own are skipped.
- Slides become a searchable mind map of the unit, coloured by how well I know each topic.
- Everything is copied to the phone, so it opens with no internet.
- The password lives only in the macOS Keychain. It is never in a file, a log or this repo.

## 3. A YouTube algorithm that works for the syllabus

<img src="docs/media/algorithm.webp" alt="A short collects points, an AI checks that it teaches the topic, and about half get into the feed" width="100%">

YouTube's own feed wants me to keep watching. This one wants me to pass. It works in three steps.

**Step 1: a quick score.** Every short that a search finds gets points:

| What it looks at | Points |
|---|---|
| Names the syllabus topic | up to 9 |
| Views (on a log scale) | 1M views = 4.8 |
| 3D or animated | up to 2 |
| Views per day (trending) | up to 1.5 |
| Like rate | up to 1 |
| Channel I approved or rejected before | −4 to +4 |
| Matches my own YouTube taste | up to 3 |

Taste can lift a short, but it can't make an off-syllabus one count.

**Step 2: an AI watches it.** Gemini watches the video and answers one question: does this really teach the topic? That's
what catches the dental videos a search for "filling" brings in.

**Step 3: the feed learns.** Each week it looks at what I skipped and changes how often each kind of video comes.

<img src="docs/media/learning.webp" alt="Skipped videos come less often, and a wrong answer brings the lesson that explains it" width="100%">

### Does the prediction work?

The quick score is given *before* the AI has seen the video, and it's a good guess at the verdict:

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/charts/approved-dark.svg"><img src="docs/charts/approved-light.svg" alt="Share approved by score: 20% under 4, rising to 79% at 14 and above" width="100%"></picture>

It also predicts me. I skip the lowest-scored quarter twice as often as the highest. The three quarters above the lowest
are about the same, so the score is best at spotting what I *won't* like:

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/charts/skips-dark.svg"><img src="docs/charts/skips-light.svg" alt="Share skipped by score quarter: 21%, 10%, 13%, 10%" width="100%"></picture>

And it adjusts. I skip my own explainers when I'm scrolling casually, so they now come less often. They still come right
after a wrong answer, which is when I want them:

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/charts/lanes-dark.svg"><img src="docs/charts/lanes-light.svg" alt="Weekly skip rate: my own videos 40%, 36%, 68%; YouTube shorts 10%, 13%, 16%" width="100%"></picture>

The searches keep the feed stocked within YouTube's free daily limit:

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/charts/daily-dark.svg"><img src="docs/charts/daily-light.svg" alt="Shorts found per day from 4 to 19 December, split into approved and not" width="100%"></picture>

<details>
<summary><b>My taste profile, as the app sees it</b></summary>
<br>
Built once from my own YouTube export. Only this summary is kept, and any interest can be switched off with a tap.
<br><br>
<img src="docs/media/taste.jpg" alt="Interest bars: engineering in 3D animation and what-happens-if shorts rank highest" width="720">
</details>

**It predicts marks, too.** After each quiz answer I say whether I was sure or guessing. An answer that was right *and*
sure counts as a safe mark. From that, each unit shows "safe at least X out of 30, likely Y". Lucky guesses don't count as safe.

## 4. Things it makes when a short isn't enough

| | |
|:---:|:---:|
| <img src="docs/media/clip-tank.webp" alt="3D circular water tank cut open to show hoop tension" width="100%"><br>**3D explainers.** One object, it fails, you fix what broke. | <img src="docs/media/clip-fight.webp" alt="Cartoon boxing match between the Wind and a Water Tank" width="100%"><br>**Songs.** A full wind-load sum as a boxing match. [How it's made](#5-from-a-boring-sum-to-a-music-video) |
| <img src="docs/media/clip-crossing.webp" alt="Split screen village: no crossing on the left, culvert on the right" width="100%"><br>**Stories.** Benefit-cost ratio, lived for twenty years. | <img src="docs/media/clip-sum.webp" alt="Wind load sum split into twelve steps that open one at a time" width="100%"><br>**Sums.** Twelve steps, one per screen. |
| <img src="docs/media/clip-beam.webp" alt="A flat slab character dancing at a concert" width="100%"><br>**Flat slab, the break-up song.** "I Don't Need a Beam." | <img src="docs/media/clip-game.webp" alt="First-person game on top of a retaining wall" width="100%"><br>**A game.** Pick the right fix or the wall goes. Aim with your hand or your phone. |

Explainers are code (React and Three.js, rendered with Remotion) with an offline voice (Kokoro). So is the tour at the top:
its source is in [`readme-video/`](readme-video).

## 5. From a boring sum to a music video

This is one exam sum: the wind load on a water tank, about a page of numbers. Same steps, same numbers, two ways to revise it:

<img src="docs/media/sum-vs-song.webp" alt="Split screen. Left: the sum written out line by line. Right: the same step in the song, where the Wind boxes the Water Tank" width="100%">

<a href="https://youtu.be/pj79eBruNH8"><img src="docs/media/song-youtube.jpg" alt="Watch Big Head, Skinny Leg on YouTube (4:11)" width="100%"></a>

**[▶ Watch "Big Head, Skinny Leg" on YouTube](https://youtu.be/pj79eBruNH8)** (4:11, sound on)

| In the sum | In the song |
|---|---|
| k₁ = 1.06 for 100 years | The Wind turns up on the tank's worst day in a hundred years |
| k₃ = 1 + C·s = 1.14 | He runs up the hill and gets faster |
| Areas 68, 14, 40 and 5 m² | Her shadow on a wall, counted in tiles |
| h/b = 24/4, so use the 4 m width | "The skinny leg! Not the head! That's the trick!" |
| Four forces | Four punches |
| Moment = 2263.4 kN·m | "That's all you've got?" |

**How I make one with Claude**

1. **I give Claude the sum.** It works every value out again and finds the steps people get wrong.
2. **Claude finds the story and writes the lyrics.** The wind pushes a tank, so it became a boxing match. NotebookLM checks the
   words against the lecture. ([lyrics and the full sum](drafts/DRCS_Unit1_Sum2_song.md))
3. **I make the song in Suno** from those lyrics and pick the take I like.
4. **Claude times it.** It splits the vocals from the drums and finds when every word and every hit lands.
5. **Claude animates it in code** (Three.js): 164 shots, cut to the drums. No video generator.
   ([source](music_video/u1_sum2_tank), [storyboard](music_video/u1_sum2_tank/storyboard.md))
6. **Claude checks the frames, renders the video and uploads it to YouTube.**

The sum was taught on a Wednesday morning. The video was on YouTube the next morning.

## The apps

<table>
<tr>
<td width="62%" valign="top">

| App | What it's for |
|---|---|
| **Syllabus Shorts** (Mac, Android) | The feed: shorts, explainers, quizzes, news, tasks and progress. Works offline and syncs when the Mac is near |
| **MCQ planner** | 25 unit tests on one map, with each day's classes, infographics and flashcards |
| **Unit mind maps** | Every topic with its slides, its score and a narrated explainer |
| **Lecture hub** | The background worker that handles recordings and uploads |
| **Watch app** (Wear OS) | Timetable, deadlines, mind maps and Shorts on the wrist |
| **News** | Every 3 hours: construction stories that connect to the syllabus, read aloud in 10 seconds |

</td>
<td width="38%"><img src="docs/media/planner.jpg" alt="The planner's circle: five subjects around Sem 6, five units around each" width="100%"></td>
</tr>
</table>

## How much easier is it?

| Job | Before | Now |
|---|---|---|
| Notes after class | Write them, or don't | Waiting on my phone by the time I'm home |
| Homework and exam hints | Try to remember what was said | A list with deadlines |
| University portal | Log in and look, five times over | Checked twice a day |
| Finding a good video | Search, skip, get distracted | 3,143 already watched by the AI |
| Deciding what to revise | Guess | The next card is already chosen |
| Posting the Shorts | Upload, title, playlist, schedule | Done |

### What still needs me

- Going to class, and handing in the assignments.
- Typing the portal password once, and signing in to NotebookLM and YouTube in Chrome.
- The Mac has to be on, and unlocked for the steps that use Chrome.
- A website redesign can break a step. NotebookLM and YouTube Studio are driven through the browser, so it happens.

## Run it yourself

This is built around my timetable and my accounts, so treat it as a working example rather than an installer. You need a Mac,
Node 22 or newer, Python 3.12 and ffmpeg.

The feed, at `http://localhost:5180`:

```bash
cd feed && npm install && cp .env.example .env && npm run serve
```

Add a YouTube Data API key and a Gemini key to `feed/.env` to turn on the searches and the AI check. Copy
`feed/data/taste.example.json` to `taste.json` for your own interests.

| To set up | Where |
|---|---|
| Portal login and subjects | [`feed/scripts/ums/README.md`](feed/scripts/ums/README.md) |
| Timetable and notebook link | [`lecture-hub/timetable_cv6.json`](lecture-hub/timetable_cv6.json) |
| Making an explainer video | [`CLAUDE.md`](CLAUDE.md) |
| Every feature in detail | [`docs/app-guide.md`](docs/app-guide.md) |

## What's where

```
feed/           the app: Node server (searches, AI check), web, phone and watch
feed/scripts/   the portal visit, the launcher and other helpers
lecture-hub/    recordings → NotebookLM → Shorts → YouTube (Python)
explainer/      the explainer videos (Remotion, Three.js)
music_video/    the three songs (Three.js, cut to the beat)
tts/            narration scripts and the Kokoro voice
drafts/         video scripts and song lyrics
docs/           the app guide, and the charts with the script that draws them
readme-video/   the tour at the top of this page
```

**Not in this repo, on purpose:** passwords and keys, my watch history and database, lecture recordings, the faculty's notes
and slides, and the full-length videos. IDs, names and personal links in the code are replaced with placeholders.

Built with [Claude Code](https://claude.com/claude-code).
