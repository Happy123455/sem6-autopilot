"""
Sem 6 lecture mind map.

Builds one self-contained HTML page, "~/College_Lectures/Sem 6 Mind Map.html", from the
.ai.json sidecars that lecture_ai writes next to every filed lecture, plus the
"<lecture>_Infographic.png" saved by the NotebookLM infographic step.

    Sem 6 ─┬─ DRCS ─┬─ L01 card (infographic, title, summary, topics)
           │        └─ L02 card ...
           ├─ BUM  ─── ...

rebuild() is called after every lecture is filed and again when its infographic is saved,
and the open page reloads itself, so it stays current without doing anything.

    python3 mindmap.py            # rebuild now and print the path
"""

import datetime as dt
import html
import json
import os
import re
import sys
import threading
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import lecture_ai  # noqa: E402

MINDMAP_NAME = "Sem 6 Mind Map.html"
FEED_NAME = "sem6_lectures.json"     # read by the MCQ planner at http://localhost:5180/planner/mcq.html
_lock = threading.Lock()
_GUJARATI = re.compile(r"[઀-૿]")


def mindmap_path():
    return lecture_ai.BASE_DIR / MINDMAP_NAME


def split_notebooklm_text(text):
    """NotebookLM 'Source guide' text = summary paragraph, topic chips, then the transcript."""
    text = re.sub(r"\barrow_drop_(up|down)\b", "", text or "")   # icon names copied with the page text
    blocks = [b.strip() for b in re.split(r"\n\s*\n", text or "") if b.strip()]
    if not blocks:
        return "", [], ""
    summary, topics, rest = blocks[0], [], []
    for i, b in enumerate(blocks[1:], 1):
        if not _GUJARATI.search(b) and len(b) <= 80 and "\n" not in b:
            topics.append(b)
        else:
            rest = blocks[i:]
            break
    return summary, topics, "\n\n".join(rest)


def _lecture_entry(sidecar, info):
    stem = sidecar.name[: -len(".ai.json")]
    folder = sidecar.parent
    audio = folder / f"{stem}.m4a"
    png = folder / f"{stem}_Infographic.png"
    png2 = folder / f"{stem}_Infographic_2.png"   # a 100-min tutorial: one infographic per 50-min half
    short = folder / f"{stem}_Short.mp4"          # NotebookLM's Video Overview "Short" (9:16), see shorts.py
    poster = folder / f"{stem}_Short.jpg"
    short2, poster2 = folder / f"{stem}_Short2.mp4", folder / f"{stem}_Short2.jpg"   # a tutorial's Part 2 Short
    rel = lambda p: p.relative_to(lecture_ai.BASE_DIR).as_posix()

    if info.get("text_source") == "notebooklm":
        summary, topics, transcript = split_notebooklm_text(info.get("transcript_excerpt", ""))
    else:
        summary, topics, transcript = "", [], ""
    try:
        start = dt.datetime.fromisoformat(info.get("recorded_start", ""))
    except ValueError:
        start = dt.datetime.fromtimestamp(sidecar.stat().st_mtime)
    return {
        "subject": info.get("subject", "?"),
        "no": info.get("lecture_no", 0),
        "title": info.get("title", stem),
        "date": start.strftime("%a %d %b"),
        "time": start.strftime("%H:%M"),
        "sort": start.isoformat(),
        "summary": summary or info.get("summary", ""),
        "short": info.get("summary", ""),
        "topics": topics,
        "transcript": transcript[:1500],
        "source": info.get("text_source", ""),
        "confidence": info.get("confidence"),
        "changed": bool(info.get("changed_from_timetable")),
        "scheduled": info.get("scheduled") or "",
        "minutes": info.get("duration_min"),
        "audio": rel(audio) if audio.exists() else "",
        "img": rel(png) if png.exists() else "",
        "img_v": int(png.stat().st_mtime) if png.exists() else 0,
        "img2": rel(png2) if png2.exists() else "",
        "img2_v": int(png2.stat().st_mtime) if png2.exists() else 0,
        "short": rel(short) if short.exists() else "",
        "short_v": int(short.stat().st_mtime) if short.exists() else 0,
        "short_secs": info.get("short_secs"),
        "short_poster": rel(poster) if poster.exists() else "",
        "short2": rel(short2) if short2.exists() else "",
        "short2_v": int(short2.stat().st_mtime) if short2.exists() else 0,
        "short2_secs": info.get("short2_secs"),
        "short2_poster": rel(poster2) if poster2.exists() else "",
        "short2_yt": info.get("short2_yt") or "",
        "short_yt": info.get("short_yt") or "",          # the Short on YouTube (plays on mobile data)
        "short_yt_pub": info.get("short_yt_pub") or 0,   # scheduled to go public then (private until): play the local file
        "short_yt_title": info.get("short_yt_title") or "",
        "cards": info.get("nlm_cards") or [],     # flashcards NotebookLM made from this lecture
        "mindmap": info.get("nlm_mindmap") or None,   # NotebookLM's mind map of it: {t, c: [...]}
        "tasks": info.get("nlm_tasks") or None,       # {tasks: [{what, due, said}], imps: [{what, exam, marks, said}]} from class
        "file": rel(audio) if audio.exists() else "",
        "mean_db": info.get("mean_db"),
        "quiet": bool(info.get("quiet")),
    }


