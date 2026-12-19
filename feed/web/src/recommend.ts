import type {Prefs} from "./likes";
// The recommender: decides the next card, one at a time, from what you've watched and answered.
//
// What's in it: not the whole syllabus. Each topic has a stage (data.plan, from the MCQ planner's unit dates and
// marks and your recorded lectures). The feed previews what the class reaches next, then what was just taught and the
// rest of the current unit, with a recall card from earlier units every few cards. Units not reached yet stay out;
// after a unit's MCQ test only its best shorts (1M+ views or ones you liked) come back as recall. Picking a unit at
// the top shows all of it, as before.
//
// Order (within the subject and unit you picked):
//   0. every few videos (quizGap: fewer when you scroll past them), a quiz card, if there's something worth asking (review due first);
//   0c. every 3 cards, a YouTube short on a focus topic: today's lecture, a topic you said you don't know,
//       a hard topic or a higher-credit subject (data.focus, worked out on the Mac);
//   1. the next part of the story you're watching, if you haven't seen it;
//   2. topics you haven't started, in syllabus order (a unit's intro first);
//   3. topics you've partly watched, resuming at the first unwatched second;
//   4. when nothing is left: a "complete" card, then recaps, due reviews, the short's clips, more quizzes.
// Casual scrolling (no unit picked) works in lanes, tuned every week from what you watch and skip (server/interest.mjs):
//   YouTube shorts on what's being taught are the main stream; your own explainer videos come every few cards (fewer
//   if you skipped most of them this week), always right after a wrong answer, and in full when you pick a unit;
//   spicy shorts, a topic meme now and then (😂), and a 🔮 sneak peek of a topic the class hasn't reached yet (the
//   surprise of meeting it later in a lecture: a 💡 déjà vu note says so, once per topic). Video styles you keep
//   skipping are ranked down. Once a week a "Your week" card shows the numbers and what changed.
// Never the same topic twice in a row (except the next part of one clip), and a topic you skipped
// stays away for 5 cards. Every card says why it's there.
import {Answer, Clip, Data, Filter, Interest, Lane, Question, SEEN, STAGE_RANK, STARTED, SUBJ, Stage, Views, clipSecs, clipSeen, pickQuestion, stageOf, topicState} from "./model";

export type ClipItem = {key: string; kind: "clip"; clip: Clip; from?: number; why: string; again?: boolean; pinned?: boolean; visited?: boolean; focus?: boolean; recall?: boolean; peek?: boolean};
export type QuizItem = {key: string; kind: "quiz"; q: Question; order: number[]; chosen: number | null; shownAt: number | null; why: string; visited?: boolean};
export type NoteItem = {key: string; kind: "note"; title: string; text: string; end?: boolean; visited?: boolean;
  /** shown once: this key is saved when you reach the card (see markOnce) */
  once?: string; mark?: string;
  /** stays until you swipe (a longer read) */
  stay?: boolean};
export type Item = ClipItem | QuizItem | NoteItem;

export type Ctx = {
  data: Data; views: Views; questions: Question[]; answers: Map<string, Answer[]>; filter: Filter;
  /** video → second → when it was last watched (ms) */
  lastAt: Record<string, Map<number, number>>;
  /** topic → index of the card where you skipped it (this session) */
  skipped: Map<string, number>;
  now: number;
  /** what your likes say (more from liked channels and topics; nothing marked "not for me") */
  prefs?: Prefs;
  /** a list you opened a short from (a search, a filter, a shelf): swiping goes through it in order */
  queue?: {title: string; clips: Clip[]};
  /** the weekly interest check from the Mac */
  interest?: Interest;
};

