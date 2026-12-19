// Watch tracking: which seconds of which video were actually watched.
// Events wait in an IndexedDB outbox on the phone and are sent to the Mac every few seconds,
// so nothing is lost if the Wi-Fi drops.
import {Clip, clipSecs} from "./model";
import {macReady, macUrl} from "./net";

export type WatchEvent = {
  id: string; kind: "watch" | "skip"; clip: string; video: string;
  secs: number[]; from: number | null; to: number | null; startedAt: number; endedAt: number;
};
export type AnswerEvent = {id: string; kind: "answer"; qid: string; topic: string; chosen: string; correct: boolean; ms: number; at: number; sure?: boolean};
/** Time spent in the app, per day and tab (digital wellbeing). */
export type UsageEvent = {id: string; kind: "usage"; day: string; tab: string; secs: number};
type OutEvent = WatchEvent | AnswerEvent | UsageEvent;

// crypto.randomUUID only exists on https, and the phone opens the app over plain http.
const device = (() => {
  try {
    let d = localStorage.getItem("device");
    if (!d) localStorage.setItem("device", (d = Math.random().toString(36).slice(2, 8)));
    return d;
  } catch {
    return Math.random().toString(36).slice(2, 8);
  }
})();
let seq = 0;
const newId = () => `${device}-${Date.now().toString(36)}-${(seq++).toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

// ---------- outbox ----------
const memory: OutEvent[] = [];
const dbp: Promise<IDBDatabase | null> = new Promise((res) => {
  try {
    const r = indexedDB.open("syllabus-shorts", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("outbox", {keyPath: "id"});
    r.onsuccess = () => res(r.result);
    r.onerror = () => res(null);
  } catch {
    res(null);
  }
});

async function put(ev: OutEvent) {
  const db = await dbp;
  if (!db) return void memory.push(ev);
  await new Promise<void>((res) => {
    const tx = db.transaction("outbox", "readwrite");
    tx.objectStore("outbox").put(ev);
    tx.oncomplete = () => res();
    tx.onerror = () => { memory.push(ev); res(); };
  });
}

async function pending(): Promise<OutEvent[]> {
  const db = await dbp;
  if (!db) return [...memory];
  const stored = await new Promise<OutEvent[]>((res) => {
    const r = db.transaction("outbox").objectStore("outbox").getAll();
    r.onsuccess = () => res(r.result as OutEvent[]);
    r.onerror = () => res([]);
  });
  return [...stored, ...memory];
}

async function remove(ids: string[]) {
  for (const id of ids) {
    const i = memory.findIndex((e) => e.id === id);
    if (i >= 0) memory.splice(i, 1);
  }
  const db = await dbp;
  if (!db) return;
  const tx = db.transaction("outbox", "readwrite");
  for (const id of ids) tx.objectStore("outbox").delete(id);
}

let sending = false;
export async function flushOutbox(keepalive = false): Promise<number> {
  if (sending || !macReady()) return 0;
  sending = true;
  try {
    const evs = (await pending()).slice(0, 200);
    if (!evs.length) return 0;
    const body = JSON.stringify({events: evs});
    const r = await fetch(macUrl("/api/events"), {method: "POST", headers: {"Content-Type": "application/json"}, body, keepalive: keepalive && body.length < 60000});
    if (r.ok) await remove(evs.map((e) => e.id));
    return evs.length;
  } catch {
    return 0; // offline: try again later
  } finally {
    sending = false;
  }
}
export const pendingCount = async () => (await pending()).length;
/** Watching and answers not yet on the Mac (added on top of the Mac's state, so nothing done offline is missing). */
export const pendingEvents = pending;

export function recordAnswer(a: Omit<AnswerEvent, "id" | "kind">) {
  put({id: newId(), kind: "answer", ...a}).then(() => flushOutbox());
}

export function recordUsage(day: string, tab: string, secs: number) {
  if (secs >= 1) put({id: newId(), kind: "usage", day, tab, secs: Math.round(secs)});
}

// ---------- tracker ----------
/**
 * Marks a second as watched when the playhead moves into it while the video is playing and
 * the page is visible. A gap of up to 3 s between readings is normal playback (also at 1.5× or
 * 2×), so the seconds in between count. A bigger jump, or any jump back, is a seek: it starts a
 * new stretch, and seconds watched again are counted again.
 */
/** What the tracker reads: a <video>, or the YouTube player wrapper. */
export type Media = EventTarget & {readonly currentTime: number; readonly paused: boolean; pause(): void};

export class Tracker {
  private clip: Clip | null = null;
  private lastT: number | null = null;
  private lastSec = -1;
  private seg: {secs: Set<number>; from: number; startedAt: number} | null = null;
  private activeSince = 0;
  private activeSecs = 0;
  private done = false; // reached the clip's end; ignore readings until a seek

  constructor(
    private video: Media,
    private onMark: (video: string, sec: number) => void,
    private onEnd: () => void,
  ) {
    video.addEventListener("timeupdate", this.tick);
    video.addEventListener("seeking", () => { this.flush(); this.lastT = null; this.done = false; });
    video.addEventListener("pause", () => { this.tick(); this.flush(); this.lastT = null; });
    video.addEventListener("ended", this.endNow);
  }

  setClip(clip: Clip | null) {
    if (clip?.id === this.clip?.id) return;
    this.leave(true);
    this.clip = clip;
    this.lastT = null;
    this.done = false;
    this.activeSince = Date.now();
    this.activeSecs = 0;
  }

  /** Called when the clip changes (swiped: may be a skip), or the page is hidden (never a skip). */
  leave(swiped = false) {
    this.flush();
    const c = this.clip;
    if (swiped && c && this.activeSecs < 3 && Date.now() - this.activeSince < 5000) {
      const now = Date.now();
      put({id: newId(), kind: "skip", clip: c.id, video: c.video, secs: [], from: null, to: null, startedAt: this.activeSince, endedAt: now});
    }
    this.activeSecs = 3; // count a skip only once per visit
  }

  private tick = () => {
    const c = this.clip;
    if (!c || this.done) return;
    const v = this.video;
    const t = v.currentTime;
    if (t < c.start - 0.5 || t > c.end + 1) return; // still on the previous clip's position
    const ended = t >= c.end - 0.08;
    if ((v.paused && !ended) || document.hidden) { this.lastT = null; return; }
    if (this.lastT === null || t < this.lastT - 0.05 || t - this.lastT > 3) {
      this.flush();
      this.lastSec = Math.floor(t) - 1;
    }
    const [a, b] = clipSecs(c);
    const upto = ended ? b - 1 : Math.floor(t);
    for (let s = this.lastSec + 1; s <= upto; s++) if (s >= a && s < b) this.mark(c, s, t);
    this.lastSec = Math.max(this.lastSec, upto);
    this.lastT = t;
    if (ended) {
      this.done = true;
      this.flush();
      this.lastT = null;
      if (!v.paused) v.pause();
      this.onEnd();
    }
  };

  /** The player says the video ended (YouTube): count the rest of it if you were watching, and move on. */
  private endNow = () => {
    const c = this.clip;
    if (!c || this.done || document.hidden) return;
    const [a, b] = clipSecs(c);
    if (this.lastT !== null) for (let s = this.lastSec + 1; s < b; s++) if (s >= a) this.mark(c, s, c.end);
    this.done = true;
    this.flush();
    this.lastT = null;
    this.onEnd();
  };

  private mark(c: Clip, s: number, t: number) {
    if (!this.seg) this.seg = {secs: new Set(), from: t, startedAt: Date.now()};
    if (this.seg.secs.has(s)) return;
    this.seg.secs.add(s);
    this.activeSecs++;
    this.onMark(c.video, s);
    // send in chunks, so a long play isn't lost if the phone closes the page
    if (this.seg.secs.size >= 10) this.flush();
  }

  private flush() {
    const c = this.clip;
    const g = this.seg;
    this.seg = null;
    if (!c || !g || !g.secs.size) return;
    put({id: newId(), kind: "watch", clip: c.id, video: c.video, secs: [...g.secs], from: g.from, to: this.lastT, startedAt: g.startedAt, endedAt: Date.now()});
  }
}
