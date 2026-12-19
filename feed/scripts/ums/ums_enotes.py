"""Download the faculty's e-notes for semester 6 from Darshan UMS (darshanums.in) into feed/data/ums,
so the syllabus map (feed/web/public/planner/map.html) can show them under each unit.

Adapted from the semester 5 scraper (~/.gemini/antigravity/scratch/darshan-tracker/scraper.py): same
Playwright login (Student role, #txtUsername / #txtPassword / #btnLogin) and the same click on each
document's lbtnDocumentPath link to catch the download.

- Subjects and the login ID: config.json next to this file. Each subject's page is found after login from the
  student LMS pages by its code or name (find_subject_pages, remembered in subject_pages.json), so a new subject needs no link. GPSC Civil is ignored.
- Password: read from the macOS Keychain (service "darshanums", account = login ID). It is never written
  to a file or printed. Add it once with:  security add-generic-password -s darshanums -a <ID> -w
- Assignments and lab manuals are taken too (listed on the syllabus map, no mind map). Each subject's syllabus PDF comes
  from its Introduction section, "Syllabus" button (get_syllabus).
- E-notes are always taken. A Presentation is taken only when no E-note covers the same unit or topic.
  IS codes and SP 16 (titles starting "IS 456…", "IS.SP…", "sp.16…") are skipped: the owner already has them.
- Files already downloaded are skipped (notes.json remembers each one and its "Updated On" date; a file
  the faculty re-uploads with a new date is fetched again and replaces the old copy).

Usage:  .venv/bin/python ums_enotes.py           download what's new
        .venv/bin/python ums_enotes.py --list    log in and list what is there, download nothing
"""
import argparse
import json
import os
import re
import subprocess
import sys
from datetime import datetime

from bs4 import BeautifulSoup

HERE = os.path.dirname(os.path.abspath(__file__))
FEED = os.path.abspath(os.path.join(HERE, "..", ".."))
OUT = os.path.join(FEED, "data", "ums")
MANIFEST = os.path.join(OUT, "notes.json")
LOG = os.path.join(OUT, "ums.log")
PAGES = os.path.join(OUT, "subject_pages.json")   # each subject's page, as found after login
LOGIN_URL = "https://darshanums.in/Login.aspx"
CONTENT_PAGE = "lms_content_subjectwisecontentlist.aspx"
WORK = ("Assignment", "Lab Manual")      # taken since 18 Dec 2026 (owner's request); listed, but not turned into mind maps
TAKE = ("E-Notes", "Presentation") + WORK

os.makedirs(OUT, exist_ok=True)


def log(msg):
    line = f"[{datetime.now():%Y-%m-%d %H:%M:%S}] {msg}"
    print(line, flush=True)
    with open(LOG, "a", encoding="utf-8") as f:
        f.write(line + "\n")


def keychain_password(service, account):
    r = subprocess.run(["security", "find-generic-password", "-s", service, "-a", account, "-w"],
                       capture_output=True, text=True)
    if r.returncode != 0:
        return None
    return r.stdout.rstrip("\n")


def safe_name(name):
    s = re.sub(r'[/\\:*?"<>|]', "_", name)
    s = re.sub(r"\s+", " ", s).strip().strip(".")
    return s[:120].strip() or "untitled"


def unit_of(title, cell_text):
    """Unit number from the 'Unit : 1 - A. ...' line under the title, else from the title itself."""
    m = re.search(r"Unit\s*:\s*0*(\d+)", cell_text, re.I)
    if m:
        return int(m.group(1))
    m = re.match(r"\s*(?:unit|module|mod|chapter|ch)[\s_.:-]*0*(\d+)", title, re.I) or re.match(r"\s*0*(\d)\s*[._)-]\s*\D", title)
    return int(m.group(1)) if m else None


def words(s):
    stop = {"unit", "module", "part", "of", "and", "the", "a", "an", "to", "in", "for", "design", "e", "note", "notes", "ppt", "pdf"}
    return {w for w in re.findall(r"[a-z]{3,}", s.lower()) if w not in stop}