def collect(timetable=None):
    timetable = timetable or lecture_ai.load_timetable()
    subjects = timetable["subjects"]
    effective = timetable.get("effective_from", "")
    mine = []
    for s in timetable.get("slots", []):
        if s.get("mine") and s["mine"] not in mine:
            mine.append(s["mine"])

    lectures = []
    base = lecture_ai.BASE_DIR
    if base.exists():
        for sidecar in base.glob("*/*.ai.json"):
            try:
                info = json.loads(sidecar.read_text())
            except Exception:
                continue
            # "test": a practice recording (e.g. made at home), kept on disk but left out of the mind map and the feed
            # "not_taken": a subject you didn't choose (CC&B, CE&T...): never shown either
            if info.get("subject") not in subjects or info.get("recorded_start", "") < effective or info.get("test") \
                    or info.get("not_taken") or lecture_ai.not_taken(info.get("subject"), timetable):
                continue
            lectures.append(_lecture_entry(sidecar, info))

    order = mine + [k for k in subjects if k not in mine]
    branches = []
    for short in order:
        items = sorted((l for l in lectures if l["subject"] == short), key=lambda l: l["sort"])
        if not items and short not in mine:
            continue
        s = subjects[short]
        branches.append({"short": short, "name": s.get("name", short), "code": s.get("code", ""),
                         "faculty": ", ".join(s.get("faculty", [])), "lectures": items})
    return branches


def collect_guests():
    """Guest lectures (subject GL): only shown in their slot on the planner's day card (owner, 17 Dec 2026), so they go
    in their own list, which the syllabus map, flashcards, tasks and the shorts feed never read."""
    out = []
    for sidecar in lecture_ai.BASE_DIR.glob("*/*.ai.json"):
        try:
            info = json.loads(sidecar.read_text())
        except Exception:
            continue
        if info.get("subject") == "GL" and not info.get("test"):
            out.append(_lecture_entry(sidecar, info))
    return sorted(out, key=lambda l: l["sort"])


