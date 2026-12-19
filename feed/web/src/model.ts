// Data shapes and the "how much do I know" maths. Everything here is worked out from
// per-second view counts, so it can be recomputed at any time.

export type Clip = {
  id: string; video: string; scene: string; topic: string; subject: string; unit: number;
  kind: "full" | "short" | "yt"; start: number; end: number; part: number; parts: number;
  title: string; line: string; thumb: string | null;
  /** an approved YouTube short (played in YouTube's own player) */
  yt?: {id: string; channel: string; w: number; h: number; thumb: string | null; score: number;
    views?: number | null; likes?: number | null; published?: number | null; hd?: boolean; flags?: string;
    /** a "spicy" find: games, AI, viral collapses, megaprojects, current news, tied to a syllabus idea */
    spicy?: boolean; channelId?: string; style?: string;
    /** a spicy find from a meme search: topic humour that passed the AI check's taste rules */
    meme?: boolean;
    /** which of your YouTube interests it matches (data/taste.json) */
    taste?: string;
    /** your own lecture Short, published on your channel: played from YouTube so it works on mobile data */
    own?: boolean};
  from?: number; // where to start playing, when resuming a partly watched clip
  review?: boolean; // a short being reviewed on the Review tab (not counted as study)
  /** a NotebookLM short of one of your lectures (vertical, 9:16) */
  w?: number; h?: number; lecture?: string;
};
export type Topic = {id: string; name: string; subject: string; unit: number; order: number};
export type Unit = {subject: string; subjectName: string; code: string; unit: number; name: string};
export type Video = {file: string; title: string; subject: string; unit: number; kind: string; available: boolean; duration: number | null; published?: number | null};
/** clips: your own videos. yt: YouTube shorts you approved, kept apart so they never count towards seen %. */
/** per topic: how much the feed leans towards it (credits, hard topic, lectures, quiz misses, your "don't know" box) and the main reason */
export type Focus = Record<string, {w: number; why: string}>;
/** Where each topic stands for you right now (worked out on the Mac from the MCQ planner and your lectures):
 * next = the class reaches it soon (preview), now = just taught, unit = rest of the current unit, taught = taught earlier,
 * recall = earlier unit, test not done yet, done = unit test done (only the best shorts), later = not reached yet. */
export type Stage = "next" | "now" | "unit" | "taught" | "recall" | "done" | "later";
export type Plan = {stages: Record<string, Stage>; subjects: Record<string, {units: number[]; at: string | null; next: string[]; examsDone: number[]}>;
  /** topic → when it was last taught in class (ms) */
  taught?: Record<string, number>};
/** The weekly interest check (server/interest.mjs): per lane, cards shown, skipped and watched; weeks[0] is the last 7 days. */
export type Lane = "own" | "short" | "spicy" | "meme";
export type LaneStat = {shown: number; skipped: number; watched: number; mins: number; rate: number | null};
export type Interest = {at: number; weeks: {from: number; to: number; lanes: Record<Lane, LaneStat>}[];
  styles: Record<string, {shown: number; skipped: number; rate: number}>;
  dejavu: {topic: string; name: string; taughtAt: number; firstAt: number; clip: string; title: string | null; own: boolean}[]};
export type Data = {built: string; units: Unit[]; topics: Topic[]; videos: Record<string, Video>; clips: Clip[]; yt?: Clip[]; focus?: Focus; plan?: Plan};
export const STAGE_RANK: Record<Stage, number> = {next: 0, now: 1, unit: 2, taught: 3, recall: 4, done: 5, later: 6};
/** A topic's stage; for a unit's intro or recap, the unit's most current stage. Without a plan everything is "unit". */
export function stageOf(data: Data, topic: string, subject?: string, unit?: number): Stage {
  const st = data.plan?.stages;
  if (!st) return "unit";
  if (st[topic]) return st[topic];
  const ts = data.topics.filter((t) => t.subject === subject && t.unit === unit).map((t) => st[t.id]).filter(Boolean);
  return ts.length ? ts.sort((a, b) => STAGE_RANK[a] - STAGE_RANK[b])[0] : "unit";
}

/** video id → second → times watched */
export type Views = Record<string, Map<number, number>>;

export type Filter = {subject: string; /** "all" or a subject id */ unit: number | 0; /** one topic of the unit (Home and Review) */ topic?: string};

export const SEEN = 0.8; // share of a clip's seconds that counts as "seen"
export const STARTED = 0.1;

/** The whole seconds of the video file that belong to a clip: [a, b). */
export function clipSecs(c: Clip): [number, number] {
  const a = Math.round(c.start);
  return [a, Math.max(a + 1, Math.round(c.end))];
}

export function clipSeen(c: Clip, views: Views): number {
  const [a, b] = clipSecs(c);
  const m = views[c.video];
  if (!m) return 0;
  let n = 0;
  for (let s = a; s < b; s++) if ((m.get(s) || 0) > 0) n++;
  return n / (b - a);
}

