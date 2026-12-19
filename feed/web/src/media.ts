// Your own videos and their thumbnails, kept on the phone by the app so they play with no Mac
// (in college). Copied from the Mac when it's reachable, one file at a time; a rebuilt video is
// copied again. YouTube shorts are never downloaded: they play in YouTube's own player, online.
import {Capacitor, registerPlugin} from "@capacitor/core";
import {Directory, Encoding, Filesystem} from "@capacitor/filesystem";
import {isApp, macReady, macUrl} from "./net";
import type {Data} from "./model";

const have = new Map<string, string>(); // "media/<file>" or "thumbs/<name>" → address the app's web view can play
const KEY = "offlineCopies"; // path → version (the video's date on the Mac)
const copies = (): Record<string, number> => { try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { return {}; } };
const saveCopies = (c: Record<string, number>) => { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch { /* */ } };

export const offlineWanted = () => isApp && localStorage.getItem("offlineVideos") !== "0";
export const setOfflineWanted = (on: boolean) => localStorage.setItem("offlineVideos", on ? "1" : "0");

export const mediaSrc = (file: string) => have.get(`media/${file}`) ?? macUrl(`/media/${encodeURIComponent(file)}`);
export const thumbSrc = (name: string) => have.get(`thumbs/${name}`) ?? macUrl(`/thumbs/${name}`);
export const hasOffline = (file: string) => have.has(`media/${file}`);

export type MediaProgress = {running: boolean; file: string; done: number; total: number; bytes: number; savedMB: number; error: string};
let progress: MediaProgress = {running: false, file: "", done: 0, total: 0, bytes: 0, savedMB: 0, error: ""};
const subs = new Set<(p: MediaProgress) => void>();
const emit = (ch: Partial<MediaProgress>) => { progress = {...progress, ...ch}; subs.forEach((f) => f(progress)); };
export const mediaProgress = () => progress;
export function onMedia(f: (p: MediaProgress) => void) { subs.add(f); return () => { subs.delete(f); }; }

/** What's already on the phone (call once at start, before the first render that shows media). */
export async function initMedia() {
  if (!isApp) return;
  const c = copies();
  let bytes = 0;
  for (const dir of ["media", "thumbs"]) {
    const list = await Filesystem.readdir({path: dir, directory: Directory.Data}).catch(() => ({files: []}));
    for (const f of list.files) {
      const p = `${dir}/${f.name}`;
      if (!c[p] || f.name.endsWith(".part")) continue;
      have.set(p, Capacitor.convertFileSrc(f.uri));
      bytes += Number(f.size) || 0;
    }
  }
  emit({savedMB: Math.round(bytes / 1e6)});
}

// ---------- lecture infographics, kept on the phone so they show with no Mac (owner's request, 12 Dec 2026) ----------
// Two WebP copies of each (server/lthumb.mjs &f=webp): 900 px for cards (~80 KB) and full size for the viewer (~370 KB),
// instead of the 5 MB PNG. Always on in the app (about 15 MB for the whole term). The planner page (an iframe on the
// same origin) and Origin.tsx read the list below from localStorage and use the phone's copy when its version matches.
export const INFO_KEY = "infoLocal"; // "<rel path>|<w>" → {v, url}
type InfoCopy = {v: number; url: string; file: string};
const infoCopies = (): Record<string, InfoCopy> => { try { return JSON.parse(localStorage.getItem(INFO_KEY) || "{}"); } catch { return {}; } };
const saveInfo = (c: Record<string, InfoCopy>) => { try { localStorage.setItem(INFO_KEY, JSON.stringify(c)); } catch { /* */ } };
const hashName = (s: string) => { let h1 = 5381, h2 = 52711; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = (h1 * 33) ^ c; h2 = (h2 * 33) ^ c; } return (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36); };

