// Talking to the Mac from anywhere: the Mac's own browser, a phone browser, or the Android app.
//
// - In a browser the page comes from the Mac, so every call goes to the same address.
// - In the app the Mac is found on the Wi-Fi: the last address that worked, then the USB cable
//   (adb reverse makes the Mac's port 5180 the phone's localhost:5180), then <name>.local, then a scan of
//   the phone's own Wi-Fi or hotspot subnet for /api/ping.
// - Everything read is kept in IndexedDB, so the app opens and works with no Mac at all (in college).
// - Everything changed waits in an outbox with the time it was done; at home it is sent in order, and the
//   Mac keeps whichever change is newest (a decision made on the laptop later is not undone by the phone).
import {Capacitor, registerPlugin} from "@capacitor/core";

export const isApp = Capacitor.isNativePlatform();
const PORT = 5180;
const ls = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* full or private */ } },
};
if (isApp) ls.set("isApp", "1"); // the planner pages read this

type Lan = {addresses(): Promise<{ips: {ip: string; name: string}[]}>};
const lan = registerPlugin<Lan>("Lan");

// ---------- where the Mac is ----------
export type NetState = {app: boolean; mac: boolean; base: string; host: string; lastSync: number; pending: number; searching: boolean};
let state: NetState = {app: isApp, mac: !isApp, base: isApp ? ls.get("macBase") || "" : "", host: ls.get("macHost") || "",
  lastSync: Number(ls.get("lastSync")) || 0, pending: 0, searching: false};
const subs = new Set<(s: NetState) => void>();
const emit = (ch: Partial<NetState>) => { state = {...state, ...ch}; subs.forEach((f) => f(state)); };
export const netState = () => state;
export function onNet(f: (s: NetState) => void) { subs.add(f); return () => { subs.delete(f); }; }

/** Full URL of something on the Mac ("" base in a browser: same address). */
export const macUrl = (p: string) => (isApp ? state.base : "") + p;
export const macReady = () => !isApp || (state.mac && !!state.base);

async function ping(base: string, ms = 1500): Promise<{host: string; ips?: string[]} | null> {
  try {
    const r = await fetch(`${base}/api/ping`, {signal: AbortSignal.timeout(ms), cache: "no-store"});
    const j = await r.json();
    return j?.app === "syllabus-shorts" ? j : null;
  } catch {
    return null;
  }
}

function found(base: string, j: {host: string; ips?: string[]}) {
  ls.set("macBase", base);
  ls.set("macHost", j.host);
  const known = new Set(JSON.parse(ls.get("macIps") || "[]") as string[]);
  (j.ips || []).forEach((ip) => known.add(ip));
  ls.set("macIps", JSON.stringify([...known].slice(-12)));
  const was = state.mac;
  emit({mac: true, base, host: j.host, searching: false});
  if (!was) { flushRequests(); window.dispatchEvent(new Event("mac-online")); }
}

let lastScan = 0;
let finding: Promise<boolean> | null = null;
/** Look for the Mac. Quick guesses first; a subnet scan at most every 2 minutes. */
export function findMac(): Promise<boolean> {
  if (!isApp) return Promise.resolve(true);
  return (finding ||= (async () => {
    try {
      const again = state.base ? await ping(state.base) : null; // still where it was last time
      if (again) { found(state.base, again); return true; }
      const quick = [...new Set([
        state.base, `http://localhost:${PORT}`,
        ...(JSON.parse(ls.get("macIps") || "[]") as string[]).map((ip) => `http://${ip}:${PORT}`),
        state.host ? `http://${state.host.replace(/\.local$/, "")}.local:${PORT}` : "",
      ].filter(Boolean))];
      const hits = await Promise.all(quick.map(async (b) => [b, await ping(b)] as const));
      const hit = hits.find(([, j]) => j);
      if (hit) { found(hit[0], hit[1]!); return true; }
      if (Date.now() - lastScan < 120e3) return lost();
      lastScan = Date.now();
      emit({searching: true});
      const mine = await lan.addresses().then((r) => r.ips).catch(() => []);
      // the phone's Wi-Fi or hotspot subnets (not mobile data)
      const nets = [...new Set(mine.filter((x) => !/rmnet|ccmni|pdp|dummy|tun/.test(x.name)).map((x) => x.ip.split(".").slice(0, 3).join(".")))];
      for (const n of nets) {
        const own = new Set(mine.map((x) => x.ip));
        const all = Array.from({length: 254}, (_, i) => `${n}.${i + 1}`).filter((ip) => !own.has(ip));
        for (let i = 0; i < all.length; i += 48) {
          const batch = await Promise.all(all.slice(i, i + 48).map(async (ip) => [ip, await ping(`http://${ip}:${PORT}`, 1200)] as const));
          const h = batch.find(([, j]) => j);
          if (h) { found(`http://${h[0]}:${PORT}`, h[1]!); return true; }
        }
      }
      return lost();
    } finally {
      finding = null;
      if (state.searching) emit({searching: false});
    }
  })());
}
function lost() {
  if (state.mac) emit({mac: false});
  return false;
}

