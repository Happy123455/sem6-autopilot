"""Build the unit mind maps from the downloaded e-notes (feed/data/ums), for planner/unitmap.html.

For every e-note PDF or PowerPoint deck (a .pptx is first turned into a PDF by pptx_pdf.py):
- each slide as a WebP picture (1920 px wide, sharp but small) and a 480 px thumbnail,
- the text on each slide with where it sits (from the PDF itself, plus Apple Vision OCR for text inside
  pictures), so the mind map can search the slides and mark the match,
- its outline: from outlines/<subject>.json when the deck is there (made by hand, with theory / sum and the
  syllabus topic each part is scored by), otherwise made from the slide titles.

Writes data/ums/mindmap/: mindmap.json (the trees), text.json (the slide text), slides/<deck>/s001.webp, t001.webp.
Only new or changed PDFs are rendered again. Run by ums_enotes.py after each check, or by hand:
    .venv/bin/python enote_mindmap.py [--force]
"""
import html
import io
import json
import os
import re
import shutil
import subprocess
import sys
import unicodedata
from datetime import datetime

HERE = os.path.dirname(os.path.abspath(__file__))
FEED = os.path.abspath(os.path.join(HERE, "..", ".."))
UMS = os.path.join(FEED, "data", "ums")
OUT = os.path.join(UMS, "mindmap")
SLIDESHOW = (".pptx", ".ppt", ".ppsx", ".pps")   # PowerPoint decks, turned into PDF by pptx_pdf.py
OCR = os.path.join(FEED, "scripts", "ocr-bin")
RENDER_V = 1          # bump to render every slide again
CONVERT_V = 2         # bump when pptx_pdf.py changes how slides look: PowerPoint decks are converted again
FULL_W, THUMB_W = 1920, 480


def norm(s):
    """NFKC turns the slides' math-italic letters (𝑀𝑜𝑚𝑒𝑛𝑡) into plain ones, so they can be searched."""
    s = unicodedata.normalize("NFKC", html.unescape(s or ""))
    return re.sub(r"\s+", " ", s).strip()


def slug(s, n=48):
    return re.sub(r"[^a-z0-9]+", "-", norm(s).lower()).strip("-")[:n].strip("-")


def load_json(path, fallback):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return fallback


def write_json(path, data):
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, path)


# ---------- slides: pictures and text ----------
def render_deck(pdf, folder, log):
    import pymupdf
    from PIL import Image
    os.makedirs(folder, exist_ok=True)
    doc = pymupdf.open(pdf)
    pages = []
    for i, page in enumerate(doc, 1):
        r = page.rect
        k = FULL_W / r.width
        pix = page.get_pixmap(matrix=pymupdf.Matrix(k, k), alpha=False)
        im = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
        im.save(os.path.join(folder, f"s{i:03d}.webp"), "WEBP", quality=70, method=6)
        th = im.resize((THUMB_W, round(im.height * THUMB_W / im.width)), Image.LANCZOS)
        th.save(os.path.join(folder, f"t{i:03d}.webp"), "WEBP", quality=60, method=6)
        lines = []
        for b in page.get_text("dict")["blocks"]:
            for ln in b.get("lines", []):
                t = norm("".join(s["text"] for s in ln["spans"]))
                if len(t) < 2:
                    continue
                x0, y0, x1, y1 = ln["bbox"]
                size = max((s["size"] for s in ln["spans"]), default=0)
                lines.append([t, round(x0 / r.width, 4), round(y0 / r.height, 4), round((x1 - x0) / r.width, 4), round((y1 - y0) / r.height, 4), round(size, 1)])
        pages.append(lines)
    toc = {p: norm(re.sub(r"^Slide \d+:?", "", t)) for _, t, p in doc.get_toc()}
    log(f"  rendered {len(pages)} slides of {os.path.basename(pdf)}")
    return pages, toc, doc.page_count


