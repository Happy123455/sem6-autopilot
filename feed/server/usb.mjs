// USB sync: when the phone is plugged in (USB debugging on), link it to this Mac at once with
// `adb reverse`, so the app sees the Mac as its own localhost:5180 and syncs. Checks every 3 s.
import {execFile} from "node:child_process";
import fs from "node:fs";

const CANDIDATES = [process.env.ADB, "/opt/homebrew/share/android-commandlinetools/platform-tools/adb", "/opt/homebrew/bin/adb",
  "/usr/local/bin/adb", `${process.env.HOME}/Library/Android/sdk/platform-tools/adb`].filter(Boolean);

export function setupUsb(port, onChange = () => {}) {
  const adb = CANDIDATES.find((p) => fs.existsSync(p));
  if (!adb) { console.log("USB sync: adb not found (install Android platform-tools to sync over the cable)"); return {state: () => ({adb: false, phones: []})}; }
  const linked = new Map(); // serial → when it was linked
  let busy = false;
  const run = (args) => new Promise((res) => execFile(adb, args, {timeout: 8000}, (err, out) => res(err ? null : String(out))));
  async function check() {
    if (busy) return;
    busy = true;
    try {
      const out = await run(["devices"]);
      if (out == null) return;
      const now = new Set(out.split("\n").slice(1).map((l) => l.trim().split(/\s+/)).filter(([s, st]) => s && st === "device").map(([s]) => s));
      for (const s of [...linked.keys()]) if (!now.has(s)) { linked.delete(s); console.log(`USB sync: phone ${s} unplugged`); onChange(); }
      for (const s of now) {
        if (linked.has(s)) continue;
        if ((await run(["-s", s, "reverse", `tcp:${port}`, `tcp:${port}`])) != null) {
          linked.set(s, Date.now());
          console.log(`USB sync: phone ${s} plugged in, linked (it syncs within a few seconds)`);
          onChange();
        }
      }
    } finally {
      busy = false;
    }
  }
  check();
  setInterval(check, 3000);
  return {state: () => ({adb: true, phones: [...linked].map(([serial, at]) => ({serial, at}))})};
}
