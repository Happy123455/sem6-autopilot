"""DRCS Unit 4 · Flat slab: one explainer per mind-map topic, following the faculty's e-note
(interior panel 6 m × 5 m, M20, Fe415, 500 mm columns, LL 4 kN/m²) and IS 456 cl. 31.
House rules (CLAUDE.md): intent before numbers, the common-sense try first, one idea per sentence."""
from kit import arrow, card, chip, circ, curved, dim, g, line, path, rect, text, tick_mark, topic, udl

SUBJECT, UNIT = "drcs", 4
BYTOPIC = {"d4.why": "fs-define", "d4.ddm": "fs-methods", "d4.efm": "fs-methods", "d4.limits": "fs-limits",
           "d4.strips": "ex-strips", "d4.transfer": "ex-transfer", "d4.shear": "ex-punch"}
TOPICS = []


def add(key, title, svg, beats):
    TOPICS.append(topic(key, title, svg, beats))


# the e-note's panel in plan: 6 m (x) by 5 m (y) at 70 px a metre
PX, PY, S = 270, 95, 70
PW, PH = 6 * S, 5 * S
CORNERS = [(PX, PY), (PX + PW, PY), (PX, PY + PH), (PX + PW, PY + PH)]


def plan(k="panel", colk="cols", h=True, nb=True):
    out = []
    if nb:
        out.append(g(*[line(x, PY - 80, x, PY + PH + 80, "thin dash") for x in (PX, PX + PW)],
                     *[line(PX - 100, y, PX + PW + 100, y, "thin dash") for y in (PY, PY + PH)], k=k + "n", h=h))
    out.append(rect(PX, PY, PW, PH, "paper", k=k, h=h))
    return out


def cols(k="cols", h=True, size=35):
    return g(*[rect(x - size / 2, y - size / 2, size, size, "col") for x, y in CORNERS], k=k, h=h)


# ------------------------------------------------------------------ what a flat slab is
def t_travel():
    X0, Y0, W, H = 240, 110, 480, 320
    X1, Y1 = X0 + W, Y0 + H
    svg = [
        text(480, 64, "One-way slab", "hd", k="l1", h=True), text(480, 64, "Two-way slab", "hd", k="l2", h=True),
        text(480, 64, "Flat slab: no beams", "hd", k="l3", h=True),
        rect(X0, Y0, W, H, "paper", k="slab", h=True),
        g(*[rect(X0 + 26, Y0 - 26, W - 52, 52, "band"), rect(X0 + 26, Y1 - 26, W - 52, 52, "band"),
            rect(X0 - 26, Y0 + 26, 52, H - 52, "band"), rect(X1 - 26, Y0 + 26, 52, H - 52, "band")], k="strips", h=True),
        g(*[circ(x, y, 4, "loadf") for x in range(285, 700, 45) for y in range(150, 420, 45)], k="dots", h=True),
        g(rect(X0, Y0 - 9, W, 18, "beam"), rect(X0, Y1 - 9, W, 18, "beam"), k="b1", h=True),
        g(rect(X0 - 9, Y0, 18, H, "beam"), rect(X1 - 9, Y0, 18, H, "beam"), k="b2", h=True),
        g(*[arrow(x, 262, x, Y0 + 22) + arrow(x, 278, x, Y1 - 22) for x in (300, 370, 440, 520, 590, 660)], k="ow", h=True),
        g(*[arrow(462, y, X0 + 22, y) + arrow(498, y, X1 - 22, y) for y in (175, 230, 310, 365)], k="tw", h=True),
        g(*[arrow(470, y, X0 + 40, y, "load") + arrow(490, y, X1 - 40, y, "load") for y in (Y0, Y1)],
          *[arrow(x, 260, x, Y0 + 40, "load") + arrow(x, 280, x, Y1 - 40, "load") for x in (X0, X1)], k="fl", h=True, stroke_width=5),
        g(*[rect(x - 16, y - 16, 32, 32, "col") for x in (X0, X1) for y in (Y0, Y1)], k="cols", h=True),
        g(*[circ(x, y, 38, "zone") for x in (X0, X1) for y in (Y0, Y1)], k="hot", h=True),
        text(480, 500, "plan view", "sm mut", k="pv", h=True),
    ]
    add("fs-travel", "How slab loads travel: one-way, two-way, flat", svg, [
        ("Every floor has one job: to carry the load on it down to the columns.",
         [["in", "slab"], ["in", "cols", .1, .4], ["in", "pv", .1, .4], ["in", "dots", .4, .8]]),
        ("In a one-way slab, the load goes the short way to two long beams, and the beams take it to the columns.",
         [["in", "l1", 0, .25], ["in", "b1", 0, .3], ["out", "dots", .25, .5], ["in", "ow", .35, .7]]),
        ("In a two-way slab, beams on all four sides share it, so the load goes both ways.",
         [["out", "l1", 0, .15], ["in", "l2", .1, .3], ["in", "b2", 0, .35], ["in", "tw", .35, .75]]),
        ("A flat slab simply takes the beams away.",
         [["out", "l2", 0, .15], ["in", "l3", .1, .35], ["out", "b1", .25, .75], ["out", "b2", .25, .75],
          ["out", "ow", .25, .75], ["out", "tw", .25, .75]]),
        ("Now the slab itself carries the load both ways to the column lines, and along those lines into the columns.",
         [["in", "strips", 0, .3], ["in", "ow", .15, .4], ["in", "tw", .15, .4], ["in", "fl", .45, .85]]),
        ("So the slab does the beams' job too, and all that load gathers at the columns. That's where a flat slab gets difficult.",
         [["op", "ow", .25, 0, .3], ["op", "tw", .25, 0, .3], ["in", "hot", .2, .5], ["pulse", "hot", .55, .9]]),
    ])


def t_define():
    xs = (190, 480, 770)
    svg = [
        text(40, 44, "IS 456, cl. 31.1", "sm mut", anchor="start"),
        text(480, 120, "The slab rests directly on columns", "hd", k="t1", h=True),
        rect(90, 236, 780, 46, "beam", k="beams", h=True),
        g(*[rect(x - 22, 236, 44, 250, "col") for x in xs], k="cols", h=True),
        g(*[rect(x - 22, 150, 44, 50, "col") for x in xs], k="colup", h=True, opacity=.5),
        rect(90, 200, 780, 36, "conc", k="slab", h=True),
        tick_mark(480, 259, k="x", h=True, ok=False, s=1.6),
        g(*[rect(x - 80, 236, 160, 22, "conc2") for x in xs], k="drops", h=True),
        g(*[path(f"M{x - 22},335 L{x - 62},258 L{x + 62},258 L{x + 22},335 Z", "conc2") for x in xs], k="heads", h=True),
        g(text(335, 330, "drop", "lbl", anchor="start"), line(330, 322, 262, 252, "thin"), k="ldrop", h=True),
        g(text(615, 440, "column head", "lbl", anchor="start"), line(690, 422, 752, 318, "thin"), k="lhead", h=True),
        text(480, 520, "No beams: that is what makes it a flat slab", "lbl", k="t2", h=True),
    ]
    add("fs-define", "Flat slab definition (IS 456 cl. 31.1)", svg, [
        ("IS 456 calls it a flat slab when the slab rests directly on columns, without beams.",
         [["in", "slab"], ["in", "cols"], ["in", "colup"], ["in", "beams", 0, .25], ["in", "t1", .2, .5],
          ["in", "x", .45, .6], ["out", "beams", .7, .95], ["out", "x", .8, 1]]),
        ("It may have a drop: a thicker patch of slab around each column.", [["in", "drops", .1, .5], ["in", "ldrop", .4, .7]]),
        ("It may have a column head: the top of the column flared out, like a funnel.", [["in", "heads", .1, .5], ["in", "lhead", .4, .7]]),
        ("Both are optional. What makes it a flat slab is only this: no beams.",
         [["op", "drops", .35, 0, .3], ["op", "heads", .35, 0, .3], ["op", "ldrop", .2, 0, .3], ["op", "lhead", .2, 0, .3],
          ["in", "t2", .35, .6], ["pulse", "t2", .6, 1]]),
    ])