def ocr_deck(folder, n, pages, log):
    """Add the text Vision reads in pictures (code tables, scanned clauses) where the PDF has none."""
    if not os.path.exists(OCR):
        log("  (no OCR helper: feed/scripts/ocr-bin; search covers the PDF text only)")
        return
    files = [os.path.join(folder, f"s{i:03d}.webp") for i in range(1, n + 1)]
    try:
        out = subprocess.run([OCR, *files], capture_output=True, text=True, timeout=1800).stdout
    except Exception as err:
        log(f"  OCR failed: {err}")
        return
    by = {}
    for line in out.splitlines():
        try:
            j = json.loads(line)
            by[j["path"]] = j.get("lines", [])
        except ValueError:
            pass
    added = 0
    for i, f in enumerate(files):
        have = pages[i]
        for t, x, y, w, h in by.get(f, []):
            t = norm(t)
            if len(t) < 2:
                continue
            cx, cy = x + w / 2, y + h / 2
            if any(px <= cx <= px + pw and py <= cy <= py + ph for _, px, py, pw, ph, *_ in have):
                continue  # the PDF already has this text
            have.append([t, round(x, 4), round(y, 4), round(w, 4), round(h, 4), 0])
            added += 1
    log(f"  OCR added {added} lines from pictures")


# ---------- outlines ----------
SUM_WORDS = re.compile(r"\b(example|given data|solution|step\s*:?\s*\d|calculate|provide|check for|design of)\b", re.I)


BOILER = re.compile(r"^(prof\.|#|\d+$|darshan|university|du$|dipak|deep hadvani|department of|\S+@\S+|\+?\d[\d -]{8,}$|unit\s*[-–:]?\s*\d+\s*[–-])", re.I)


def clean(lines):
    """The slide's own text, without the lecturer's name, page number, logo and course code."""
    return [l for l in lines if not BOILER.match(l[0]) and "Darshan Institute" not in l[0] and "2301CV" not in l[0]]


def page_title(lines, toc, i):
    if toc:  # PowerPoint saved the slide titles: untitled slides continue the one before
        return toc.get(i, "")
    top = [l for l in clean(lines) if l[2] < 0.22 and l[5]]
    if top:
        big = max(l[5] for l in top)
        return norm(" ".join(l[0] for l in sorted(top, key=lambda l: (l[2], l[1])) if l[5] >= big - 0.5))[:90]
    ocr = [l for l in clean(lines) if not l[5] and re.search(r"[A-Za-z]{4}", l[0])]  # a picture slide: its biggest OCR line
    return norm(max(ocr, key=lambda l: l[4])[0])[:90] if ocr else ""


def kind_of(text):
    eq = text.count("=")
    return "sum" if eq >= 4 or SUM_WORDS.search(text) and eq >= 2 else "theory"


def auto_outline(pages, toc, n, heads=None):
    """Section-divider slides (a title and little else) start branches; under them, a new slide title starts a node.
    heads: the divider slides, when the PowerPoint says which they are."""
    out, sec, cur = [], None, None
    for i in range(1, n + 1):
        body = clean(pages[i - 1])
        text = " ".join(l[0] for l in body)
        if i <= 2 or re.search(r"thank you|next topic", text, re.I) and len(text) < 200:
            continue
        t = page_title(pages[i - 1], toc, i)
        if heads is not None and (i in heads and not t or re.match(r"(what we learned|thank|outline|contents?$|agenda|looping)", t, re.I)):
            cur = None   # an agenda or closing slide
            continue
        if i in heads if heads is not None else t and len(text) <= len(t) + 40 and re.search(r"[A-Za-z]{4}", t):
            sec = {"t": t, "p": [i, i], "c": [], "_text": ""}
            out.append(sec)
            cur = None
            continue
        if t and (not cur or slug(t) != slug(cur["t"])):
            cur = {"t": t, "p": [i, i], "_text": text}
            (sec["c"] if sec else out).append(cur)
        elif cur:
            cur["p"][1] = i
            cur["_text"] += " " + text
        if sec:
            sec["p"][1] = i

    for nd in out:   # "Introduction" holding only "Introduction": one box is enough
        if len(nd.get("c", [])) == 1 and slug(nd["c"][0]["t"]) == slug(nd["t"]):
            nd["_text"] = nd.pop("c")[0]["_text"]

    def done(nodes):
        for nd in nodes:
            kids = nd.get("c") or []
            if kids:
                done(kids)
                nd["k"] = "sum" if sum(k["k"] == "sum" for k in kids) * 2 > len(kids) else "theory"
            else:
                nd["k"] = kind_of(nd.get("_text", ""))
                nd.pop("c", None)
            nd.pop("_text", None)
        return [nd for nd in nodes if nd.get("c") or nd["p"]]
    return done(out)


STOP = set("the of and for in to a an by with on as is are from at its unit design".split())


def words(s):
    return {w for w in re.findall(r"[a-z]{3,}", norm(s).lower()) if w not in STOP}


