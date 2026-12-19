"""PowerPoint (.pptx / .ppt) to PDF, one slide a page, with what is already on this Mac:
Quick Look (qlmanage) turns each slide into an HTML page, and the headless Chrome the scraper uses prints them.
No LibreOffice, no Keynote or PowerPoint automation, so no extra macOS permission.

    .venv/bin/python pptx_pdf.py deck.pptx out.pdf
"""
import glob
import os
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile

# fonts the faculty's decks use that this Mac may not have: the nearest installed look
SERIF = re.compile(r"times|cambria|georgia|garamond|book|serif|roman|palatino|century", re.I)


def fallback(name):
    n = name.strip().strip("'\"")
    if "," in n or not n:
        return None
    if re.search(r"math", n, re.I):
        return f'"{n}", "Cambria Math", "STIX Two Math", "Times New Roman", serif'
    if re.search(r"condensed|narrow", n, re.I):
        return f'"{n}", "Arial Narrow", "Helvetica Neue", Arial, sans-serif'
    if SERIF.search(n) and not re.search(r"sans", n, re.I):
        return f'"{n}", "Times New Roman", serif'
    return f'"{n}", "Helvetica Neue", Arial, sans-serif'


def deck_parts(zi):
    """The deck's presentation.xml, its slide entries and each slide's XML file, in the order they are shown."""
    pres = zi.read("ppt/presentation.xml").decode("utf-8", "replace")
    ids = re.findall(r"<p:sldId [^>]*/>|<p:sldId [^>]*[^/]>.*?</p:sldId>", pres, re.S)
    return pres, ids, slide_files(zi, pres, ids)


def titles(src):
    """{slide number: (its title, whether it is a section-header slide)} from the PowerPoint itself, for the outline.
    Empty for the old binary .ppt."""
    import xml.etree.ElementTree as ET
    A = "{http://schemas.openxmlformats.org/drawingml/2006/main}"
    P = "{http://schemas.openxmlformats.org/presentationml/2006/main}"
    if not zipfile.is_zipfile(src):
        return {}
    zi, out, sect = zipfile.ZipFile(src), {}, {}
    for n, f in enumerate(deck_parts(zi)[2], 1):
        try:
            title = ""
            for sp in ET.fromstring(zi.read(f)).iter(P + "sp"):
                ph = sp.find(f"{P}nvSpPr/{P}nvPr/{P}ph")
                if ph is not None and ph.get("type") in ("title", "ctrTitle"):
                    title = " ".join("".join(" " if e.tag == A + "br" else e.text or "" for e in par.iter() if e.tag in (A + "t", A + "br")) for par in sp.iter(A + "p"))
                    break
            rels = zi.read(f"{os.path.dirname(f)}/_rels/{os.path.basename(f)}.rels").decode("utf-8", "replace")
            lay = re.search(r"slideLayouts/(slideLayout\d+\.xml)", rels)
            lay = lay and lay.group(1)
            if lay not in sect:
                head = zi.read("ppt/slideLayouts/" + lay).decode("utf-8", "replace") if lay else ""
                sect[lay] = bool(re.search(r'<p:sldLayout [^>]*\btype="secHead"', head) or re.search(r'<p:cSld name="[^"]*section[^"]*"', head, re.I))
            out[n] = (re.sub(r"\s+", " ", title).strip(), sect[lay])
        except Exception:
            out[n] = ("", False)
    return out


EMU = 12700.0     # EMU per CSS pixel: Quick Look draws a 12192000 EMU (13.33 in) slide 960 px wide
SHARP = 2         # pictures are kept at twice the size they are drawn at (1920 px for a full slide)