def t_pros():
    def colpath(x, top):
        return f"M{x},{top} L{x + 30},{top} L{x + 30},500 L{x},500 Z"
    frame = g(
        line(60, 500, 680, 500, "ink"),
        path(colpath(105, 110), "col", k="cl"), path(colpath(625, 110), "col", k="cr"),
        g(rect(105, 300, 550, 18, "conc"), rect(135, 318, 490, 34, "beam", k="bm"), k="f1"),
        g(rect(105, 110, 550, 18, "conc"), rect(135, 128, 490, 34, "beam", k="bm"), k="f2"),
        g(rect(140, 362, 130, 22, "paper"), text(205, 378, "duct", "sm mut"), k="duct", h=True),
        rect(626, 128, 28, 372, "conc2", k="wall", h=True, gr="gry", data_o="640,500"),
        k="frame", h=True)
    pros = [("flat ceiling", 110), ("lower storeys", 155), ("services run free", 200), ("quick, flat formwork", 245)]
    cons = [("weak sideways: needs shear walls", 320), ("edges deflect", 365), ("punching shear at columns", 410), ("openings only mid-panel", 455)]
    svg = [frame,
           g(line(105, 110, 655, 110, "thin dash"), arrow(380, 113, 380, 175, "ink good", both=True),
             text(395, 150, "the building gets shorter", "sm good", anchor="start"), k="shorter", h=True),
           g(*[arrow(10, y, 95, y, "load") for y in (150, 230, 330, 420)], k="wind", h=True),
           text(30, 130, "wind", "sm blue", k="wind", h=True, anchor="start"),
           *[chip(690, y - 20, 255, s, k=f"p{i}", h=True, tcls="sm good") for i, (s, y) in enumerate(pros)],
           *[chip(690, y - 20, 255, s, k=f"c{i}", h=True, tcls="sm bad") for i, (s, y) in enumerate(cons)]]
    add("fs-pros", "Advantages and disadvantages", svg, [
        ("Why build without beams? Look at the ceiling: every beam hangs down into the room.",
         [["in", "frame"], ["cls", "bm", "hot", .5], ["pulse", "bm", .5, .9]]),
        ("Take the beams away and the ceiling is flat, so each storey can be lower for the same headroom, and the whole building gets shorter.",
         [["out", "bm", 0, .3], ["move", "f2", 0, 68, .35, .75], ["move", "f1", 0, 34, .35, .75],
          ["morph", "cl", colpath(105, 178), .35, .75], ["morph", "cr", colpath(625, 178), .35, .75],
          ["in", "shorter", .7, .9], ["in", "p0", .3, .5], ["in", "p1", .75, .95]]),
        ("Pipes and ducts run anywhere under the flat ceiling, and the formwork is one flat deck, so construction is quick.",
         [["in", "duct", 0, .1], ["move", "duct", 330, 0, .05, .55], ["in", "p2", .3, .5], ["in", "p3", .7, .9]]),
        ("The price: with no beams the frame is weak against sideways loads from wind and earthquakes, so taller flat-slab buildings need shear walls.",
         [["in", "wind", 0, .2], ["shake", "frame", .2, .55], ["grow", "wall", .6, .9], ["in", "c0", .6, .85]]),
        ("Edges sag more, the slab around each column needs care against shear, and big openings must stay in the middle of a panel.",
         [["in", "c1", 0, .2], ["in", "c2", .3, .5], ["in", "c3", .65, .85]]),
    ])


def t_types():
    main = g(
        rect(60, 170, 840, 44, "conc", k="slab"),
        rect(450, 214, 60, 300, "col", k="col"),
        rect(380, 214, 200, 30, "conc2", k="drop", h=True, gr="gry", data_o="480,214"),
        path("M450,330 L405,244 L555,244 L510,330 Z", "conc2", k="head", h=True, gr="gry", data_o="480,244"),
        udl(80, 880, 166, 17, 42, k="udl", h=True),
        circ(480, 214, 72, "zone", k="zone", h=True),
        path("M450,214 L404,170 M510,214 L556,170", "crack", k="cracks", dr=True),
        text(300, 290, "drop", "lbl", k="ldrop", h=True), line(320, 280, 390, 238, "thin", k="ldrop", h=True),
        text(300, 360, "column head", "lbl", k="lhead", h=True), line(355, 350, 425, 300, "thin", k="lhead", h=True),
        arrow(512, 95, 880, 95, "ink", k="span", h=True, both=True), text(696, 82, "span the slab bridges", "sm", k="span", h=True),
        arrow(558, 95, 880, 95, "ink good", k="span2", h=True, both=True), text(719, 82, "shorter span", "sm good", k="span2", h=True),
        *[chip(640, y, 260, s, k=f"dc{i}", h=True, tcls="sm good") for i, (s, y) in enumerate([("more shear strength", 262), ("deeper for top steel", 304), ("less deflection", 346)])],
        *[chip(640, y, 260, s, k=f"hc{i}", h=True, tcls="sm good") for i, (s, y) in enumerate([("spreads the load", 410), ("shorter clear span", 452)])],
        k="main", h=True)
    def mini(cx, drop, head, k, label):
        parts = [rect(cx - 90, 230, 180, 18, "conc")]
        top = 248
        if drop:
            parts.append(rect(cx - 48, 248, 96, 11, "conc2"))
            top = 259
        parts.append(rect(cx - 12, top, 24, 360 - top, "col"))
        if head:
            parts.append(path(f"M{cx - 12},{top + 44} L{cx - 36},{top} L{cx + 36},{top} L{cx + 12},{top + 44} Z", "conc2"))
        parts.append(text(cx, 400, label, "lbl"))
        return g(*parts, k=k, h=True)
    svg = [main, mini(130, 0, 0, "t1", "plain"), mini(363, 1, 0, "t2", "with drops"),
           mini(596, 0, 1, "t3", "with column heads"), mini(829, 1, 1, "t4", "drops + heads")]
    add("fs-types", "Types: drop panel and column head", svg, [
        ("All the load of a panel gathers at a few columns, so the slab right around each column works hardest.",
         [["in", "main"], ["in", "udl", .15, .45], ["in", "zone", .5, .8]]),
        ("Push hard enough and the column punches up through the slab, along a cone of cracks.",
         [["draw", "cracks", .1, .45], ["move", "slab", 0, 12, .45, .7], ["move", "udl", 0, 12, .45, .7], ["shake", "slab", .5, .85]]),
        ("First fix: a drop, a thicker patch around the column. More depth means more shear strength, more room for the top steel, and less deflection.",
         [["move", "slab", 0, 0, 0, .15], ["move", "udl", 0, 0, 0, .15], ["out", "cracks", 0, .15], ["out", "zone", 0, .15],
          ["grow", "drop", .12, .35], ["in", "ldrop", .3, .45], ["in", "dc0", .45, .6], ["in", "dc1", .6, .75], ["in", "dc2", .75, .9]]),
        ("Second fix: a column head, the column flared out at the top. It spreads the load over a wider ring and shortens the span the slab has to bridge.",
         [["in", "span", 0, .12], ["grow", "head", .1, .35], ["in", "lhead", .3, .45], ["in", "hc0", .4, .55],
          ["out", "span", .6, .72], ["in", "span2", .65, .82], ["in", "hc1", .8, .95]]),
        ("So a flat slab comes in four types: plain, with drops, with column heads, or with both.",
         [["out", "main", 0, .2], ["in", "t1", .2, .35], ["in", "t2", .35, .5], ["in", "t3", .5, .65], ["in", "t4", .65, .8]]),
    ])


