// Everything you can watch, as one list for the Home screen: your full videos, their topic clips, and the
// YouTube shorts you approved. Plus YouTube-style filters (upload date, type, duration, features, sort).
import {Clip, Data, Filter, SEEN, STARTED, Views, clipSecs} from "./model";
import {thumbSrc} from "./media";
import {likeOf} from "./likes";

export type Entry = {
  key: string;
  kind: "video" | "clip" | "yt";
  /** what plays, in order: a full video is all its clips; a clip or a YouTube short is just itself */
  clips: Clip[];
  title: string;
  /** channel, or where in the syllabus it's from */
  by: string;
  subject: string; unit: number; topics: string[];
  secs: number; thumb: string | null; vertical: boolean;
  mine: boolean;
  views: number | null; likes: number | null; published: number | null;
  anim: boolean; hd: boolean; trending: boolean; spicy: boolean;
  score: number;
};

const SUBJ = ["drcs", "ppv", "bad", "bum", "es"];
const thumbUrl = (c: Clip) => (c.yt ? c.yt.thumb : c.thumb ? thumbSrc(c.thumb) : null);

export function buildCatalog(data: Data): Entry[] {
  const out: Entry[] = [];
  const unitName = (s: string, u: number) => data.units.find((x) => x.subject === s && x.unit === u);
  // your full videos (the short versions too), each with its clips as chapters
  for (const [vid, v] of Object.entries(data.videos)) {
    if (!v.available) continue;
    const clips = data.clips.filter((c) => c.video === vid).sort((a, b) => a.start - b.start);
    if (!clips.length) continue;
    const u = unitName(v.subject, v.unit);
    out.push({
      key: `v:${vid}`, kind: "video", clips, title: v.title,
      by: `${u?.subjectName ?? v.subject.toUpperCase()} · Unit ${v.unit}${v.kind === "short" ? " · short version" : v.kind === "lecture" ? " · your lecture, NotebookLM short" : ""}`,
      subject: v.subject, unit: v.unit, topics: [...new Set(clips.map((c) => c.topic))],
      secs: Math.round(clips[clips.length - 1].end - clips[0].start), thumb: thumbUrl(clips[1] ?? clips[0]), vertical: v.kind === "lecture",
      mine: true, views: null, likes: null, published: v.published ?? null, anim: true, hd: true, trending: false, spicy: false, score: 0,
    });
  }
  // each topic clip of the full videos (the short versions' clips stay inside their video)
  for (const c of data.clips) {
    if (!data.videos[c.video]?.available || c.kind !== "full" || data.videos[c.video].kind === "lecture") continue;   // a lecture short is one clip: listed once, as its video
    const u = unitName(c.subject, c.unit);
    out.push({
      key: `c:${c.id}`, kind: "clip", clips: [c], title: c.parts > 1 ? `${c.title} (part ${c.part})` : c.title,
      by: `${u?.subjectName ?? ""} · Unit ${c.unit} · ${u?.name ?? ""}`,
      subject: c.subject, unit: c.unit, topics: [c.topic], secs: Math.round(c.end - c.start), thumb: thumbUrl(c), vertical: false,
      mine: true, views: null, likes: null, published: data.videos[c.video].published ?? null, anim: true, hd: true, trending: false, spicy: false, score: 0,
    });
  }
  // approved YouTube shorts
  for (const c of data.yt || []) {
    const y = c.yt!;
    out.push({
      key: `y:${y.id}`, kind: "yt", clips: [c], title: c.title, by: y.channel,
      subject: c.subject, unit: c.unit, topics: [c.topic], secs: Math.round(c.end), thumb: y.thumb, vertical: y.h > y.w * 1.2,
      mine: false, views: y.views ?? null, likes: y.likes ?? null, published: y.published ?? null,
      anim: /3D/.test(y.flags || ""), hd: !!y.hd, trending: /trend/.test(y.flags || ""), spicy: !!y.spicy, score: y.score,
    });
  }
  return out;
}

/** Share of an entry's seconds you've watched (0..1). */
export function entrySeen(e: Entry, views: Views): number {
  let n = 0, tot = 0;
  for (const c of e.clips) {
    const [a, b] = clipSecs(c);
    const m = views[c.video];
    tot += b - a;
    if (m) for (let s = a; s < b; s++) if ((m.get(s) || 0) > 0) n++;
  }
  return tot ? n / tot : 0;
}

export const inFilter = (f: Filter, e: {subject: string; unit: number}) =>
  (f.subject === "all" || e.subject === f.subject) && (!f.unit || e.unit === f.unit);

// ---------- YouTube-style filters ----------
export type Opts = {
  date: "any" | "today" | "week" | "month" | "year";
  type: "all" | "videos" | "shorts";
  source: "all" | "mine" | "youtube";
  duration: "any" | "under1" | "1to4" | "over4";
  watched: "any" | "new" | "partly" | "seen";
  features: ("3d" | "hd" | "trending" | "spicy")[];
  sort: "relevance" | "date" | "views" | "rating" | "liked";
};
export const DEFAULT_OPTS: Opts = {date: "any", type: "all", source: "all", duration: "any", watched: "any", features: [], sort: "relevance"};