def own_header_colours(xml):
    """Quick Look gives a table's header row (and first column) the table style's colours, usually white and bold, even
    where the slide sets its own: white text on a pale cell. Where every cell there has its own colours, drop the flag."""
    def plain(cells):
        for c in cells:
            pr = re.search(r"<a:tcPr\b.*?</a:tcPr>", c, re.S)
            pr = re.sub(r"<a:ln([LRTB]|TlToBr|BlToTr)\b.*?</a:ln\1>", "", pr.group(0), flags=re.S) if pr else ""
            if not re.search(r"<a:(solidFill|gradFill|noFill|pattFill)\b", pr):
                return False
            for run in re.findall(r"<a:r>.*?</a:r>", c, re.S):
                if re.search(r"<a:t>[^<]*\S", run) and "<a:solidFill>" not in run:
                    return False
        return bool(cells)

    def bold(c):
        return re.sub(r"<a:rPr\b(?![^>]*\bb=)", '<a:rPr b="1"', c)

    def table(m):
        t = m.group(0)
        head = re.search(r"<a:tblPr\b[^>]*>", t)
        if not head:
            return t
        rows = re.findall(r"<a:tr\b.*?</a:tr>", t, re.S)
        cells = [re.findall(r"<a:tc\b.*?</a:tc>", x, re.S) for x in rows]
        flags = head.group(0)
        if 'firstRow="1"' in flags and cells and plain(cells[0]):
            flags = flags.replace('firstRow="1"', 'firstRow="0"')
            t = t.replace(rows[0], bold(rows[0]), 1)
        if 'firstCol="1"' in flags and cells and plain([c[0] for c in cells if c]):
            flags = flags.replace('firstCol="1"', 'firstCol="0"')
            for c in cells:
                t = t.replace(c[0], bold(c[0]), 1) if c else t
        return t.replace(head.group(0), flags, 1)
    return re.sub(r"<a:tbl>.*?</a:tbl>", table, xml, flags=re.S)


def saved_diagrams(zi, path, xml, rels):
    """SmartArt: Quick Look lays the diagram out again, badly. PowerPoint keeps the drawing it last showed in the file;
    put its shapes on the slide instead, as a group."""
    def target(rid, of):
        m = next((x for x in re.findall(r"<Relationship [^>]*>", of) if re.search(r'\bId="%s"' % re.escape(rid), x)), "")
        t = re.search(r'\bTarget="([^"]+)"', m)
        return t and os.path.normpath(os.path.join("ppt/slides", t.group(1))).replace("\\", "/")
    count = [0]

    def frame(m):
        nonlocal rels
        f = m.group(0)
        try:
            data = zi.read(target(re.search(r'<dgm:relIds [^>]*r:dm="([^"]+)"', f).group(1), rels)).decode("utf-8", "replace")
            part = target(re.search(r'dataModelExt [^>]*relId="([^"]+)"', data).group(1), rels)
            d = zi.read(part).decode("utf-8", "replace")
            off = re.search(r'<p:xfrm[^>]*>\s*<a:off x="(-?\d+)" y="(-?\d+)"/>\s*<a:ext cx="(\d+)" cy="(\d+)"/>', f).groups()
            shapes = re.findall(r"<dsp:(sp|pic|cxnSp)\b(.*?)</dsp:\1>", d, re.S)
            if not shapes:
                return f
            body = "".join(f"<p:{t}{b}</p:{t}>" for t, b in shapes)
            body = re.sub(r"<dsp:txXfrm\b.*?</dsp:txXfrm>|<dsp:txXfrm[^>]*/>", "", body, flags=re.S)
            body = re.sub(r'(<p:(?:sp|pic|cxnSp))\b[^>]*>', r"\1>", body)
            body = body.replace("<dsp:", "<p:").replace("</dsp:", "</p:")
            extra = os.path.dirname(part) + "/_rels/" + os.path.basename(part) + ".rels"
            if "r:embed" in body and extra in zi.namelist():      # the diagram's own pictures
                for x in re.findall(r"<Relationship [^>]*>", zi.read(extra).decode("utf-8", "replace")):
                    rid = re.search(r'\bId="([^"]+)"', x).group(1)
                    body = body.replace(f'r:embed="{rid}"', f'r:embed="dgm{count[0]}{rid}"')
                    rels = rels.replace("</Relationships>", x.replace(f'Id="{rid}"', f'Id="dgm{count[0]}{rid}"') + "</Relationships>")
            ids = iter(range(9000 + 500 * count[0], 9500 + 500 * count[0]))
            body = re.sub(r'(<p:cNvPr [^>]*?\bid=)"[^"]*"', lambda q: f'{q.group(1)}"{next(ids)}"', body)
            count[0] += 1
            ns = "".join(f' xmlns:{k}="{u}"' for k, u in dict(re.findall(r'xmlns:(\w+)="([^"]+)"', d)).items() if k not in ("dsp", "p"))
            return (f'<p:grpSp{ns}><p:nvGrpSpPr><p:cNvPr id="{8900 + count[0]}" name="Diagram"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm>'
                    f'<a:off x="{off[0]}" y="{off[1]}"/><a:ext cx="{off[2]}" cy="{off[3]}"/><a:chOff x="0" y="0"/><a:chExt cx="{off[2]}" cy="{off[3]}"/></a:xfrm></p:grpSpPr>{body}</p:grpSp>')
        except Exception:
            return f   # no saved drawing: as Quick Look does it
    xml = re.sub(r"<p:graphicFrame\b(?:(?!</p:graphicFrame>).)*?<dgm:relIds\b.*?</p:graphicFrame>", frame, xml, flags=re.S)
    return xml, rels