def match_topics(nodes, unit_topics):
    """Auto outlines have no topics: give each node the syllabus topic sharing most words with its title,
    or the whole unit's topics when none does, so the app's scores still colour it."""
    out = []
    for nd in nodes:
        w = words(nd["t"])
        best = max(unit_topics, key=lambda t: len(w & words(t["name"])), default=None)
        tp = [best["id"]] if best and w & words(best["name"]) else [t["id"] for t in unit_topics]
        out.append({**nd, "topics": tp})
    return out


def finish(nodes, deck, prefix, kind, topics):
    """Ids, inherited kind and topics, and page ranges tied to the deck."""
    out = []
    for i, nd in enumerate(nodes, 1):
        nid = f"{prefix}.{i}"
        k = nd.get("k", kind)
        tp = nd.get("topics", topics)
        o = {"id": nid, "t": nd["t"], "k": k, "topics": tp, "deck": deck, "p": nd.get("p")}
        if nd.get("x"):  # its topic explainer (feed/scripts/explain)
            o["x"] = nd["x"]
        kids = finish(nd.get("c", []), deck, nid, k, tp)
        if kids:
            o["c"] = kids
        out.append(o)
    return out


def deck_ids(key, items):
    """An id per file from its title. Two long titles can give the same one: the file that came first keeps it."""
    import hashlib
    ids, used = {}, set()
    for it in sorted(items, key=lambda i: i.get("added") or ""):
        did = f"{key}-{slug(it['title'], 40)}"
        if did in used:
            did += "-" + hashlib.sha1(it["file"].encode()).hexdigest()[:4]
        used.add(did)
        ids[it["file"]] = did
    return ids


