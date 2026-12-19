// Faculty e-notes from Darshan UMS, downloaded by feed/scripts/ums/ums_enotes.py into data/ums.
// The syllabus map lists them under each unit: GET /api/ums-notes gives the list, /ums/<file> the file.
// The server runs the download itself (no separate launchd job): a few minutes after it starts, then about
// twice a day while it keeps running. The password is read by the script from the macOS Keychain.
import express from "express";
import {spawn} from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const EVERY_MS = 12 * 3600e3;   // a UMS login at most this often
const RETRY_MS = 2 * 3600e3;    // ...but a check that failed (site down, no network) is tried again after two hours
const NO_PASSWORD = 2;          // the script's exit code when the Keychain has no password yet

export function setupUms(app, {DATA, FEED}) {
  const DIR = path.join(DATA, "ums");
  const SCRIPT = path.join(FEED, "scripts", "ums", "ums_enotes.py");
  const PY = path.join(FEED, "scripts", "ums", ".venv", "bin", "python");
  const STAMP = path.join(DIR, "last_run.json");

  const MM = path.join(DIR, "mindmap");
  const decks = () => { try { return JSON.parse(fs.readFileSync(path.join(MM, "mindmap.json"), "utf8")).decks || {}; } catch { return {}; } };
  // the list, with each file's slide deck: its id, its slide count and (for a PowerPoint) the PDF made from it
  app.get("/api/ums-notes", (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    let notes;
    try { notes = JSON.parse(fs.readFileSync(path.join(DIR, "notes.json"), "utf8")); }
    catch { return res.json({updated: null, subjects: {}}); }
    const byFile = new Map(Object.entries(decks()).map(([id, d]) => [d.file, {deck: id, pages: d.pages, pdf: d.pdf}]));
    for (const s of Object.values(notes.subjects || {})) for (const it of s.items || []) Object.assign(it, byFile.get(it.file));
    res.json(notes);
  });
  // the unit mind maps (planner/unitmap.html): the trees and, loaded only for searching, the slides' text
  const sendJson = (file) => (_req, res) => {
    res.setHeader("Cache-Control", "no-cache");
    res.sendFile(path.join(MM, file), (err) => { if (err && !res.headersSent) res.json({}); });
  };
  app.get("/api/ums-mindmap", sendJson("mindmap.json"));
  app.get("/api/ums-mindmap/text", sendJson("text.json"));
  // credits, weekly hours, marks, units and topics of each subject (scripts/ums/subject_info.py)
  app.get("/api/subject-info", (_req, res) => {
    res.setHeader("Cache-Control", "no-cache");
    res.sendFile(path.join(DIR, "subject_info.json"), (err) => { if (err && !res.headersSent) res.json({subjects: {}}); });
  });
  // everything the phone app keeps for offline use: documents and slide pictures, with a version each
  // (a PowerPoint with a PDF made from it is left out: the PDF is smaller and opens on the phone)
  app.get("/api/ums-files", (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const files = [], raw = new Set(Object.values(decks()).filter((d) => d.pdf && d.pdf !== d.file).map((d) => d.file));
    (function walk(dir) {
      for (const e of fs.readdirSync(dir, {withFileTypes: true})) {
        if (e.name.startsWith(".")) continue;
        const p = path.join(dir, e.name);
        if (e.isDirectory()) walk(p);
        else if (/\.(pdf|pptx?|docx?|xlsx?|webp)$/i.test(e.name)) {
          const s = fs.statSync(p), rel = path.relative(DIR, p).split(path.sep).join("/");
          if (raw.has(rel)) continue;
          files.push({path: rel, v: `${s.size}-${Math.round(s.mtimeMs)}`, size: s.size});
        }
      }
    })(DIR);
    res.json({files});
  });
  // only the documents themselves and the slide pictures: not the log or the lists
  app.use("/ums", (req, res, next) => /\.(pdf|pptx?|docx?|xlsx?|webp)$/i.test(decodeURIComponent(req.path)) ? next() : res.sendStatus(404),
    express.static(DIR, {maxAge: "1h", dotfiles: "deny"}));

  let running = false;
  const lastRun = () => { try { return JSON.parse(fs.readFileSync(STAMP, "utf8")); } catch { return {}; } };
  function check() {
    if (running || !fs.existsSync(PY) || !fs.existsSync(SCRIPT)) return;
    const last = lastRun();
    const hm = new Date().toTimeString().slice(0, 5);
    if (hm >= "23:45" || hm <= "00:40") return;   // UMS is down for maintenance every night, 23:55-00:30
    const wait = last.code === NO_PASSWORD ? 0 : last.code === 1 || last.code === -1 || last.code === null ? RETRY_MS : EVERY_MS;   // 3 = wrong password: no quick retries
    if (last.at && Date.now() - last.at < wait) return;
    running = true;
    const p = spawn("nice", ["-n", "10", PY, SCRIPT], {cwd: path.dirname(SCRIPT), stdio: "ignore"}); // it writes data/ums/ums.log
    const kill = setTimeout(() => p.kill(), 45 * 60e3);   // new decks are also converted and read in this run
    const done = (code) => {
      clearTimeout(kill);
      running = false;
      fs.mkdirSync(DIR, {recursive: true});
      fs.writeFileSync(STAMP, JSON.stringify({at: Date.now(), code}));
    };
    p.on("exit", (code) => done(code));
    p.on("error", (e) => { console.error("ums:", e.message); done(-1); });
  }
  setTimeout(check, 3 * 60e3);     // let the server settle (and the Wi-Fi come back after a wake)
  setInterval(check, 60 * 60e3);   // hourly look; a login only when the last one is 12 hours old
}
