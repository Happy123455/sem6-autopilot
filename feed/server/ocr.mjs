// The text inside each lecture infographic, for the planner's search ("search in infographics").
// Apple's Vision framework reads each PNG once, on the Mac and offline (scripts/ocr-bin, built from
// scripts/ocr.swift the first time it's needed). Results are kept in data/infotext.json by image path and
// file time, so a remade infographic is read again. GET /api/lectures/text gives every image's lines with
// their boxes (fractions of the image), so a match can be highlighted inside the picture.
import {execFile, spawn} from "node:child_process";
import fs from "node:fs";
import path from "node:path";

export function setupOcr(app, {FEED, DATA, LECTURES}) {
  const SRC = path.join(FEED, "scripts", "ocr.swift"), BIN = path.join(FEED, "scripts", "ocr-bin");
  const CACHE = path.join(DATA, "infotext.json");
  let cache = {};
  try { cache = JSON.parse(fs.readFileSync(CACHE, "utf8")); } catch { cache = {}; }
  let running = false, lastError = "";

  const build = () => new Promise((res) => {
    try {
      if (fs.existsSync(BIN) && fs.statSync(BIN).mtimeMs >= fs.statSync(SRC).mtimeMs) return res(true);
    } catch { return res(false); }
    execFile("/usr/bin/swiftc", ["-O", SRC, "-o", BIN], {timeout: 180000}, (err, _o, e) => {
      if (err) { lastError = `couldn't build the OCR tool: ${String(e || err.message).slice(0, 200)}`; console.error(lastError); }
      res(!err);
    });
  });

  // every infographic the hub has listed: relative path → file time
  function images() {
    let list = [];
    try { list = JSON.parse(fs.readFileSync(path.join(LECTURES, "sem6_lectures.json"), "utf8")).lectures || []; } catch { return new Map(); }
    const out = new Map();
    for (const l of list) for (const rel of [l.img, l.img2]) {
      if (!rel) continue;
      try { out.set(rel, Math.round(fs.statSync(path.join(LECTURES, rel)).mtimeMs)); } catch { /* not there yet */ }
    }
    return out;
  }

  const save = () => { try { fs.writeFileSync(CACHE, JSON.stringify(cache)); } catch (e) { console.error("infotext.json:", e.message); } };

  async function refresh() {
    if (running) return;
    const imgs = images();
    const todo = [...imgs].filter(([rel, v]) => !cache[rel] || cache[rel].v !== v).map(([rel]) => rel);
    let gone = false;
    for (const rel of Object.keys(cache)) if (!imgs.has(rel)) { delete cache[rel]; gone = true; }
    if (gone) save();
    if (!todo.length) return;
    running = true;
    try {
      if (!(await build())) return;
      // one image at a time, so a big batch never holds the Mac up for long
      for (const rel of todo) {
        const abs = path.join(LECTURES, rel);
        const line = await new Promise((res) => {
          const p = spawn(BIN, [abs], {stdio: ["ignore", "pipe", "pipe"]});
          let out = "";
          const t = setTimeout(() => p.kill(), 120000);
          p.stdout.on("data", (d) => { out += d; });
          p.on("close", () => { clearTimeout(t); res(out.trim().split("\n")[0] || ""); });
          p.on("error", () => { clearTimeout(t); res(""); });
        });
        let j = null;
        try { j = JSON.parse(line); } catch { /* no output */ }
        if (j && Array.isArray(j.lines)) {
          cache[rel] = {v: imgs.get(rel), lines: j.lines};
          console.log(`Infographic text: ${rel.split("/").pop()} (${j.lines.length} lines)`);
          lastError = "";
        } else {
          lastError = `couldn't read ${rel.split("/").pop()}: ${j?.error || "no output"}`;
          cache[rel] = {v: imgs.get(rel), lines: [], error: lastError};
        }
        save();
      }
    } finally { running = false; }
  }
  setTimeout(refresh, 15000);
  setInterval(refresh, 3 * 60e3);

  app.get("/api/lectures/text", (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    refresh();
    const imgs = images(), out = {};
    for (const rel of imgs.keys()) if (cache[rel]) out[rel] = cache[rel].lines;
    res.json({images: out, pending: [...imgs.keys()].filter((r) => !cache[r] || cache[r].v !== imgs.get(r)).length, running, error: lastError});
  });
  return {refresh};
}