def covered_by_enote(pres, enotes):
    """A presentation is a duplicate when an e-note shares its unit or most of its topic words."""
    pw = words(pres["title"])
    for e in enotes:
        if pres["unit"] is not None and e["unit"] == pres["unit"]:
            return e["title"]
        ew = words(e["title"])
        if pw and ew and len(pw & ew) / min(len(pw), len(ew)) >= 0.6:
            return e["title"]
    return None


def category(header_text):
    t = header_text.lower()
    if "e-note" in t or "enote" in t:
        return "E-Notes"
    if "presentation" in t:
        return "Presentation"
    if "assignment" in t:
        return "Assignment"
    if "lab manual" in t or "laboratory" in t:
        return "Lab Manual"
    return header_text.replace(" details", "").strip() or "Other"


DATE_HEADS = set()      # what UMS calls the column the assignments' date comes from, for the log


def parse_subject(html):
    soup = BeautifulSoup(html, "html.parser")
    cats = {}
    for hdr in soup.find_all(id=re.compile(r"rpContentTypeWiseContentDetails_(ctl\d+)_lbhTitleName")):
        ctl = re.search(r"rpContentTypeWiseContentDetails_(ctl\d+)_", hdr["id"]).group(1)
        cats[ctl] = category(hdr.get_text(" ", strip=True))
    items = []
    for a in soup.find_all("a", id=re.compile(r"rpContentTypeWiseContentDetails_ctl\d+_rpContentTypeWiseContent_ctl\d+_lbtnDocumentPath")):
        ctl = re.search(r"rpContentTypeWiseContentDetails_(ctl\d+)_", a["id"]).group(1)
        tr = a.find_parent("tr")
        tds = tr.find_all("td", recursive=False) if tr else []
        cell = tds[1].get_text(" ", strip=True) if len(tds) > 1 else ""
        title = (a.get("data-original-title") or a.get("title") or a.get_text(" ", strip=True) or "").strip()
        if len(title) < 3:
            title = re.split(r"\s+Unit\s*:", cell)[0].strip() or a["id"]
        updated = re.sub(r"\s+", " ", tds[3].get_text(" ", strip=True)) if len(tds) > 3 else ""
        by = tds[4].get_text(" ", strip=True) if len(tds) > 4 else ""
        due = ""
        if re.match(r"\d{1,2}-\d{1,2}-\d{4}", by):      # the assignments' table has the submission date where the others have the teacher
            by, due = "", by.split(" ")[0]
            top = tr.find_parent("table").find("tr")
            head = [h.get_text(" ", strip=True) for h in top.find_all(["th", "td"], recursive=False)] if top is not tr else []
            DATE_HEADS.add(head[4] if len(head) > 4 and not re.match(r"\d", head[4]) else "(no heading)")
        lines = cell_lines(tds[1]) if len(tds) > 1 else []
        unit_line = next((l for l in lines if re.match(r"Unit\s*:", l, re.I) and l.lower() != title.lower()), "")   # not a title like "Unit : 1 Introduction"
        items.append({"cat": cats.get(ctl, "Other"), "title": title, "unit": unit_of(title, unit_line or cell),
                      "unit_text": unit_line, "desc": description(tds, tr, title, lines),
                      "updated": updated, "by": by, "due": due, "el": a["id"]})
    # two files with one name: "Notes" and "Notes (2)", so neither replaces the other
    seen = {}
    for it in items:
        k = (it["cat"], it["title"].lower())
        seen[k] = seen.get(k, 0) + 1
        if seen[k] > 1:
            it["title"] += f" ({seen[k]})"
    return items


def cell_lines(td):
    """The lines a table cell shows: the file's title, "Unit : 4 - Design of Flat Slab", and anything else under it."""
    td = BeautifulSoup(str(td), "html.parser")
    for br in td.find_all("br"):
        br.replace_with("\x01")
    for box in td.find_all(["div", "p", "li", "h3", "h4", "h5", "h6", "small"]):
        box.insert_before("\x01")
        box.insert_after("\x01")
    return [t for t in (re.sub(r"\s+", " ", x).strip() for x in td.get_text().split("\x01")) if t]