# ------------------------------------------------------------------ methods
def t_methods():
    grid = []
    for i in range(4):
        grid.append(line(150 + i * 66, 340, 150 + i * 66, 470, "thin"))
    for j in range(3):
        grid.append(line(150, 340 + j * 65, 348, 340 + j * 65, "thin"))
    pdots = [rect(560 + i * 100 - 7, 150 + j * 70 - 7, 14, 14, "col") for i in range(4) for j in range(3)]
    frame = g(line(560, 365, 860, 365, "ink", stroke_width=7),
              *[line(560 + i * 100, 315, 560 + i * 100, 425, "ink", stroke_width=4) for i in range(4)], k="frame", h=True)
    svg = [card(40, 40, 420, 470, k="cl", h=True), card(500, 40, 420, 470, k="cr", h=True),
           g(text(250, 88, "Direct design method", "hd"), text(250, 114, "IS 456 cl. 31.4", "sm mut"), k="hl", h=True),
           g(text(710, 88, "Equivalent frame method", "hd"), text(710, 114, "IS 456 cl. 31.5", "sm mut"), k="hr", h=True),
           g(rect(80, 150, 340, 44, "mom"), text(250, 178, "M0: total for the span", "sm"), k="m0", h=True, gr="grx", data_o="80,172"),
           g(rect(80, 220, 221, 44, "momn"), text(190, 248, "65% supports", "sm"), k="neg", h=True),
           g(rect(311, 220, 109, 44, "mom"), text(366, 248, "35% mid", "sm"), k="pos", h=True),
           g(*grid, k="reg", h=True), tick_mark(395, 405, k="regok", h=True),
           text(250, 315, "regular floors only", "sm mut", k="reg", h=True),
           g(*pdots, k="plan", h=True), rect(545, 206, 330, 28, "band2", k="efband", h=True),
           frame,
           chip(530, 455, 170, "any layout", k="efc1", h=True, tcls="sm good"),
           chip(720, 455, 180, "wind, quakes", k="efc2", h=True, tcls="sm good")]
    # the frame sits where the plan was: move the plan up a little first
    add("fs-methods", "Direct design vs equivalent frame method", svg, [
        ("To design a flat slab we need its bending moments, and IS 456 gives two ways to find them.",
         [["in", "cl", 0, .3], ["in", "cr", 0, .3], ["in", "hl", .2, .5], ["in", "hr", .5, .8]]),
        ("The direct design method is a recipe: find one total moment for the span, then share it out with fixed percentages.",
         [["grow", "m0", 0, .35], ["in", "neg", .5, .7], ["in", "pos", .6, .8]]),
        ("It's quick, but it only fits regular, ordinary floors.", [["in", "reg", 0, .4], ["in", "regok", .45, .7]]),
        ("The equivalent frame method cuts the floor into frames: a row of columns with its strip of slab, treated like beams on columns, and analyses each one properly.",
         [["in", "plan", 0, .2], ["in", "efband", .2, .4], ["move", "plan", 0, -10, .45, .6], ["in", "frame", .5, .85]]),
        ("It handles irregular layouts and sideways loads from wind and earthquakes, but it's much more work.",
         [["in", "efc1", .1, .35], ["in", "efc2", .35, .6]]),
        ("So: a regular building, use the recipe. Anything else, analyse the frame.",
         [["pulse", "hl", .05, .45], ["pulse", "hr", .5, .9]]),
    ])


def t_limits():
    xs, ys = (70, 210, 350, 490), (100, 220, 340, 460)
    colsq = [rect(x - 10, y - 10, 20, 20, "col", k="c6" if (x, y) == (350, 220) else None) for x in xs for y in ys]
    rules = ["at least 3 spans each way", "long side ≤ 2 × short side", "columns off line ≤ 10% of span",
             "next spans differ ≤ ⅓ of the longer", "live load ≤ 3 × dead load"]
    svg = [text(480, 50, "When may you use the direct design method?", "hd"),
           rect(70, 100, 420, 360, "paper", k="grid", h=True),
           rect(210, 220, 140, 120, "band2", k="pan", h=True),
           rect(340, 210, 20, 20, "thin dash", k="ghost", h=True),
           g(*colsq, k="grid", h=True),
           g(*[text(140 + i * 140, 88, str(i + 1), "lbl blue") for i in range(3)], *[text(50, 165 + j * 120, str(j + 1), "lbl blue") for j in range(3)], k="n3", h=True),
           g(dim(70, 490, 210, 490, "L", side=1), dim(210, 490, 350, 490, "≥ ⅔ L", side=1), k="dsp", h=True),
           *[g(text(560, 130 + i * 80, f"{i + 1}.", "lbl mut", anchor="start"), text(588, 130 + i * 80, r, "lbl", anchor="start", style="font-size:16.5px"), k=f"r{i}", h=True) for i, r in enumerate(rules)],
           *[tick_mark(925, 124 + i * 80, k=f"ok{i}", h=True, s=.8) for i in range(5)]]
    add("fs-limits", "Conditions for the direct design method", svg, [
        ("The recipe's fixed percentages were worked out on regular floors, so your floor has to look like one.", [["in", "grid", 0, .4]]),
        ("At least three spans in each direction, so every panel has neighbours that behave the usual way.",
         [["in", "n3", 0, .4], ["in", "r0", .3, .6], ["in", "ok0", .7, .9]]),
        ("Panels rectangular, with the long side at most twice the short side; any longer and the slab really bends one way.",
         [["in", "pan", 0, .3], ["in", "r1", .2, .5], ["in", "ok1", .75, .95]]),
        ("Columns may sit off the grid line by up to a tenth of the span, so each column line stays nearly straight.",
         [["in", "ghost", 0, .2], ["move", "c6", 14, 0, .2, .6], ["in", "r2", .3, .6], ["in", "ok2", .7, .9]]),
        ("Neighbouring spans may differ by at most a third of the longer one, so no span overloads the next; end spans may be shorter, not longer.",
         [["in", "dsp", 0, .35], ["in", "r3", .2, .5], ["in", "ok3", .75, .95]]),
        ("And the live load may be at most three times the dead load; heavy shifting loads move the moments around too much.",
         [["in", "r4", 0, .4], ["in", "ok4", .6, .85]]),
    ])


def t_steps():
    steps = ["Proportioning: thickness, strips, drop, head", "Loads", "Column stiffness, αc", "Pattern loading check",
             "Total design moment M0", "Steel in column and middle strips", "Moment transferred to columns",
             "Steel for the flexural couple", "Punching shear check", "Reinforcement details"]
    els = []
    for i, s in enumerate(steps):
        x = 50 if i < 5 else 500
        y = 70 + (i % 5) * 88
        els.append(g(rect(x, y, 410, 66, "card", rx=12), circ(x + 34, y + 33, 20, "chip"),
                     text(x + 34, y + 40, str(i + 1), "lbl" + (" bad" if i == 8 else "")),
                     text(x + 66, y + 40, s, "sm" + (" bad" if i == 8 else ""), anchor="start"), k=f"s{i}", h=True))
    svg = els + [curved("M460,420 C480,420 480,103 500,103", "thin", k="link", h=True)]
    add("fs-steps", "Design steps for a flat slab", svg, [
        ("The design follows the load: from the size of the slab to the last bar.", [["in", "s0", .3, .7]]),
        ("First, size everything: the slab thickness, the strip widths, the drop and the column head.", [["pulse", "s0", 0, .4]]),
        ("Then the loads, and two checks on how stiff the columns are, because a checkerboard of live load only matters if they're slender.",
         [["in", "s1", 0, .25], ["in", "s2", .3, .55], ["in", "s3", .6, .85]]),
        ("Then the total moment, shared between column strips and middle strips, and the steel for each.",
         [["in", "s4", 0, .3], ["in", "link", .3, .5], ["in", "s5", .5, .8]]),
        ("Then the columns: the unbalanced moment they take, and steel for the part that passes by bending.",
         [["in", "s6", 0, .35], ["in", "s7", .45, .8]]),
        ("Last, the most dangerous check, punching shear around each column, and the bar drawing.",
         [["in", "s8", 0, .3], ["pulse", "s8", .3, .6], ["in", "s9", .65, .9]]),
    ])