/** "/lthumb/<path>?v=..&w=900" (the address the Mac gives) → the phone's copy if it has that version, else the Mac's */
export function infoSrc(src: string): string {
  const m = /^\/lthumb\/([^?]+)\?(.*)$/.exec(src);
  if (m) {
    const q = new URLSearchParams(m[2]);
    const hit = infoCopies()[`${decodeURIComponent(m[1])}|${q.get("w") === "900" ? 900 : 0}`];
    if (hit && String(hit.v) === (q.get("v") || "")) return hit.url;
  }
  return macUrl(src);
}

let infoRunning = false;
async function syncInfographics() {
  if (!isApp || infoRunning || !macReady()) return;
  infoRunning = true;
  try {
    const j = await fetch(macUrl("/api/lectures"), {cache: "no-store"}).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (!j || !Array.isArray(j.lectures)) return;
    const c = infoCopies();
    const want: {k: string; rel: string; v: number; w: number}[] = [];
    for (const l of [...j.lectures, ...(j.guests || [])]) { // guests: guest lectures, shown on the planner's day card
      for (const [rel, v] of [[l.img, l.img_v], [l.img2, l.img2_v]] as [string, number][]) {
        if (!rel) continue;
        for (const w of [900, 0]) want.push({k: `${rel}|${w}`, rel, v: Number(v) || 0, w});
      }
    }
    await Filesystem.mkdir({path: "info", directory: Directory.Data, recursive: true}).catch(() => {});
    for (const x of want) {
      if (c[x.k]?.v === x.v) continue;
      if (!macReady()) break;
      const file = `info/${hashName(x.k)}-${x.v}.webp`;
      const url = macUrl(`/lthumb/${x.rel.split("/").map(encodeURIComponent).join("/")}?v=${x.v}&w=${x.w}&f=webp`);
      try {
        await Filesystem.downloadFile({url, path: `${file}.part`, directory: Directory.Data, recursive: true});
        await Filesystem.rename({from: `${file}.part`, to: file, directory: Directory.Data});
        const {uri} = await Filesystem.getUri({path: file, directory: Directory.Data});
        if (c[x.k] && c[x.k].file !== file) await Filesystem.deleteFile({path: c[x.k].file, directory: Directory.Data}).catch(() => {});
        c[x.k] = {v: x.v, url: Capacitor.convertFileSrc(uri), file};
        saveInfo(c);
      } catch {
        await Filesystem.deleteFile({path: `${file}.part`, directory: Directory.Data}).catch(() => {});
        break; // the Mac went away; next time
      }
    }
    // infographics no longer listed (remade under a new name, or deleted)
    const keep = new Set(want.map((x) => x.k));
    for (const k of Object.keys(c)) {
      if (keep.has(k)) continue;
      await Filesystem.deleteFile({path: c[k].file, directory: Directory.Data}).catch(() => {});
      delete c[k];
    }
    saveInfo(c);
  } finally { infoRunning = false; }
}

// ---------- faculty e-notes (UMS), kept on the phone so they open in college (owner's request, 15 Dec 2026) ----------
// Every PDF/PPT, the slide pictures of the unit mind maps and their data (about 30 MB), always on. The planner pages
// read the list from localStorage (planner/offline-notes.js); a tap on a note comes here as {ssOpenNote: path}.
const NOTES_KEY = "umsLocal"; // {root, files: {"<path>": version}}
type NotesCopy = {root: string; files: Record<string, string>};
const notesCopy = (): NotesCopy => { try { const j = JSON.parse(localStorage.getItem(NOTES_KEY) || "{}"); return {root: j.root || "", files: j.files || {}}; } catch { return {root: "", files: {}}; } };
const NOTES_JSON = ["ums-notes", "ums-mindmap", "ums-mindmap/text", "knowledge"];

