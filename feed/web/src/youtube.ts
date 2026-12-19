// One shared YouTube player (YouTube's own IFrame player, from youtube-nocookie.com), wrapped so
// the Tracker can read it like a <video>: currentTime, paused, and play / pause / timeupdate /
// seeking events. Nothing is loaded from YouTube until the first YouTube card comes up.
import type {CSSProperties} from "react";
import type {Clip} from "./model";

type YTPlayer = {
  loadVideoById(o: {videoId: string; startSeconds?: number}): void;
  cueVideoById(o: {videoId: string; startSeconds?: number}): void;
  playVideo(): void; pauseVideo(): void; seekTo(t: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number;
  mute(): void; unMute(): void;
};
type YTNamespace = {Player: new (el: HTMLElement, opts: unknown) => YTPlayer};
declare global {
  interface Window { YT?: YTNamespace; onYouTubeIframeAPIReady?: () => void }
}

let api: Promise<YTNamespace> | null = null;
function loadApi(): Promise<YTNamespace> {
  if (api) return api;
  api = new Promise((resolve, reject) => {
    if (window.YT?.Player) return resolve(window.YT);
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { prev?.(); resolve(window.YT!); };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.onerror = () => { api = null; reject(new Error("The YouTube player didn't load. Is the phone online?")); };
    document.head.appendChild(s);
  });
  return api;
}

const PLAYING = 1;

export class YtMedia extends EventTarget {
  private player: YTPlayer | null = null;
  private ready: Promise<void> | null = null;
  private state = -1;
  private timer = 0;
  private lastT = 0;
  private want = "";
  /** Asked to stay paused. A video that was still loading when you swiped away would otherwise start
   * playing out of sight (its sound under the next short) until the next one replaced it. */
  private holdUntil = 0;
  error = "";
  private muted = false;
  /** Muted until your first tap (browsers only let videos start by themselves without sound). */
  setMuted(m: boolean) {
    this.muted = m;
    try { if (m) this.player?.mute(); else this.player?.unMute(); } catch {}
  }

  constructor(private host: HTMLElement) { super(); }

  get currentTime() {
    try { return this.player?.getCurrentTime() ?? 0; } catch { return 0; }
  }
  get paused() { return this.state !== PLAYING; }
  /** true once anything has played in this player (after that, YouTube lets later videos start by themselves) */
  everPlayed = false;

  /** Show this video; play it if allowed (otherwise YouTube's own play button starts it). */
  load(id: string, start: number, play: boolean) {
    const want = (this.want = `${id}@${start}@${Date.now()}`);
    this.holdUntil = 0;
    this.ensure()
      .then(() => {
        if (this.want !== want || !this.player) return;
        this.lastT = start;
        try { if (this.muted) this.player.mute(); else this.player.unMute(); } catch {}
        if (play) this.player.loadVideoById({videoId: id, startSeconds: start});
        else this.player.cueVideoById({videoId: id, startSeconds: start});
      })
      .catch((e: Error) => { this.error = e.message; this.dispatchEvent(new Event("error")); });
  }
  play() { this.holdUntil = 0; try { this.player?.playVideo(); } catch {} }
  /** Pause now. A video still loading is kept from starting by itself for the next few seconds. */
  pause() {
    try {
      if (this.state === PLAYING) this.player?.pauseVideo();
      else if (this.state !== 0 && this.state !== 2) { this.holdUntil = Date.now() + 8000; this.player?.pauseVideo(); }
    } catch {}
  }
  seek(t: number) {
    try { this.player?.seekTo(t, true); } catch {}
  }

  private ensure(): Promise<void> {
    if (this.ready) return this.ready;
    this.ready = loadApi().then((YT) => new Promise<void>((resolve) => {
      const el = document.createElement("div");
      this.host.appendChild(el);
      this.player = new YT.Player(el, {
        host: "https://www.youtube-nocookie.com",
        width: "100%", height: "100%",
        playerVars: {playsinline: 1, rel: 0, modestbranding: 1, origin: location.origin},
        events: {
          onReady: () => resolve(),
          onStateChange: (e: {data: number}) => this.onState(e.data),
        },
      });
    }));
    this.ready.catch(() => { this.ready = null; });
    return this.ready;
  }

  private onState(s: number) {
    const was = this.state;
    this.state = s;
    this.dispatchEvent(new Event("state"));
    if (s === PLAYING && Date.now() < this.holdUntil) { // started loading before you swiped away: stop it at once
      try { this.player?.pauseVideo(); } catch {}
      return;
    }
    if (s === PLAYING) {
      this.everPlayed = true;
      this.dispatchEvent(new Event("play"));
      clearInterval(this.timer);
      this.timer = window.setInterval(this.poll, 250);
    } else {
      clearInterval(this.timer);
      // reached the end: say so first (the length YouTube's search gives is often a little off, so the
      // last time reading alone can fall short of it and Auto would never move on)
      if (s === 0) this.dispatchEvent(new Event("ended"));
      if (was === PLAYING) this.dispatchEvent(new Event("pause"));
    }
  }

  // YouTube has no timeupdate event: read the time 4× a second while playing
  private poll = () => {
    const t = this.currentTime;
    if (t < this.lastT - 1) this.dispatchEvent(new Event("seeking")); // replayed from the start, or dragged back
    this.lastT = t;
    this.dispatchEvent(new Event("timeupdate"));
  };
}

/**
 * Where the player sits, as CSS variables shared by the card and the player laid over it:
 * --bt (top), --bw (width), --bh (height).
 * Shorts: like YouTube, a vertical short fills the screen under the top bar, leaving a slim strip for the
 * title and views; with "more" open it shrinks to the top 40% and the details fill the rest (nothing of
 * ours is ever drawn over YouTube's player). Landscape videos sit in the middle.
 * Review: vertical videos as tall as fits, with room for the Approve / Reject buttons below.
 * Watch page: full width at the top.
 */
/** A wide screen (the Mac): a vertical YouTube short gets the full height, with its title on the left and its buttons
 *  standing up the right, in the empty space beside it (nothing may cover YouTube's player). */
export const sideLayout = (c: Clip | null) => {
  const w = c?.yt?.w ?? 16, h = c?.yt?.h ?? 9;
  return !!c?.yt && w / h < 0.9 && typeof window !== "undefined" && window.innerWidth >= 900 && window.innerWidth > window.innerHeight * 1.1;
};

export function playerBox(mode: "shorts" | "watch" | "review" | "none" | "mini", c: Clip | null, more = false): CSSProperties {
  // the mini player: a small 16:9 video in the left corner of the bar above the tabs
  if (mode === "mini") return {"--bt": "calc(var(--sh) - 64px)", "--bw": "114px", "--bh": "64px", "--bl": "var(--gw)"} as CSSProperties;
  // watch page: sizes come from the stylesheet (phone: full width; desktop: a column with Up next beside it)
  if (mode === "watch") return {"--bt": "var(--wt)", "--bw": "var(--ww)", "--bh": "calc(var(--ww) * 9 / 16)", "--bl": "var(--wl)"} as CSSProperties;
  const w = c?.yt?.w ?? c?.w ?? 16, h = c?.yt?.h ?? c?.h ?? 9;   // own lecture shorts are 9:16 too
  const r = w / h;
  const R = r.toFixed(4);
  if (mode !== "review" && more) {
    return {"--bt": "52px", "--bh": "calc(var(--sh) * 0.4)", "--bw": `min(100vw, calc(var(--sh) * 0.4 * ${R}))`} as CSSProperties;
  }
  if (r < 0.9) {
    if (mode === "review") {
      return {"--bh": `min(calc(var(--sh) - 330px), calc(100vw / ${R}))`, "--bw": `calc(var(--bh) * ${R})`, "--bt": "58px"} as CSSProperties;
    }
    if (sideLayout(c)) return {"--bh": "calc(var(--sh) - 52px - 18px)", "--bw": `calc(var(--bh) * ${R})`, "--bt": "52px"} as CSSProperties;
    return {"--bh": `min(calc(var(--sh) - 52px - 74px), calc(100vw / ${R}))`, "--bw": `calc(var(--bh) * ${R})`, "--bt": "52px"} as CSSProperties;
  }
  if (mode === "review") {
    return {"--bw": "min(100vw, 720px)", "--bh": `calc(min(100vw, 720px) / ${R})`, "--bt": `max(66px, calc(var(--sh) * 0.36 - min(100vw, 720px) / ${(2 * r).toFixed(4)}))`} as CSSProperties;
  }
  // landscape (your own clips): in the middle, a little above centre, like a wide video in YouTube Shorts
  return {"--bw": "min(100vw, 720px)", "--bh": `calc(min(100vw, 720px) / ${R})`, "--bt": `max(66px, calc(var(--sh) * 0.42 - min(100vw, 720px) / ${(2 * r).toFixed(4)}))`} as CSSProperties;
}

/** Kept for older callers: the Shorts layout for a YouTube video of this shape. */
export const ytBox = (w = 9, h = 16): CSSProperties => playerBox("shorts", {yt: {w, h}} as unknown as Clip);