# ------------------------------------------------------------------ the e-note's example
def t_given():
    svg = plan() + [cols(),
        g(dim(PX, PY - 40, PX + PW, PY - 40, "6 m"), dim(PX - 40, PY, PX - 40, PY + PH, "5 m"), k="dims", h=True),
        text(480, 275, "interior panel", "lbl mut", k="int", h=True),
        g(text(PX + PW + 22, PY + PH + 52, "500 × 500 mm column", "sm", anchor="start"), line(PX + PW + 30, PY + PH + 37, PX + PW + 14, PY + PH + 16, "thin"), k="colL", h=True),
        g(rect(790, 268, 150, 10, "conc"), rect(855, 150, 20, 118, "col"), rect(855, 278, 20, 118, "col"),
          dim(915, 150, 915, 268, "3 m", side=1, off=8), dim(915, 278, 915, 396, "3 m", side=1, off=8),
          text(865, 430, "section", "sm mut"), k="inset", h=True),
        g(udl(800, 840, 266, 2, 30), text(820, 222, "live load", "sm blue"), text(820, 202, "4 kN/m²", "sm blue"), k="ll", h=True),
        chip(30, 160, 170, "M20 concrete", k="m1", h=True), chip(30, 205, 170, "Fe415 steel", k="m2", h=True),
        chip(30, 300, 170, "size the slab", k="j1", h=True, tcls="sm blue"), chip(30, 345, 170, "find the steel", k="j2", h=True, tcls="sm blue"),
        chip(30, 390, 170, "no punching", k="j3", h=True, tcls="sm bad")]
    add("ex-given", "Example · given data", svg, [
        ("The example is an interior panel: columns 6 metres apart one way and 5 metres the other.",
         [["in", "panel"], ["in", "paneln"], ["in", "cols", .1, .4], ["in", "dims", .4, .8], ["in", "int", .6, .9]]),
        ("The columns are 500 millimetres square, and the storeys above and below are 3 metres high.",
         [["in", "colL", 0, .3], ["in", "inset", .4, .8]]),
        ("The live load is 4 kilonewtons per square metre: people, furniture and partitions.", [["in", "ll", .1, .5]]),
        ("Concrete M20, steel Fe415. The job: size the slab, find its steel, and make sure the columns can't punch through.",
         [["in", "m1", 0, .15], ["in", "m2", .1, .25], ["in", "j1", .35, .5], ["in", "j2", .5, .65], ["in", "j3", .7, .85]]),
    ])


def t_thick():
    flat = "M90,240 Q480,240 870,240 L870,276 Q480,276 90,276 Z"
    sag = "M90,240 Q480,330 870,240 L870,276 Q480,366 90,276 Z"
    svg = [rect(105, 276, 30, 200, "col", k="cols", h=True), rect(825, 276, 30, 200, "col", k="cols", h=True),
           g(rect(60, 276, 120, 14, "conc2"), rect(780, 276, 120, 14, "conc2"), k="drops", h=True),
           path(flat, "conc", k="slab", h=True),
           text(480, 400, "too thin: it sags", "lbl bad", k="sagt", h=True),
           dim(120, 200, 840, 200, "L = 6 m, the longer span", k="dl", h=True),
           text(480, 100, "L / d  ≤  26 × 1.35  ≈  35", "big", k="ratio", h=True),
           text(480, 135, "continuous slab × light-steel bonus", "sm mut", k="ratio2", h=True),
           text(480, 440, "d ≈ 6000 / 35 ≈ 171 mm", "lbl", k="dval", h=True),
           text(480, 475, "→ slab D = 200 mm", "hd good", k="Dval", h=True),
           dim(900, 240, 900, 276, "200", k="Ddim", h=True, side=1, off=10),
           text(480, 515, "with drops: rule as is · without drops: about 10% thicker", "sm", k="nd", h=True)]
    add("ex-thickness", "1a) Slab thickness from span/depth", svg, [
        ("A slab that's too thin sags too much, so its thickness comes from a stiffness rule: span divided by depth.",
         [["in", "slab"], ["in", "cols"], ["morph", "slab", sag, .3, .7], ["in", "sagt", .45, .7]]),
        ("We use the longer span, 6 metres, because the long way sags the most.",
         [["morph", "slab", flat, 0, .3], ["out", "sagt", 0, .2], ["in", "dl", .25, .6]]),
        ("IS 456 lets a continuous slab span 26 times its depth, and lightly stressed steel stretches that by a factor read from a graph, here 1.35, so about 35 times.",
         [["in", "ratio", .05, .4], ["in", "ratio2", .5, .8]]),
        ("6 metres over 35 is about 171 millimetres of effective depth, so the slab is made 200 millimetres thick.",
         [["in", "dval", 0, .35], ["in", "Dval", .55, .8], ["in", "Ddim", .55, .8]]),
        ("That holds because this slab has drops; without drops, IS 456 asks for a slab about ten percent thicker.",
         [["in", "drops", 0, .3], ["in", "nd", .3, .6]]),
    ])


def t_strips():
    cs = 1.25 * S
    prof = f"M{PX + PW + 20},{PY} L{PX + PW + 100},{PY} C{PX + PW + 90},{PY + 60} {PX + PW + 52},{PY + 120} {PX + PW + 50},{PY + PH / 2} C{PX + PW + 52},{PY + PH - 120} {PX + PW + 90},{PY + PH - 60} {PX + PW + 100},{PY + PH} L{PX + PW + 20},{PY + PH} Z"
    svg = plan() + [
        g(rect(PX - 60, PY - cs, PW + 120, 2 * cs, "band"), rect(PX - 60, PY + PH - cs, PW + 120, 2 * cs, "band"), k="cs", h=True),
        rect(PX, PY + cs, PW, PH - 2 * cs, "band2", k="ms", h=True),
        g(rect(PX - cs, PY - 50, 2 * cs, PH + 100, "band"), rect(PX + PW - cs, PY - 50, 2 * cs, PH + 100, "band"), k="cs2", h=True),
        rect(PX + cs, PY, PW - 2 * cs, PH, "band2", k="ms2", h=True),
        cols(),
        path(prof, "mom", k="prof", h=True, gr="grx", data_o=f"{PX + PW + 20},{PY + PH / 2}"),
        text(PX + PW + 70, PY + PH + 40, "moment across", "sm blue", k="prof", h=True),
        g(text(480, PY + 52, "column strip", "lbl blue"), text(480, PY + PH / 2 + 6, "middle strip", "lbl"),
          text(480, PY + PH - 40, "column strip", "lbl blue"), k="lab", h=True),
        dim(PX + 40, PY, PX + 40, PY + cs, "¼ × 5 m", k="q", h=True, side=1, off=10),
        g(text(PX - 20, PY + cs / 2 + 5, "1.25 m", "sm blue", anchor="end"), text(PX - 20, PY + PH / 2 + 5, "2.5 m", "sm", anchor="end"),
          text(480, PY + PH / 2 + 34, "2.5 m wide", "sm mut"), k="w1", h=True),
        g(text(PX, PY - 22, "column strip", "sm blue"), text(PX + PW, PY - 22, "column strip", "sm blue"),
          text(480, PY + PH / 2 + 6, "middle strip", "lbl"), k="lab2", h=True),
        text(480, PY + PH / 2 + 34, "6 − 2.5 = 3.5 m wide", "lbl", k="w2", h=True),
    ]
    add("ex-strips", "1b) Column strip and middle strip widths", svg, [
        ("The slab doesn't bend evenly across a panel: along the column lines it's stiff and carries most of the moment; halfway between, it's softer.",
         [["in", "panel"], ["in", "paneln"], ["in", "cols"], ["grow", "prof", .3, .75]]),
        ("So each panel is cut into strips: a column strip along each column line, and a middle strip between them.",
         [["in", "cs", 0, .4], ["in", "ms", .35, .7], ["in", "lab", .4, .8]]),
        ("A column strip reaches a quarter of the span on each side of the column line, using the shorter span, so it never gets too wide.",
         [["in", "q", .1, .5]]),
        ("Here that's 1.25 metres each side: a 2.5 metre column strip, and the 2.5 metres left over is the middle strip.",
         [["in", "w1", .1, .5]]),
        ("Turn the other way and the middle strip is 6 minus 2.5, so 3.5 metres wide.",
         [*[["out", k, 0, .25] for k in ("cs", "ms", "lab", "w1", "q", "prof")],
          ["in", "cs2", .25, .5], ["in", "ms2", .4, .65], ["in", "lab2", .5, .7], ["in", "w2", .6, .85]]),
    ])