def rebuild():
    """Write the mind map page. Safe to call from any thread; never raises."""
    try:
        with _lock:
            branches = collect()
            out = mindmap_path()
            out.parent.mkdir(parents=True, exist_ok=True)
            data = json.dumps({"branches": branches,
                               "updated": dt.datetime.now().strftime("%d %b %Y, %H:%M")},
                              ensure_ascii=False).replace("</", "<\\/")
            tmp = out.with_suffix(".tmp")
            tmp.write_text(PAGE.replace("/*DATA*/null", data), encoding="utf-8")
            os.replace(tmp, out)
            # Same data as a feed for the Sem 6 MCQ planner (Syllabus Shorts, port 5180), which
            # shows each lecture on its subject's unit in the planner's mind map.
            feed = {"updated": dt.datetime.now().isoformat(timespec="seconds"),
                    "lectures": [l for b in branches for l in b["lectures"]], "guests": collect_guests()}
            ftmp = lecture_ai.BASE_DIR / (FEED_NAME + ".tmp")
            ftmp.write_text(json.dumps(feed, ensure_ascii=False, indent=1), encoding="utf-8")
            os.replace(ftmp, lecture_ai.BASE_DIR / FEED_NAME)
            return out
    except Exception as e:
        lecture_ai.log(f"Mind map rebuild failed: {e}")
        return None


PAGE = r"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Sem 6 · Lecture Mind Map</title>
<style>
  :root {
    --bg: #f6f5f1; --panel: #ffffff; --ink: #1d1d1b; --muted: #6b6a66; --line: #d8d5cc;
    --root: #1d1d1b; --chip: #efede6; --warn: #b4540a; --shadow: 0 1px 2px rgba(0,0,0,.06), 0 4px 14px rgba(0,0,0,.06);
  }
  @media (prefers-color-scheme: dark) {
    :root { --bg: #161615; --panel: #222220; --ink: #ecebe6; --muted: #9c9a93; --line: #3a3935;
            --root: #ecebe6; --chip: #2d2c29; --warn: #f0a35c; --shadow: 0 1px 2px rgba(0,0,0,.4); }
  }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--bg); color: var(--ink);
         font: 14px/1.45 -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans Gujarati", sans-serif; }
  header { display: flex; gap: 16px; align-items: baseline; flex-wrap: wrap; padding: 22px 28px 6px; }
  h1 { font-size: 20px; margin: 0; letter-spacing: -.01em; }
  .meta { color: var(--muted); font-size: 13px; }
  #q { margin-left: auto; padding: 7px 12px; border-radius: 8px; border: 1px solid var(--line);
       background: var(--panel); color: var(--ink); width: 240px; font: inherit; }
  #map { position: relative; display: flex; align-items: center; gap: 70px; padding: 24px 28px 60px; min-width: max-content; }
  svg#wires { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; overflow: visible; }
  svg#wires path { fill: none; stroke-width: 2; opacity: .55; }
  .root { flex: none; width: 120px; height: 120px; border-radius: 50%; background: var(--root); color: var(--bg);
          display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center;
          font-weight: 650; font-size: 18px; position: relative; z-index: 1; }
  .root small { font-weight: 400; font-size: 11px; opacity: .75; margin-top: 2px; }
  .branches { display: flex; flex-direction: column; gap: 26px; }
  .branch { display: flex; align-items: center; gap: 56px; }
  .subject { flex: none; width: 190px; padding: 12px 14px; border-radius: 12px; background: var(--panel);
             border-left: 5px solid var(--c); box-shadow: var(--shadow); position: relative; z-index: 1; }
  .subject b { display: block; font-size: 15px; }
  .subject span { display: block; color: var(--muted); font-size: 12px; }
  .subject .count { margin-top: 6px; color: var(--c); font-weight: 600; font-size: 12px; }
  .cards { display: flex; gap: 14px; flex-wrap: wrap; max-width: 1000px; }
  .empty { color: var(--muted); font-style: italic; font-size: 13px; }
  .card { width: 230px; flex: none; background: var(--panel); border-radius: 12px; overflow: hidden; cursor: pointer;
          box-shadow: var(--shadow); border-top: 4px solid var(--c); position: relative; z-index: 1;
          transition: transform .12s ease; }
  .card:hover { transform: translateY(-2px); }
  .thumb { height: 128px; background: var(--chip) center/cover no-repeat; display: flex; align-items: center;
           justify-content: center; color: var(--muted); font-size: 12px; }
  .body { padding: 10px 12px 12px; }
  .no { font-size: 11px; color: var(--muted); display: flex; justify-content: space-between; }
  .title { font-weight: 600; margin: 3px 0 6px; }
  .chips { display: flex; flex-wrap: wrap; gap: 4px; }
  .chip { background: var(--chip); border-radius: 999px; padding: 1px 8px; font-size: 11px; }
  .changed { color: var(--warn); font-size: 11px; font-weight: 600; }
  .hidden { display: none !important; }
  dialog { border: 0; border-radius: 14px; padding: 0; width: min(1100px, 94vw); max-height: 92vh;
           background: var(--panel); color: var(--ink); box-shadow: 0 20px 60px rgba(0,0,0,.35); }
  dialog::backdrop { background: rgba(0,0,0,.55); }
  .dlg { padding: 20px 24px 24px; overflow: auto; max-height: 92vh; }
  .dlg h2 { margin: 0 0 4px; font-size: 19px; }
  .dlg img { width: 100%; border-radius: 10px; margin: 14px 0; display: block; }
  .dlg p { margin: 8px 0; }
  .dlg details { margin-top: 12px; color: var(--muted); }
  .dlg pre { white-space: pre-wrap; font: inherit; }
  .close { float: right; border: 0; background: var(--chip); color: var(--ink); border-radius: 8px; padding: 5px 11px; cursor: pointer; font: inherit; }
  .row { display: flex; gap: 14px; flex-wrap: wrap; color: var(--muted); font-size: 12px; }
  a { color: inherit; }