def description(tds, tr, title, lines):
    """What the faculty wrote about the file: a Description / Remarks column if the table has one, else the lines in
    the title cell that are neither the title nor the unit."""
    table = tr.find_parent("table") if tr else None
    top = table.find("tr") if table else None
    heads = [h.get_text(" ", strip=True).lower() for h in top.find_all(["th", "td"], recursive=False)] if top is not None and top is not tr else []
    for i, h in enumerate(heads):
        if re.search(r"descri|remark|detail", h) and i != 1 and i < len(tds):
            return re.sub(r"\s+", " ", tds[i].get_text(" ", strip=True))[:400].strip(" -")
    rest = [l for l in lines if len(l) > 2 and l.lower() not in title.lower() and title.lower() not in l.lower() and not re.match(r"unit\s*:", l, re.I)]
    return " ".join(rest)[:400]


# ---------- finding each subject's page ----------
def is_content_page(url):
    return CONTENT_PAGE in url.lower()


def which_subject(texts, subjects, ignore=()):
    """The one subject named by the first of these texts that names any (texts go from the closest to the widest, so a
    list of all subjects around a link decides nothing). None when ignored, unnamed or unclear."""
    for t in texts:
        low = t.lower()
        hits = {s["key"] for s in subjects if any(m.lower() in low for m in s.get("match", []))}
        if any(i.lower() in low for i in ignore):
            return None
        if hits:
            return hits.pop() if len(hits) == 1 else None
    return None


def page_links(html, base):
    """Every link on a page: {texts: its own text, then the cell / row / card around it, url, href, id}."""
    from urllib.parse import urljoin
    out = []
    for a in BeautifulSoup(html, "html.parser").find_all("a"):
        href = a.get("href") or ""
        texts = [a.get_text(" ", strip=True) + " " + (a.get("title") or a.get("data-original-title") or "")]
        box = a
        while box.parent is not None and box.parent.name not in ("body", "html", "[document]", "form"):
            box = box.parent
            t = box.get_text(" ", strip=True)
            if len(t) > 300:
                break
            texts.append(t)
        out.append({"texts": [re.sub(r"\s+", " ", t).strip() for t in texts], "href": href, "id": a.get("id") or "",
                    "url": urljoin(base, href).split("#")[0] if href and not re.match(r"javascript|mailto|tel|#", href, re.I) else ""})
    return out


def page_subject(html, subjects, ignore=()):
    """The subject a page is about, from its heading ("2301CV601 - Design of ... Semester - 6")."""
    soup = BeautifulSoup(html, "html.parser")
    heads = [h.get_text(" ", strip=True) for h in soup.find_all(["h1", "h2", "h3", "title"]) + soup.find_all(class_=re.compile("page-title|page-head", re.I))]
    for h in heads:
        k = which_subject([h[:250]], subjects, ignore)
        if k:
            return k
    return None