def t_drop():
    d = 1.25 * S
    drops = [rect(x - d, y - d, 2 * d, 2 * d, "conc2", k=f"d{i}", h=True, gr="gr", data_o=f"{x},{y}") for i, (x, y) in enumerate(CORNERS)]
    mins = [rect(x - 70, y - 58.5, 140, 117, "thin dash", stroke="#1f5fbf", stroke_width=2.5) for x, y in CORNERS]
    sec = g(text(480, 120, "section through a column", "sm mut"),
            line(355, 175, 355, 273, "thin dash"), line(605, 175, 605, 273, "thin dash"), dim(355, 175, 605, 175, "drop 2.5 m wide"),
            rect(100, 210, 760, 50, "conc"), rect(355, 260, 250, 13, "conc2"), rect(455, 273, 50, 190, "col"),
            text(200, 241, "slab 200 mm", "sm"),
            text(335, 318, "250 mm at the drop: a 50 mm step", "sm blue", anchor="end"), line(340, 312, 368, 272, "thin"), k="sec", h=True)
    svg = plan() + drops + [cols(), g(*[circ(x, y, 46, "zone") for x, y in CORNERS], k="zone", h=True),
                            g(*mins, k="dmin", h=True), text(480, 275, "at least ⅓ span each way: 2 m × 1.67 m", "sm blue", k="dminT", h=True),
                            text(480, 305, "provided: 2.5 m × 2.5 m", "lbl good", k="dprov", h=True), sec]
    add("ex-drop", "1c) Drop panel size", svg, [
        ("A drop only helps if it reaches past the danger zone around the column.",
         [["in", "panel"], ["in", "paneln"], ["in", "cols"], ["in", "zone", .3, .6]]),
        ("So IS 456 asks for a drop at least a third of the span long in each direction: here 2 metres by 1.67.",
         [["in", "dmin", .1, .45], ["in", "dminT", .3, .6]]),
        ("The e-note simply makes it as wide as the column strip, 2.5 metres square, comfortably more than that.",
         [["out", "zone", 0, .2], *[["grow", f"d{i}", .1 + i * .08, .45 + i * .08] for i in range(4)], ["in", "dprov", .5, .8]]),
        ("And a quarter thicker than the slab: 250 millimetres in all, a 50 millimetre step below the slab.",
         [*[["out", k, 0, .25] for k in ("panel", "paneln", "cols", "dmin", "dminT", "dprov", "d0", "d1", "d2", "d3")], ["in", "sec", .25, .6]]),
    ])


def t_head():
    # detail: column 500 mm drawn 120 px wide, so the 1 m counted head is 240 px; the real flare is wider and flatter than 45°
    det = [rect(80, 140, 800, 40, "conc", k="slab", h=True), rect(330, 180, 300, 25, "conc2", k="drop", h=True),
           rect(420, 265, 120, 260, "col", k="col", h=True),
           path("M420,265 L300,205 L660,205 L540,265 Z", "conc2", k="head", h=True, gr="gry", data_o="480,205"),
           path("M420,265 L300,205 L360,205 Z M540,265 L660,205 L600,205 Z", "thin", k="waste", h=True, fill="url(#xhatch)", stroke="none"),
           path("M420,265 L360,205 M540,265 L600,205", "ink bad", k="cone", dr=True),
           g(text(720, 300, "90° cone", "lbl bad"), text(720, 326, "flare outside it: ignored", "sm mut"), k="coneT", h=True),
           g(line(360, 110, 360, 205, "thin dash"), line(600, 110, 600, 205, "thin dash"), dim(360, 110, 600, 110, "counted head: 1 m = 0.2 × 5 m"), k="hd", h=True)]
    span = [rect(60, 300, 840, 30, "conc")]
    for cx in (180, 780):
        span += [rect(cx - 125, 330, 250, 10, "conc2"), path(f"M{cx - 25},365 L{cx - 50},340 L{cx + 50},340 L{cx + 25},365 Z", "conc2"),
                 rect(cx - 25, 365, 50, 135, "col"), line(cx, 190, cx, 520, "thin dash")]
    span += [arrow(180, 230, 780, 230, "ink", both=True), text(480, 218, "6 m centre to centre", "sm"),
             line(230, 262, 230, 340, "thin"), line(730, 262, 730, 340, "thin"),
             arrow(230, 270, 730, 270, "ink good", both=True), text(480, 260, "clear span, face to face of the heads: 5 m", "sm good")]
    svg = det + [g(*span, k="span", h=True)]
    add("ex-head", "1d) Column head size", svg, [
        ("A column head widens the column's grip on the slab.",
         [["in", "slab"], ["in", "drop"], ["in", "col"], ["grow", "head", .3, .7]]),
        ("But only the part inside a 90-degree cone counts; any flare wider than that is ignored.",
         [["draw", "cone", .05, .45], ["in", "coneT", .3, .55], ["in", "waste", .5, .8]]),
        ("Here the head is 1 metre square, a fifth of the shorter span.", [["in", "hd", .1, .5]]),
        ("A wide head also shortens the clear span, from 6 metres centre to centre to 5 metres face to face, and the moments shrink with it.",
         [*[["out", k, 0, .25] for k in ("slab", "drop", "col", "head", "waste", "cone", "coneT", "hd")], ["in", "span", .25, .6]]),
    ])


def t_loads():
    K = 24  # px per kN/m²
    base = 470
    bars = g(
        rect(560, base - 5 * K, 120, 5 * K, "conc", k="sw", h=True, gr="gry", data_o=f"620,{base}"),
        rect(560, base - 6 * K, 120, K, "conc2", k="ff", h=True, gr="gry", data_o=f"620,{base - 5 * K}"),
        rect(560, base - 6.26 * K, 120, .26 * K, "beam", k="dp", h=True, gr="gry", data_o=f"620,{base - 6 * K}"),
        rect(560, base - 10.26 * K, 120, 4 * K, "mom", k="lv", h=True, gr="gry", data_o=f"620,{base - 6.26 * K}"),
        k="stack", data_o=f"620,{base}")
    svg = [g(rect(80, 200, 300, 12, "conc2"), rect(80, 212, 300, 60, "conc"), rect(220, 272, 160, 14, "conc"),
             text(230, 330, "a slice of the floor", "sm mut"), k="slice", h=True),
           udl(95, 365, 196, 8, 46, k="ll", h=True),
           line(530, base, 820, base, "ink"), bars,
           text(700, base - 2.5 * K + 6, "slab 5", "sm", k="swT", h=True, anchor="start"),
           text(700, base - 5.5 * K + 6, "finish 1", "sm", k="ffT", h=True, anchor="start"),
           text(700, base - 6.6 * K + 2, "drops ≈ 0.26", "sm", k="dpT", h=True, anchor="start"),
           text(700, base - 8.3 * K + 6, "live 4", "sm blue", k="lvT", h=True, anchor="start"),
           text(540, base - 3 * K, "dead ≈ 6.3", "lbl", k="dl", h=True, anchor="end"),
           text(620, 46, "× 1.5 for safety", "lbl", k="fac", h=True),
           text(620, 80, "", "hd good", k="tot")]
    add("ex-loads", "2) Loads", svg, [
        ("Next: what each square metre of the slab has to carry.", [["in", "slice", 0, .5]]),
        ("Its own weight first: 200 millimetres of concrete weighs about 5 kilonewtons on every square metre, and the floor finish and the drops add a little more.",
         [["grow", "sw", .05, .3], ["in", "swT", .1, .3], ["grow", "ff", .5, .65], ["in", "ffT", .5, .65], ["grow", "dp", .75, .9], ["in", "dpT", .75, .9]]),
        ("That's the dead load, about 6; people and furniture add 4 more.", [["in", "dl", 0, .3], ["in", "ll", .4, .7], ["grow", "lv", .45, .8], ["in", "lvT", .5, .8]]),
        ("Times 1.5 for safety: the slab is designed for about 15 kilonewtons on every square metre.",
         [["in", "fac", 0, .25], *[["op", k, 0, 0, .2] for k in ("swT", "ffT", "dpT", "lvT", "dl")],
          ["scale", "stack", 1, 1.5, .2, .6], ["count", "tot", 10.26, 15.39, .2, .6, 1, "≈ # kN/m²"]]),
    ])