let notesRunning = false;
async function syncNotes() {
  if (!isApp || notesRunning || !macReady()) return;
  notesRunning = true;
  const D = Directory.Data;
  try {
    const list = await fetch(macUrl("/api/ums-files"), {cache: "no-store"}).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (!list || !Array.isArray(list.files)) return;
    const n = notesCopy();
    const save = () => { try { localStorage.setItem(NOTES_KEY, JSON.stringify(n)); } catch { /* */ } };
    await Filesystem.mkdir({path: "notes/json", directory: D, recursive: true}).catch(() => {});
    n.root = Capacitor.convertFileSrc((await Filesystem.getUri({path: "notes", directory: D})).uri).replace(/\/$/, "");
    // the documents first, then the slide pictures; six at a time
    const want = (list.files as {path: string; v: string}[]).sort((a, b) => Number(/\.webp$/.test(a.path)) - Number(/\.webp$/.test(b.path)));
    const todo = want.filter((f) => n.files[f.path] !== f.v);
    // the downloader doesn't make folders itself
    for (const dir of new Set(todo.map((f) => f.path.split("/").slice(0, -1).join("/")))) await Filesystem.mkdir({path: `notes/${dir}`, directory: D, recursive: true}).catch(() => {});
    let failed = false, done = 0;
    await Promise.all(Array.from({length: 6}, async () => {
      for (let f = todo.shift(); f && !failed && macReady(); f = todo.shift()) {
        const to = `notes/${f.path}`, part = `${to}.part`;
        try {
          await Filesystem.downloadFile({url: macUrl(`/ums/${f.path.split("/").map(encodeURIComponent).join("/")}`), path: part, directory: D, recursive: true});
          await Filesystem.deleteFile({path: to, directory: D}).catch(() => {});
          await Filesystem.rename({from: part, to, directory: D});
          n.files[f.path] = f.v;
          if (++done % 20 === 0) save();
        } catch (err) {
          console.warn("e-note not copied:", f.path, (err as Error).message);
          failed = true; // the Mac went away, most likely; the rest next time
          await Filesystem.deleteFile({path: part, directory: D}).catch(() => {});
        }
      }
    }));
    for (const name of NOTES_JSON) {
      const text = await fetch(macUrl(`/api/${name}`), {cache: "no-store"}).then((r) => (r.ok ? r.text() : "")).catch(() => "");
      if (!text) continue;
      const file = `json/${name.replace(/\//g, "-")}.json`;
      await Filesystem.writeFile({path: `notes/${file}`, data: text, directory: D, encoding: Encoding.UTF8, recursive: true});
      n.files[file] = String(Date.now());
    }
    const keep = new Set(want.map((f) => f.path));
    for (const p of Object.keys(n.files)) {
      if (keep.has(p) || p.startsWith("json/")) continue;
      await Filesystem.deleteFile({path: `notes/${p}`, directory: D}).catch(() => {});
      delete n.files[p];
    }
    save();
  } catch { /* next time */ } finally { notesRunning = false; }
}

// ---------- the Galaxy Watch app's files, kept on the phone so the watch works in college (owner's request, 18 Dec 2026) ----------
// The watch asks the phone (WatchService.java) for one file at a time; it answers from files/watch, or asks the Mac.
// Nothing is copied until a watch has asked once ("used"). Names carry a version, so a file is only ever copied once.
let watchRunning = false;
async function syncWatch() {
  if (!isApp || watchRunning || !macReady()) return;
  watchRunning = true;
  const D = Directory.Data;
  try {
    await Filesystem.mkdir({path: "watch", directory: D, recursive: true}).catch(() => {});
    await Filesystem.writeFile({path: "watch/base.txt", data: macUrl("/").replace(/\/$/, ""), directory: D, encoding: Encoding.UTF8});
    const there = new Set((await Filesystem.readdir({path: "watch", directory: D})).files.map((f) => f.name));
    if (!there.has("used")) return;
    const j = await fetch(macUrl("/watch/index.json"), {cache: "no-store"}).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (!j || !Array.isArray(j.files)) return;
    const want = j.files as string[];
    for (const name of want) {
      if (there.has(name) && !name.endsWith(".json")) continue;
      if (!macReady()) return;
      const part = `watch/${name}.part`;
      try {
        await Filesystem.downloadFile({url: macUrl(`/watch/${name}`), path: part, directory: D});
        await Filesystem.deleteFile({path: `watch/${name}`, directory: D}).catch(() => {});
        await Filesystem.rename({from: part, to: `watch/${name}`, directory: D});
      } catch { await Filesystem.deleteFile({path: part, directory: D}).catch(() => {}); }
    }
    const keep = new Set([...want, "base.txt", "used"]);
    for (const n of there) if (!keep.has(n)) await Filesystem.deleteFile({path: `watch/${n}`, directory: D}).catch(() => {});
  } catch { /* next time */ } finally { watchRunning = false; }
}