</style>
</head>
<body>
<header>
  <h1>Sem 6 · Lecture Mind Map</h1>
  <span class="meta" id="stats"></span>
  <input id="q" type="search" placeholder="Search titles, topics, summaries">
</header>
<div id="map">
  <svg id="wires"></svg>
  <div class="root" id="root">Sem 6<small>CV · Batch 2</small></div>
  <div class="branches" id="branches"></div>
</div>
<dialog id="dlg"><div class="dlg" id="dlgBody"></div></dialog>
<script>
const DATA = /*DATA*/null;
const COLORS = ["#2f6fdf","#d9480f","#2b8a3e","#ae3ec9","#0c8599","#e8590c","#5c7cfa","#c2255c","#868e96","#a61e4d"];
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const url = p => p.split("/").map(encodeURIComponent).join("/");
const all = [];

function render() {
  const wrap = document.getElementById("branches");
  let total = 0, withImg = 0;
  DATA.branches.forEach((b, i) => {
    const c = COLORS[i % COLORS.length];
    const row = document.createElement("div");
    row.className = "branch"; row.style.setProperty("--c", c);
    row.innerHTML = `<div class="subject"><b>${esc(b.short)}</b><span>${esc(b.name)}</span>
      <div class="count">${b.lectures.length} lecture${b.lectures.length === 1 ? "" : "s"}</div></div>
      <div class="cards">${b.lectures.length ? "" : '<span class="empty">No lectures yet</span>'}</div>`;
    const cards = row.querySelector(".cards");
    b.lectures.forEach(l => {
      total++; if (l.img) withImg++;
      const el = document.createElement("div");
      el.className = "card";
      el.innerHTML = `<div class="thumb" style="${l.img ? `background-image:url('${url(l.img)}?v=${l.img_v}')` : ""}">${l.img ? "" : "Infographic pending"}</div>
        <div class="body"><div class="no"><span>L${String(l.no).padStart(2,"0")} · ${esc(l.date)}</span><span>${esc(l.time)}</span></div>
        <div class="title">${esc(l.title)}</div>
        ${l.changed ? `<div class="changed">Changed from ${esc(l.scheduled)}</div>` : ""}
        <div class="chips">${l.topics.slice(0,3).map(t => `<span class="chip">${esc(t)}</span>`).join("")}</div></div>`;
      el.onclick = () => open(l, b, c);
      el.dataset.text = [l.title, l.summary, l.topics.join(" "), b.short, b.name].join(" ").toLowerCase();
      all.push({el, row});
      cards.appendChild(el);
    });
    wrap.appendChild(row);
  });
  document.getElementById("stats").textContent =
    `${total} lecture${total === 1 ? "" : "s"} · ${withImg} infographic${withImg === 1 ? "" : "s"} · updated ${DATA.updated}`;
}

