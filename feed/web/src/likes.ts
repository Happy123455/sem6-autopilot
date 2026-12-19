// How much you like things: 👎 not for me (-1), 👍 like (1), 😍 love (2), 🔥 the best (3). One value per video,
// kept on this device at once and synced to the Mac (newest change wins). Likes shape what comes next:
// more from channels and topics you liked, nothing you marked "not for me".
import {useEffect, useState} from "react";
import {Clip, Data} from "./model";
import {getJSON, onNet, send} from "./net";

export const LEVELS: {v: number; emoji: string; label: string}[] = [
  {v: -1, emoji: "👎", label: "Not for me"}, {v: 1, emoji: "👍", label: "Like"}, {v: 2, emoji: "😍", label: "Love"}, {v: 3, emoji: "🔥", label: "The best"},
];
const KEY = "likes-cache";
let likes = new Map<string, [number, number]>(((): [string, [number, number]][] => { try { return Object.entries(JSON.parse(localStorage.getItem(KEY) || "{}")); } catch { return []; } })());
let ver = 0;
const subs = new Set<() => void>();
const changed = () => {
  ver++;
  try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(likes))); } catch { /* full */ }
  subs.forEach((f) => f());
};

/** The item key: a YouTube short by its video id, your own clips by clip id. */
export const itemOf = (c: Clip) => (c.yt ? `yt:${c.yt.id}` : `clip:${c.id}`);
export const likeOf = (item: string) => likes.get(item)?.[0] ?? 0;

export function setLike(item: string, v: number) {
  likes.set(item, [v, Date.now()]);
  changed();
  send("POST", "/api/likes", {item, value: v}, {key: `like:${item}`});
}

async function load() {
  try {
    const j = await getJSON<{likes: Record<string, [number, number]>}>("/api/likes");
    let any = false;
    for (const [k, [v, at]] of Object.entries(j.likes || {})) {
      const cur = likes.get(k);
      if (!cur || cur[1] < at) { likes.set(k, [v, at]); any = true; }
    }
    if (any) changed();
  } catch { /* offline: keep what we have */ }
}
load();
onNet((s) => { if (s.mac) load(); });
setInterval(load, 90e3);

export function useLikes() {
  const [, set] = useState(ver);
  useEffect(() => { const f = () => set(ver); subs.add(f); return () => { subs.delete(f); }; }, []);
  return likes;
}

/** What your likes say: boosts for channels, topics and styles you liked; things you don't want. */
export type Prefs = {boost: (c: Clip) => number; hidden: (c: Clip) => boolean; liked: number};
export function prefsOf(data: Data): Prefs {
  const chan = new Map<string, number>(), topic = new Map<string, number>(), style = new Map<string, number>();
  let n = 0;
  const yts = new Map((data.yt || []).map((c) => [`yt:${c.yt!.id}`, c]));
  const own = new Map(data.clips.map((c) => [`clip:${c.id}`, c]));
  for (const [k, [v]] of likes) {
    if (!v) continue;
    const c = yts.get(k) || own.get(k);
    if (!c) continue;
    if (v > 0) n++;
    const w = v > 0 ? v : -2;
    if (c.yt?.channelId) chan.set(c.yt.channelId, (chan.get(c.yt.channelId) || 0) + w);
    topic.set(c.topic, (topic.get(c.topic) || 0) + w);
    if (c.yt?.style) style.set(c.yt.style, (style.get(c.yt.style) || 0) + w);
  }
  const clamp = (x: number, a: number) => Math.max(-a, Math.min(a, x));
  return {
    liked: n,
    boost: (c) => {
      const own = likeOf(itemOf(c));
      return clamp((chan.get(c.yt?.channelId || "") || 0) * 0.8, 3) + clamp((topic.get(c.topic) || 0) * 0.3, 1.5)
        + clamp((style.get(c.yt?.style || "") || 0) * 0.2, 1) + own * 0.5;
    },
    hidden: (c) => likeOf(itemOf(c)) < 0,
  };
}