def t_stiff():
    flat = "M60,200 Q270,200 480,200 Q690,200 900,200 L900,236 Q690,236 480,236 Q270,236 60,236 Z"
    bent = "M60,200 Q270,262 480,204 Q690,188 900,200 L900,236 Q690,224 480,240 Q270,298 60,236 Z"
    bent2 = "M60,200 Q270,282 480,212 Q690,180 900,200 L900,236 Q690,216 480,248 Q270,318 60,236 Z"
    up, lo = "M455,60 L505,60 L505,200 L455,200 Z", "M455,236 L505,236 L505,480 L455,480 Z"
    upt, lot = "M472,60 L488,60 L488,200 L472,200 Z", "M472,236 L488,236 L488,480 L472,480 Z"
    svg = [g(rect(70, 236, 20, 244, "col"), rect(870, 236, 20, 244, "col"), path(up, "col", k="cu"), path(lo, "col", k="clo"),
             path(flat, "conc", k="slab"), k="el", h=True),
           udl(90, 450, 196, 9, 46, k="ll", h=True),
           curved("M430,170 A60,60 0 0 1 528,168", "bad ink", k="rot", h=True),
           text(480, 520, "slender column: the joint turns more", "lbl bad", k="slT", h=True),
           g(text(480, 150, "αc  =  stiffness of columns above + below", "hd"), line(240, 172, 720, 172, "ink"),
             text(480, 206, "stiffness of the slab", "hd"), k="frac", h=True),
           g(rect(290, 300, 100, 100, "col"), text(340, 430, "column 500", "sm"), rect(570, 360, 40, 40, "conc"), text(590, 430, "slab 200", "sm"),
             text(480, 470, "stiffness ∝ size³ / length", "lbl"), k="cube", h=True),
           chip(250, 485, 200, "αc ≈ 3.1 (long way)", k="a1", h=True, tcls="sm good"),
           chip(510, 485, 200, "αc ≈ 2.2 (short way)", k="a2", h=True, tcls="sm good")]
    add("ex-stiffness", "3) Stiffness and αc (IS 456 cl. 31.4.6)", svg, [
        ("When live load sits on one panel and not the next, the slab tries to rotate at the column between them.",
         [["in", "el"], ["in", "ll", .15, .4], ["morph", "slab", bent, .35, .75], ["in", "rot", .6, .85]]),
        ("Stiff columns hold that joint still; slender ones let it turn, and the mid-span moments grow.",
         [["morph", "cu", upt, .3, .6], ["morph", "clo", lot, .3, .6], ["morph", "slab", bent2, .3, .6], ["scale", "rot", 1.3, 1.3, .3, .6],
          ["in", "slT", .4, .7]]),
        ("αc measures this: the stiffness of the columns above and below, divided by the stiffness of the slab.",
         [["out", "slT", 0, .2], ["morph", "cu", up, 0, .3], ["morph", "clo", lo, 0, .3], ["morph", "slab", bent, 0, .3], ["scale", "rot", 1, 1, 0, .3],
          ["op", "el", .15, .3, .5], ["op", "ll", .15, .3, .5], ["op", "rot", 0, .3, .5], ["in", "frac", .4, .7]]),
        ("Stiffness grows with size cubed, so the 500 millimetre columns are far stiffer than the 200 millimetre slab: αc comes out about 3 one way and 2 the other.",
         [["op", "el", 0, 0, .2], ["op", "ll", 0, 0, .2], ["move", "frac", 0, -60, 0, .3], ["in", "cube", .2, .5], ["in", "a1", .6, .8], ["in", "a2", .7, .9]]),
    ])


def t_pattern():
    U = 50
    def ax(y, label):
        return g(line(200, y, 820, y, "ink"), text(190, y + 6, label, "sm", anchor="end"))
    svg = [g(rect(200, 90, 6.26 * U, 30, "conc"), text(190, 112, "dead 6.26", "sm", anchor="end"),
             rect(200, 135, 4 * U, 30, "mom"), text(190, 157, "live 4", "sm blue", anchor="end"), k="bars", h=True),
           g(ax(290, "LL / DL"), *[text(200 + v * 500, 318, str(v), "sm mut") for v in (0, .5, 1)], k="ax1", h=True),
           g(line(450, 255, 450, 300, "ink bad", stroke_width=4), text(450, 245, "check above 0.5", "sm bad"), k="thr", h=True),
           g(circ(200, 290, 10, "loadf"), k="val", h=True),
           text(520, 345, "", "lbl blue", k="valT"),
           g(ax(440, "αc"), *[text(200 + v * 150, 468, str(v), "sm mut") for v in range(5)], k="ax2", h=True),
           g(rect(200 + .78 * 150, 425, (4 - .78) * 150, 30, "band"), k="okz", h=True),
           g(line(317, 405, 317, 450, "ink bad", stroke_width=4), text(317, 395, "αc,min < 1 (Table 17)", "sm bad"), k="amin", h=True),
           g(circ(200 + 2.17 * 150, 440, 11, "goodf"), circ(200 + 3.13 * 150, 440, 11, "goodf"),
             text(200 + 2.65 * 150, 505, "our columns: 2.2 and 3.1", "lbl good"), k="ours", h=True),
           chip(640, 175, 260, "otherwise: positive M × βs", k="bs", h=True, tcls="sm mut")]
    add("ex-pattern", "4) Pattern loading check", svg, [
        ("A checkerboard of live load only matters when the live load is big next to the dead load; IS 456 checks it once live load is more than half the dead load.",
         [["in", "bars", 0, .3], ["in", "ax1", .4, .6], ["in", "thr", .6, .85]]),
        ("Here the live load is about two-thirds of the dead load, so we check.",
         [["in", "val", 0, .1], ["move", "val", .638 * 500, 0, .1, .6], ["count", "valT", 0, .64, .1, .6, 2, "LL / DL ≈ #"]]),
        ("Table 17 gives the least column stiffness needed, αc minimum; here it's below 1.", [["in", "ax2", 0, .3], ["in", "amin", .35, .7]]),
        ("Our columns give about 2 and 3, well above it, so no correction is needed.", [["in", "okz", 0, .4], ["in", "ours", .3, .7]]),
        ("Had the columns been too slender, the positive moments would be raised by a factor called βs.", [["in", "bs", .2, .6]]),
    ])


def t_m0():
    svg = [g(rect(60, 40, 180, 150, "paper"), *[rect(x - 7, y - 7, 14, 14, "col") for x in (60, 240) for y in (40, 190)],
             text(150, 215, "plan", "sm mut"), k="mini", h=True),
           rect(60, 40, 180, 150, "band", k="strip", h=True),
           g(rect(160, 300, 640, 30, "conc"), path("M160,330 L190,370 L200,370 L220,330 Z", "conc2"), rect(175, 370, 30, 120, "col"),
             path("M800,330 L770,370 L760,370 L740,330 Z", "conc2"), rect(755, 370, 30, 120, "col"), k="beam", h=True),
           udl(170, 790, 296, 14, 36, k="udl", h=True),
           path("M220,345 Q480,505 740,345", "mom", k="par", h=True, dr=True),
           line(220, 345, 740, 345, "thin", k="par", h=True),
           text(700, 100, "M0 = W · Lₙ / 8", "big", k="f", h=True),
           dim(220, 250, 740, 250, "Lₙ: clear span, face to face, ≥ 0.65 L", k="ln", h=True),
           text(700, 150, "long span: M0 ≈ 240 kN·m", "lbl blue", k="v1", h=True),
           text(700, 182, "short span: M0 ≈ 185 kN·m", "lbl blue", k="v2", h=True),
           arrow(480, 349, 480, 422, "ink bad", k="m0a", h=True, both=True),
           text(480, 465, "M0 = support moment + mid-span moment", "lbl bad", k="m0a", h=True)]
    add("ex-m0", "5) Total design moment M0 (cl. 31.4.2)", svg, [
        ("Now the total moment in one span.", [["in", "mini", 0, .5]]),
        ("Treat the whole width of the panel as one wide beam, spanning from one column head to the next.",
         [["in", "strip", 0, .3], ["pulse", "strip", .3, .55], ["in", "beam", .45, .75], ["in", "udl", .6, .9]]),
        ("A simple beam's moment is load times span over 8; M0 is the same idea: the total load on that strip, times the clear span, over 8.",
         [["draw", "par", .1, .5], ["in", "f", .5, .8]]),
        ("The clear span is measured face to face of the column heads, but never less than 65% of the centre-to-centre span.", [["in", "ln", .1, .5]]),
        ("Here that's about 240 kilonewton metres along the long span, and 185 along the short.", [["in", "v1", .1, .4], ["in", "v2", .5, .8]]),
        ("M0 is the support moment and the mid-span moment added together; the next step shares it out.", [["in", "m0a", .1, .5]]),
    ])