/** Cards that come once (the weekly note, each déjà vu): kept on this phone. */
const ONCE = "ss-once";
const onceSet = (): Record<string, number> => { try { return JSON.parse(ls(ONCE) || "{}"); } catch { return {}; } };
export const seenOnce = (k: string) => !!onceSet()[k];
export function markOnce(k: string) {
  const o = onceSet();
  o[k] = Date.now();
  for (const [x, at] of Object.entries(o)) if (Date.now() - at > 120 * 864e5) delete o[x]; // forget after four months
  try { localStorage.setItem(ONCE, JSON.stringify(o)); } catch { /* private mode */ }
}
/** this week's id: the Monday it started on */
const weekId = (now: number) => { const d = new Date(now); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

/** How often each lane comes while scrolling casually, from this week's skips (enough cards to tell, else the default).
 *  Your own videos: you said you skip them while scrolling and like them after a wrong answer, so they start sparse. */
const OWN_DEFAULT = 5, SPICY_DEFAULT = 5, MEME_DEFAULT = 9, PEEK_EVERY = 7;
function laneRate(it: Interest | undefined, l: Lane, min = 6): number | null {
  const s = it?.weeks?.[0]?.lanes?.[l];
  return s && s.shown >= min ? s.rate : null;
}
export function laneGaps(it?: Interest) {
  const own = laneRate(it, "own"), sh = laneRate(it, "short") ?? 0.15, sp = laneRate(it, "spicy"), mm = laneRate(it, "meme", 4);
  // your videos against YouTube shorts: how much more often you skip yours
  const more = own == null ? null : own - sh;
  return {
    own: more == null ? OWN_DEFAULT : own! >= 0.5 || more >= 0.3 ? 7 : more >= 0.15 ? 5 : more >= 0.05 ? 4 : 2,
    spicy: sp == null ? SPICY_DEFAULT : sp >= 0.5 ? 8 : sp >= 0.3 ? 6 : 4,
    meme: mm == null ? MEME_DEFAULT : mm >= 0.5 ? 15 : mm >= 0.3 ? 10 : 7,
    peek: PEEK_EVERY,
  };
}
/** A video style you skip more than the others (talking head, slides…) is ranked down; one you rarely skip, a little up. */
function stylePenalty(ctx: Ctx, c: Clip): number {
  const st = ctx.interest?.styles, s = c.yt?.style ? st?.[c.yt.style] : null;
  if (!st || !s || s.shown < 6) return 0;
  let shown = 0, skipped = 0;
  for (const x of Object.values(st)) { shown += x.shown; skipped += x.skipped; }
  const avg = shown ? skipped / shown : 0;
  return Math.max(-1, Math.min(2.5, (s.rate - avg) * 5));
}
const pct = (r: number | null | undefined) => (r == null ? "–" : `${Math.round(r * 100)}%`);
/** The "Your week" card: the numbers, and what the feed does about them. */
function weekNote(ctx: Ctx): NoteItem | null {
  const it = ctx.interest, w = it?.weeks?.[0]?.lanes, p = it?.weeks?.[1]?.lanes;
  if (!it || !w) return null;
  const total = Object.values(w).reduce((n, l) => n + l.shown, 0);
  if (total < 15) return null;
  const id = `week:${weekId(ctx.now)}`;
  if (seenOnce(id)) return null;
  const g = laneGaps(it);
  const line = (l: Lane, name: string) => {
    const a = w[l];
    if (!a.shown) return null;
    const was = p?.[l]?.shown ? ` (week before ${pct(p[l].rate)})` : "";
    return `${name}: ${a.shown} seen, ${pct(a.rate)} skipped${was}.`;
  };
  const lines = [line("own", "Your videos"), line("short", "YouTube shorts"), line("spicy", "Spicy"), line("meme", "Memes")].filter(Boolean);
  const styles = Object.entries(it.styles || {}).filter(([, s]) => s.shown >= 6).sort((a, b) => b[1].rate - a[1].rate);
  const boring = styles[0] && styles[0][1].rate >= 0.4 ? styles[0][0].replace(/_/g, " ") : null;
  const now = [`your videos every ${g.own} cards (and always after a wrong answer)`, `spicy every ${g.spicy}`, `a meme every ${g.meme}`, `a sneak peek every ${g.peek}`];
  return {key: key("week"), kind: "note", once: id, mark: "📊", stay: true, title: "Your week",
    text: `${lines.join(" ")}${boring ? ` You skip ${boring} videos most, so they come later.` : ""} From now: ${now.join(", ")}.`};
}
/** 💡 a topic taught in class this week that you met in the feed first */
function dejavuNote(ctx: Ctx, items: Item[]): NoteItem | null {
  // one every 6 cards at most; the ones you met in a YouTube short first (the real surprise)
  let since = 0;
  for (let k = items.length - 1; k >= 0 && !(items[k].kind === "note" && (items[k] as NoteItem).once?.startsWith("dejavu:")); k--) since++;
  const had = items.filter((x) => x.kind === "note" && x.once?.startsWith("dejavu:")).length;
  if (had >= 2 || (had && since < 8)) return null; // two a session at most; the rest come next time
  for (const d of [...(ctx.interest?.dejavu || [])].sort((a, b) => Number(a.own) - Number(b.own))) {
    const id = `dejavu:${d.topic}`;
    if (seenOnce(id) || items.some((x) => x.kind === "note" && x.once === id)) continue;
    const days = Math.max(1, Math.round((d.taughtAt - d.firstAt) / 864e5));
    const when = new Date(d.taughtAt).toLocaleDateString(undefined, {weekday: "long"});
    const what = d.own ? "in one of your videos" : d.title ? `in “${d.title}”` : "in a short";
    return {key: key("dejavu"), kind: "note", once: id, mark: "💡", stay: true, title: "Déjà vu",
      text: `${d.name} came up in ${when}'s lecture. You'd met it ${days} day${days > 1 ? "s" : ""} before, ${what}.`};
  }
  return null;
}

/** Quiz cards come as often as you seem keen on them: answering one raises the keenness, scrolling past lowers it.
 *  Keen 0.75+ → a quiz every 4 videos; 0.5+ → 6; 0.3+ → 9; below → 14. At least QUIZ_MIN_MS between quizzes,
 *  and after a long break the keenness drifts back to the middle, so a bad evening doesn't switch quizzes off. */
const KEEN = "ss-quiz-keen", KEEN_AT = "ss-quiz-at";
const QUIZ_MIN_MS = 3 * 60_000;
const ls = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
export function quizKeen(now = Date.now()): number {
  const raw = ls(KEEN), at = Number(ls(KEEN_AT)) || 0;
  const k = raw === null || !isFinite(Number(raw)) ? 0.6 : Number(raw);
  const hours = at ? Math.max(0, (now - at) / 3.6e6) : 0;
  return 0.55 + (k - 0.55) * Math.pow(0.5, hours / 12);
}
/** answered: you tapped an option (or "I don't know"); false: you scrolled past the quiz */
export function noteQuiz(answered: boolean) {
  const now = Date.now(), k = quizKeen(now) * 0.7 + (answered ? 0.3 : 0);
  try { localStorage.setItem(KEEN, k.toFixed(3)); localStorage.setItem(KEEN_AT, String(now)); } catch { /* private mode */ }
}
export const quizGap = (k = quizKeen()) => (k >= 0.75 ? 4 : k >= 0.5 ? 6 : k >= 0.3 ? 9 : 14);
const SKIP_GAP = 5;
const stage = (ctx: Ctx, c: {topic: string; subject: string; unit: number}): Stage => stageOf(ctx.data, c.topic, c.subject, c.unit);
/** the shorts worth bringing back after a unit's test: a million views, or ones you liked */
const important = (ctx: Ctx, c: Clip) => (c.yt?.views ?? 0) >= 1e6 || (ctx.prefs?.boost(c) ?? 0) > 0.5;
/** Whether a clip belongs in the feed now. A unit you picked at the top shows everything. */
function current(ctx: Ctx, c: Clip): boolean {
  if (ctx.filter.unit) return true;
  const st = stage(ctx, c);
  if (st === "later") return false;
  if (st === "done") return !!c.yt && important(ctx, c);
  return true;
}
const STAGE_WHY: Partial<Record<Stage, string>> = {next: "👀 Coming up in class", now: "Just taught", recall: "Recall", taught: "Taught this unit"};
let seq = 0;
const key = (s: string) => `${s}~${Date.now().toString(36)}${(seq++).toString(36)}`;

const shuffle = (n: number) => {
  const a = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const inScope = (f: Filter, subject: string, unit: number) => (f.subject === "all" || subject === f.subject) && (!f.unit || unit === f.unit);

/** Clips that can be played, in story order (full videos before shorts). */
function playable(data: Data) {
  return data.clips
    .filter((c) => data.videos[c.video]?.available)
    .sort((x, y) => SUBJ.indexOf(x.subject) - SUBJ.indexOf(y.subject) || x.unit - y.unit ||
      (x.kind === y.kind ? 0 : x.kind === "full" ? -1 : 1) || x.video.localeCompare(y.video) || x.start - y.start);
}

/** Approved YouTube shorts in the chosen subject and unit, best first. */
const focusOf = (ctx: Ctx, topic: string) => ctx.data.focus?.[topic]?.w ?? 0;
/** popular shorts first in the focus and recall slots: 100k+ views well ahead, 1M+ further */
const popular = (c: Clip) => ((c.yt?.views ?? 0) >= 1e6 ? 4 : (c.yt?.views ?? 0) >= 1e5 ? 3 : 0);
const liked = (ctx: Ctx, c: Clip) => (c.yt?.score ?? 0) + (ctx.prefs?.boost(c) ?? 0) + focusOf(ctx, c.topic) * 0.8 - stylePenalty(ctx, c);
function ytClips(ctx: Ctx): Clip[] {
  return (ctx.data.yt || []).filter((c) => !c.yt?.spicy && inScope(ctx.filter, c.subject, c.unit) && !ctx.prefs?.hidden(c) && current(ctx, c))
    .sort((a, b) => liked(ctx, b) - liked(ctx, a));
}
/** spicy shorts (games, AI, viral, megaprojects): one every few cards keeps the feed fun */
const SPICY_EVERY = 5;
/** a focus short (today's lecture, your "don't know" box, hard topics) every few cards */
const FOCUS_EVERY = 3;
/** a recall card (earlier units) every few cards */
const RECALL_EVERY = 4;
const FOCUS_MIN = 1.8; // a hard topic in either subject, or anything a lecture or your box lifted
function spicyClips(ctx: Ctx, meme = false): Clip[] {
  return (ctx.data.yt || []).filter((c) => c.yt?.spicy && !!c.yt.meme === meme && inScope(ctx.filter, c.subject, c.unit) && !ctx.prefs?.hidden(c) && current(ctx, c))
    .sort((a, b) => liked(ctx, b) - liked(ctx, a));
}

/** Where to pick a clip up again: a little before the first unwatched second, if it's partly seen. */
export function resumeFrom(c: Clip, views: Views): number | undefined {
  const seen = clipSeen(c, views);
  if (seen < STARTED || seen >= SEEN) return undefined;
  const [a, b] = clipSecs(c);
  const m = views[c.video];
  // the first unwatched second (a gap in the opening seconds doesn't count), backed up 2 s for context
  for (let s = a + 2; s < b; s++) {
    if (!(m?.get(s))) return s < b - 3 ? Math.max(c.start, s - 2) : undefined;
  }
  return undefined;
}

const clipItem = (c: Clip, why: string, views: Views, extra: Partial<ClipItem> = {}): ClipItem => {
  const from = resumeFrom(c, views);
  const left = from !== undefined ? Math.round(c.end - from) : 0;
  return {key: key(c.id), kind: "clip", clip: c, from, why: from !== undefined && !extra.again ? `${why} · ${left} s left` : why, ...extra};
};

function quizItem(q: Question, ctx: Ctx): QuizItem {
  const st = ctx.answers.get(q.topic) || [];
  const last = st[st.length - 1];
  const name = ctx.data.topics.find((t) => t.id === q.topic)?.name ?? "";
  const why = last && !last.correct ? `Again: ${name}` : st.length ? `Review due: ${name}` : `Quick check: ${name}`;
  return {key: key(`quiz-${q.id}`), kind: "quiz", q, order: shuffle(q.options.length), chosen: null, shownAt: null, why};
}

/** The first card when the feed opens: a clip you picked, or where you left off, or the next one. */
export function firstItem(ctx: Ctx, pick?: Clip | null): Item | null {
  if (pick && ctx.queue) return clipItem(pick, `${ctx.queue.title} · ${ctx.queue.clips.findIndex((c) => c.id === pick.id) + 1} of ${ctx.queue.clips.length}`, ctx.views);
  if (pick) return clipItem(pick, "You picked this", ctx.views);
  // where you left off: the clip you watched most recently, if it isn't finished
  let latest: {video: string; sec: number; at: number} | null = null;
  for (const [video, m] of Object.entries(ctx.lastAt)) {
    for (const [sec, at] of m) if (!latest || at > latest.at) latest = {video, sec, at};
  }
  if (latest) {
    const c = playable(ctx.data).find((x) => x.video === latest!.video && latest!.sec >= x.start - 1 && latest!.sec < x.end);
    if (c && inScope(ctx.filter, c.subject, c.unit) && clipSeen(c, ctx.views) < SEEN) return clipItem(c, "Pick up where you left off", ctx.views);
  }
  return nextItem([], -1, ctx);
}

/** The card to show after card i. Pure, apart from the random choice of question and option order. */
export function nextItem(items: Item[], i: number, ctx: Ctx): Item | null {
  const {data, views, filter} = ctx;
  // (no question about the short you just watched: removed 14 Dec 2026, the owner found it boring and sometimes off-subject)
  if (ctx.queue) { // swiping through the list you opened it from, in its order
    let last: Clip | null = null;
    for (let k = i; k >= 0; k--) { const it = items[k]; if (it.kind === "clip") { last = it.clip; break; } }
    const at = last ? ctx.queue.clips.findIndex((c) => c.id === last!.id) : -1;
    const n = ctx.queue.clips.slice(at + 1).find((c) => !items.some((x) => x.kind === "clip" && x.clip.id === c.id));
    if (n) return clipItem(n, `${ctx.queue.title} · ${ctx.queue.clips.indexOf(n) + 1} of ${ctx.queue.clips.length}`, views);
    if (items.some((x) => x.kind === "note" && x.end)) return null;
    return {key: key("qend"), kind: "note", end: true, title: "End of the list", text: `That's all of “${ctx.queue.title}”. Tap ✕ at the top to go back to your feed.`};
  }
  const clips = playable(data).filter((c) => inScope(filter, c.subject, c.unit) && current(ctx, c));
  const cur = items[i];
  // casual scrolling: no unit picked. Then your own videos are one lane among several, not the backbone.
  const casual = !filter.unit;
  const gaps = laneGaps(ctx.interest);
  const sinceWhere = (hit: (it: Item) => boolean) => {
    let n = 0;
    for (let k = i; k >= 0 && !hit(items[k]); k--) if (items[k].kind === "clip") n++;
    return n;
  };
  const inFeed = (c: Clip) => items.some((x) => x.kind === "clip" && x.clip.id === c.id);
  // the weekly card, then déjà vu notes, after the first card or two (never two notes in a row)
  if (casual && i >= 1 && cur?.kind !== "note") {
    const n = weekNote(ctx) ?? (i >= 2 ? dejavuNote(ctx, items) : null);
    if (n && !items.some((x) => x.kind === "note" && x.once === n.once)) return n;
  }
  const topicsAhead = new Set(items.slice(Math.max(0, i)).flatMap((x) => (x.kind === "clip" ? [x.clip.topic] : x.kind === "quiz" ? [x.q.topic] : [])));
  const skippedNow = new Set([...ctx.skipped].filter(([, at]) => i - at < SKIP_GAP).map(([t]) => t));
  const blocked = (t: string) => topicsAhead.has(t) || skippedNow.has(t);
  const answersOf = (t: string) => ctx.answers.get(t) || [];

  // 0. a quiz card every few videos
  let since = 0;
  for (let k = i; k >= 0 && items[k].kind !== "quiz"; k--) if (items[k].kind === "clip") since++;
  const scopeTopics = new Set(data.topics.filter((t) => inScope(filter, t.subject, t.unit)).map((t) => t.id));
  const ask = (avoid: Set<string>) => pickQuestion(ctx.questions, scopeTopics, avoid, data, views, ctx.answers, ctx.now);
  // the story's next clip is worked out first, so a quiz never takes its topic just before it
  const story = storyNext(items, i, ctx, clips, topicsAhead, skippedNow);
  const avoidNow = new Set([...(cur?.kind === "clip" ? [cur.clip.topic] : []), ...(story ? [story.clip.topic] : [])]);
  const lastQuizAt = Number(ls(KEEN_AT)) || 0;
  if (since >= quizGap() && ctx.now - lastQuizAt >= QUIZ_MIN_MS) {
    const q = ask(avoidNow);
    if (q) return quizItem(q, ctx);
  }

  // 0b. a spicy short every few cards, between stories
  let sinceSpicy = 0;
  for (let k = i; k >= 0 && !(items[k].kind === "clip" && (items[k] as ClipItem).clip.yt?.spicy); k--) if (items[k].kind === "clip") sinceSpicy++;
  if (sinceSpicy >= (casual ? gaps.spicy : SPICY_EVERY) && !story?.why.startsWith("Next part")) {
    const sp = spicyClips(ctx).find((c) => clipSeen(c, views) < SEEN && !inFeed(c));
    if (sp) return clipItem(sp, `🌶 Spicy · ${data.topics.find((t) => t.id === sp.topic)?.name ?? ""}`, views);
  }
  // 0b'. a topic meme now and then (only ones the AI check found genuinely funny and tied to a syllabus idea)
  const sinceMeme = sinceWhere((x) => x.kind === "clip" && !!x.clip.yt?.meme);
  if (sinceMeme >= gaps.meme && !story?.why.startsWith("Next part")) {
    const mm = spicyClips(ctx, true).find((c) => clipSeen(c, views) < SEEN && !inFeed(c) && !blocked(c.topic));
    if (mm) return clipItem(mm, `😂 ${data.topics.find((t) => t.id === mm.topic)?.name ?? ""}`, views);
  }
  // 0b''. a sneak peek: a popular short on a topic the class hasn't reached yet (meeting it first here is the fun part)
  if (casual) {
    const sincePeek = sinceWhere((x) => x.kind === "clip" && !!x.peek);
    if (sincePeek >= gaps.peek && !story?.why.startsWith("Next part")) {
      const pk = (data.yt || []).filter((c) => !c.yt?.spicy && stage(ctx, c) === "later" && inScope(filter, c.subject, c.unit) && !ctx.prefs?.hidden(c)
        && (c.yt?.views ?? 0) >= 5e4 && clipSeen(c, views) < STARTED && !inFeed(c) && !blocked(c.topic))
        .sort((a, b) => liked(ctx, b) + popular(b) - (liked(ctx, a) + popular(a)))[0];
      if (pk) {
        const u = data.units.find((x) => x.subject === pk.subject && x.unit === pk.unit);
        return clipItem(pk, `🔮 Sneak peek · not taught yet (${u?.subjectName ?? ""} Unit ${pk.unit}): ${data.topics.find((t) => t.id === pk.topic)?.name ?? ""}`, views, {peek: true});
      }
    }
  }

  // 0c. a short on a focus topic every few cards (not in the middle of a story)
  let sinceFocus = 0;
  for (let k = i; k >= 0 && !(items[k].kind === "clip" && (items[k] as ClipItem).focus); k--) if (items[k].kind === "clip") sinceFocus++;
  if (sinceFocus >= FOCUS_EVERY && !story?.why.startsWith("Next part")) {
    const fc = ytClips(ctx).filter((c) => focusOf(ctx, c.topic) >= FOCUS_MIN && !blocked(c.topic) && clipSeen(c, views) < SEEN
      && !items.some((x) => x.kind === "clip" && x.clip.id === c.id))
      .sort((a, b) => liked(ctx, b) + focusOf(ctx, b.topic) + popular(b) - (liked(ctx, a) + focusOf(ctx, a.topic) + popular(a)))[0];
    if (fc) {
      const name = data.topics.find((t) => t.id === fc.topic)?.name ?? "";
      const why = data.focus?.[fc.topic]?.why ?? "Focus";
      return clipItem(fc, `🎯 ${name} · ${why}`, views, {focus: true});
    }
  }

  // 0d. a recall card every few cards: a short from an earlier unit (or one taught earlier in this unit)
  if (!filter.unit) {
    let sinceRecall = 0;
    for (let k = i; k >= 0 && !(items[k].kind === "clip" && (items[k] as ClipItem).recall); k--) if (items[k].kind === "clip") sinceRecall++;
    if (sinceRecall >= RECALL_EVERY && !story?.why.startsWith("Next part")) {
      const rc = ytClips(ctx).filter((c) => ["recall", "taught", "done"].includes(stage(ctx, c)) && !blocked(c.topic) && clipSeen(c, views) < SEEN
        && !items.some((x) => x.kind === "clip" && x.clip.id === c.id))
        .sort((a, b) => liked(ctx, b) + popular(b) - (liked(ctx, a) + popular(a)))[0];
      if (rc) {
        const name = data.topics.find((t) => t.id === rc.topic)?.name ?? "";
        const u = data.units.find((x) => x.subject === rc.subject && x.unit === rc.unit);
        return clipItem(rc, `🔁 Recall · ${u?.subjectName ?? ""} Unit ${rc.unit}${stage(ctx, rc) === "done" ? " (test done)" : ""}: ${name}`, views, {recall: true});
      }
    }
  }

  // casual: your own videos only every few cards (the story continues only if you watched the last part);
  // the rest of the time a YouTube short on what's being taught, best first
  const sinceOwn = sinceWhere((x) => x.kind === "clip" && (!x.clip.yt || !!x.clip.yt.own));
  if (casual && sinceOwn < gaps.own - 1) {
    const recent = new Set(items.slice(Math.max(0, i - 3), i + 1).flatMap((x) => (x.kind === "clip" ? [x.clip.topic] : [])));
    const STAGE_PULL: Partial<Record<Stage, number>> = {next: 3, now: 3, unit: 2, taught: 1.5, recall: 0.5};
    const sh = ytClips(ctx).filter((c) => clipSeen(c, views) < SEEN && !inFeed(c) && !blocked(c.topic) && !recent.has(c.topic))
      .map((c) => ({c, r: liked(ctx, c) + popular(c) + (STAGE_PULL[stage(ctx, c)] ?? 0)}))
      .sort((a, b) => b.r - a.r)[0]?.c;
    if (sh) {
      const sw = STAGE_WHY[stage(ctx, sh)];
      const name = data.topics.find((t) => t.id === sh.topic)?.name ?? "";
      return clipItem(sh, sw ? `${sw}: ${name}` : `Short: ${name}`, views);
    }
  }

  // 1. the next part of the story
  if (story) return story;

  // 2 and 3. topics not started, then partly seen, in syllabus order
  // what's coming in class first, then what was just taught, the rest of the unit, then earlier units (not reached
  // and tested units stay out, unless you picked a unit)
  const rank = (t: {id: string}) => (filter.unit ? 0 : STAGE_RANK[stageOf(data, t.id)]);
  const ordered = data.topics.filter((t) => inScope(filter, t.subject, t.unit) && (filter.unit || rank(t) <= STAGE_RANK.recall))
    .sort((a, b) => rank(a) - rank(b) || SUBJ.indexOf(a.subject) - SUBJ.indexOf(b.subject) || a.unit - b.unit || a.order - b.order);
  const states = new Map(ordered.map((t) => [t.id, topicState(t, data, views, answersOf(t.id), ctx.now)]));
  const mainClips = (topic: string) => clips.filter((c) => c.topic === topic && c.kind === "full");
  const shortsFor = (topic: string) => ytClips(ctx).filter((c) => c.topic === topic && clipSeen(c, views) < SEEN && !inFeed(c));
  const known = (t: string) => states.get(t)!.recall.lastCorrect === true;

  // casual: your own video's turn. The next one in story order that isn't finished (what's being taught first).
  if (casual && sinceOwn >= gaps.own - 1) {
    for (const t of ordered) {
      if (known(t.id) || blocked(t.id)) continue;
      const c = mainClips(t.id).find((x) => clipSeen(x, views) < SEEN && !inFeed(x));
      if (!c) continue;
      const sw = STAGE_WHY[stageOf(data, t.id)];
      return clipItem(c, `${clipSeen(c, views) >= STARTED ? "Finish" : sw ?? "Your video"}: ${t.name}`, views);
    }
  }
  for (const t of ordered) {
    const s = states.get(t.id)!;
    if (s.status === "coming" || s.seen >= STARTED || known(t.id) || blocked(t.id)) continue;
    const first = mainClips(t.id)[0] ?? shortsFor(t.id)[0];
    if (!first) continue;
    // a unit's intro comes before its first topic, if nothing in the unit is started yet
    const unitFresh = ordered.filter((x) => x.subject === t.subject && x.unit === t.unit).every((x) => states.get(x.id)!.seen < STARTED);
    const intro = clips.find((c) => c.topic === "intro" && c.kind === "full" && c.subject === t.subject && c.unit === t.unit);
    const u = data.units.find((x) => x.subject === t.subject && x.unit === t.unit)!;
    if (unitFresh && intro && clipSeen(intro, views) < SEEN && !topicsAhead.has("intro")) {
      return clipItem(intro, `Start of ${u.subjectName} Unit ${u.unit}`, views);
    }
    // with several units in the feed, say when a new one begins
    const sw = !filter.unit ? STAGE_WHY[stageOf(data, t.id)] : undefined;
    const why = sw ? `${sw}: ${t.name}` : unitFresh && !filter.unit && i >= 0 ? `Start of ${u.subjectName} Unit ${u.unit}: ${t.name}` : `New: ${t.name}`;
    return clipItem(first, why, views);
  }
  for (const t of ordered) {
    const s = states.get(t.id)!;
    if (s.status === "coming" || s.seen >= SEEN || known(t.id) || blocked(t.id)) continue;
    const c = mainClips(t.id).find((x) => clipSeen(x, views) < SEEN);
    if (c) return clipItem(c, `Finish: ${t.name}`, views);
  }
  return endItem(items, i, ctx, clips, blocked, (t) => skippedNow.has(t), avoidNow, ask, ordered);
}

/** When everything in scope is seen: a "complete" note once, then recaps, due reviews, the short's clips, more quizzes. */
function endItem(items: Item[], i: number, ctx: Ctx, clips: Clip[], blocked: (t: string) => boolean, skipped: (t: string) => boolean, avoidNow: Set<string>,
  ask: (avoid: Set<string>) => Question | null, ordered: {id: string; name: string}[]): Item | null {
  const {data, views, filter} = ctx;
  const topicsAhead = new Set(items.slice(Math.max(0, i)).flatMap((x) => (x.kind === "clip" ? [x.clip.topic] : [])));
  const answersOf = (t: string) => ctx.answers.get(t) || [];
  if (!items.some((x) => x.kind === "note" && x.key.startsWith("done~"))) {
    const u = filter.unit ? data.units.find((x) => (filter.subject === "all" || x.subject === filter.subject) && x.unit === filter.unit) : null;
    const where = u ? `${u.subjectName} Unit ${u.unit}` : filter.subject === "all" ? "both subjects" : filter.subject.toUpperCase();
    return {key: key("done"), kind: "note", title: `${where}: all seen`,
      text: "You've watched every topic here. From now on: recaps, reviews when they're due, and other takes on each topic (YouTube shorts you approved, and the short version)."};
  }
  const recap = clips.find((c) => c.topic === "review" && c.kind === "full" && clipSeen(c, views) < SEEN && !topicsAhead.has("review"));
  if (recap) return clipItem(recap, "Recap of the unit", views);
  const due = ask(avoidNow);
  if (due && answersOf(due.topic).length) return quizItem(due, ctx);
  // approved YouTube shorts you haven't seen, in syllabus order, best first: another take on each topic
  const yts = ytClips(ctx);
  for (const t of ordered) {
    if (blocked(t.id)) continue;
    const y = yts.find((c) => c.topic === t.id && clipSeen(c, views) < SEEN);
    if (y) return clipItem(y, `Another take: ${t.name}`, views);
  }
  const extra = clips.find((c) => c.kind === "short" && c.topic !== "intro" && clipSeen(c, views) < SEEN && !blocked(c.topic));
  if (extra) return clipItem(extra, "Second look, from the short", views);
  if (due) return quizItem(due, ctx);
  // nothing else left: a short on the topic you just saw beats ending early (skipped topics still stay away)
  const last = yts.find((c) => clipSeen(c, views) < SEEN && !skipped(c.topic) && !items.some((x) => x.kind === "clip" && x.clip.id === c.id && i - items.indexOf(x) < 1));
  if (last) return clipItem(last, `Another take: ${data.topics.find((t) => t.id === last.topic)?.name ?? ""}`, views);
  if (items.some((x) => x.kind === "note" && x.end)) return null;
  return {key: key("end"), kind: "note", end: true, title: "All caught up",
    text: "Nothing new and no reviews due right now. Come back tomorrow, or pick another unit at the top."};
}

/** The next clip of the video you're watching, if you haven't seen it (the recap only once the unit is all started). */
function storyNext(items: Item[], i: number, ctx: Ctx, clips: Clip[], topicsAhead: Set<string>, skippedNow: Set<string>): ClipItem | null {
  const {data, views} = ctx;
  let lastClip: Clip | null = null;
  for (let k = i; k >= 0; k--) {
    const it = items[k];
    if (it.kind === "clip") { lastClip = it.again ? null : it.clip; break; }
    if (it.kind === "note" && !it.once) break;
  }
  // casual scrolling: a story you skipped out of doesn't carry on
  if (lastClip && !ctx.filter.unit && ctx.skipped.has(lastClip.topic)) lastClip = null;
  if (lastClip) {
    const n = clips.find((c) => c.video === lastClip!.video && c.start >= lastClip!.end - 0.5);
    const sameTopic = n && n.topic === lastClip.topic;
    if (n && clipSeen(n, views) < SEEN && !skippedNow.has(n.topic) && (sameTopic || !topicsAhead.has(n.topic)) && n.topic !== "intro") {
      if (n.topic === "review") {
        // the recap comes once the unit's topics are all at least partly seen
        const unitDone = data.topics.filter((t) => t.subject === n.subject && t.unit === n.unit)
          .every((t) => topicState(t, data, views).seen >= STARTED);
        if (unitDone) return clipItem(n, n.kind === "short" ? "End of the short" : "Recap of the unit", views);
      } else {
        const name = data.topics.find((t) => t.id === n.topic)?.name ?? "";
        return clipItem(n, sameTopic ? `Next part: ${name}` : `Next in the story: ${name}`, views);
      }
    }
  }
  return null;
}