/** Runs of watched seconds inside a clip, as fractions 0..1, for drawing the bar. */
export function seenRuns(c: Clip, views: Views): {from: number; to: number; multi: boolean}[] {
  const [a, b] = clipSecs(c);
  const m = views[c.video];
  const out: {from: number; to: number; multi: boolean}[] = [];
  if (!m) return out;
  const len = b - a;
  let run: {from: number; to: number; multi: boolean} | null = null;
  for (let s = a; s < b; s++) {
    const n = m.get(s) || 0;
    const multi = n > 1;
    if (n > 0 && run && run.multi === multi) run.to = (s - a + 1) / len;
    else {
      if (run) out.push(run);
      run = n > 0 ? {from: (s - a) / len, to: (s - a + 1) / len, multi} : null;
    }
  }
  if (run) out.push(run);
  return out;
}

export type Question = {
  id: string; topic: string; q: string; options: string[]; why: string;
  check: boolean;                    // a fact to check against your notes
  status: "ok" | "no" | null;        // kept, dropped, or not checked yet
  /** where it comes from: the sentence of your videos that teaches the answer (its clip and second) */
  src?: {clip: string | null; at: number; text: string} | null;
  /** a question about one YouTube short (made from what it says): its clip id and title */
  about?: {clip: string; title: string; channel: string};
};
/** sure: you said you were sure (true) or guessing (false); undefined for answers from before that was asked */
export type Answer = {qid: string; topic: string; correct: boolean; at: number; sure?: boolean};

// ---------- spaced repetition (Leitner boxes) ----------
export const DAY = 24 * 3600 * 1000;
/** Days until the next review, by box. Box 0 = got it wrong: ask again soon. */
export const GAPS = [0, 1, 3, 7, 16, 35];

export type Recall = {
  answered: number;
  box: number;                // 0..5
  lastCorrect: boolean | null;
  due: number | null;         // when to ask again (ms)
  solid: boolean;             // right again at a review at least 7 days after an earlier right answer
};

/** Replays a topic's answers in time order. A right answer moves up a box only when it was due. */
export function recallOf(answers: Answer[]): Recall {
  let box = 0, due: number | null = null, lastCorrect: boolean | null = null;
  let streak: number[] = [];
  for (const a of answers) {
    if (!a.correct) {
      box = 0;
      streak = [];
      due = a.at;
    } else {
      if (due === null || a.at >= due) box = Math.min(5, box + 1);
      streak.push(a.at);
      due = a.at + GAPS[box] * DAY;
    }
    lastCorrect = a.correct;
  }
  const solid = !!lastCorrect && streak.length >= 2 && streak[streak.length - 1] - streak[0] >= 7 * DAY;
  return {answered: answers.length, box, lastCorrect, due, solid};
}

export type Status = "coming" | "none" | "started" | "seen" | "recalled" | "solid";

export type TopicState = {
  seen: number;          // 0..1, best single video (or YouTube shorts, when they count)
  ytSeen?: number;       // 0..1 from YouTube shorts on this topic
  status: Status;
  recall: Recall;
  isDue: boolean;        // quizzed before, and it's time to ask again
  needsReview: boolean;  // the last answer was wrong
  sources: number;       // videos that teach this topic and are rendered
  seenIn: number;        // of those, how many you've seen at least 80% of
  firstClip: Clip | null;
};

/**
 * Seen % for a topic: the watched share of the seconds tagged to it, worked out per video
 * and taking the best video. Pooling all videos would make a new source lower the score.
 */
/** Whether YouTube shorts you watched count towards a topic (You → "Count YouTube shorts"; on by default). */
let ytCounts = (() => { try { return localStorage.getItem("ytCounts") !== "0"; } catch { return true; } })();
export const ytCountsOn = () => ytCounts;
export function setYtCounts(on: boolean) { ytCounts = on; try { localStorage.setItem("ytCounts", on ? "1" : "0"); } catch { /* */ } }
/** Each YouTube short watched to the end counts as half a topic: two of them and it's seen. */
export const YT_SHARE = 0.5;

export function topicState(t: Topic, data: Data, views: Views, answers: Answer[] = [], now = Date.now()): TopicState {
  const byVideo = new Map<string, Clip[]>();
  for (const c of data.clips) if (c.topic === t.id) (byVideo.get(c.video) || byVideo.set(c.video, []).get(c.video)!).push(c);
  let best = 0, sources = 0, seenIn = 0;
  let firstClip: Clip | null = null;
  for (const [vid, cs] of byVideo) {
    if (!data.videos[vid]?.available) continue;
    sources++;
    if (!firstClip || (data.videos[vid].kind === "full" && firstClip.kind !== "full")) firstClip = cs[0];
    let tot = 0, got = 0;
    for (const c of cs) {
      const [a, b] = clipSecs(c);
      tot += b - a;
      got += clipSeen(c, views) * (b - a);
    }
    const share = tot ? got / tot : 0;
    if (share >= SEEN) seenIn++;
    best = Math.max(best, share);
  }
  let ytSeen = 0;
  if (ytCounts) {
    const yts = (data.yt || []).filter((c) => c.topic === t.id);
    ytSeen = Math.min(1, yts.reduce((a, c) => a + clipSeen(c, views) * YT_SHARE, 0));
    if (yts.length) { if (!sources) sources = 1; if (!firstClip) firstClip = yts[0]; }
    best = Math.max(best, ytSeen);
  }
  const recall = recallOf(answers);
  const watched: Status = sources === 0 ? "coming" : best >= SEEN ? "seen" : best >= STARTED ? "started" : "none";
  const status: Status = recall.lastCorrect ? (recall.solid ? "solid" : "recalled") : watched;
  const isDue = recall.answered > 0 && recall.due !== null && now >= recall.due;
  return {seen: best, status, recall, isDue, needsReview: recall.lastCorrect === false, sources, seenIn, firstClip, ytSeen};
}