def t_steel():
    cs = 1.25 * S
    bars = []
    for y0 in (PY, PY + PH):  # column strips: top bars around each column, dense
        for i in range(-4, 5):
            y = y0 + i * 9
            if PY - 5 <= y <= PY + PH + 5:
                bars += [line(PX - 30, y, PX + 140, y, "steel", stroke_width=2.5), line(PX + PW - 140, y, PX + PW + 30, y, "steel", stroke_width=2.5)]
    for i in range(1, 7):
        y = PY + cs + i * 25
        bars.append(line(PX + 10, y, PX + PW - 10, y, "steel dash", stroke_width=2))
    def par(t0, t1, n=24):  # the simple-span parabola, y = 180 + 480 t (1 − t), between t0 and t1
        return " L".join(f"{120 + 720 * t:.1f},{180 + 480 * t * (1 - t):.1f}" for t in [t0 + (t1 - t0) * i / n for i in range(n + 1)])
    tc = (1 - 0.35 ** .5) / 2  # where the curve crosses the shifted base (0.65 of the depth)
    svg = [g(line(100, 180, 860, 180, "thin"), path("M120,180 Q480,420 840,180", "mom"), k="dia", h=True),
           g(path(f"M{par(0, tc)} L120,258 Z", "momn"), path(f"M{par(1 - tc, 1)} L840,258 Z", "momn"), k="neg", h=True),
           path(f"M{par(tc, 1 - tc)} Z", "mom", k="pos", h=True),
           path("M120,180 Q480,420 840,180", "load", k="curve", h=True),
           line(100, 180, 860, 180, "ink", k="base", h=True, stroke_width=3),
           text(130, 160, "−0.65 M0 at each support", "lbl bad", k="nl", h=True, anchor="start"),
           text(480, 330, "+0.35 M0 mid-span", "lbl blue", k="pl", h=True),
           g(text(320, 360, "negative (supports)", "sm"), rect(170, 375, 225, 40, "band"), rect(395, 375, 75, 40, "band2"),
             text(282, 401, "column strip 75%", "sm"), text(432, 401, "25%", "sm"), k="nb", h=True),
           g(text(680, 360, "positive (mid-span)", "sm"), rect(530, 375, 180, 40, "band"), rect(710, 375, 120, 40, "band2"),
             text(620, 401, "column strip 60%", "sm"), text(770, 401, "40%", "sm"), k="pb", h=True),
           chip(220, 450, 520, "each piece: steel as for a slab strip, at least 0.12%", k="min", h=True),
           g(*plan(k="pp", h=False, nb=False), rect(PX, PY, PW, cs, "band"), rect(PX, PY + PH - cs, PW, cs, "band"),
             rect(PX, PY + cs, PW, PH - 2 * cs, "band2"), *bars, cols(k="pc", h=False),
             text(480, PY + PH + 45, "top bars crowd over the columns · middle strip bars spread out", "sm"), k="bars", h=True)]
    add("ex-steel", "6) Steel in column and middle strips", svg, [
        ("M0 gets shared out twice.", [["in", "dia", 0, .4], ["in", "base", 0, .4]]),
        ("First along the span: in an interior span, 65% is negative moment at the supports and 35% positive at mid-span.",
         [["in", "curve", 0, .05], ["out", "dia", .05, .3], ["move", "base", 0, 78, .1, .5], ["in", "neg", .45, .65], ["in", "nl", .45, .7],
          ["in", "pos", .6, .8], ["in", "pl", .6, .85]]),
        ("Then across the panel: the stiffer column strip takes 75% of the negative and 60% of the positive; the middle strip takes the rest.",
         [["in", "nb", .05, .45], ["in", "pb", .5, .85]]),
        ("Each of the four pieces is designed like an ordinary slab strip, but never with less than the minimum steel, 0.12% of the section.",
         [["in", "min", .2, .6]]),
        ("So the bars crowd together on top over the columns, and spread out in the middle strip.",
         [*[["out", k, 0, .25] for k in ("curve", "neg", "pos", "base", "nl", "pl", "nb", "pb", "min")], ["in", "bars", .25, .6]]),
    ])


def t_transfer():
    slab = "M60,200 L900,200 L900,236 L60,236 Z"
    svg = [g(rect(70, 236, 20, 244, "col"), rect(870, 236, 20, 244, "col"), rect(455, 60, 50, 140, "col"), rect(455, 236, 50, 244, "col"),
             path(slab, "conc"), k="el", h=True),
           udl(90, 445, 196, 9, 60, k="lL", h=True), udl(515, 870, 196, 9, 26, k="lR", h=True),
           text(270, 120, "dead + half the live", "sm blue", k="lL", h=True), text(690, 150, "dead only", "sm blue", k="lR", h=True),
           curved("M420,262 A70,70 0 0 0 452,300", "bad ink", k="mL", h=True, stroke_width=6),
           curved("M540,262 A50,50 0 0 1 510,290", "bad ink", k="mR", h=True, stroke_width=3),
           curved("M520,90 A40,40 0 1 1 520,170", "bad ink", k="net", h=True, stroke_width=5),
           text(560, 80, "the difference goes into the column", "sm bad", k="net", h=True, anchor="start"),
           text(480, 520, "stiffer columns (bigger αc) take more", "lbl", k="ac", h=True),
           g(rect(410, 120, 140, 140, "col"), path("M380,90 L580,90 L580,290 L380,290 Z", "thin dash"),
             text(480, 320, "critical section around the column", "sm mut"), k="pv", h=True),
           g(curved("M360,150 A130,130 0 0 1 600,150", "load", stroke_width=4), text(480, 60, "by bending", "lbl blue"), k="bend", h=True),
           g(arrow(362, 150, 362, 250, "ink bad"), arrow(598, 150, 598, 250, "ink bad"), text(620, 205, "by shear", "lbl bad", anchor="start"), k="shr", h=True),
           g(rect(220, 380, 312, 44, "mom"), rect(532, 380, 208, 44, "momn"), text(376, 408, "60% by bending", "sm"),
             text(636, 408, "40% by shear", "sm"), k="split", h=True, gr="grx", data_o="220,402")]
    add("ex-transfer", "7–8) Moment transferred to the columns", svg, [
        ("If one span carries live load and its neighbour doesn't, the moments on the two sides of a column don't balance.",
         [["in", "el"], ["in", "lL", .1, .35], ["in", "lR", .2, .45], ["in", "mL", .5, .7], ["in", "mR", .6, .8]]),
        ("The column has to take the difference. IS 456 works it out with dead load plus half the live load on one side, and dead load alone on the other.",
         [["in", "net", .05, .35], ["pulse", "lL", .55, .8]]),
        ("Stiffer columns attract more of it; that's where αc comes in.", [["in", "ac", .1, .5]]),
        ("That moment passes into the column two ways: partly by bending of the slab around the column, partly as extra shear.",
         [*[["out", k, 0, .25] for k in ("el", "lL", "lR", "mL", "mR", "net", "ac")], ["in", "pv", .2, .45], ["in", "bend", .45, .65], ["in", "shr", .7, .9]]),
        ("How much goes each way depends on the shape of the critical section; for a square one, 60% goes by bending and 40% by shear.",
         [["grow", "split", .3, .7]]),
    ])