def mended(zi, path):
    """The slide with what Quick Look gets wrong put in a form it gets right: {file in the deck: its new text}."""
    rp = f"{os.path.dirname(path)}/_rels/{os.path.basename(path)}.rels"
    try:
        xml, rels = zi.read(path).decode("utf-8"), zi.read(rp).decode("utf-8")
        new, nrels = saved_diagrams(zi, path, own_header_colours(xml), rels)
        import xml.etree.ElementTree as ET
        ET.fromstring(new)
        ET.fromstring(nrels)
        return {path: new, rp: nrels}
    except Exception:
        return {}


def one_slide(zi, names, pres, ids, n, dst, change):
    """A copy of the deck with only slide n. Quick Look caches shapes by memory address while it walks a deck, so on a
    whole deck later slides get circles, lines and header bars of earlier ones and lose their own; one slide is right."""
    p = re.sub(r"(<p:sldIdLst>).*?(</p:sldIdLst>)", lambda m: m.group(1) + ids[n - 1] + m.group(2), pres, flags=re.S)
    with zipfile.ZipFile(dst, "w", zipfile.ZIP_STORED) as zo:
        for name in names:
            zo.writestr(name, p if name == "ppt/presentation.xml" else change[name] if name in change else zi.read(name))


def quicklook(src, out):
    os.makedirs(out, exist_ok=True)
    subprocess.run(["qlmanage", "-p", "-o", out, src], capture_output=True, timeout=180)
    found = glob.glob(os.path.join(glob.escape(out), "*.qlpreview", "Preview.html"))
    return found[0] if found else None


def slide_files(zi, pres, ids):
    """The XML file of each slide, in the order they are shown."""
    rels = zi.read("ppt/_rels/presentation.xml.rels").decode("utf-8", "replace")
    target = {}
    for r in re.findall(r"<Relationship [^>]*>", rels):
        i, t = re.search(r'\bId="([^"]+)"', r), re.search(r'\bTarget="([^"]+)"', r)
        if i and t:
            target[i.group(1)] = t.group(1)
    out = []
    for x in ids:
        t = target.get(re.search(r'r:id="([^"]+)"', x).group(1), "")
        out.append(t.lstrip("/") if t.startswith("/") else "ppt/" + t)
    return out


