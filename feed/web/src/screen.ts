// The phone's Back button and full screen, like the YouTube app.
// Back: every open thing (a menu, a sheet, full screen, the video page, History…) joins a stack while it's open, and
// Back closes the newest one. With nothing open, the app's own fallback runs (go Home, then leave to the background).
// Full screen: on the phone, the native Screen plugin hides the status and navigation bars and turns to landscape;
// in a browser, the Fullscreen API.
import {useEffect, useRef} from "react";
import {registerPlugin} from "@capacitor/core";
import {isApp} from "./net";

type ScreenPlugin = {
  full(o: {on: boolean; landscape: boolean}): Promise<void>;
  tilt(o: {on: boolean}): Promise<void>;
  background(): Promise<void>;
  addListener(ev: "tilt", f: (e: {landscape: boolean; auto: boolean}) => void): Promise<{remove: () => void}>;
};
const native = isApp ? registerPlugin<ScreenPlugin>("Screen") : null;

// ---------- Back ----------
type Step = {fn: () => void};
const stack: Step[] = [];

/** While `on`, Back calls `fn` (the newest open thing goes first). */
export function useBack(on: boolean, fn: () => void) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    if (!on) return;
    const s: Step = {fn: () => ref.current()};
    stack.push(s);
    return () => { const i = stack.indexOf(s); if (i >= 0) stack.splice(i, 1); };
  }, [on]);
}

/** Run the newest back step; false when nothing is open. */
export function popBack(): boolean {
  const s = stack[stack.length - 1];
  if (!s) return false;
  s.fn();
  return true;
}

/** The phone's Back button (sent by MainActivity). */
export function onBackButton(f: () => void) {
  window.addEventListener("ssback", f);
  return () => window.removeEventListener("ssback", f);
}
export const leaveApp = () => { native?.background(); };

// ---------- full screen ----------
export async function setFullScreen(on: boolean, landscape: boolean) {
  if (native) { await native.full({on, landscape}).catch(() => {}); return; }
  try {
    if (on && !document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
      if (landscape) await (screen.orientation as unknown as {lock: (o: string) => Promise<void>}).lock("landscape").catch(() => {});
    } else if (!on && document.fullscreenElement) await document.exitFullscreen();
  } catch { /* no full screen in this browser: the page still lays the video over everything */ }
}

/** Turning the phone (only while a video page is open). */
export function watchTilt(on: boolean, f: (landscape: boolean) => void): () => void {
  if (!native) return () => {};
  let sub: {remove: () => void} | null = null, dead = false;
  if (on) native.addListener("tilt", (e) => { if (e.auto) f(e.landscape); }).then((s) => { if (dead) s.remove(); else sub = s; });
  native.tilt({on}).catch(() => {});
  return () => { dead = true; sub?.remove(); if (on) native.tilt({on: false}).catch(() => {}); };
}