def build(log=print, force=False):
    notes = load_json(os.path.join(UMS, "notes.json"), {"subjects": {}})
    clips = load_json(os.path.join(FEED, "data", "clips.json"), {"units": [], "topics": []})
    os.makedirs(os.path.join(OUT, "slides"), exist_ok=True)
    cache = load_json(os.path.join(OUT, "build.json"), {})
    text = load_json(os.path.join(OUT, "text.json"), {})
    decks, subjects, changed = {}, {}, False

    for key, sub in notes.get("subjects", {}).items():
        sub = {**sub, "items": [i for i in sub.get("items", []) if i.get("cat") not in ("Assignment", "Lab Manual")]}   # work to do, not slides
        outline = load_json(os.path.join(HERE, "outlines", f"{key}.json"), {"decks": []})
        by_title = {slug(d["title"]): d for d in outline.get("decks", [])}
        unit_names = outline.get("units") or {str(u["unit"]): u["name"] for u in clips["units"] if u["subject"] == key}
        kinds = outline.get("syllabus_kinds", {})
        # a subject without a topic list of its own (BAD, BUM, ES): units are named as UMS names them
        for it in sub.get("items", []):
            m = re.match(r"unit\s*:?\s*0*(\d+)\s*[-–:.]*\s*(.*)", norm(it.get("unit_text")), re.I)
            if m and m.group(2) and m.group(1) not in unit_names:
                unit_names[m.group(1)] = m.group(2)
        per_unit = {}
        ids = deck_ids(key, [it for it in sub.get("items", []) if it.get("file")])
        for it in sub.get("items", []):
            ext = os.path.splitext(it.get("file", ""))[1].lower()
            if ext != ".pdf" and ext not in SLIDESHOW:
                continue
            src = os.path.join(UMS, it["file"])
            if not os.path.exists(src):
                continue
            did = ids[it["file"]]
            # a PowerPoint deck is read through a PDF copy of it, which the slide viewer's "PDF" link also opens
            pdf_rel = it["file"] if ext == ".pdf" else f"mindmap/pdf/{did}.pdf"
            pdf = os.path.join(UMS, pdf_rel)
            sig = f"{RENDER_V}|{os.path.getsize(src)}|{int(os.path.getmtime(src))}" + ("" if ext == ".pdf" else f"|c{CONVERT_V}")
            folder = os.path.join(OUT, "slides", did)
            c = cache.get(did, {})
            if force or c.get("sig") != sig or did not in text or not os.path.exists(os.path.join(folder, "s001.webp")) or not os.path.exists(pdf):
                log(f"Mind map: reading {it['title']}")
                names = {}
                if ext != ".pdf":
                    try:
                        import pptx_pdf
                        pptx_pdf.convert(src, pdf, log)
                        names = pptx_pdf.titles(src)
                    except Exception as err:
                        log(f"Mind map: couldn't turn {it['file']} into slides: {type(err).__name__}: {err}")
                        continue
                pages, toc, n = render_deck(pdf, folder, log)
                heads = None
                if any(t for t, _ in names.values()):   # the PowerPoint's own slide titles and section slides
                    toc = {i: norm(t) for i, (t, _) in names.items()}
                    heads = {i for i, (_, sec) in names.items() if sec} or None
                ocr_deck(folder, n, pages, log)
                text[did] = [[l[:5] for l in p] for p in pages]
                c = {"sig": sig, "n": n, "toc": {str(k): v for k, v in toc.items()}, "auto": auto_outline(pages, toc, n, heads)}
                cache[did] = c
                changed = True
            hand = by_title.get(slug(it["title"]))
            unit = (hand or {}).get("unit") or it.get("unit") or 0   # 0: files the faculty put under no unit ("General")
            part = (hand or {}).get("part") or f"{unit}"
            name = (hand or {}).get("name") or re.sub(r"^unit\s*[-:_ ]*\d+\s*[-:_ ]*", "", norm(it["title"]), flags=re.I) or it["title"]
            nodes = (hand or {}).get("nodes") or match_topics(c["auto"], [t for t in clips["topics"] if t["subject"] == key and t["unit"] == unit])
            decks[did] = {"title": norm(it["title"]), "file": it["file"], "pdf": pdf_rel, "unit": unit, "part": part, "name": name,
                          "pages": c["n"], "auto": not hand, "cat": it.get("cat"), "desc": it.get("desc") or "", "updated": it.get("updated") or "", "by": it.get("by") or ""}
            per_unit.setdefault(int(unit), []).append({"id": did, "t": f"{part} · {name}" if unit else name, "k": "mixed", "topics": [],
                                                      "deck": did, "p": [1, c["n"]], "c": finish(nodes, did, did, "theory", [])})
        units = {}
        topics = [t for t in clips["topics"] if t["subject"] == key]
        for u in sorted(({int(x) for x in unit_names} if topics else set()) | set(per_unit)):
            def order(d):   # 1.2 before 1.10, then by title
                dk = decks[d["deck"]]
                return [[(0, int(x), "") if x.isdigit() else (1, 0, x) for x in re.split(r"(\d+)", v.lower()) if x.strip(" ._")] for v in (dk["part"], dk["title"])]
            kids = sorted(per_unit.get(u, []), key=order)
            covered = set()

            def walk(n):
                covered.update(n.get("topics", []))
                for ch in n.get("c", []):
                    walk(ch)
            for k in kids:
                walk(k)
            left = [{"id": f"t:{t['id']}", "t": t["name"], "k": kinds.get(t["id"], "theory"), "topics": [t["id"]], "deck": None, "p": None}
                    for t in sorted(topics, key=lambda t: t.get("order", 0)) if t["unit"] == u and t["id"] not in covered]
            if kids and left:
                kids.append({"id": f"u{u}-rest", "t": "In the syllabus, no e-note yet", "k": "mixed", "topics": [], "deck": None, "p": None, "c": left})
            elif left:
                kids = left
            units[str(u)] = {"name": unit_names.get(str(u), f"Unit {u}") if u else "General",
                             "tree": {"id": f"{key}-u{u}", "t": f"Unit {u} · {unit_names.get(str(u), '')}".strip(" ·") if u else "General", "k": "mixed", "topics": [], "c": kids}}
        subjects[key] = {"units": units}

    # slides of decks that are gone
    for did in list(text):
        if did not in decks:
            text.pop(did)
            cache.pop(did, None)
            shutil.rmtree(os.path.join(OUT, "slides", did), ignore_errors=True)
            if os.path.exists(os.path.join(OUT, "pdf", did + ".pdf")):
                os.remove(os.path.join(OUT, "pdf", did + ".pdf"))
            changed = True
    write_json(os.path.join(OUT, "build.json"), cache)
    if changed or force or not os.path.exists(os.path.join(OUT, "text.json")):
        write_json(os.path.join(OUT, "text.json"), text)
    write_json(os.path.join(OUT, "mindmap.json"), {"built": datetime.now().isoformat(timespec="seconds"), "w": FULL_W, "h": round(FULL_W * 9 / 16),
                                                   "decks": decks, "subjects": subjects})
    return changed


if __name__ == "__main__":
    build(force="--force" in sys.argv)