// ---------- reading, with an offline copy ----------
const dbp: Promise<IDBDatabase | null> = new Promise((res) => {
  try {
    const r = indexedDB.open("syllabus-shorts-net", 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore("cache");
      r.result.createObjectStore("requests", {keyPath: "id"});
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => res(null);
  } catch {
    res(null);
  }
});
async function idb<T>(store: string, mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest): Promise<T | undefined> {
  const db = await dbp;
  if (!db) return undefined;
  return new Promise((res) => {
    const r = f(db.transaction(store, mode).objectStore(store));
    r.onsuccess = () => res(r.result as T);
    r.onerror = () => res(undefined);
  });
}
export const cacheGet = <T>(k: string) => idb<{at: number; v: T}>("cache", "readonly", (s) => s.get(k));
export const cachePut = (k: string, v: unknown) => idb("cache", "readwrite", (s) => s.put({at: Date.now(), v}, k));

/** GET JSON from the Mac; on failure, the last copy (and `stale` says so). */
export async function getJSON<T>(path: string, {timeout = 8000, cache = true} = {}): Promise<T & {_stale?: number}> {
  if (macReady()) {
    try {
      const r = await fetch(macUrl(path), {signal: AbortSignal.timeout(timeout), cache: "no-store"});
      if (!r.ok) throw new Error(`http ${r.status}`);
      const j = await r.json();
      if (cache) cachePut(path, j);
      markSynced();
      return j;
    } catch (err) {
      if (isApp) { lost(); findMac(); }
      const c = cache ? await cacheGet<T>(path) : undefined;
      if (c) return {...c.v, _stale: c.at};
      throw err;
    }
  }
  const c = await cacheGet<T>(path);
  if (c) return {...c.v, _stale: c.at};
  throw new Error("The Mac isn't reachable and there's no saved copy yet");
}

function markSynced() {
  const now = Date.now();
  if (now - state.lastSync > 5000) { ls.set("lastSync", String(now)); emit({lastSync: now}); }
}

// ---------- changing things: an outbox replayed in order, each change carrying when it was made ----------
type Req = {id: string; method: string; path: string; body: unknown; at: number};
let seq = 0;
/** Send a change to the Mac (now, or when it's next reachable). `at` goes in the body (or the query for kv). */
export async function send(method: "POST" | "PUT", path: string, body: Record<string, unknown> | unknown, {key}: {key?: string} = {}) {
  const at = Date.now();
  const id = key ? `k:${key}` : `${at.toString(36)}-${(seq++).toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const withAt = method === "POST" && body && typeof body === "object" && !Array.isArray(body) ? {...(body as object), at} : body;
  const p = method === "PUT" ? `${path}${path.includes("?") ? "&" : "?"}at=${at}` : path;
  // `key`: a newer change to the same thing replaces the waiting one (only the last decision matters)
  await idb("requests", "readwrite", (s) => s.put({id, method, path: p, body: withAt, at} satisfies Req));
  flushRequests();
}
/** One-day timetable changes made in the planner (mcq.html) while the Mac was away: it keeps them in localStorage
 *  "sem6-ov-pending" ({"<date>|<start>": body with `at`}) and sends them itself while open; this sends them when it isn't. */
async function flushOverrides() {
  const read = () => { try { return JSON.parse(ls.get("sem6-ov-pending") || "{}") || {}; } catch { return {}; } };
  for (const [k, body] of Object.entries(read()) as [string, {at: number}][]) {
    const r = await fetch(macUrl("/api/timetable/overrides"), {method: "POST", headers: {"content-type": "application/json"},
      body: JSON.stringify(body), signal: AbortSignal.timeout(8000)}).catch(() => null);
    if (!r || r.status >= 500) return;
    if (r.ok) ls.set("sem6-cache:/api/timetable/overrides", await r.text());
    const now = read();
    if (now[k]?.at === body.at) { delete now[k]; ls.set("sem6-ov-pending", JSON.stringify(now)); }
  }
}
let flushing = false;
export async function flushRequests() {
  if (flushing || !macReady()) return;
  flushing = true;
  try {
    await flushOverrides();
    const all = ((await idb<Req[]>("requests", "readonly", (s) => s.getAll())) || []).sort((a, b) => a.at - b.at);
    for (const q of all) {
      const r = await fetch(macUrl(q.path), {method: q.method, headers: {"content-type": "application/json"}, body: JSON.stringify(q.body),
        signal: AbortSignal.timeout(8000)}).catch(() => null);
      if (!r) { if (isApp) { lost(); findMac(); } break; }
      // a 4xx won't get better by sending again
      if (r.ok || (r.status >= 400 && r.status < 500)) await idb("requests", "readwrite", (s) => s.delete(q.id));
      else break;
    }
    const left = (await idb<number>("requests", "readonly", (s) => s.count())) || 0;
    emit({pending: left});
    if (!left) markSynced();
  } finally {
    flushing = false;
  }
}
export const pendingRequests = async () => ((await idb<Req[]>("requests", "readonly", (s) => s.getAll())) || []);

// ---------- keep looking ----------
if (isApp) {
  findMac();
  setInterval(() => { if (!state.mac) findMac(); else ping(state.base, 3000).then((j) => (j ? (flushRequests(), undefined) : (lost(), findMac()))); }, 25000);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") findMac(); });
  // the cable: the Mac links the phone the moment it's plugged in, so look there often while offline
  setInterval(() => { if (!state.mac) ping(`http://localhost:${PORT}`, 1500).then((j) => { if (j && !state.mac) findMac(); }); }, 5000);
  window.addEventListener("online", () => findMac());
} else {
  setInterval(flushRequests, 25000);
  window.addEventListener("online", () => flushRequests());
}
flushRequests();

// ---------- news straight from Bing News's RSS feed, when the Mac isn't around ----------
export async function bingNews(q: string): Promise<{title: string; link: string; source: string; published: number | null; thumb: string | null}[]> {
  const url = `https://www.bing.com/news/search?q=${encodeURIComponent(q)}&format=rss&setlang=en-IN&cc=IN&qft=${encodeURIComponent('sortbydate="1"')}&count=20`;
  // the app's native HTTP has no CORS limits; a browser can't read the feed directly
  const {CapacitorHttp} = await import("@capacitor/core");
  const r = await CapacitorHttp.get({url, responseType: "text", connectTimeout: 10000, readTimeout: 10000});
  const doc = new DOMParser().parseFromString(String(r.data), "text/xml");
  const get = (it: Element, tag: string) => it.getElementsByTagName(tag)[0]?.textContent?.trim() || "";
  return [...doc.getElementsByTagName("item")].slice(0, 15).map((it) => {
    let link = get(it, "link");
    try { link = new URL(link).searchParams.get("url") || link; } catch { /* keep it */ }
    return {title: get(it, "title"), link, source: get(it, "News:Source"), published: Date.parse(get(it, "pubDate")) || null, thumb: get(it, "News:Image") || null};
  }).filter((x) => x.title && /^https?:/.test(x.link));
}

/** Open a web page outside the app (news links). */
export function openExternal(url: string) {
  if (isApp) location.href = url; // the app hands web links to the phone's browser
  else window.open(url, "_blank", "noopener");
}