if (isApp) {
  const notes = registerPlugin<{open(o: {path: string}): Promise<void>}>("Notes");
  window.addEventListener("message", (e) => {
    if (e.origin !== location.origin || typeof e.data?.ssOpenNote !== "string") return;
    notes.open({path: e.data.ssOpenNote}).catch((err) => alert((err as Error).message));
  });
}

let running = false;
/** Copy what's missing or changed: the lecture infographics (always), then, if offline videos are on,
 *  thumbnails (small) and the videos in syllabus order. */
export async function syncMedia(data: Data) {
  if (isApp && macReady()) { await syncInfographics(); await syncNotes(); await syncWatch(); }
  if (!isApp || running || !macReady() || !offlineWanted()) return;
  running = true;
  const c = copies();
  const want: {p: string; url: string; v: number}[] = [];
  for (const t of new Set(data.clips.map((x) => x.thumb).filter(Boolean) as string[])) want.push({p: `thumbs/${t}`, url: macUrl(`/thumbs/${t}`), v: 1});
  for (const v of Object.values(data.videos)) {
    if (v.available) want.push({p: `media/${v.file}`, url: macUrl(`/media/${encodeURIComponent(v.file)}`), v: Math.round(v.published || 1)});
  }
  const todo = want.filter((w) => c[w.p] !== w.v || !have.has(w.p));
  for (const dir of ["media", "thumbs"]) await Filesystem.mkdir({path: dir, directory: Directory.Data, recursive: true}).catch(() => {});
  emit({running: !!todo.length, done: 0, total: todo.length, error: ""});
  try {
    for (const [i, w] of todo.entries()) {
      if (!macReady() || !offlineWanted()) break;
      emit({file: w.p.split("/").pop() || "", done: i});
      const part = `${w.p}.part`;
      try {
        await Filesystem.downloadFile({url: w.url, path: part, directory: Directory.Data, recursive: true});
        await Filesystem.deleteFile({path: w.p, directory: Directory.Data}).catch(() => {});
        await Filesystem.rename({from: part, to: w.p, directory: Directory.Data});
        const {uri} = await Filesystem.getUri({path: w.p, directory: Directory.Data});
        have.set(w.p, Capacitor.convertFileSrc(uri));
        c[w.p] = w.v;
        saveCopies(c);
      } catch (err) {
        emit({error: `Couldn't copy ${w.p.split("/").pop()}: ${(err as Error).message}`});
        await Filesystem.deleteFile({path: part, directory: Directory.Data}).catch(() => {});
        break; // the Mac went away, most likely; try again next time
      }
    }
    // videos no longer in the list
    const keep = new Set(want.map((w) => w.p));
    for (const p of Object.keys(c)) {
      if (keep.has(p)) continue;
      await Filesystem.deleteFile({path: p, directory: Directory.Data}).catch(() => {});
      delete c[p];
      have.delete(p);
    }
    saveCopies(c);
  } finally {
    running = false;
    await initMedia();
    emit({running: false, done: progress.total});
  }
}

/** Remove the copies (frees the space; they play from the Mac again). */
export async function clearMedia() {
  for (const dir of ["media", "thumbs"]) await Filesystem.rmdir({path: dir, directory: Directory.Data, recursive: true}).catch(() => {});
  have.clear();
  saveCopies({});
  emit({savedMB: 0});
}