def find_subject_pages(page, cfg, log):
    """Goes from the dashboard to the LMS pages and collects each subject's content list. It only opens pages the menus
    link to (at most 16) and changes nothing. Returns {key: address}."""
    from urllib.parse import urlparse
    subjects, ignore = cfg["subjects"], cfg.get("ignore_subjects", [])
    host = urlparse(page.url).netloc
    found, others, tried, seen = {}, set(), [], set()
    queue = [(1, page.url)] + [(3, s["url"]) for s in subjects if s.get("url")]
    avoid = re.compile(r"logout|signout|login|password|feedback|payment|fee|exam|transport|mentor|submission|test|rating|\.(pdf|docx?|pptx?|xlsx?|zip)$", re.I)
    unsafe = re.compile(r"delete|remove|cancel|submit|feedback|rating|download|document", re.I)

    while queue and len(tried) < 16 and len(found) < len(subjects):
        queue.sort(key=lambda q: q[0])   # subjects still missing first, then the LMS pages
        _, url = queue.pop(0)
        if url in seen:
            continue
        seen.add(url)
        try:
            if page.url != url:
                page.goto(url, wait_until="networkidle", timeout=45000)
                page.wait_for_timeout(600)
        except Exception:
            continue
        if "login.aspx" in page.url.lower():
            break
        here = page.url
        path = urlparse(here).path
        tried.append(os.path.basename(path) or path)
        html = page.content()
        about = page_subject(html, subjects, ignore)
        if about and is_content_page(here):
            found.setdefault(about, here)
        links = page_links(html, here)
        for l in links:
            k = which_subject(l["texts"], subjects, ignore)
            u = l["url"]
            if u and urlparse(u).netloc != host:
                continue
            if u and is_content_page(u):
                if k or about:                       # a subject's own link, or the "Content" tab on its page
                    found.setdefault(k or about, u)
                    continue
                others.add(next((t for t in l["texts"] if len(t) > 14), l["texts"][0])[:70])
                if not any(i.lower() in t.lower() for t in l["texts"][:3] for i in ignore):
                    queue.append((2, u))             # a bare "View" link: its page's heading will tell
                continue
            p = urlparse(u).path if u else ""
            if not u or avoid.search(p) or "studentpanel" not in p.lower() or u in seen:
                continue
            if k and k not in found and "/lms/" in p.lower():
                queue.append((0, u))
            elif "/lms/" in p.lower() or re.search(r"\blms\b", l["texts"][0], re.I):
                queue.append((1 if not about else 4, u))
        # subjects that open through a server click instead of an address (ASP.NET __doPostBack)
        for l in links if "/lms/" in path.lower() and not is_content_page(here) else []:
            k = which_subject(l["texts"], subjects, ignore)
            if not k or k in found or l["url"] or "__dopostback" not in l["href"].lower() or not l["id"] or unsafe.search(l["id"] + l["texts"][0]):
                continue
            try:
                with page.expect_navigation(wait_until="networkidle", timeout=20000):
                    page.evaluate("id => document.getElementById(id).click()", l["id"])
                page.wait_for_timeout(400)
                if is_content_page(page.url):
                    found[k] = page.url
                elif page_subject(page.content(), subjects, ignore) == k:   # its introduction page: the Content tab is on it
                    for t in page_links(page.content(), page.url):
                        if t["url"] and is_content_page(t["url"]):
                            found.setdefault(k, t["url"])
            except Exception:
                pass
            if page.url != here:
                page.goto(here, wait_until="networkidle", timeout=45000)
    log(f"Subject pages found: {', '.join(sorted(found)) or 'none'} (looked at {', '.join(tried)})")
    if others:
        log(f"  other subjects on UMS, not followed: {'; '.join(sorted(others))}")
    return found


def subject_pages(page, cfg, log):
    """The remembered pages; looked up again while a subject is missing."""
    try:
        with open(PAGES, encoding="utf-8") as f:
            pages = json.load(f)
    except (OSError, ValueError):
        pages = {}
    if any(s["key"] not in pages for s in cfg["subjects"]):
        try:
            pages.update(find_subject_pages(page, cfg, log))
        except Exception as err:
            log(f"Looking for the subject pages stopped: {type(err).__name__}: {str(err).splitlines()[0] if str(err) else ''}")
        if pages:
            with open(PAGES, "w", encoding="utf-8") as f:
                json.dump(pages, f, indent=1)
    return pages


# ---------- each subject's syllabus / introduction PDF (owner's request, 18 Dec 2026: credits, units, topics) ----------
INFO_EVERY = 14 * 86400        # looked at again every two weeks; one that isn't there yet, at every run


def pdf_is_about(path, code):
    """A real PDF that names the subject's code and has the syllabus table's heading."""
    try:
        import subject_info
        text = subject_info.pdf_text(path)
    except Exception:
        return False
    return (not code or code in text) and bool(re.search(r"Course Content|Examination Scheme|Credit", text, re.I))