def t_couple():
    bars = g(*[line(100, y, 860, y, "steel", stroke_width=3, dr=True) for y in range(192, 360, 16)], k="bars", cls="dr")
    svg = [rect(80, 60, 800, 420, "paper", k="pl", h=True),
           rect(80, 182.5, 800, 175, "band", k="band", h=True, gr="gry", data_o="480,270"),
           bars,
           rect(430, 220, 100, 100, "col", k="hd", h=True),
           curved("M560,190 A95,95 0 1 1 400,190", "load", k="mt", h=True, stroke_width=5),
           text(480, 100, "60% of the column moment, by bending", "lbl blue", k="mt", h=True),
           g(dim(860, 182.5, 860, 220, "1.5 D", side=-1, off=10), dim(860, 320, 860, 357.5, "1.5 D", side=-1, off=10), k="dd", h=True),
           text(480, 400, "band = head 1000 + 2 × 1.5 × 250 = 1750 mm", "lbl", k="w", h=True),
           g(text(480, 445, "needs far less than the column strip steel already there", "lbl good"), k="res", h=True),
           tick_mark(140, 440, k="ok", h=True)]
    add("ex-couple", "9) Steel for the flexural couple", svg, [
        ("The 60% that passes by bending has to be carried by steel close to the column.", [["in", "pl"], ["in", "hd"], ["in", "mt", .3, .7]]),
        ("IS 456 counts only a band: the column head width plus one and a half slab depths on each side.",
         [["op", "mt", .25, 0, .2], ["in", "band", 0, .2], ["scale", "band", 1, .571, 0, .2], ["scale", "band", 1, 1, .35, .7], ["in", "dd", .55, .85]]),
        ("Here that band is 1.75 metres wide, and the moment it must carry is checked against the steel already there.",
         [["in", "w", .05, .35], ["draw", "bars", .4, .85]]),
        ("It needs far less than the column strip already provides, so no extra bars are needed.", [["in", "res", .1, .5], ["in", "ok", .5, .75]]),
    ])


def t_punch():
    sec = g(rect(80, 120, 800, 44, "conc"), rect(360, 164, 240, 20, "conc2"), rect(450, 184, 60, 160, "col"), k="sec", h=True)
    svg = [sec, udl(100, 860, 116, 17, 40, k="udl", h=True),
           path("M450,184 L386,120 M510,184 L574,120", "crack", k="cr", dr=True),
           text(480, 400, "sudden: no warning", "lbl bad", k="warn", h=True),
           path("M60,40 H540 V500 H60 Z M200,170 V370 H400 V170 Z", "band", k="area", h=True, fill_rule="evenodd"),
           rect(125, 95, 350, 350, "conc2", k="drop", h=True),
           rect(230, 200, 140, 140, "col", k="head", h=True),
           path("M200,170 H400 V370 H200 Z", "ink bad dash", k="crit", dr=True),
           text(300, 160, "d/2 from the head", "sm bad", k="critT", h=True),
           path("M105,75 H495 V465 H105 Z", "ink bad dash", k="crit2", dr=True),
           text(300, 66, "d/2 from the drop edge", "sm bad", k="crit2T", h=True),
           text(300, 520, "force = panel load − load inside", "lbl", k="areaT", h=True),
           text(760, 70, "stress = force ÷ (perimeter × d)", "lbl", k="f", h=True),
           g(line(620, 460, 900, 460, "ink"), rect(650, 460 - .482 * 300, 80, .482 * 300, "mom"), rect(790, 460 - 1.118 * 300, 80, 1.118 * 300, "band"),
             text(690, 300, "0.48", "lbl blue"), text(830, 115, "1.12", "lbl"), text(690, 490, "we have", "sm"), text(830, 490, "concrete takes", "sm"),
             text(830, 510, "0.25 √fck", "sm mut"), k="gauge", h=True),
           tick_mark(690, 250, k="ok", h=True)]
    add("ex-punch", "10) Punching shear check", svg, [
        ("The worst failure in a flat slab is the column punching through, along a cone of cracks, and it comes with no warning.",
         [["in", "sec"], ["in", "udl", .1, .3], ["draw", "cr", .35, .6], ["shake", "sec", .55, .85], ["in", "warn", .6, .85]]),
        ("So shear is checked on a critical section, half the effective depth out from the face of the column head.",
         [["out", "sec", 0, .2], ["out", "udl", 0, .2], ["out", "cr", 0, .2], ["out", "warn", 0, .2],
          ["in", "drop", .15, .35], ["in", "head", .2, .4], ["draw", "crit", .4, .8], ["in", "critT", .6, .85]]),
        ("The force pushing through is the whole panel's load, minus the small part inside that line.", [["in", "area", .05, .4], ["in", "areaT", .35, .7]]),
        ("Spread over the perimeter times the depth, it gives the shear stress; the unbalanced moment adds a little more.",
         [["in", "f", .05, .4], ["pulse", "crit", .4, .7]]),
        ("Concrete alone can take a quarter of root fck, about 1.1 newtons per square millimetre; we have about 0.48, so no shear steel is needed.",
         [["in", "gauge", .05, .5], ["in", "ok", .7, .9]]),
        ("Then the same check once more, half the depth out from the edge of the drop.", [["draw", "crit2", .1, .55], ["in", "crit2T", .4, .7]]),
    ])


def t_details():
    svg = [g(rect(60, 200, 840, 40, "conc"), rect(100, 240, 120, 12, "conc2"), rect(740, 240, 120, 12, "conc2"),
             rect(145, 252, 30, 70, "col"), rect(785, 252, 30, 70, "col"), k="sec", h=True),
           path("M60,211 H360 M600,211 H900", "steel", k="top", dr=True),
           path("M110,231 H850", "steel", k="bot", dr=True, stroke_width=3),
           text(210, 180, "top bars over columns (hogging)", "sm st", k="lt", h=True),
           dim(160, 150, 360, 150, "≈ ⅓ of the clear span", k="dt", h=True),
           text(480, 280, "bottom bars mid-span (sagging); about half run into the supports", "sm st", k="lb", h=True),
           g(rect(260, 350, 640, 60, "band"), rect(260, 410, 640, 80, "band2"),
             *[line(270, y, 890, y, "steel", stroke_width=2) for y in range(356, 408, 9)],
             *[line(270, y, 890, y, "steel", stroke_width=2) for y in range(420, 488, 22)],
             text(248, 386, "column strip: closer", "sm", anchor="end"), text(248, 455, "middle strip: wider", "sm", anchor="end"), k="pl", h=True),
           text(480, 520, "spacing never more than 2 × slab thickness", "lbl", k="sp", h=True),
           chip(690, 60, 240, "IS 456 Fig. 16: bar lengths", k="fig", h=True, tcls="sm blue")]
    add("ex-details", "Reinforcement details", svg, [
        ("Last, the drawing: where each bar starts and stops.", [["in", "sec", 0, .4]]),
        ("Top bars sit over the columns, where the slab hogs, and reach about a third of the clear span into it.",
         [["draw", "top", .1, .5], ["in", "lt", .3, .6], ["in", "dt", .6, .9]]),
        ("Bottom bars run through the middle, where it sags; about half of them carry on into the supports.",
         [["draw", "bot", .1, .6], ["in", "lb", .4, .8]]),
        ("The column strip gets closer bars than the middle strip, because it took most of the moment, and no bars are ever more than twice the slab thickness apart.",
         [["in", "pl", .05, .4], ["in", "sp", .6, .9]]),
        ("Figure 16 of IS 456 gives the exact bar lengths; keep that sheet at hand for this step.", [["in", "fig", .1, .5], ["pulse", "fig", .5, .9]]),
    ])


for f in (t_travel, t_define, t_pros, t_types, t_methods, t_limits, t_steps, t_given, t_thick, t_strips, t_drop, t_head,
          t_loads, t_stiff, t_pattern, t_m0, t_steel, t_transfer, t_couple, t_punch, t_details):
    f()
