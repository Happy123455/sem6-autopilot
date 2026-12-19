// Your library, like YouTube's: watch history (worked out from the seconds you watched) and playlists.
// Playlists and "removed from history" are kept on this device at once and synced to the Mac (newest change wins).
// Items are catalogue keys: c:<clip id>, y:<YouTube id>, v:<video id>.
import {useEffect, useState} from "react";
import {Entry, entrySeen} from "./catalog";
import {Views, clipSecs} from "./model";
import {getJSON, onNet, send} from "./net";
import {useLikes} from "./likes";

export type Playlist = {id: string; name: string; items: string[]; at: number; deleted?: boolean};
export const WATCH_LATER = "wl";
export const LIKED = "liked"; // made from your likes, not stored

const LK = "lists-cache", HK = "history-hidden";
const read = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) || "null") ?? d; } catch { return d; } };
let lists = new Map<string, Playlist>(read<Playlist[]>(LK, []).map((p) => [p.id, p]));
let hidden = new Map<string, number>(Object.entries(read<Record<string, number>>(HK, {})));
let ver = 0;
const subs = new Set<() => void>();
const changed = () => {
  ver++;
  try {
    localStorage.setItem(LK, JSON.stringify([...lists.values()]));
    localStorage.setItem(HK, JSON.stringify(Object.fromEntries(hidden)));
  } catch { /* full */ }
  subs.forEach((f) => f());
};

async function load() {
  try {
    const j = await getJSON<{lists: Playlist[]; hidden: Record<string, number>}>("/api/lists");
    let any = false;
    for (const p of j.lists || []) {
      const cur = lists.get(p.id);
      if (!cur || cur.at < p.at) { lists.set(p.id, p); any = true; }
    }
    for (const [k, at] of Object.entries(j.hidden || {})) if ((hidden.get(k) || 0) < at) { hidden.set(k, at); any = true; }
    if (any) changed();
  } catch { /* offline: keep what we have */ }
}
load();
onNet((s) => { if (s.mac) load(); });
setInterval(load, 90e3);

export function useLibrary() {
  useLikes(); // "Liked videos" follows your likes
  const [, set] = useState(ver);
  useEffect(() => { const f = () => set(ver); subs.add(f); return () => { subs.delete(f); }; }, []);
}

const put = (p: Playlist) => {
  const q = {...p, at: Date.now()};
  lists.set(q.id, q);
  changed();
  send("POST", "/api/lists", q, {key: `pl:${q.id}`});
  return q;
};

/** Your playlists, Watch later first (it always exists), then the newest. */
export function playlists(): Playlist[] {
  const wl = lists.get(WATCH_LATER) ?? {id: WATCH_LATER, name: "Watch later", items: [], at: 0};
  return [wl, ...[...lists.values()].filter((p) => p.id !== WATCH_LATER && !p.deleted).sort((a, b) => b.at - a.at)];
}
export const playlist = (id: string) => playlists().find((p) => p.id === id) ?? null;
export const isIn = (id: string, key: string) => !!playlist(id)?.items.includes(key);

/** Add to or take out of a playlist. New items go at the end, like YouTube. */
export function toggleIn(id: string, key: string, on?: boolean) {
  const p = playlist(id);
  if (!p) return;
  const has = p.items.includes(key);
  const want = on ?? !has;
  if (want === has) return;
  put({...p, items: want ? [...p.items, key] : p.items.filter((k) => k !== key)});
}
export function createPlaylist(name: string, first?: string): Playlist {
  return put({id: `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, name: name.trim().slice(0, 150) || "My playlist", items: first ? [first] : [], at: 0});
}
export function renamePlaylist(id: string, name: string) { const p = playlist(id); if (p && name.trim()) put({...p, name: name.trim().slice(0, 150)}); }
export function deletePlaylist(id: string) { const p = playlist(id); if (p && id !== WATCH_LATER) put({...p, items: [], deleted: true}); }
export function moveIn(id: string, key: string, to: "top" | "bottom") {
  const p = playlist(id);
  if (!p) return;
  const rest = p.items.filter((k) => k !== key);
  put({...p, items: to === "top" ? [key, ...rest] : [...rest, key]});
}

/** The like-store's item for a catalogue entry. */
export const likeItemOf = (e: Entry) => (e.kind === "yt" ? `yt:${e.clips[0].yt!.id}` : e.kind === "video" ? `video:${e.clips[0].video}` : `clip:${e.clips[0].id}`);
/** The catalogue key for a clip playing in Shorts (null for a clip of a short version, which isn't in the catalogue). */
export const keyOfClip = (c: {id: string; kind: string; yt?: {id: string}}) => (c.yt ? `y:${c.yt.id}` : c.kind === "full" ? `c:${c.id}` : null);

// ---------- watch history ----------
export type Watched = {e: Entry; at: number; seen: number};

/** Remove one thing from your history (it comes back if you watch it again). "*" clears everything up to now. */
export function hideFromHistory(key: string) {
  const at = Date.now();
  hidden.set(key, at);
  changed();
  send("POST", "/api/history/hide", {item: key, at}, {key: `hh:${key}`});
}

/** Everything you've watched, newest first: your topic clips and YouTube shorts and videos, by the last second watched. */
export function historyOf(catalog: Entry[], lastAt: Record<string, Map<number, number>>, views: Views): Watched[] {
  const all = hidden.get("*") || 0;
  const out: Watched[] = [];
  for (const e of catalog) {
    if (e.kind === "video") continue; // a full video shows up as the topic clips you watched in it
    const c = e.clips[0];
    const m = lastAt[c.video];
    if (!m) continue;
    const [a, b] = c.yt ? [0, Number.MAX_SAFE_INTEGER] : clipSecs(c);
    let at = 0;
    for (const [s, t] of m) if (s >= a && s < b && t > at) at = t;
    if (!at || at <= all || at <= (hidden.get(e.key) || 0)) continue;
    out.push({e, at, seen: entrySeen(e, views)});
  }
  return out.sort((x, y) => y.at - x.at);
}

/** YouTube's history headings: Today, Yesterday, the weekday this week, then the date. */
export function dayLabel(at: number, now = Date.now()) {
  const d = new Date(at), n = new Date(now);
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(n) - day(d)) / 864e5);
  if (diff <= 0) return "Today";
  if (diff === 1) return "Yesterday";
  if (diff < 7) return d.toLocaleDateString("en-GB", {weekday: "long"});
  return d.toLocaleDateString("en-GB", {day: "numeric", month: "short", ...(d.getFullYear() !== n.getFullYear() ? {year: "numeric"} : {})});
}