CONTROLS = """() => [...document.querySelectorAll('a, button, input[type=submit], input[type=button], input[type=image], [onclick]')].map((e, i) => {
  if (!e.id) e.id = 'ss-ctl-' + i;
  const tip = ['title', 'data-original-title', 'aria-label', 'alt'].map((k) => e.getAttribute(k) || '').join(' ');
  return {id: e.id, text: (e.innerText || e.value || '').replace(/\\s+/g, ' ').trim(), tip: tip.trim(), href: e.getAttribute('href') || '', act: e.getAttribute('onclick') || ''};
})"""
UNSAFE = re.compile(r"logout|sign ?out|delete|remove|feedback|rating|payment|fees?\b", re.I)


class PdfCatcher:
    """While it is on, any document the browser asks for that turns out to be a PDF is kept (self.data), whether the site
    sends it as a download, shows it in a new tab or in a frame, by link or by a form post."""
    def __init__(self, ctx):
        self.ctx, self.data, self.main = ctx, None, list(ctx.pages)

    def __enter__(self):
        self.ctx.route("**/*", self.look)
        return self

    def look(self, route):
        rq = route.request
        if rq.resource_type != "document":
            return route.continue_()
        try:
            r = route.fetch(timeout=60000)
            body = r.body()
            if body[:1024].lstrip()[:4] == b"%PDF":
                self.data = body
                return route.abort()
            if r.url.split("#")[0] != rq.url.split("#")[0]:     # it was sent on: let the page go there itself, so its links stay right
                return route.fulfill(status=200, content_type="text/html", body=f"<script>location.replace({json.dumps(r.url)})</script>")
            return route.fulfill(response=r)
        except Exception:
            try:
                route.abort()
            except Exception:
                pass

    def wait(self, page, ms):
        for _ in range(ms // 250):
            if self.data:
                return True
            page.wait_for_timeout(250)
        return bool(self.data)

    def __exit__(self, *exc):
        for p in self.ctx.pages:
            if p not in self.main:
                p.close()
        self.ctx.unroute("**/*", self.look)


def get_syllabus(page, sub, items, log):
    """The subject's syllabus PDF → data/ums/<SUBJECT>/Info/Syllabus.pdf. The owner showed where it is (18 Dec 2026):
    the subject's "Introduction" section has a "Syllabus" button. Starts on the subject's content page."""
    dest = os.path.join(OUT, sub["dir"], "Info", "Syllabus.pdf")
    if os.path.exists(dest) and datetime.now().timestamp() - os.path.getmtime(dest) < INFO_EVERY:
        return True
    from urllib.parse import urljoin, urlparse
    code = next((m for m in sub.get("match", []) if re.match(r"\d{4}[A-Z]{2}\d{3}$", m)), "")
    start, host, part = page.url, urlparse(page.url).netloc, dest + ".part"
    ids = {i["el"] for i in items}     # the faculty's own files ("Syllabus Orientation ...") are not the syllabus

    def controls(want):
        out = []
        for c in page.evaluate(CONTROLS):
            own = f"{c['text']} {c['tip']}"
            if c["id"] in ids or "lbtnDocumentPath" in c["id"] or UNSAFE.search(own + " " + c["id"]) or len(c["text"]) > 60:
                continue
            u = urljoin(page.url, c["href"]) if c["href"] and not re.match(r"javascript|mailto|tel|#", c["href"], re.I) else ""
            if u and urlparse(u).netloc != host:
                continue
            exact = re.fullmatch(rf"\W*(view |download |open )?{want}\w*\W*(pdf)?\W*", c["text"], re.I)
            if exact or re.search(want, own, re.I) or re.search(want, f"{c['id']} {c['href']} {c['act']}", re.I):
                out.append((0 if exact else 1 if re.search(want, own, re.I) else 2, c, u))
        return [(c, u) for _, c, u in sorted(out, key=lambda x: x[0])]

    def press(c, u):
        if u:
            try:
                page.goto(u, wait_until="networkidle", timeout=45000)
            except Exception:
                pass      # a PDF caught on the way ends the navigation with an error
        else:
            page.evaluate("id => document.getElementById(id).click()", c["id"])
            try:
                page.wait_for_load_state("networkidle", timeout=15000)
            except Exception:
                pass

    def back(to):
        if page.url != to:
            page.goto(to, wait_until="networkidle", timeout=45000)

    tried, seen = [], ""
    for intro in [True, False]:              # first where the owner showed it, then on the content page itself
        back(start)
        if intro:
            tabs = controls("introduction")
            if not tabs:
                continue
            press(*tabs[0])
            page.wait_for_timeout(800)
            if "login.aspx" in page.url.lower():
                return False
        here = page.url
        seen += " | ".join(dict.fromkeys(c["text"][:30] for c in page.evaluate(CONTROLS) if c["text"]))[:600] + " || "
        for n in range(min(3, len(controls("syllab")))):
            if n:
                back(here)
                if intro and here == start:  # the section is a tab inside the page: open it again
                    press(*controls("introduction")[0])
            found = controls("syllab")
            if n >= len(found):
                break
            c, u = found[n]
            tried.append(c["text"][:30] or c["tip"][:30] or c["id"])
            with PdfCatcher(page.context) as pdf:
                press(c, u)
                pdf.wait(page, 12000)
            if not pdf.data:
                continue
            os.makedirs(os.path.dirname(dest), exist_ok=True)
            with open(part, "wb") as f:
                f.write(pdf.data)
            if pdf_is_about(part, code):
                os.replace(part, dest)
                log(f"  syllabus PDF saved: {sub['dir']}/Info/Syllabus.pdf ({len(pdf.data) // 1024} KB)")
                return True
            os.remove(part)
            tried[-1] += " (another document)"
    log(f"  syllabus PDF not found (tried: {', '.join(tried) or 'no Syllabus button seen'}); on the page: {seen[:900]}")
    return False


def load_manifest():
    try:
        with open(MANIFEST, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return {"updated": None, "subjects": {}}


def save_manifest(m):
    m["updated"] = datetime.now().isoformat(timespec="seconds")
    tmp = MANIFEST + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(m, f, indent=2, ensure_ascii=False)
    os.replace(tmp, MANIFEST)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--list", action="store_true", help="list what UMS has, download nothing")
    ap.add_argument("--show", action="store_true", help="show the browser window")
    args = ap.parse_args()

    with open(os.path.join(HERE, "config.json"), encoding="utf-8") as f:
        cfg = json.load(f)
    uid = str(cfg["login_id"]).strip()
    service = cfg.get("keychain_service", "darshanums")
    skip_res = [re.compile(p, re.I) for p in cfg.get("skip_titles", [])]
    password = keychain_password(service, uid)
    if not password:
        log(f"No password in the Keychain for service '{service}', account {uid[:3]}***{uid[-2:]}.")
        print(f"Add it once (you'll be asked to type it):\n  security add-generic-password -s {service} -a {uid} -w", flush=True)
        return 2

    from playwright.sync_api import sync_playwright

    manifest = load_manifest()
    got = 0
    log(f"UMS check started{' (list only)' if args.list else ''}")
    with sync_playwright() as p:
        try:
            browser = p.chromium.launch(channel="chrome", headless=not args.show)  # the installed Google Chrome
        except Exception:
            browser = p.chromium.launch(headless=not args.show)                   # Playwright's own Chromium
        ctx = browser.new_context(accept_downloads=True)
        page = ctx.new_page()
        page.goto(LOGIN_URL, wait_until="networkidle", timeout=45000)
        try:
            page.click("#rblRole_1", timeout=5000)  # Student
            page.wait_for_timeout(600)
        except Exception:
            pass
        page.fill("#txtUsername", uid)
        page.fill("#txtPassword", password)
        password = None
        page.click("#btnLogin")
        page.wait_for_load_state("networkidle", timeout=45000)
        page.wait_for_timeout(2000)
        if "login.aspx" in page.url.lower():
            log("Login failed: UMS kept the login page. Check the Keychain password (not retrying, to avoid a lock-out).")
            browser.close()
            return 3
        log("Logged in.")

        pages, forget, opened = subject_pages(page, cfg, log), [], 0
        for sub in cfg["subjects"]:
            key, name = sub["key"], sub["name"]
            # the page found after login, then the link in config.json: the first one that has files on it
            html, items = None, []
            for url in dict.fromkeys(u for u in (pages.get(key), sub.get("url")) if u):
                try:
                    page.goto(url, wait_until="networkidle", timeout=45000)
                    page.wait_for_timeout(1200)
                except Exception as err:
                    log(f"{name}: the page did not load ({str(err).splitlines()[0][:90]})")
                    continue
                if is_content_page(page.url):
                    html = page.content()
                    items = parse_subject(html)
                    if items:
                        break
            if html is None:
                if pages.get(key):
                    forget.append(key)
                log(f"{name}: no subject page found on UMS this time; what was downloaded before is kept.")
                if not args.list:
                    manifest["subjects"].setdefault(key, {"name": name, "checked": None, "items": []})["missing"] = True
                continue
            opened += 1
            old = manifest["subjects"].get(key, {}).get("items", [])
            if not items and old:
                log(f"{name}: the page is empty now; the {len(old)} file(s) downloaded before are kept.")
                manifest["subjects"][key]["checked"] = datetime.now().isoformat(timespec="seconds")
                continue
            enotes = [i for i in items if i["cat"] == "E-Notes"]
            pres = [i for i in items if i["cat"] == "Presentation"]
            others = len(items) - len(enotes) - len(pres)
            log(f"{name}: {len(enotes)} e-notes, {len(pres)} presentations, {others} other items on UMS" + ("" if items else " (nothing posted yet)"))
            for o in items:
                if o["cat"] not in TAKE:
                    log(f"  not taken [{o['cat']}]: {o['title']}")

            want = []
            for e in enotes:
                skip = next((r.pattern for r in skip_res if r.search(e["title"])), None)
                if skip:
                    log(f"  skip (IS/SP code, you have it): {e['title']}")
                else:
                    want.append(e)
            want_notes = list(want)   # an IS code filed under a unit doesn't stand in for its presentation
            for pr in pres:
                dup = covered_by_enote(pr, want_notes)
                if any(x.search(pr["title"]) for x in skip_res):
                    log(f"  skip (not needed): {pr['title']}")
                elif dup:
                    log(f"  skip presentation '{pr['title']}': the e-note '{dup}' covers it")
                else:
                    want.append(pr)

            want += [i for i in items if i["cat"] in WORK]

            known = {(o["cat"], o["title"]): o for o in old}
            listed = []
            for it in want:
                prev = known.get((it["cat"], it["title"]))
                rec = {k: it[k] for k in ("cat", "title", "unit", "unit_text", "desc", "updated", "by", "due") if it.get(k) or k != "due"}
                fresh = prev and prev.get("file") and os.path.exists(os.path.join(OUT, prev["file"])) \
                    and prev.get("updated") == it["updated"]
                if fresh:
                    rec.update(file=prev["file"], size=prev.get("size"), added=prev.get("added"))
                    listed.append(rec)
                    continue
                folder = f"Unit {it['unit']}" if it["unit"] else "General"
                if args.list:
                    log(f"  would download [{it['cat']}] {folder}: {it['title']}")
                    if prev:
                        listed.append({**rec, **{k: prev[k] for k in ("file", "size", "added") if k in prev}})
                    continue
                try:
                    with page.expect_download(timeout=60000) as dl:
                        page.evaluate("id => document.getElementById(id).click()", it["el"])
                    d = dl.value
                    ext = os.path.splitext(d.suggested_filename)[1].lower() or (".pptx" if it["cat"] == "Presentation" else ".pdf")
                    if it["cat"] in WORK:      # an assignment can be called the same as the unit's slides
                        folder = "Assignments" if it["cat"] == "Assignment" else "Lab"
                    rel = os.path.join(sub["dir"], folder, safe_name(it["title"]) + ext)
                    dest = os.path.join(OUT, rel)
                    os.makedirs(os.path.dirname(dest), exist_ok=True)
                    d.save_as(dest + ".part")
                    os.replace(dest + ".part", dest)
                    if prev and prev.get("file") and prev["file"] != rel and os.path.exists(os.path.join(OUT, prev["file"])):
                        os.remove(os.path.join(OUT, prev["file"]))
                    size = os.path.getsize(dest)
                    rec.update(file=rel, size=size, added=datetime.now().isoformat(timespec="seconds"))
                    listed.append(rec)
                    got += 1
                    log(f"  {'updated' if prev else 'downloaded'} [{it['cat']}] {rel} ({size // 1024} KB)")
                    page.wait_for_timeout(500)
                except Exception as err:
                    log(f"  could not download '{it['title']}': {str(err).splitlines()[0]}")
                    if prev and prev.get("file"):
                        listed.append({**rec, **{k: prev[k] for k in ("file", "size", "added") if k in prev}})
            if not args.list:
                manifest["subjects"][key] = {"name": name, "checked": datetime.now().isoformat(timespec="seconds"), "items": listed}
                save_manifest(manifest)   # after each subject: a run that is cut short keeps what it has
                try:
                    get_syllabus(page, sub, items, log)
                except Exception as err:
                    log(f"  syllabus PDF: stopped ({type(err).__name__}: {str(err).splitlines()[0] if str(err) else ''})")
        browser.close()
        if not opened:   # UMS itself isn't working (its nightly maintenance, for one): keep everything and try again later
            log("No subject page opened; nothing changed. It is tried again in about two hours.")
            return 1
        if forget:   # a remembered page that no longer opens is looked up again next time
            with open(PAGES, "w", encoding="utf-8") as f:
                json.dump({k: u for k, u in pages.items() if k not in forget}, f, indent=1)

    if not args.list:
        save_manifest(manifest)
        # a run from the terminal counts too: the server then waits its 12 hours before logging in again
        import time
        with open(os.path.join(OUT, "last_run.json"), "w", encoding="utf-8") as f:
            json.dump({"at": int(time.time() * 1000), "code": 0}, f)
    if not args.list:
        try:  # credits, hours, units and topics of each subject
            import subject_info
            subject_info.build(log)
        except Exception as err:
            log(f"Subject info stopped: {type(err).__name__}: {err}")
        try:  # slides, slide text and outlines for the unit mind maps (only new or changed PDFs are read)
            import enote_mindmap
            enote_mindmap.build(log)
        except Exception as err:
            log(f"Mind map build stopped: {type(err).__name__}: {err}")
    if DATE_HEADS:
        log(f"The assignments' date is under the heading: {', '.join(sorted(DATE_HEADS))}")
    log(f"Done: {got} new file(s)." if not args.list else "Done (list only).")
    return 0


def wait_for_network(seconds=180):
    """The daily run can start right after the Mac wakes, before Wi-Fi is back."""
    import socket
    import time
    end = time.time() + seconds
    while True:
        try:
            socket.create_connection(("darshanums.in", 443), timeout=10).close()
            return True
        except OSError:
            if time.time() > end:
                return False
            time.sleep(15)


if __name__ == "__main__":
    if not "00:40" < f"{datetime.now():%H:%M}" < "23:45":
        log("UMS is under maintenance from 11:55 PM to 12:30 AM; it is checked after that.")
        sys.exit(1)
    if not wait_for_network():
        log("darshanums.in not reachable (no network?); will try again at the next run.")
        sys.exit(1)
    try:
        sys.exit(main())
    except Exception as err:  # one line in the log instead of a traceback nobody reads
        log(f"Stopped by an error: {type(err).__name__}: {str(err).splitlines()[0] if str(err) else ''}")
        sys.exit(1)
