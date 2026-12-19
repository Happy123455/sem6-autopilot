"""Replays the upload failures of 15 Dec 2026 against a pretend YouTube Studio (no Chrome, nothing is uploaded).
Run after changing youtube.py:  python3 test_youtube.py [path of another youtube.py to compare]"""
import importlib.machinery, importlib.util, re, subprocess, sys
from pathlib import Path

path = sys.argv[1] if len(sys.argv) > 1 else str(Path(__file__).with_name("youtube.py"))
spec = importlib.util.spec_from_file_location("yt", path, loader=importlib.machinery.SourceFileLoader("yt", path))
yt = importlib.util.module_from_spec(spec); spec.loader.exec_module(yt)
UC = "YOUR_CHANNEL_ID"
NEW = hasattr(yt, "_open_tab")


class Clock:
    t = 0.0
    def time(self): return self.t
    def sleep(self, s): self.t += s
    def __getattr__(self, n): import time; return getattr(time, n)


class Studio:
    """url, upload step and how many Next presses get lost."""
    STEPS = ["DETAILS", "VIDEO_ELEMENTS", "CHECKS", "REVIEW"]
    def __init__(s, url="", lose=(), timeouts=0, signed_out=False, draft="", stuck=False):
        s.stuck = stuck     # the draft box stays empty (background tab); only the video's own page answers
        s.draft = draft     # what Studio shows for an unfinished upload: 'open', 'saved:<visibility>' or ''
        s.url, s.lose, s.timeouts, s.signed_out, s.step, s.presses, s.opened = url, set(lose), timeouts, signed_out, 0, 0, 0
    def js(s, code, tab=""):
        if s.signed_out and s.opened and code == "location.href" and NEW: return "https://accounts.google.com/v3/signin"
        yt.time.t += 0.2
        if s.timeouts > 0:
            s.timeouts -= 1; return "TIMEOUT"
        if not s.url: return "NO_TAB"
        m = re.search(r"location\.href='([^']+)'", code)
        if m: s.url = m.group(1); return "ok"
        if code == "location.href": return s.url
        if "indexOf('VIDEO_ID_11')" in code:   # open_draft's question (the old one only knew the draft box)
            if s.stuck and "/edit" not in s.url: return ""
            return s.draft if "saved:" in code else ("yes" if s.draft == "open" else "")
        if "datepicker-trigger" in code: return "19 Dec 2026 6:00\u202fPM"
        if "menu-item-1" in code:          # second menu item: Content on the channel, Insights on a video
            v = re.search(r"/video/([\w-]+)", s.url)
            s.url = f"https://studio.youtube.com/video/{v[1]}/analytics" if v else f"https://studio.youtube.com/channel/{UC}/videos/upload"
            return "ok"
        if "==='Create'" in code: return "true" if "/channel/" in s.url else "false"
        if "#next-button" in code:
            s.presses += 1
            if s.presses not in s.lose and s.step < 3: s.step += 1
            return "CLICKED"
        if "workflow-step" in code: return "VISIBILITY" if s.step == 3 else s.STEPS[s.step]
        if "name=PUBLIC" in code: return "true" if s.step == 3 else "false"
        return "clean" if "querySelector('ytcp-button#discard')" in code else ""


def case(name, want, fn, **kw):
    yt.time = Clock(); st = Studio(**kw); yt.js = st.js
    class P:                                   # osascript "make new tab"
        TimeoutExpired = subprocess.TimeoutExpired
        @staticmethod
        def run(a, **k):
            st.opened += 1
            if not st.signed_out: st.url = f"https://studio.youtube.com/channel/{UC}/videos/short"
            return type("R", (), {"stdout": "", "stderr": ""})
    yt.subprocess = P
    if NEW: yt._open_tab = lambda: P.run([])
    try: got = fn(st)
    except Exception as e: got = f"{type(e).__name__}: {e}"
    ok = got == want
    print(("PASS " if ok else "FAIL ") + name + ("" if ok else f"   got {got!r}, wanted {want!r}") + f"   ({yt.time.t:.0f} s)")
    return ok


def steps(st):
    if hasattr(yt, "to_visibility"): return yt.to_visibility(log=lambda m: None)
    for _ in range(3): st.js("#next-button")   # what upload() did before
    return st.step == 3


V = "VIDEO_ID_11"


def resume(st):
    """upload() of an upload left unfinished: (video id, what it found, was a file box opened?)"""
    yt.is_live, yt.close_tab = (lambda v: False), (lambda: None)      # no network, and the real tab file is left alone
    boxes = []
    yt.open_upload_box = lambda *a: boxes.append(1)
    vid = yt.upload("m", "f.mp4", {"title": "t", "description": "d", "tags": []}, "p", "", log=lambda m: None, draft=V)
    return vid, getattr(yt, "LAST_SAVED", {}), bool(boxes)


Q = dict(log=lambda m: None) if "log" in yt.ensure_studio.__code__.co_varnames else {}
E = "https://studio.youtube.com/video/VIDEO_ID_11/edit"
res = [
    case("starts from the channel page", UC, lambda s: yt.ensure_studio(**Q), url=f"https://studio.youtube.com/channel/{UC}/videos/short"),
    case("starts from a video's edit page (15 Dec bug 1)", UC, lambda s: yt.ensure_studio(**Q), url=E),
    case("starts from a video's Insights page", UC, lambda s: yt.ensure_studio(**Q), url=E.replace("edit", "analytics")),
    case("Studio tab was closed", UC, lambda s: yt.ensure_studio(**Q)),
    case("Chrome hangs twice, then answers", UC, lambda s: yt.ensure_studio(**Q), url=E, timeouts=2),
    case("signed out: says so", ("", True), lambda s: (yt.ensure_studio(**Q), "sign in" in getattr(yt, "LAST_ERROR", "")), signed_out=True),
    case("all Next presses work", True, steps, url=E),
    case("one Next press lost (15 Dec bug 2)", True, steps, url=E, lose=[3]),
    case("four Next presses lost", True, steps, url=E, lose=[1, 2, 4, 5]),
    case("draft was scheduled by hand (18 Dec, ES L06)", (V, {"vis": "scheduled", "when": "19 Dec 2026 6:00 PM"}, False), resume, draft="saved:Scheduled"),
    case("scheduled, but the draft box stays empty (18 Dec)", (V, {"vis": "scheduled", "when": "19 Dec 2026 6:00 PM"}, False), resume, draft="saved:Scheduled", stuck=True),
    case("draft was saved as unlisted", (V, {"vis": "unlisted", "when": ""}, False), resume, draft="saved:Unlisted"),
    case("draft really doesn't open: fails, no second copy", ("", {}, False), resume),
    case("a real draft still opens", "OPEN", lambda s: yt.open_draft(V, log=lambda m: None), url=E, draft="open"),
    case("a Chrome timeout is not a yes", "", lambda s: yt._wait("x", 5), url=E, timeouts=99),
]
print(f"{sum(res)}/{len(res)} passed"); sys.exit(not all(res))