def turned_pictures(xml):
    """Pictures the slide shows turned, mirrored: Quick Look swaps their width and height but leaves the picture itself
    as it was. Returns their unturned box in px, the angle, the mirroring and the crop."""
    import xml.etree.ElementTree as ET
    A = "{http://schemas.openxmlformats.org/drawingml/2006/main}"
    P = "{http://schemas.openxmlformats.org/presentationml/2006/main}"
    out = []

    def walk(el, kx, ky, ox, oy):
        for ch in el:
            if ch.tag == P + "grpSp":
                xf = ch.find(f"{P}grpSpPr/{A}xfrm")
                if xf is None or xf.find(A + "chExt") is None:
                    walk(ch, kx, ky, ox, oy)
                    continue
                if int(xf.get("rot", 0)):
                    continue   # a turned group: left as Quick Look drew it
                v = [int(xf.find(A + t).get(a)) for t, a in (("off", "x"), ("off", "y"), ("ext", "cx"), ("ext", "cy"), ("chOff", "x"), ("chOff", "y"), ("chExt", "cx"), ("chExt", "cy"))]
                gx, gy = v[2] / (v[6] or 1), v[3] / (v[7] or 1)
                walk(ch, kx * gx, ky * gy, ox + kx * (v[0] - v[4] * gx), oy + ky * (v[1] - v[5] * gy))
            elif ch.tag == P + "pic":
                xf = ch.find(f"{P}spPr/{A}xfrm")
                if xf is None:
                    continue
                rot, fh, fv = int(xf.get("rot", 0)) / 60000, xf.get("flipH") == "1", xf.get("flipV") == "1"
                if not (rot % 360 or fh or fv):
                    continue
                off, ext = xf.find(A + "off"), xf.find(A + "ext")
                sr = ch.find(f"{P}blipFill/{A}srcRect")
                crop = [int(sr.get(k, 0)) / 100000 if sr is not None else 0 for k in "ltrb"]
                out.append({"x": (ox + kx * int(off.get("x"))) / EMU, "y": (oy + ky * int(off.get("y"))) / EMU,
                            "w": kx * int(ext.get("cx")) / EMU, "h": ky * int(ext.get("cy")) / EMU,
                            "rot": rot, "fh": fh, "fv": fv, "crop": crop})
            elif len(ch):
                walk(ch, kx, ky, ox, oy)
    tree = ET.fromstring(xml).find(f"{P}cSld/{P}spTree")
    if tree is not None:
        walk(tree, 1, 1, 0, 0)
    return out


def num(style, key):
    m = re.search(r"(?:^|[;\s])" + key + r":\s*(-?[\d.]+)", style)
    return float(m.group(1)) if m else 0.0


PIC = re.compile(r'<div style="overflow:hidden; position:absolute;([^"]*)">\s*<img style="([^"]*)" src="([^"]+)">\s*</div>'
                 r'|<img src="([^"]+)" style="position:absolute;([^"]*)">')


def turn(body, pics):
    """Put the turned pictures back the way the slide has them."""
    todo = list(pics)

    def one(m):
        st, src = (m.group(1), m.group(3)) if m.group(1) is not None else (m.group(5), m.group(4))
        if src.lower().endswith(".pdf"):
            return m.group(0)
        w, h = num(st, "width"), num(st, "height")
        cx, cy = num(st, "left") + w / 2, num(st, "top") + h / 2
        for p in todo:
            if abs(p["x"] + p["w"] / 2 - cx) > 5 or abs(p["y"] + p["h"] / 2 - cy) > 5:
                continue
            side = 45 <= p["rot"] % 180 < 135
            pw, ph = (p["h"], p["w"]) if side else (p["w"], p["h"])
            if abs(pw - w) > 6 or abs(ph - h) > 6:
                continue
            todo.remove(p)
            l, t, r, b = p["crop"]
            iw, ih = p["w"] / max(0.01, 1 - l - r), p["h"] / max(0.01, 1 - t - b)
            return (f'<div style="overflow:hidden; position:absolute; left:{p["x"]:.1f}; top:{p["y"]:.1f}; width:{p["w"]:.1f}; height:{p["h"]:.1f}; '
                    f'transform:rotate({p["rot"]:.2f}deg) scale({-1 if p["fh"] else 1},{-1 if p["fv"] else 1});">'
                    f'<img style="position:absolute; left:{-l * iw:.1f}; top:{-t * ih:.1f}; width:{iw:.1f}; height:{ih:.1f};" src="{src}"></div>')
        return m.group(0)
    return PIC.sub(one, body)


