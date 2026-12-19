"""
Step timer for the hub's automations (lecture arrival, NotebookLM upload, infographic).

Every step is timed and kept in ~/College_Lectures/.automation_times.json (last 15 times per step,
plus the last 100 whole runs). The median of past times is the estimate for the next run.
While a run is going, ~/College_Lectures/.automation_now.json says what is happening and what is
left; hud.py shows it on screen (top right) and the planner shows it next to the lecture.

Usage:
    timing.begin("Infographic · BUM L01", ["open", "upload", ...])
    with timing.step("upload"):
        ...
    timing.end()
"""
import json
import statistics
import subprocess
import sys
import threading
import time
from contextlib import contextmanager
from pathlib import Path

import lecture_ai

TIMES_FILE = lecture_ai.BASE_DIR / ".automation_times.json"
NOW_FILE = lecture_ai.BASE_DIR / ".automation_now.json"
HUD = Path(__file__).with_name("hud.py")

# key: (what the screen says, first guess in seconds, hands off the Mac?)
STEPS = {
    "loudness":          ("Checking how loud the recording is", 6, False),
    "open":              ("Opening NotebookLM in Chrome", 6, False),
    "upload":            ("Uploading the audio to NotebookLM", 30, True),
    "nlm_read":          ("NotebookLM is reading the audio", 90, False),
    "nlm_process":       ("NotebookLM is processing the audio", 40, False),
    "transcribe":        ("Transcribing on the Mac (Whisper)", 45, False),
    "title":             ("Naming the lecture (Ollama)", 25, False),
    "infographic_start": ("Starting the infographic", 25, False),
    "summary":           ("Reading NotebookLM's summary", 15, False),
    "short":             ("NotebookLM is making the video Short", 360, False),
    "infographic_draw":  ("NotebookLM is drawing the infographic", 180, False),
    "capture":           ("Capturing the open infographic", 20, False),
}

_lock = threading.RLock()
_run = None          # the automation going on now (one at a time; nested begin() joins it)
_hud = None


def _load():
    try:
        return json.loads(TIMES_FILE.read_text())
    except Exception:
        return {"steps": {}, "runs": []}


def _save(data):
    try:
        TIMES_FILE.write_text(json.dumps(data, indent=1, ensure_ascii=False))
    except Exception:
        pass


def estimate(key):
    """Seconds this step usually takes: median of the last 15 times, or the first guess."""
    past = _load()["steps"].get(key) or []
    return round(statistics.median(past)) if past else STEPS.get(key, ("", 20, False))[1]


def _record_step(key, secs):
    data = _load()
    data["steps"].setdefault(key, []).append(round(secs, 1))
    data["steps"][key] = data["steps"][key][-15:]
    _save(data)


def _write_now():
    if _run is None:
        state = {"active": False, "at": time.time()}
    else:
        cur = _run["cur"]
        plan = [[STEPS.get(k, (k, 0, False))[0], estimate(k), STEPS.get(k, ("", 0, False))[2]]
                for k in _run["plan"]]
        state = {
            "active": True, "at": time.time(), "title": _run["title"], "run_start": _run["start"],
            "label": STEPS.get(cur, (cur or "Working", 0, False))[0] if cur else "Working",
            "hands_off": bool(cur and STEPS.get(cur, ("", 0, False))[2]),
            "step_start": _run["cur_start"], "step_est": estimate(cur) if cur else 0,
            "plan": plan,   # steps still to come: [label, seconds, hands off]
        }
    try:
        NOW_FILE.write_text(json.dumps(state, ensure_ascii=False))
    except Exception:
        pass


