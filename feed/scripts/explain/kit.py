"""SVG pieces for the topic explainers (960 × 540 stage). Every piece can carry k (its handle for the beats)
and the start-state classes the player knows: h (hidden), dr (drawn in by "draw"), gr / grx / gry (grown from
nothing by "grow" / "growx" / "growy", about data_o="x,y" or the piece's centre).

Beat actions (lists, all times are fractions of the beat's sentence):
  ["in", k, a, b]  ["out", k, a, b]  ["op", k, value, a, b]  ["draw", k, a, b]  ["grow"|"growx"|"growy", k, a, b]
  ["scale", k, sx, sy, a, b]  ["move", k, dx, dy, a, b]  ["morph", k, d, a, b]  ["shake", k, a, b]  ["pulse", k, a, b]
  ["cls", k, name, at]  ["uncls", k, name, at]  ["text", k, text, at]  ["count", k, from, to, a, b, decimals, "fmt #"]
"""
import html

MK = {"load": "load", "bad": "bad", "good": "good", "ink": "ink", "steel": "steel", "thin": "mut", "mut": "mut"}


def _f(v):
    return str(round(v, 2)) if isinstance(v, float) else str(v)


def tag(t, k=None, cls=None, body=None, **a):
    d = {}
    if k:
        d["data-k"] = k
    if cls:
        d["class"] = cls
    st = [f"{key.replace('_', '-')}:{_f(a.pop(key))}" for key in ("stroke_width", "stroke", "fill") if a.get(key) is not None]
    if st:
        a["style"] = ";".join(st + ([a.pop("style")] if a.get("style") else []))
    d.update(a)
    at = "".join(f' {key.replace("_", "-")}="{html.escape(_f(v), quote=True)}"' for key, v in d.items() if v is not None)
    return f"<{t}{at}/>" if body is None else f"<{t}{at}>{body}</{t}>"


def cl(cls, h=False, dr=False, gr=None):
    return " ".join(x for x in [cls, "h" if h else "", "dr" if dr else "", gr or ""] if x) or None


def rect(x, y, w, h_, cls="conc", k=None, h=False, gr=None, rx=None, **a):
    return tag("rect", k, cl(cls, h, False, gr), x=x, y=y, width=w, height=h_, rx=rx, **a)


def line(x1, y1, x2, y2, cls="ink", k=None, h=False, dr=False, **a):
    return tag("line", k, cl(cls, h, dr), x1=x1, y1=y1, x2=x2, y2=y2, pathLength=1 if dr else None, **a)


def path(d, cls="ink", k=None, h=False, dr=False, gr=None, **a):
    return tag("path", k, cl(cls, h, dr, gr), d=d, pathLength=1 if dr else None, **a)


def circ(cx, cy, r, cls="ink", k=None, h=False, gr=None, **a):
    return tag("circle", k, cl(cls, h, False, gr), cx=cx, cy=cy, r=r, **a)


def text(x, y, s, cls="lbl", k=None, h=False, anchor="middle", **a):
    return tag("text", k, cl(cls, h), body=html.escape(s), x=x, y=y, text_anchor=anchor, **a)


def g(*kids, k=None, cls=None, h=False, gr=None, **a):
    return tag("g", k, cl(cls, h, False, gr), body="".join(kids), **a)


def arrow(x1, y1, x2, y2, cls="load", k=None, h=False, dr=False, both=False, **a):
    m = MK.get(cls.split()[0], "ink")
    return tag("line", k, cl(cls, h, dr), x1=x1, y1=y1, x2=x2, y2=y2, marker_end=f"url(#xa-{m})",
               marker_start=f"url(#xa-{m})" if both else None, pathLength=1 if dr else None, **a)


def curved(d, cls="load", k=None, h=False, **a):
    m = MK.get(cls.split()[0], "ink")
    return tag("path", k, cl(cls, h), d=d, marker_end=f"url(#xa-{m})", **a)


def udl(x1, x2, y, n, length=40, cls="load", k=None, h=False):
    """A row of downward load arrows whose tips touch y."""
    step = (x2 - x1) / max(1, n - 1)
    return g(*[arrow(round(x1 + i * step, 1), y - length, round(x1 + i * step, 1), y - 4, cls) for i in range(n)],
             k=k, h=h)


def dim(x1, y1, x2, y2, label, k=None, h=False, cls="thin", tcls="sm", side=-1, off=14):
    """Dimension line with end ticks; label beside its middle (side -1 = above / left)."""
    horiz = abs(y2 - y1) < abs(x2 - x1)
    t = 7
    ticks = (line(x1, y1 - t, x1, y1 + t, cls) + line(x2, y2 - t, x2, y2 + t, cls)) if horiz else \
            (line(x1 - t, y1, x1 + t, y1, cls) + line(x2 - t, y2, x2 + t, y2, cls))
    mx, my = (x1 + x2) / 2, (y1 + y2) / 2
    lab = text(mx, my + side * off + (5 if side > 0 else 0), label, tcls) if horiz else \
          text(mx + side * off, my + 5, label, tcls, anchor="end" if side < 0 else "start")
    return g(line(x1, y1, x2, y2, cls), ticks, lab, k=k, h=h)


def chip(x, y, w, label, cls="chip", tcls="sm", k=None, h=False, hgt=34, gr=None, **a):
    return g(rect(x, y, w, hgt, cls, rx=hgt / 2), text(x + w / 2, y + hgt / 2 + 5, label, tcls), k=k, h=h, gr=gr, **a)


def card(x, y, w, h_, k=None, h=False, cls="card"):
    return rect(x, y, w, h_, cls, k=k, h=h, rx=14)


def tick_mark(x, y, k=None, h=False, ok=True, s=1.0):
    if ok:
        return path(f"M{x - 12 * s},{y} L{x - 3 * s},{y + 10 * s} L{x + 14 * s},{y - 12 * s}", "ink good", k=k, h=h, stroke_width=5)
    return g(line(x - 11 * s, y - 11 * s, x + 11 * s, y + 11 * s, "ink bad", stroke_width=5),
             line(x - 11 * s, y + 11 * s, x + 11 * s, y - 11 * s, "ink bad", stroke_width=5), k=k, h=h)


def topic(key, title, svg, beats):
    return {"key": key, "title": title, "svg": "".join(svg), "beats": beats}