def fit_pictures(h, folder, base):
    """Vector pictures come out as PDF attachments that Chrome won't show in an <img>: turn them into PNGs. Photos are
    brought down to the size they are shown at (a full-size camera photo on every slide is what makes decks huge)."""
    import pymupdf
    from PIL import Image
    Image.MAX_IMAGE_PIXELS = None
    size = {}
    for tag in re.findall(r"<(?:img|div)\b[^>]*>", h):
        st, src = re.search(r'style="([^"]*)"', tag), re.search(r'src="([^"]+)"|url\(([^)]+)\)', tag)
        if st and src:
            name = src.group(1) or src.group(2)
            size[name] = max(size.get(name, 0), num(st.group(1), "width"))
    for name, w in size.items():
        path, new = os.path.join(folder, name), name
        try:
            if name.lower().endswith(".pdf"):
                doc = pymupdf.open(path)
                pg = doc[0]
                k = max(1.0, min(4.0, SHARP * 960 / max(pg.rect.width, pg.rect.height, 1)))
                new = name + ".png"
                pg.get_pixmap(matrix=pymupdf.Matrix(k, k), alpha=True).save(os.path.join(folder, new))
            else:
                im = Image.open(path)
                want = max(32, round(w * SHARP)) if w else im.width
                small = im.width > want * 1.15
                clear = im.mode in ("RGBA", "LA", "PA") or "transparency" in im.info
                if clear:
                    im = im.convert("RGBA")
                    clear = im.getchannel("A").getextrema()[0] < 250
                if small:
                    if im.mode not in ("RGB", "RGBA", "L"):
                        im = im.convert("RGB")
                    im = im.resize((want, max(1, round(im.height * want / im.width))), Image.LANCZOS)
                if clear:
                    if small:
                        new = name + ".s.png"
                        im.save(os.path.join(folder, new), optimize=True)
                elif small or os.path.getsize(path) > 150_000:
                    cand = os.path.join(folder, name + ".s.jpg")
                    im.convert("RGB").save(cand, "JPEG", quality=80, optimize=True, subsampling=0)
                    if os.path.getsize(cand) < os.path.getsize(path):
                        new = name + ".s.jpg"
        except Exception:
            pass   # keep the picture as it is
        h = h.replace(f'src="{name}"', f'src="{base}{new}"').replace(f"url({name})", f"url({base}{new})")
    return h


def list_marks(body, css, starts=()):
    """Bullets and numbers. Quick Look moves the marks of indented lines left by the whole indent, off the slide: each is
    put where its line starts, as wide as the hanging indent, so the text lines up after it. It also counts on where
    PowerPoint starts again at 1 (after a line further out), and gives some marks the shape's white instead of the text's colour.
    starts: the numbers the slide itself says a list starts at."""
    rule = dict(re.findall(r"\.(s\d+)\.s\d+\.s\d+\s*{([^}]*)}", css))

    def colour(c):
        m = re.search(r"(?:^|[;\s])color:(#\w+)", rule.get(c, ""))
        return m.group(1).lower() if m else ""
    count, shown = {}, {}      # by indent: the number given last, the number Quick Look gave last

    def one(m):
        p, b, mark, then = rule.get(m.group(1), ""), rule.get(m.group(2), ""), m.group(3), m.group(4)
        hang, left = -num(p, "text-indent"), num(p, "margin-left")
        if hang <= 0 and "padding-right" not in b and "margin-left" not in p and not re.fullmatch(r"\d+[.)]", mark):
            return m.group(0)
        for k in [k for k in count if k > left]:
            del count[k]
        d = re.fullmatch(r"(\d+)([.)])", mark)
        if d:
            q = int(d.group(1))
            n = 1 if left not in count and q > 1 and q == shown.get(left, -1) + 1 and q not in starts else q
            if left in count and q == shown.get(left, -1) + 1 and q not in starts:
                n = count[left] + 1
            count[left], shown[left], mark = n, q, f"{n}{d.group(2)}"
        elif mark.strip():
            count.pop(left, None)
        st = f"color:{colour(then)};" if colour(m.group(2)) == "#ffffff" and colour(then) not in ("", "#ffffff") else ""
        if hang <= 0 or "padding-right" not in b:
            keep = f' style="{st}padding-right:8px"' if st else ""
            return f'<p class="{m.group(1)}"><span class="{m.group(2)}"{keep}>{mark}</span><span class="{then}">'
        out = ""
        if hang > left:      # it would start outside the box
            hang, out = left, f' style="text-indent:-{left:g}px"'
        return (f'<p class="{m.group(1)}"{out}><span class="{m.group(2)}" style="{st}display:inline-block;box-sizing:border-box;min-width:{hang:g}px;'
                f'margin-left:0;padding-right:5px;text-indent:0;white-space:nowrap">{mark}</span><span class="{then}">')
    boxes = re.split(r'(?=<div style="position:absolute;)', body)      # numbers start afresh in every text box
    for i, box in enumerate(boxes):
        count.clear()
        shown.clear()
        boxes[i] = re.sub(r'<p class="(s\d+)"><span class="(s\d+)">([^<]*)</span><span class="(s\d+)">', one, box)
    return "".join(boxes)