/** Answers grouped by topic, in time order. */
export function byTopic(answers: Answer[]): Map<string, Answer[]> {
  const m = new Map<string, Answer[]>();
  for (const a of [...answers].sort((x, y) => x.at - y.at)) (m.get(a.topic) || m.set(a.topic, []).get(a.topic)!).push(a);
  return m;
}

/**
 * Which question to ask next, among the kept questions on the topics in scope:
 * 1. a topic due for review (one you got wrong comes back first);
 * 2. a topic you've watched at least half of and haven't been asked about yet.
 * Topics in `avoid` (the clip you just watched) are skipped: a short gap makes it a real test.
 */
export function pickQuestion(
  questions: Question[], scope: Set<string>, avoid: Set<string>,
  data: Data, views: Views, answers: Map<string, Answer[]>, now = Date.now(),
): Question | null {
  const usable = questions.filter((q) => q.status === "ok" && scope.has(q.topic) && !avoid.has(q.topic));
  const topics = [...new Set(usable.map((q) => q.topic))];
  const topicById = new Map(data.topics.map((t) => [t.id, t]));
  const due: {id: string; when: number}[] = [];
  const fresh: {id: string; seen: number; order: number}[] = [];
  for (const id of topics) {
    const t = topicById.get(id);
    if (!t) continue;
    const st = topicState(t, data, views, answers.get(id), now);
    if (st.isDue) due.push({id, when: st.recall.due!});
    else if (st.recall.answered === 0 && st.seen >= 0.5) fresh.push({id, seen: st.seen, order: t.unit * 100 + t.order});
  }
  due.sort((a, b) => a.when - b.when);
  fresh.sort((a, b) => a.order - b.order);
  const topic = due[0]?.id ?? fresh[0]?.id;
  if (!topic) return null;
  // the question asked least often on that topic, so you see a different one each time
  const asked = new Map<string, number>();
  for (const a of answers.get(topic) || []) asked.set(a.qid, (asked.get(a.qid) || 0) + 1);
  const qs = usable.filter((q) => q.topic === topic);
  const least = Math.min(...qs.map((q) => asked.get(q.id) || 0));
  const pool = qs.filter((q) => (asked.get(q.id) || 0) === least);
  return pool[Math.floor(Math.random() * pool.length)];
}

export function unitTopics(data: Data, subject: string, unit: number) {
  return data.topics.filter((t) => t.subject === subject && t.unit === unit).sort((a, b) => a.order - b.order);
}

/** Safe marks for a unit's MCQ test (out of `of`, 30 by default), from your quiz answers.
 *  safe:   topics whose latest answer was right AND you said you were sure, with no miss in the two before it.
 *  likely: safe + a right-but-shaky topic counts 60% + an untested or missed topic 25% (a guess among four options). */
export function safeMarks(topicIds: string[], at: Map<string, Answer[]>, of = 30) {
  let safe = 0, shaky = 0, rest = 0, guessedRight = 0;
  for (const id of topicIds) {
    const a = (at.get(id) || []).slice(-3);
    const last = a[a.length - 1];
    if (last?.correct && last.sure === true && a.slice(0, -1).every((x) => x.correct)) safe++;
    else if (last?.correct) { shaky++; if (last.sure === false) guessedRight++; }
    else rest++;
  }
  const n = topicIds.length || 1;
  return {safe: Math.floor((of * safe) / n), likely: Math.round((of * (safe + 0.6 * shaky + 0.25 * rest)) / n), of,
    safeTopics: safe, shakyTopics: shaky, guessedRight, untested: rest};
}

export const SUBJ = ["drcs", "ppv", "bad", "bum", "es"];

/** The feed for a filter: full videos in story order, the recap, then the unit's short. */
export function feedFor(data: Data, f: Filter): Clip[] {
  return data.clips
    .filter((c) => data.videos[c.video]?.available)
    .filter((c) => (f.subject === "all" || c.subject === f.subject) && (!f.unit || c.unit === f.unit))
    .sort((x, y) =>
      SUBJ.indexOf(x.subject) - SUBJ.indexOf(y.subject) ||
      x.unit - y.unit ||
      (x.kind === y.kind ? 0 : x.kind === "full" ? -1 : 1) ||
      x.video.localeCompare(y.video) ||
      x.start - y.start);
}

/** Where to open the feed: the first clip you haven't finished. */
export function resumeIndex(list: Clip[], views: Views): number {
  const i = list.findIndex((c) => clipSeen(c, views) < SEEN);
  return i < 0 ? 0 : i;
}

export const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
