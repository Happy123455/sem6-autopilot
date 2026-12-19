"""The README's charts (SVG, light and dark) from stats.json. Standard library only:  python3 make_charts.py"""
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
D = json.loads((HERE / "stats.json").read_text())
MODES = {"light": dict(bg="#ffffff", ink="#191919", dim="#666666", grid="#e4e4e4", a="#257de0", b="#f47230", mute="#c3c9d1"),
         "dark": dict(bg="#191919", ink="#efefef", dim="#9c9c9c", grid="#383838", a="#338ced", b="#e76624", mute="#565c66")}
W, FONT = 760, "system-ui,-apple-system,'Segoe UI',Helvetica,Arial,sans-serif"


def t(x, y, s, c, size=15, a="start", w=400):
    return f'<text x="{x:.1f}" y="{y:.1f}" font-size="{size}" fill="{c}" text-anchor="{a}" font-weight="{w}">{s}</text>'


def bar(x, y, w, h, c, r=4):      # rounded at the data end, square on the baseline
    r = min(r, h / 2, w / 2)
    return f'<path d="M{x:.1f},{y+h:.1f}V{y+r:.1f}q0,{-r} {r},{-r}h{w-2*r:.1f}q{r},0 {r},{r}V{y+h:.1f}z" fill="{c}"/>' if h > 0 else ""


def page(name, h, title, sub, draw):
    for mode, m in MODES.items():
        s = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {h}" font-family="{FONT}" role="img" aria-label="{title}. {sub}">',
             f'<rect width="{W}" height="{h}" rx="12" fill="{m["bg"]}"/>', t(28, 40, title, m["ink"], 21, w=600), t(28, 66, sub, m["dim"], 15)]
        s += draw(m) + ["</svg>"]
        (HERE / f"{name}-{mode}.svg").write_text("\n".join(x for x in s if x) + "\n")


def columns(rows, top, step, base, height, bw=24, unit="%", strong=None, foot=""):
    def draw(m):
        x0, x1 = 74, W - 28
        out = []
        for v in range(0, top + 1, step):
            y = base - v / top * height
            out += [f'<line x1="{x0}" x2="{x1}" y1="{y:.1f}" y2="{y:.1f}" stroke="{m["grid"]}"/>', t(x0 - 10, y + 5, f"{v}{unit}", m["dim"], 14, "end")]
        band = (x1 - x0) / len(rows)
        for i, (lab, v) in enumerate(rows):
            cx = x0 + band * (i + .5); h = v / top * height
            out += [bar(cx - bw / 2, base - h, bw, h, m["a"]), t(cx, base - h - 9, f"{v:.0f}{unit}", m["ink"], 16, "middle", 600), t(cx, base + 24, lab, m["dim"], 14, "middle")]
        if foot: out.append(t((x0 + x1) / 2, base + 50, foot, m["dim"], 14, "middle"))
        return out
    return draw


q = D["skip_by_score_quarter"]
page("skips", 360, "I skip the low scorers twice as often", f"Share of shorts skipped within 3 seconds, by the score they were given ({q['n']} views)",
     columns(list(zip(["Lowest quarter", "Second", "Third", "Highest quarter"], q["pct"])), 25, 5, 310, 200))
a = D["approved_by_score"]
page("approved", 380, "The quick score sees the verdict coming", "Share of shorts that were then approved, almost always by the AI that watches them",
     columns(list(zip(a["score"], a["pct"])), 100, 25, 310, 200, foot="Score before the AI has watched the video"))


def lanes(m):
    x0, x1, base, H, top = 74, 590, 300, 190, 80
    L = D["skips_by_week"]; out = []
    for v in range(0, top + 1, 20):
        y = base - v / top * H
        out += [f'<line x1="{x0}" x2="{x1}" y1="{y:.1f}" y2="{y:.1f}" stroke="{m["grid"]}"/>', t(x0 - 10, y + 5, f"{v}%", m["dim"], 14, "end")]
    xs = [x0 + 50 + i * (x1 - x0 - 70) / 2 for i in range(3)]
    for x, w in zip(xs, L["weeks"]): out.append(t(x, base + 24, w, m["dim"], 14, "middle"))
    for key, name, c in (("own", "My own videos", m["b"]), ("short", "YouTube shorts", m["a"])):
        pts = [(x, base - v / top * H) for x, v in zip(xs, L[key])]
        out.append(f'<polyline points="{" ".join(f"{x:.1f},{y:.1f}" for x, y in pts)}" fill="none" stroke="{c}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>')
        out += [f'<circle cx="{x:.1f}" cy="{y:.1f}" r="5" fill="{c}" stroke="{m["bg"]}" stroke-width="2"/>' for x, y in pts]
        out.append(t(pts[-1][0] + 14, pts[-1][1] + 5, f"{name}, {L[key][-1]}%", m["ink"], 15, w=600))
    return out


page("lanes", 350, "What I skip changes what I'm shown", "Share skipped each week. This week my own videos drop from every 5th card to every 7th", lanes)


def daily(m):
    rows = D["found_per_day"]; x0, x1, base, H, top = 74, W - 28, 320, 190, 700
    out = [f'<rect x="{x0}" y="84" width="12" height="12" rx="3" fill="{m["a"]}"/>', t(x0 + 19, 95, "Approved", m["dim"], 14),
           f'<rect x="{x0+104}" y="84" width="12" height="12" rx="3" fill="{m["mute"]}"/>', t(x0 + 123, 95, "Rejected or still waiting", m["dim"], 14)]
    for v in range(0, top + 1, 350):
        y = base - v / top * H
        out += [f'<line x1="{x0}" x2="{x1}" y1="{y:.1f}" y2="{y:.1f}" stroke="{m["grid"]}"/>', t(x0 - 10, y + 5, str(v), m["dim"], 14, "end")]
    band = (x1 - x0) / len(rows)
    for i, (d, n, ok) in enumerate(rows):
        cx = x0 + band * (i + .5); h1, h2 = ok / top * H, (n - ok) / top * H
        out += [f'<rect x="{cx-11:.1f}" y="{base-h1:.1f}" width="22" height="{h1:.1f}" fill="{m["a"]}"/>', bar(cx - 11, base - h1 - 2 - h2, 22, h2, m["mute"]), t(cx, base + 22, d, m["dim"], 13, "middle")]
        if n == max(r[1] for r in rows): out.append(t(cx, base - h1 - h2 - 11, str(n), m["ink"], 15, "middle", 600))
    out.append(t((x0 + x1) / 2, base + 44, "December", m["dim"], 14, "middle"))
    return out


page("daily", 384, "New shorts, every day, without asking", "Shorts found per day by the searches that run on their own", daily)
print("charts written to", HERE)