function open(l, b, c) {
  const d = document.getElementById("dlgBody");
  d.innerHTML = `<button class="close" onclick="document.getElementById('dlg').close()">Close</button>
    <h2 style="color:${c}">${esc(b.short)} L${String(l.no).padStart(2,"0")} · ${esc(l.title)}</h2>
    <div class="row"><span>${esc(b.name)}</span><span>${esc(l.date)} ${esc(l.time)}</span>
      ${l.minutes ? `<span>${l.minutes} min</span>` : ""}
      ${l.confidence != null ? `<span>AI confidence ${l.confidence}%</span>` : ""}
      ${l.changed ? `<span class="changed">Changed from ${esc(l.scheduled)} in the timetable</span>` : ""}
      ${l.audio ? `<a href="${url(l.audio)}">Play audio</a>` : ""}</div>
    ${l.img ? `<a href="${url(l.img)}" target="_blank"><img src="${url(l.img)}?v=${l.img_v}" alt="Infographic"></a>` : `<p class="empty">Infographic not ready yet.</p>`}
    <p>${esc(l.summary || "No summary.")}</p>
    ${l.topics.length ? `<div class="chips">${l.topics.map(t => `<span class="chip">${esc(t)}</span>`).join("")}</div>` : ""}
    ${l.transcript ? `<details><summary>Transcript (start)</summary><pre>${esc(l.transcript)}</pre></details>` : ""}`;
  document.getElementById("dlg").showModal();
}

function wires() {
  const svg = document.getElementById("wires"), map = document.getElementById("map").getBoundingClientRect();
  const pt = (el, side) => { const r = el.getBoundingClientRect();
    return [side === "r" ? r.right - map.left : r.left - map.left, r.top + r.height / 2 - map.top]; };
  const curve = ([x1,y1],[x2,y2],c) => { const m = (x1 + x2) / 2;
    return `<path stroke="${c}" d="M${x1},${y1} C${m},${y1} ${m},${y2} ${x2},${y2}"/>`; };
  let out = "";
  const root = document.getElementById("root");
  document.querySelectorAll(".branch").forEach(row => {
    if (row.classList.contains("hidden")) return;
    const c = getComputedStyle(row).getPropertyValue("--c"), subj = row.querySelector(".subject");
    out += curve(pt(root, "r"), pt(subj, "l"), c);
    row.querySelectorAll(".card:not(.hidden)").forEach(card => {
      const r = card.getBoundingClientRect();
      out += curve(pt(subj, "r"), [r.left - map.left, r.top + 64 - map.top], c);
    });
  });
  svg.innerHTML = out;
}

document.getElementById("q").addEventListener("input", e => {
  const q = e.target.value.trim().toLowerCase();
  all.forEach(({el}) => el.classList.toggle("hidden", !!q && !el.dataset.text.includes(q)));
  document.querySelectorAll(".branch").forEach(row => {
    const any = row.querySelector(".card:not(.hidden)");
    row.classList.toggle("hidden", !!q && !any && !row.querySelector(".subject").textContent.toLowerCase().includes(q));
  });
  wires();
});

render();
window.addEventListener("load", wires);
window.addEventListener("resize", wires);
setTimeout(wires, 300);
// Keep up to date: reload every 2 minutes unless a lecture is open or a search is typed.
setInterval(() => {
  if (!document.getElementById("dlg").open && !document.getElementById("q").value) location.reload();
}, 120000);
</script>
</body>
</html>
"""

if __name__ == "__main__":
    print(rebuild())