def inside_boxes(css):
    """Quick Look makes a text as wide as its box and then adds the margins, so it runs past the right edge."""
    def one(m):
        r = m.group(0)
        if "display:table;" not in r:
            return r
        for side, a, b, least in (("width", "margin-left", "margin-right", 150), ("height", "margin-top", "margin-bottom", 40)):
            v, off = num(r[r.index("{") + 1:], side), num(r[r.index("{") + 1:], a) + num(r[r.index("{") + 1:], b)
            if v > least:
                r = re.sub(r"(?<![-\w])%s:[\d.]+" % side, f"{side}:{v - off:g}", r)
        return r
    return re.sub(r"\.s\d+\.s\d+\.s\d+\s*{[^}]*}", one, css)


def slide_html(page, base, n, pics, starts=()):
    """One slide's own styles and body, ready to go into the print page."""
    h = open(page, encoding="utf-8", errors="replace").read()
    css = "".join(re.findall(r"<style[^>]*>(.*?)</style>", h, re.S))
    parts = h.split('<div class="slide"')
    if len(parts) < 2:
        return None
    out = []
    for i, part in enumerate(parts[1:], n):
        body = re.sub(r"<style[^>]*>.*?</style>", "", part, flags=re.S).split("</body>")[0]
        body = list_marks(turn(body, pics) if pics else body, css, starts)
        out.append('<div class="slide"' + body.replace("‹#›", str(i)).replace("&lsaquo;#&rsaquo;", str(i)))
    h = fit_pictures("\n".join(out), os.path.dirname(page), base)
    css = inside_boxes(css)
    css = re.sub(r'font-family:\s*("[^"]+"|[^;"}]+)', lambda m: "font-family:" + (fallback(m.group(1)) or m.group(1)), css)
    return css, h, len(out)


# the slides' styles share names (.s1, .s2 …), so each slide sits in a shadow root of its own. No doctype on purpose:
# Quick Look writes sizes without units, which browsers accept only in quirks mode.
PAGE = """<html><head><meta charset="utf-8"><style>
html,body{margin:0;padding:0;background:#fff}
.pg{position:relative;overflow:hidden;break-after:page}
</style></head><body>%s</body></html>"""
SLIDE = """<div class="pg"><template shadowrootmode="open"><style>%s
div.slide{margin:0!important;box-shadow:none!important;-webkit-box-shadow:none!important}
div{background-size:100%% 100%%}</style>%s</template></div>"""