def _ensure_hud():
    global _hud
    if _hud is not None and _hud.poll() is None:
        return
    try:
        _hud = subprocess.Popen([sys.executable, str(HUD), str(NOW_FILE)],
                                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    except Exception as e:
        print(f"[Timer] could not show the on-screen timer: {e}", flush=True)


def begin(title, plan, implicit=False):
    """Start a run (or join the one going on, adding the steps it doesn't have yet)."""
    global _run
    with _lock:
        if _run is None:
            _run = {"title": title, "plan": list(plan), "depth": 1, "start": time.time(),
                    "cur": None, "cur_start": time.time(), "done": [], "implicit": implicit}
        else:
            _run["depth"] += 1
            if _run.get("implicit") and not implicit:     # a lone step's run becomes the real job
                _run["title"], _run["implicit"] = title, False
            _run["plan"] += [k for k in plan if k not in _run["plan"] and k not in [d[0] for d in _run["done"]]]
        _write_now()
    _ensure_hud()


def drop(*keys):
    """Steps that won't happen after all (e.g. no upload needed)."""
    with _lock:
        if _run:
            _run["plan"] = [k for k in _run["plan"] if k not in keys]
            _write_now()


def end():
    global _run
    with _lock:
        if _run is None:
            return
        _run["depth"] -= 1
        if _run["depth"] > 0:
            return
        try:   # logging must never leave a run hanging (the panel would stay up)
            data = _load()
            data["runs"].append({"title": _run["title"], "start": time.strftime("%Y-%m-%d %H:%M", time.localtime(_run["start"])),
                                 "total_s": round(time.time() - _run["start"]), "steps": _run["done"]})
            data["runs"] = data["runs"][-100:]
            _save(data)
            steps = ", ".join(f"{d[0]} {d[1]}s" + (" failed" if len(d) > 2 else "") for d in _run["done"])
            print(f"[Timer] {_run['title']}: {round(time.time() - _run['start'])} s ({steps})", flush=True)
        except Exception as e:
            print(f"[Timer] could not log the run: {e}", flush=True)
        _run = None
        _write_now()


class _Step:
    ok = True        # set st.ok = False when the step failed: failed times don't count


@contextmanager
def step(key):
    """Time one step. Nested calls of the same step (or steps outside any run) are handled."""
    own_run = False
    with _lock:
        if _run is None:
            begin(STEPS.get(key, (key,))[0], [key], implicit=True)
            own_run = True
        if _run["cur"] == key:          # already inside this step
            nested = True
        else:
            nested = False
            prev = (_run["cur"], _run["cur_start"])
            _run["cur"], _run["cur_start"] = key, time.time()
            _run["plan"] = [k for k in _run["plan"] if k != key]
            _write_now()
    t0 = time.time()
    st = _Step()
    try:
        yield st
    except Exception:
        st.ok = False
        raise
    finally:
        if not nested:
            secs = time.time() - t0
            if st.ok:
                _record_step(key, secs)
            with _lock:
                if _run is not None:
                    _run["done"].append([key, round(secs, 1)] + ([] if st.ok else ["failed"]))
                    _run["cur"], _run["cur_start"] = prev if prev[0] else (None, time.time())
                    _write_now()
        if own_run:
            end()


def snapshot():
    """What's going on now, for the planner: label, hands off, seconds left in all."""
    try:
        s = json.loads(NOW_FILE.read_text())
    except Exception:
        return {"active": False}
    if not s.get("active"):
        return {"active": False}
    now = time.time()
    left_step = max(0, s["step_est"] - (now - s["step_start"]))
    rest = sum(p[1] for p in s.get("plan", []))
    hands_in = None
    if not s.get("hands_off"):
        acc = left_step
        for label, sec, hands in s.get("plan", []):
            if hands:
                hands_in = round(acc)
                break
            acc += sec
    return {"active": True, "title": s["title"], "label": s["label"], "hands_off": s["hands_off"],
            "step_left": round(left_step), "left": round(left_step + rest), "hands_off_in": hands_in}


def short(name):
    """'BUM L01 - Lecture Title - 2026-12-07 Mon 0840.m4a' -> 'BUM L01 · Lecture Title'"""
    parts = str(name).rsplit(".m4a", 1)[0].split(" - ")
    return " · ".join(parts[:2]) if len(parts) > 2 else parts[0]


def history():
    data = _load()
    return {"estimates": {k: {"label": v[0], "seconds": estimate(k), "hands_off": v[2],
                              "samples": len(data["steps"].get(k, []))} for k, v in STEPS.items()},
            "runs": data["runs"][-20:]}
