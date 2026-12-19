// Light copies of the lecture infographics for the phone. The originals are ~5 MB PNGs (2752 × 1536); the planner
// used to download and decode every one of them just to show small cards. Now:
//   /lthumb/<path>?w=900   a 900 px JPEG (~100 KB) for cards, mind-map blocks and lists
//   /lthumb/<path>?w=0     a full-size JPEG (~0.8 MB) for the zoomed viewer, sharp enough for search marks
// Made once with macOS's own `sips` (one at a time, low priority) and kept in data/lthumbs; the ?v= the planner
// adds changes when the picture does, so the phone may keep them for a year.
//   &f=webp                the same as WebP (cwebp -q 82): ~370 KB full size, ~50 KB at 900 px, as sharp as the PNG.
//                          The app copies these onto the phone (web/src/media.ts) so they show with no Mac.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {execFile} from "node:child_process";

export function setupLthumb(app, {DATA, LECTURES}) {
  const dir = path.join(DATA, "lthumbs");
  fs.mkdirSync(dir, {recursive: true});
  const running = new Map();   // out → promise, so two requests for one picture make it once
  let chain = Promise.resolve();  // one sips at a time: no burst of CPU when the gallery opens

  const CWEBP = ["/opt/homebrew/bin/cwebp", "/usr/local/bin/cwebp"].find((f) => fs.existsSync(f));

  function make(src, w, webp = false) {
    const st = fs.statSync(src);
    const ext = webp ? ".webp" : ".jpg";
    const out = path.join(dir, crypto.createHash("sha1").update(`${src}|${st.mtimeMs}|${w}${webp ? "|webp" : ""}`).digest("hex").slice(0, 20) + ext);
    if (fs.existsSync(out)) return Promise.resolve(out);
    if (running.has(out)) return running.get(out);
    const p = (chain = chain.catch(() => {}).then(() => new Promise((ok, bad) => {
      const tmp = out + ".part" + ext;
      const cmd = webp
        ? [CWEBP, "-quiet", "-q", "82", "-metadata", "none", ...(w ? ["-resize", String(w), "0"] : []), src, "-o", tmp]
        : ["sips", "-s", "format", "jpeg", "-s", "formatOptions", w ? "78" : "86", ...(w ? ["--resampleWidth", String(w)] : []), src, "--out", tmp];
      execFile("nice", ["-n", "10", ...cmd], {timeout: 60000}, (err) => {
        if (err || !fs.existsSync(tmp)) { fs.rmSync(tmp, {force: true}); return bad(err || new Error("sips made nothing")); }
        fs.renameSync(tmp, out); ok(out);
      });
    }))).finally(() => running.delete(out));
    running.set(out, p);
    return p;
  }

  app.get(/^\/lthumb\/(.+)$/, async (req, res) => {
    const rel = decodeURIComponent(req.params[0]);
    if (!/_Infographic(_2)?\.png$/i.test(rel) || rel.split("/").includes("..")) return res.sendStatus(404);
    const src = path.join(LECTURES, rel);
    if (!src.startsWith(LECTURES + path.sep) || !fs.existsSync(src)) return res.sendStatus(404);
    const w = Math.max(0, Math.min(2000, parseInt(req.query.w, 10) || 0));
    const webp = req.query.f === "webp" && !!CWEBP;
    try {
      const out = await make(src, w, webp);
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      res.type(webp ? "webp" : "jpeg").sendFile(out);
    } catch { res.sendFile(src); }   // sips failed: send the original rather than nothing
  });

  // make the small ones ahead of time, slowly, so the first open on the phone is already fast
  function warm() {
    try {
      for (const d of fs.readdirSync(LECTURES, {withFileTypes: true})) {
        if (!d.isDirectory()) continue;
        for (const f of fs.readdirSync(path.join(LECTURES, d.name))) {
          if (/_Infographic(_2)?\.png$/i.test(f)) make(path.join(LECTURES, d.name, f), 900).catch(() => {});
        }
      }
    } catch {}
  }
  setTimeout(warm, 30000);
  setInterval(warm, 30 * 60000);
}