def shrink(path):
    """The same logo and background on every slide are kept once."""
    import pymupdf
    doc = pymupdf.open(path)
    doc.ez_save(path + ".s", garbage=4, deflate=True, use_objstms=1)
    doc.close()
    if os.path.getsize(path + ".s") < os.path.getsize(path):
        os.replace(path + ".s", path)
    else:
        os.remove(path + ".s")


def convert(src, dst, log=print):
    """Returns the number of slides; raises on failure."""
    tmp = tempfile.mkdtemp(prefix="pptx-")
    try:
        slides, bad = [], []
        if zipfile.is_zipfile(src):
            zi = zipfile.ZipFile(src)
            names = list(dict.fromkeys(zi.namelist()))
            pres, ids, files = deck_parts(zi)
            for n in range(1, len(ids) + 1):
                d = os.path.join(tmp, f"p{n}")
                os.makedirs(d)
                one = os.path.join(d, "s.pptx")
                one_slide(zi, names, pres, ids, n, one, mended(zi, files[n - 1]))
                page = quicklook(one, d)
                os.remove(one)
                starts = set()
                try:
                    xml = zi.read(files[n - 1])
                    starts = {int(x) for x in re.findall(rb'startAt="(\d+)"', xml)}
                    pics = turned_pictures(xml)
                except Exception:
                    pics = []
                got = page and slide_html(page, f"p{n}/{os.path.basename(os.path.dirname(page))}/", n, pics, starts)
                if not got:
                    bad.append(n)
                    got = ("", f'<div class="slide" style="width:960px;height:540px;font:24px Arial;color:#777;padding:40px">Slide {n} could not be read. Open the PowerPoint file to see it.</div>', 1)
                slides.append(got)
        else:  # the old binary .ppt: the whole deck at once
            page = quicklook(src, tmp)
            got = page and slide_html(page, os.path.basename(os.path.dirname(page)) + "/", 1, [])
            if got:
                slides = [got]
        n = sum(s[2] for s in slides)
        if not n or len(bad) == n:
            raise RuntimeError("Quick Look made no preview")
        out = os.path.join(tmp, "print.html")
        with open(out, "w", encoding="utf-8") as f:
            f.write(PAGE % "".join(SLIDE % (css, body) for css, body, _ in slides))
        from playwright.sync_api import sync_playwright
        with sync_playwright() as p:
            b = p.chromium.launch(channel="chrome", headless=True)
            try:
                pg = b.new_page()
                pg.goto("file://" + out, wait_until="load", timeout=180000)
                w, h = pg.evaluate("""() => { const r = document.querySelector('.pg').shadowRoot.querySelector('div.slide').getBoundingClientRect();
                                             return [Math.round(r.width) || 960, Math.round(r.height) || 540]; }""")
                many = len(slides) == 1 and n > 1
                pg.add_style_tag(content="@page{size:%dpx %dpx;margin:0}.pg{width:%dpx;%s}" % (w, h, w, "" if many else f"height:{h}px;contain:size layout paint"))
                if many:
                    pg.evaluate("() => { const r = document.querySelector('.pg').shadowRoot, s = document.createElement('style');"
                                " s.textContent = 'div.slide{break-after:page;contain:layout paint;break-inside:avoid}'; r.appendChild(s); }")
                pg.evaluate("() => document.fonts.ready")
                pg.wait_for_timeout(300)
                os.makedirs(os.path.dirname(dst) or ".", exist_ok=True)
                pg.pdf(path=dst + ".part", width=f"{w}px", height=f"{h}px", print_background=True, prefer_css_page_size=True,
                       margin={"top": "0", "right": "0", "bottom": "0", "left": "0"})
            finally:
                b.close()
        shrink(dst + ".part")
        os.replace(dst + ".part", dst)
        log(f"Mind map: converted {os.path.basename(src)} ({n} slides) to PDF, {os.path.getsize(src) // 1024} KB -> {os.path.getsize(dst) // 1024} KB"
            + (f"; could not read slide {', '.join(map(str, bad))}" if bad else ""))
        return n
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    convert(sys.argv[1], sys.argv[2])