export const OPT_GROUPS: {key: keyof Opts; label: string; options: [string, string][]; multi?: boolean}[] = [
  {key: "date", label: "Upload date", options: [["any", "Any time"], ["today", "Today"], ["week", "This week"], ["month", "This month"], ["year", "This year"]]},
  {key: "type", label: "Type", options: [["all", "All"], ["videos", "Videos"], ["shorts", "Shorts"]]},
  {key: "source", label: "From", options: [["all", "All"], ["mine", "My videos"], ["youtube", "YouTube"]]},
  {key: "duration", label: "Duration", options: [["any", "Any"], ["under1", "Under 1 minute"], ["1to4", "1–4 minutes"], ["over4", "Over 4 minutes"]]},
  {key: "watched", label: "Watched", options: [["any", "Any"], ["new", "Not watched"], ["partly", "Partly watched"], ["seen", "Watched"]]},
  {key: "features", label: "Features", options: [["3d", "3D / animated"], ["hd", "HD"], ["trending", "Trending"], ["spicy", "Spicy"]], multi: true},
  {key: "sort", label: "Sort by", options: [["relevance", "Relevance"], ["date", "Upload date"], ["views", "View count"], ["rating", "Rating"], ["liked", "Your likes"]]},
];

export function activeCount(o: Opts): number {
  return (Object.keys(DEFAULT_OPTS) as (keyof Opts)[]).filter((k) =>
    k === "features" ? o.features.length > 0 : o[k] !== DEFAULT_OPTS[k]).length;
}

const DAY = 86400000;
const SINCE = {any: Infinity, today: DAY, week: 7 * DAY, month: 31 * DAY, year: 366 * DAY};

/** Filter and sort entries (relevance keeps the order given). */
export function applyOpts(list: Entry[], o: Opts, views: Views, query = "", now = Date.now()): Entry[] {
  const q = query.trim().toLowerCase();
  const out = list.filter((e) => {
    if (q && !`${e.title} ${e.by}`.toLowerCase().includes(q)) return false;
    if (o.date !== "any" && (!e.published || now - e.published > SINCE[o.date])) return false;
    if (o.type === "shorts" && !e.vertical) return false;
    if (o.type === "videos" && e.vertical) return false;
    if (o.source === "mine" && !e.mine) return false;
    if (o.source === "youtube" && e.mine) return false;
    if (o.duration === "under1" && e.secs >= 60) return false;
    if (o.duration === "1to4" && (e.secs < 60 || e.secs > 240)) return false;
    if (o.duration === "over4" && e.secs <= 240) return false;
    if (o.features.includes("3d") && !e.anim) return false;
    if (o.features.includes("hd") && !e.hd) return false;
    if (o.features.includes("trending") && !e.trending) return false;
    if (o.features.includes("spicy") && !e.spicy) return false;
    if (o.watched !== "any") {
      const s = entrySeen(e, views);
      if (o.watched === "new" && s >= STARTED) return false;
      if (o.watched === "partly" && (s < STARTED || s >= SEEN)) return false;
      if (o.watched === "seen" && s < SEEN) return false;
    }
    return true;
  });
  const rate = (e: Entry) => (e.likes != null && e.views ? e.likes / e.views : -1);
  if (o.sort === "date") out.sort((a, b) => (b.published ?? 0) - (a.published ?? 0));
  if (o.sort === "views") out.sort((a, b) => (b.views ?? -1) - (a.views ?? -1));
  if (o.sort === "rating") out.sort((a, b) => rate(b) - rate(a));
  if (o.sort === "liked") {
    const mine = (e: Entry) => likeOf(e.clips[0].yt ? `yt:${e.clips[0].yt.id}` : `clip:${e.clips[0].id}`);
    out.sort((a, b) => mine(b) - mine(a) || (b.views ?? -1) - (a.views ?? -1));
  }
  return out;
}

/** Syllabus order: subject, unit, then where it sits in the video. */
export const syllabusOrder = (a: Entry, b: Entry) =>
  SUBJ.indexOf(a.subject) - SUBJ.indexOf(b.subject) || a.unit - b.unit ||
  (a.kind === b.kind ? 0 : a.kind === "video" ? -1 : b.kind === "video" ? 1 : a.kind === "clip" ? -1 : 1) ||
  (a.clips[0].start - b.clips[0].start);

export function fmtViews(n: number | null): string {
  if (n == null) return "";
  if (n >= 1e6) return `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M views`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1)}K views`;
  return `${n} views`;
}

export function fmtAge(at: number | null, now = Date.now()): string {
  if (!at) return "";
  const d = (now - at) / DAY;
  if (d < 1) return "today";
  if (d < 2) return "1 day ago";
  if (d < 31) return `${Math.floor(d)} days ago`;
  if (d < 365) return `${Math.floor(d / 30.4)} month${d < 61 ? "" : "s"} ago`;
  return `${Math.floor(d / 365)} year${d < 730 ? "" : "s"} ago`;
}

export function fmtLen(s: number): string {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = Math.round(s % 60);
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(x).padStart(2, "0")}` : `${m}:${String(x).padStart(2, "0")}`;
}
