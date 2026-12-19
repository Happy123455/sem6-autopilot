"""PPV Unit 4 · Construction economics: one explainer per syllabus topic (no e-note on UMS yet).
Same story as the owner's Unit 4 videos: the leaking roof (coating ₹28,000 / 4 yr vs membrane ₹65,000 / 15 yr),
the contractor's mixer (buy ₹3 lakh vs hire ₹80,000 a year, 5 years, tax 30%), the canal crossing
(culvert B/C 1.8, bridge 1.2, extra 0.8). Interest 8%, inflation 6% (numbers checked in drafts/PPV_Unit4_shorts_script.md).
House rules (CLAUDE.md): intent before numbers, the obvious try first, one idea per sentence, no sums read aloud."""
from kit import arrow, card, chip, circ, g, line, path, rect, text, tick_mark, topic

SUBJECT, UNIT = "ppv", 4
BYTOPIC = {"p4.decide": "p4-decide", "p4.tvm": "p4-tvm", "p4.cfd": "p4-cfd", "p4.equiv": "p4-equiv",
           "p4.tax": "p4-tax", "p4.inflation": "p4-inflation", "p4.public": "p4-public", "p4.bc": "p4-bc"}
TOPICS = []

NOTE, NOTE_S = "#d8ebcf", "#3f7a3a"          # money you hold
BILL, BILL_S = "#f6d5d2", "#c0392b"          # money you pay
BLUE, BLUE_S = "#d6e4f5", "#1f5fbf"


def add(key, title, svg, beats):
    TOPICS.append(topic(key, title, svg, beats))


def block(x, top, w, h, k=None, hid=True, kind="bill", origin="top", gr=None):
    """A bar of money: x is its left edge, top its top; it scales from its top (hanging) or bottom (standing)."""
    f, s = {"bill": (BILL, BILL_S), "note": (NOTE, NOTE_S), "blue": (BLUE, BLUE_S)}[kind]
    o = f"{x},{top}" if origin == "top" else f"{x + w / 2},{top + h}"
    return rect(x, top, w, h, "thin", k=k, h=hid, gr=gr, fill=f, stroke=s, stroke_width=2, data_o=o)


def stack(x, bottom, h, w=70, k=None, hid=True, kind="note", gr=None):
    """A bundle of notes standing on `bottom`, with bundle lines."""
    f, s = {"bill": (BILL, BILL_S), "note": (NOTE, NOTE_S), "blue": (BLUE, BLUE_S)}[kind]
    parts = [rect(x, bottom - h, w, h, "thin", fill=f, stroke=s, stroke_width=2)]
    yy = bottom - 9
    while yy > bottom - h + 4:
        parts.append(line(x + 4, yy, x + w - 4, yy, "thin", stroke=s, stroke_width=1, opacity=.45))
        yy -= 9
    return g(*parts, k=k, h=hid, gr=gr, data_o=f"{x + w / 2},{bottom}")


def tline(x0, y, step, years, k, labels=1, above=True, h=True, end=20, lift=14):
    parts = [line(x0 - 12, y, x0 + step * years + end, y, "ink", stroke_width=3)]
    for yr in range(years + 1):
        x = x0 + yr * step
        parts.append(line(x, y - 6, x, y + 6, "ink", stroke_width=2))
        if yr % labels == 0:
            parts.append(text(x, y - lift if above else y + 24, str(yr), "sm mut"))
    return g(*parts, k=k, h=h)


def down(x, y, length, k=None, h=True):
    return arrow(x, y, x, y + length, "bad ink", k=k, h=h, stroke_width=4)


def up(x, y, length, k=None, h=True):
    return arrow(x, y, x, y - length, "good ink", k=k, h=h, stroke_width=4)


def mixer(cx, cy, k=None, h=False):
    return g(line(cx - 32, cy + 30, cx + 32, cy + 30, "ink"), line(cx - 6, cy + 14, cx - 22, cy + 30, "ink"),
             line(cx + 6, cy + 14, cx + 22, cy + 30, "ink"),
             path(f"M{cx - 24},{cy - 10} Q{cx - 26},{cy + 18} {cx},{cy + 18} Q{cx + 26},{cy + 18} {cx + 24},{cy - 10} L{cx + 14},{cy - 26} L{cx - 14},{cy - 26} Z", "conc2"),
             circ(cx - 32, cy + 34, 7, "col"), circ(cx + 32, cy + 34, 7, "col"), k=k, h=h)


# ------------------------------------------------------------------ 1. economic decision making
def t_decide():
    drops = g(*[path("M300,246 q-7,12 0,17 q7,-5 0,-17 Z", f"loadf drip d{i}") for i in range(3)], k="drip", h=True)
    house = g(line(40, 440, 360, 440, "ink"), rect(80, 240, 240, 200, "paper"), rect(70, 224, 260, 18, "conc"),
              rect(110, 330, 50, 110, "beam"), rect(190, 290, 70, 50, "paper"), line(225, 290, 225, 340, "thin"),
              text(200, 480, "a flat roof that leaks", "sm mut"), k="house", h=True)
    coat = rect(70, 218, 260, 6, "thin", k="coat", h=True, gr="grx", fill="#5d6d7a", stroke="none", data_o="70,221")
    bucket = path("M282,412 L318,412 L312,440 L288,440 Z", "conc2", k="bucket", h=True)

    def opt(x, k, name, sub):
        return g(rect(x, 60, 170, 76, "card", rx=12), text(x + 14, 92, name, "lbl", anchor="start"),
                 text(x + 14, 120, sub, "sm", anchor="start"), k=k, h=True)

    def strip(x, k, years, h_, kind="bill"):
        parts = [line(x + 8, 210, x + 162, 210, "thin")]
        for yr in years:
            parts.append(block(x + 8 + yr * 9.4, 210, 8, h_, hid=False, kind=kind))
        parts.append(text(x + 85, 290, "the next 15 years", "sm mut"))
        return g(*parts, k=k, h=True)

    steps = ["List every option, even doing nothing", "Count every rupee over the whole life",
             "Bring it all to the same footing, compare", "Then weigh what money can't measure"]
    rows = [g(circ(420, 340 + i * 46, 15, "chip"), text(420, 346 + i * 46, str(i + 1), "sm"),
              text(446, 346 + i * 46, s, "sm", anchor="start"), k=f"s{i}", h=True) for i, s in enumerate(steps)]
    svg = [house, coat, drops, bucket,
           opt(400, "oa", "Cheap coating", "₹28,000 · ~4 years"), opt(585, "ob", "Membrane", "₹65,000 · 15 years"),
           opt(770, "oc", "Do nothing", "buckets, damp walls"),
           tick_mark(416, 157, k="tag", h=True, s=.7), text(502, 162, "cheapest price tag", "sm good", k="tag", h=True),
           strip(400, "sa", (0, 4, 8, 12), 22), strip(585, "sb", (0,), 51),
           g(line(778, 210, 932, 210, "thin"), *[block(778 + yr * 9.4, 210, 8, 5, hid=False) for yr in range(16)], text(855, 290, "the next 15 years", "sm mut"), k="sc", h=True),
           *rows]
    add("p4-decide", "Economic decision making", svg, [
        ("Economic decision making means choosing between options by everything they cost and save over their whole life, not by the price on the first day.",
         [["in", "house", 0, .3], ["grow", "coat", .3, .5], ["in", "drip", .5, .7]]),
        ("Take a leaking flat roof. A cheap coating costs 28,000 rupees and lasts about four years; a proper membrane costs 65,000 and lasts fifteen.",
         [["in", "oa", .1, .35], ["in", "ob", .55, .8]]),
        ("Judged by the price tag, the coating wins. But it has to be redone every four years, and those bills keep coming.",
         [["in", "tag", 0, .25], ["in", "sa", .4, .7], ["in", "sb", .6, .85], ["op", "tag", .35, .75, .95]]),
        ("So decide in steps. First, list every real option, even doing nothing: buckets under the leak, and damp walls.",
         [["in", "s0", 0, .25], ["in", "oc", .4, .6], ["in", "bucket", .5, .7], ["in", "sc", .6, .85]]),
        ("Second, count every rupee each option costs or saves over its whole life, not just on day one.",
         [["in", "s1", 0, .25], ["pulse", "sa", .35, .7], ["pulse", "sb", .45, .8], ["pulse", "sc", .55, .9]]),
        ("Third, bring all that money to the same footing and compare. Last, weigh what money can't measure, like safety and comfort.",
         [["in", "s2", 0, .25], ["in", "s3", .55, .8]]),
    ])


# ------------------------------------------------------------------ 2. time value of money
def t_tvm():
    bank = g(rect(430, 190, 180, 110, "paper"), path("M420,190 L520,140 L620,190 Z", "conc"),
             *[rect(448 + i * 44, 200, 12, 92, "conc2") for i in range(4)], line(400, 300, 640, 300, "ink"),
             text(520, 180, "BANK", "sm"), text(520, 326, "pays 8% a year", "sm blue"), k="bank", h=True)
    bars = [stack(100 + n * 62 - 16, 470, 100 * 1.08 ** n, w=32, k=f"b{n}", hid=True, gr="gry") for n in range(13)]
    svg = [stack(90, 300, 100, k="now"), text(125, 186, "₹1 lakh today", "sm", k="nowT", h=True),
           stack(230, 300, 100, k="later"), text(265, 186, "₹1 lakh in a year", "sm", k="laterT", h=True),
           bank, stack(690, 300, 108, k="grown"), text(725, 178, "", "lbl good", k="grownT", h=True), text(725, 326, "a year later", "sm", k="grownS", h=True),
           text(480, 400, "₹1.08 lakh next year  =  ₹1 lakh today", "hd", k="eq", h=True),
           tline(100, 470, 62, 12, "tl", labels=2, above=False), *bars,
           text(100, 358, "₹1 lakh", "sm", k="b0T", h=True), text(844, 206, "≈ ₹2.5 lakh", "sm good", k="b12T", h=True),
           text(480, 150, "each year's interest earns interest too", "lbl", k="snow", h=True),
           block(828, 370, 32, 100, k="bill", origin="bottom"),
           text(836, 356, "₹1 lakh due in year 12", "sm bad", k="billT", h=True),
           text(122, 420, "worth ≈ ₹40,000 today", "lbl bad", k="billT2", h=True, anchor="start"),
           chip(250, 40, 210, "forward: × (1 + i)ⁿ", k="f1", h=True), chip(500, 40, 210, "back to today: ÷ (1 + i)ⁿ", k="f2", h=True)]
    add("p4-tvm", "Time value of money", svg, [
        ("Time value of money: a rupee today is worth more than a rupee later, because today's rupee can earn interest in the meantime.",
         [["in", "now", 0, .3], ["in", "nowT", 0, .3], ["in", "later", .3, .6], ["in", "laterT", .3, .6]]),
        ("Would you take a lakh today, or a lakh a year from now? Take it today: in the bank at 8 percent, a year later it's 1 lakh 8 thousand.",
         [["in", "bank", 0, .3], ["move", "now", 395, 0, .45, .7], ["out", "now", .65, .75], ["out", "nowT", .45, .6],
          ["op", "later", .25, .35, .45], ["op", "laterT", .35, .35, .45], ["in", "grown", .75, .9], ["in", "grownT", .75, .85], ["in", "grownS", .75, .9], ["count", "grownT", 1, 1.08, .75, .95, 2, "₹# lakh"]]),
        ("So 1 lakh 8 thousand next year is worth exactly 1 lakh today: the same value, at two different moments.",
         [["in", "eq", .1, .4], ["pulse", "eq", .5, .9]]),
        ("Leave it longer and it snowballs, because each year's interest earns interest too. That's compounding: in twelve years the lakh has more than doubled.",
         [*[["out", k, 0, .2] for k in ("later", "laterT", "bank", "grown", "grownT", "grownS", "eq")],
          ["in", "tl", .15, .3], ["in", "snow", .2, .4], ["in", "b0T", .2, .35],
          *[["grow", f"b{n}", .25 + n * .045, .35 + n * .045] for n in range(13)], ["in", "b12T", .85, 1]]),
        ("Run it backwards to find what a future payment is worth today. That's discounting.",
         [*[["op", f"b{n}", .18, 0, .25] for n in range(13)], ["out", "b0T", 0, .2], ["out", "b12T", 0, .2], ["out", "snow", 0, .2],
          ["in", "bill", .15, .3], ["in", "billT", .15, .3], ["out", "billT", .45, .55],
          ["move", "bill", -744, 0, .45, .95], ["scale", "bill", 1, .4, .45, .95]]),
        ("So a bill of 1 lakh, twelve years away, costs only about 40,000 in today's money: far less than its price tag says.",
         [["in", "billT2", 0, .25], ["pulse", "bill", .2, .5], ["in", "f1", .5, .7], ["in", "f2", .6, .8]]),
    ])


# ------------------------------------------------------------------ 3. cash flow diagram
def t_cfd():
    X0, ST = 170, 38
    def x(yr):
        return X0 + yr * ST
    svg = [text(30, 196, "Coating", "lbl", k="n1", h=True, anchor="start"), tline(X0, 190, ST, 16, "l1", labels=2),
           text(x(0), 140, "year 0 = today", "sm blue", k="today", h=True),
           text(x(7), 140, "each mark = the end of a year", "sm blue", k="marks", h=True),
           g(down(872, 200, 70, h=False), text(872, 300, "money out", "sm bad"), k="lgo", h=True),
           g(up(912, 270, 70, h=False), text(912, 190, "money in", "sm good"), k="lgi", h=True),
           *[g(down(x(yr), 190, 55, h=False), text(x(yr), 268, "₹28,000", "sm"), k=f"c{yr}", h=True) for yr in (0, 4, 8, 12)],
           text(700, 246, "… and again", "sm bad", k="again", h=True),
           text(30, 376, "Membrane", "lbl", k="n2", h=True, anchor="start"), tline(X0, 370, ST, 16, "l2", labels=2),
           g(down(x(0), 370, 128, h=False), text(x(0) + 14, 470, "₹65,000", "sm", anchor="start"), k="m0", h=True),
           text(x(9), 420, "then nothing for fifteen years", "sm mut", k="m0T", h=True)]
    add("p4-cfd", "Cash flow diagram", svg, [
        ("A cash flow diagram is a time line of money: the years run along a line, and every payment is an arrow on it.",
         [["in", "n1", 0, .2], ["in", "l1", .1, .5], ["in", "c0", .65, .85]]),
        ("Year zero is today, and each mark is the end of a year.", [["in", "today", 0, .3], ["in", "marks", .4, .7]]),
        ("Money going out points down; money coming in, or saved, points up. The longer the arrow, the more money.",
         [["in", "lgo", 0, .3], ["in", "lgi", .3, .6]]),
        ("Say a leaking roof gets a cheap coating: a small arrow down today, and another every four years.",
         [["out", "today", 0, .2], ["out", "marks", 0, .2], *[["in", f"c{yr}", .1 + i * .18, .25 + i * .18] for i, yr in enumerate((0, 4, 8, 12)) if yr],
          ["pulse", "c0", .15, .35], ["in", "again", .85, .97]]),
        ("Or a proper membrane: one big arrow down today, then nothing for fifteen years.",
         [["in", "n2", 0, .2], ["in", "l2", 0, .3], ["in", "m0", .3, .55], ["in", "m0T", .55, .8]]),
        ("Now each option's whole life sits on one line, and you can see what a price tag hides: a string of small arrows against one big one.",
         [*[["pulse", f"c{yr}", .3 + i * .1, .5 + i * .1] for i, yr in enumerate((0, 4, 8, 12))], ["pulse", "m0", .75, .95]]),
    ])


# ------------------------------------------------------------------ 4. equivalence: present, annual, future worth
def t_equiv():
    X0, ST, YC, YM, K = 150, 36, 110, 330, 50 / 28000
    f = {4: 1 / 1.08 ** 4, 8: 1 / 1.08 ** 8, 12: 1 / 1.08 ** 12}
    cum, moves = 50.0, {}
    for n in (4, 8, 12):
        moves[n] = (-ST * n, cum)
        cum += 50 * f[n]
    cbars = [block(X0 + ST * n - 12, YC, 24, 50, k=f"c{n}") for n in (0, 4, 8, 12)]
    awc = g(*[block(X0 + ST * n - 8, YC, 16, 8450 * K, hid=False) for n in range(1, 16)], k="awc", h=True)
    awm = g(*[block(X0 + ST * n - 8, YM, 16, 7590 * K, hid=False) for n in range(1, 16)], k="awm", h=True)
    svg = [text(25, YC + 6, "Coating", "lbl", anchor="start"), tline(X0, YC, ST, 15, "l1", labels=1, h=False),
           text(25, YM + 6, "Membrane", "lbl", anchor="start"), tline(X0, YM, ST, 15, "l2", labels=1, h=False),
           g(*cbars, k="cstack", data_o=f"{X0},{YC}"), g(block(X0 - 12, YM, 24, 65000 * K, k="m0", hid=False), k="mstack", data_o=f"{X0},{YM}"),
           awc, awm,
           g(text(860, 150, "Just add them?", "lbl"), text(860, 178, "₹1,12,000 vs ₹65,000", "sm"),
             text(860, 252, "a rupee in year 12", "sm bad"), text(860, 272, "is not a rupee today", "sm bad"), k="add", h=True), tick_mark(860, 214, k="addx", h=True, ok=False),
           g(text(860, 150, "present worth", "sm mut"), text(860, 178, "≈ ₹74,800", "lbl"), text(860, 200, "four coats, 15 years", "sm mut"), k="pw1", h=True),
           g(text(860, 370, "present worth", "sm mut"), text(860, 398, "₹65,000", "lbl good"), k="pw2", h=True),
           g(text(860, 150, "annual worth", "sm mut"), text(860, 178, "≈ ₹8,450 a year", "lbl"), k="aw1", h=True),
           g(text(860, 370, "annual worth", "sm mut"), text(860, 398, "≈ ₹7,590 a year", "lbl good"), k="aw2", h=True),
           g(text(860, 150, "future worth", "sm mut"), text(860, 178, "bigger", "lbl"), k="fw1", h=True),
           g(text(860, 370, "future worth", "sm mut"), text(860, 398, "smaller: wins", "lbl good"), k="fw2", h=True),
           tick_mark(860, 440, k="win", h=True),
           chip(330, 482, 300, "same winner every way: membrane", k="same", h=True, tcls="sm good")]
    pw = [["move", f"c{n}", moves[n][0], moves[n][1], .1, .6] for n in (4, 8, 12)] + \
         [["scale", f"c{n}", 1, f[n], .1, .6] for n in (4, 8, 12)]
    add("p4-equiv", "Evaluation of alternatives by equivalence", svg, [
        ("Equivalence means moving every amount to the same moment, using interest, so that money paid at different times can be compared fairly.",
         [*[["in", f"c{n}", .2 + i * .1, .35 + i * .1] for i, n in enumerate((0, 4, 8, 12))]]),
        ("Say a roof needs a cheap coating every four years, or one long-lasting membrane. First try: just add up the bills. But that counts a rupee in year twelve like a rupee today.",
         [["pulse", "cstack", .1, .3], ["pulse", "mstack", .3, .45], ["in", "add", .5, .65], ["in", "addx", .72, .85]]),
        ("Instead, bring every bill back to today, shrinking it by the interest it could have earned. That's present worth, and for costs, the lower one wins.",
         [["out", "add", 0, .15], ["out", "addx", 0, .15], *pw, ["in", "pw1", .55, .75], ["in", "pw2", .6, .8], ["in", "win", .8, .95]]),
        ("Or spread each option into equal yearly amounts, like the instalments on a loan. That's annual worth, the fair way to compare a four-year coating with a fifteen-year membrane.",
         [["op", "cstack", .15, 0, .2], ["op", "mstack", .15, 0, .2], ["out", "pw1", 0, .15], ["out", "pw2", 0, .15], ["out", "win", 0, .1],
          ["in", "awc", .15, .4], ["in", "awm", .3, .55], ["in", "aw1", .4, .6], ["in", "aw2", .5, .7], ["in", "win", .75, .9]]),
        ("Or carry everything forward to the end of the life. That's future worth.",
         [["out", "awc", 0, .2], ["out", "awm", 0, .2], ["out", "aw1", 0, .15], ["out", "aw2", 0, .15], ["out", "win", 0, .1],
          ["op", "cstack", 1, .15, .3], ["op", "mstack", 1, .15, .3], ["move", "cstack", ST * 15, 0, .25, .7], ["move", "mstack", ST * 15, 0, .25, .7],
          ["scale", "cstack", 1.3, 1.3, .25, .7], ["scale", "mstack", 1.3, 1.3, .25, .7], ["in", "fw1", .6, .8], ["in", "fw2", .65, .85], ["in", "win", .85, 1]]),
        ("Done properly, all three pick the same winner. That's equivalence: different amounts, at different times, that are worth the same.",
         [["in", "same", .1, .35], ["pulse", "same", .5, .85]]),
    ])


# ------------------------------------------------------------------ 5. taxation
def t_tax():
    XB, XH, ST, Y, K = 80, 540, 70, 190, 50  # px per lakh on the time lines
    svg = [g(rect(40, 24, 420, 96, "card", rx=12), mixer(100, 62), text(160, 64, "Buy a mixer", "lbl", anchor="start"),
             text(160, 92, "₹3 lakh today, yours for 5 years", "sm", anchor="start"), k="cb", h=True),
           g(rect(500, 24, 420, 96, "card", rx=12), mixer(560, 62), text(620, 64, "Hire one", "lbl", anchor="start"),
             text(620, 92, "₹80,000 every year", "sm", anchor="start"), k="ch", h=True),
           tline(XB, Y, ST, 5, "lb", lift=20), tline(XH, Y, ST, 5, "lh", lift=20),
           block(XB - 13, Y, 26, 3 * K, k="bb"), *[block(XH + n * ST - 13, Y, 26, .8 * K, k=f"hb{n}") for n in range(1, 6)],
           *[block(XH + n * ST - 13, Y - .24 * K, 26, .24 * K, k=f"ht{n}", kind="note") for n in range(1, 6)],
           text(XH + 3 * ST, Y - 44, "30% back each year", "sm good", k="htT", h=True),
           g(*[rect(XB + n * ST - 13, Y, 26, 30, "thin dash") for n in range(1, 6)], text(XB + 3 * ST, Y + 52, "₹60,000 a year, on paper", "sm mut"), k="dep", h=True),
           *[block(XB + n * ST - 13, Y - .18 * K, 26, .18 * K, k=f"bt{n}", kind="note") for n in range(1, 6)],
           text(XB + 3 * ST, Y - 44, "tax back, bit by bit", "sm good", k="btT", h=True),
           text(200, 388, "in today's money", "sm mut", k="cmp", h=True, anchor="start"),
           text(190, 421, "Buy", "lbl", k="cmp", h=True, anchor="end"), text(190, 466, "Hire", "lbl", k="cmp", h=True, anchor="end"),
           rect(200, 400, 300, 30, "thin", k="pb", h=True, fill=BLUE, stroke=BLUE_S, stroke_width=2, data_o="200,415"),
           rect(200, 445, 319, 30, "thin", k="ph", h=True, fill=BLUE, stroke=BLUE_S, stroke_width=2, data_o="200,460"),
           text(540, 421, "", "lbl", k="pbT", h=True, anchor="start"), text(540, 466, "", "lbl", k="phT", h=True, anchor="start"),
           tick_mark(690, 415, k="okb", h=True), tick_mark(690, 460, k="okh", h=True),
           text(760, 421, "before tax", "sm mut", k="bt", h=True, anchor="start"), text(760, 466, "after tax", "sm mut", k="at", h=True, anchor="start")]
    add("p4-tax", "Effect of taxation", svg, [
        ("Tax can change which option wins, because each option's costs cut the tax bill by different amounts, at different times.",
         [["in", "cb", .2, .45], ["in", "ch", .4, .65]]),
        ("A contractor needs a concrete mixer for five years: buy one for 3 lakh, or hire one for 80,000 a year.",
         [["in", "lb", 0, .2], ["in", "bb", .15, .4], ["in", "lh", .4, .6], *[["in", f"hb{n}", .5 + n * .07, .6 + n * .07] for n in range(1, 6)]]),
        ("In today's money, buying is a little cheaper.",
         [["in", "cmp", 0, .2], ["in", "pb", .1, .35], ["in", "ph", .2, .45], ["in", "pbT", .1, .35], ["in", "phT", .2, .45], ["count", "pbT", 3, 3, .1, .3, 2, "₹# lakh"],
          ["count", "phT", 3.19, 3.19, .2, .4, 2, "₹# lakh"], ["in", "okb", .55, .75], ["in", "bt", .55, .75]]),
        ("But tax is paid on profit, and every cost lowers the profit. At 30 percent tax, each hire bill brings 30 percent back, the same year it's paid.",
         [*[["in", f"ht{n}", .45 + n * .08, .55 + n * .08] for n in range(1, 6)], ["in", "htT", .5, .7]]),
        ("A bought mixer can't be claimed all at once. Its price is claimed bit by bit as it wears out, 60,000 a year: that's depreciation, a cost on paper, with no cash leaving.",
         [["in", "dep", .1, .4], *[["in", f"bt{n}", .5 + n * .07, .6 + n * .07] for n in range(1, 6)], ["in", "btT", .6, .8]]),
        ("So buying waits years for its tax back, and money later is worth less. After tax, hiring comes out just ahead: always compare options after tax.",
         [["out", "okb", 0, .15], ["out", "bt", 0, .15], ["scale", "pb", .76, 1, .25, .65], ["scale", "ph", .702, 1, .25, .65],
          ["count", "pbT", 3, 2.28, .25, .65, 2, "₹# lakh"], ["count", "phT", 3.19, 2.24, .25, .65, 2, "₹# lakh"],
          ["in", "okh", .7, .85], ["in", "at", .7, .85]]),
    ])


# ------------------------------------------------------------------ 6. inflation
def t_inflation():
    def pile(cx, rows, k):
        parts, y = [], 200
        for n in rows:
            x0 = cx - n * 28 / 2
            parts += [rect(x0 + i * 28, y - 13, 26, 12, "thin", fill="#c8693f", stroke="#7a3a20", stroke_width=1.5) for i in range(n)]
            y -= 14
        return g(*parts, k=k, h=True)
    X0, ST, Y, K = 110, 55, 300, 50 / 28000
    bills = {0: 28000, 4: 28000 * 1.06 ** 4, 8: 28000 * 1.06 ** 8}
    svg = [g(rect(40, 70, 92, 46, "thin", fill=NOTE, stroke=NOTE_S, stroke_width=2), text(86, 99, "₹100", "lbl")),
           pile(205, (4, 4, 4), "p0"), pile(330, (4, 3, 2), "p5"), pile(455, (3, 2, 2), "p10"),
           text(205, 222, "year 0", "sm", k="p0", h=True), text(330, 222, "year 5", "sm", k="p5", h=True), text(455, 222, "year 10", "sm", k="p10", h=True),
           text(330, 60, "what ₹100 buys", "sm mut"),
           g(text(640, 62, "bank interest: 8%", "sm", anchor="start"), rect(640, 70, 240, 28, "thin", fill=BLUE, stroke=BLUE_S, stroke_width=2),
             text(640, 128, "prices rise: 6%", "sm", anchor="start"), rect(640, 136, 180, 28, "thin", fill=BILL, stroke=BILL_S, stroke_width=2), k="rates", h=True),
           g(rect(820, 70, 60, 28, "hot"), text(850, 192, "real gain ≈ 2%", "lbl good"), line(850, 100, 850, 174, "thin dash"), k="gap", h=True),
           tline(X0, Y, ST, 12, "tl", labels=2),
           *[g(block(X0 + n * ST - 15, Y, 30, v * K, hid=False), text(X0 + n * ST, Y + v * K + 20, ("₹28,000" if n == 0 else f"≈ ₹{round(v, -2):,.0f}".replace(",", ",")), "sm"),
               k=f"c{n}", h=True) for n, v in bills.items()],
           *[rect(X0 + n * ST - 15, Y, 30, 50, "thin dash", k=f"bud{n}", h=True, stroke="#1f5fbf", stroke_width=2) for n in (4, 8)],
           text(X0 + 6 * ST, Y + 40, "budget: first price", "sm blue", k="budT", h=True),
           chip(660, 320, 270, "1. grow it by inflation", k="g1", h=True, tcls="sm bad"),
           chip(660, 364, 270, "2. then discount at interest", k="g2", h=True, tcls="sm blue"),
           text(110, 450, "Mixer, after tax, hire charge rising 6% a year:", "sm", k="mx", h=True, anchor="start"),
           g(text(250, 482, "Buy", "sm", anchor="end"), rect(260, 468, 2.28 * 80, 22, "thin", fill=BLUE, stroke=BLUE_S, stroke_width=2), text(270 + 2.28 * 80, 484, "₹2.28 lakh", "sm", anchor="start"),
             text(250, 514, "Hire", "sm", anchor="end"), rect(260, 500, 2.65 * 80, 22, "thin", fill=BLUE, stroke=BLUE_S, stroke_width=2), text(270 + 2.65 * 80, 516, "₹2.65 lakh", "sm", anchor="start"),
             k="mxb", h=True), tick_mark(600, 479, k="mxok", h=True, s=.8), text(625, 484, "buying wins", "sm good", k="mxok", h=True, anchor="start")]
    add("p4-inflation", "Effect of inflation", svg, [
        ("Inflation means prices rise over time, so every rupee buys a little less each year.",
         [["in", "p0", .1, .3], ["in", "p5", .35, .55], ["in", "p10", .6, .8]]),
        ("So the same roof repair costs more each time it's done, and a family that budgets every repair at today's price falls short every time.",
         [["in", "tl", 0, .2], ["in", "c0", .15, .3], ["in", "c4", .3, .45], ["in", "c8", .45, .6],
          ["in", "bud4", .65, .8], ["in", "bud8", .65, .8], ["in", "budT", .7, .85]]),
        ("Inflation also eats into interest. If the bank pays 8 percent but prices rise 6, you're only about 2 percent better off: that's the real rate.",
         [["in", "rates", 0, .35], ["in", "gap", .55, .8]]),
        ("So grow every future cost by inflation first, then discount it to today. Skip the first step and every repair and running cost comes out too low.",
         [["in", "g1", 0, .25], ["pulse", "c4", .2, .45], ["pulse", "c8", .25, .5], ["in", "g2", .45, .65]]),
        ("It can even change the winner. Hiring a concrete mixer looked just cheaper than buying one, until the hire charge rose 6 percent a year: now buying wins.",
         [["in", "mx", 0, .2], ["in", "mxb", .2, .5], ["in", "mxok", .65, .85]]),
    ])


# ------------------------------------------------------------------ 7. public projects
def t_public():
    ground = path("M40,300 L270,300 L292,350 L388,350 L410,300 L620,300 L620,390 L40,390 Z", "thin", fill="#e2d5b4", stroke="#8a7650", stroke_width=2)
    water = path("M281,326 L399,326 L388,350 L292,350 Z", "thin", fill="#8dbbe6", stroke="none")
    crops = g(*[path(f"M{x},300 l-5,-14 M{x},300 l0,-18 M{x},300 l5,-14", "thin", stroke="#3f7a3a", stroke_width=2) for x in range(60, 250, 22)])
    track = g(line(40, 300, 270, 300, "ink", stroke="#8a5a2b", stroke_width=5), line(410, 300, 620, 300, "ink", stroke="#8a5a2b", stroke_width=5))
    market = g(rect(548, 246, 66, 54, "paper"), path("M540,246 L622,246 L612,226 L550,226 Z", "thin", fill="#e07b00", stroke="#8a4a00", stroke_width=1.5),
               text(581, 280, "market", "sm"))
    houseR = g(rect(440, 254, 54, 46, "paper"), path("M434,254 L467,232 L500,254 Z", "conc"))
    tractor = g(rect(96, 266, 50, 18, "thin", fill="#c0392b", stroke="#6e1d14", stroke_width=1.5), rect(97, 246, 22, 20, "paper"),
                line(138, 266, 138, 252, "ink"), circ(108, 286, 14, "col"), circ(138, 292, 8, "col"), rect(52, 270, 40, 16, "thin", fill="#c8a96a", stroke="#6b5426", stroke_width=1.5),
                circ(64, 292, 6, "col"), k="tractor")
    flood = path("M222,300 L232,287 L448,287 L458,300 L410,300 L388,350 L292,350 L270,300 Z", "thin", k="flood", h=True, fill="rgba(80,140,210,.55)", stroke="none")
    culvert = g(rect(280, 304, 120, 46, "conc2"), circ(318, 334, 13, "thin", fill="#8dbbe6", stroke="#4f5b63", stroke_width=2),
                circ(362, 334, 13, "thin", fill="#8dbbe6", stroke="#4f5b63", stroke_width=2), rect(262, 292, 156, 12, "conc"), k="culv", h=True)
    svg = [ground, water, crops, track, market, houseR, culvert, flood, tractor,
           rect(196, 286, 66, 14, "momn", k="land", h=True),
           g(*[circ(cx, cy, r, "thin", fill="rgba(140,120,90,.35)", stroke="none") for cx, cy, r in ((450, 232, 12), (472, 222, 9), (430, 222, 8))], k="dust", h=True),
           text(340, 210, "₹10 lakh culvert", "lbl", k="ghostT", h=True),
           g(chip(240, 120, 200, "earns: ₹0", tcls="sm bad"), tick_mark(468, 137, ok=False, s=.7), k="biz", h=True),
           text(330, 80, "Does the public get more than it costs?", "hd", k="q", h=True),
           text(330, 420, "a farm track that floods at the canal", "sm mut", k="cap1", h=True), text(330, 420, "the same track, with a culvert", "sm mut", k="cap2", h=True),
           stack(660, 400, 120, w=70, k="gb", gr="gry"), stack(750, 400, 12, w=70, k="rd", kind="bill", gr="gry"),
           stack(840, 400, 60, w=70, k="cs", kind="blue", gr="gry"),
           text(695, 430, "benefits", "sm good", k="gbT", h=True), text(785, 430, "disbenefits", "sm bad", k="rdT", h=True),
           text(875, 430, "costs", "sm blue", k="csT", h=True),
           text(695, 270, "₹20 lakh", "sm", k="gbT", h=True), text(785, 378, "₹2 lakh", "sm", k="rdT", h=True), text(875, 330, "₹10 lakh", "sm", k="csT", h=True),
           text(780, 480, "counted over a long life", "sm mut", k="life", h=True)]
    add("p4-public", "Evaluation of public projects", svg, [
        ("A public project is judged by what it gives the public, not by the money it earns, because a council road or culvert earns nothing at all.",
         [["in", "cap1", .2, .5]]),
        ("Take a farm track that floods where it crosses a canal. Every monsoon, the tractors turn back, and crops rot on the way to market.",
         [["in", "flood", .1, .35], ["move", "tractor", 84, 0, .3, .6], ["move", "tractor", 0, 0, .7, .95]]),
        ("As a business, a 10 lakh culvert here would never be built: no rent, no fares. So the question changes: does the public get more out of it than it costs?",
         [["op", "flood", .4, 0, .2], ["op", "culv", .45, 0, .2], ["in", "ghostT", 0, .2], ["in", "biz", .15, .35], ["out", "biz", .5, .6], ["out", "ghostT", .5, .6], ["in", "q", .55, .75]]),
        ("The benefits go to the people who use it: farmers reach the market all year round, and vehicles and time are saved.",
         [["out", "flood", 0, .2], ["out", "cap1", 0, .2], ["in", "cap2", .2, .4], ["in", "culv", .1, .3], ["move", "tractor", 394, 0, .3, .8], ["grow", "gb", .5, .8], ["in", "gbT", .6, .8]]),
        ("There are losses too, called disbenefits: a strip of farmland taken for the approach, and dust and noise for the houses beside it.",
         [["in", "land", .2, .4], ["pulse", "land", .4, .6], ["in", "dust", .5, .7], ["grow", "rd", .6, .8], ["in", "rdT", .65, .85]]),
        ("And the costs: building it, then maintaining it for decades. Public works last long, so all three are counted over a long life.",
         [["grow", "cs", .1, .4], ["in", "csT", .2, .4], ["in", "life", .6, .85]]),
    ])


# ------------------------------------------------------------------ 8. benefit cost ratio
def t_bc():
    GX, GW, GY = 200, 280, 250  # gauge: 0..2 over 560 px
    def gx(v):
        return GX + GW * v
    def marker(v, k, label, cls="lbl"):
        return g(path(f"M{gx(v)},{GY - 18} l-9,-16 h18 Z", "loadf" if "bad" not in cls else "badf"), text(gx(v), GY - 42, label, cls), k=k, h=True)
    B = 4.2  # px per lakh
    def col(x, benefit, cost, k):
        return g(block(x, 500 - benefit * B, 44, benefit * B, hid=False, kind="note", origin="bottom"),
                 block(x + 52, 500 - cost * B, 44, cost * B, hid=False, kind="blue", origin="bottom"), k=k, h=True)
    svg = [g(rect(250, 24, 460, 92, "card", rx=14), text(480, 58, "benefits − disbenefits", "hd"), line(330, 72, 630, 72, "ink"),
             text(480, 102, "costs", "hd"), k="frac", h=True),
           text(480, 140, "all in today's money", "sm mut", k="frac", h=True),
           g(rect(gx(0), GY - 14, GW, 28, "momn"), rect(gx(1), GY - 14, GW, 28, "thin", fill="rgba(30,132,73,.16)", stroke="#1e8449", stroke_width=2),
             *[text(gx(v), GY + 34, f"{v:g}", "sm mut") for v in (0, .5, 1, 1.5, 2)],
             text(gx(.5), GY + 5, "don't build", "sm bad"), text(gx(1.5), GY + 5, "build", "sm good"), k="gauge", h=True),
           line(gx(1), GY - 22, gx(1), GY + 14, "ink", k="gauge", h=True, stroke_width=4),
           marker(1.8, "mc", "culvert 1.8"), marker(1.2, "mb", "bridge 1.2"), marker(.8, "mx", "extra 0.8", "lbl bad"),
           col(240, 18, 10, "cc"), text(288, 520, "Culvert", "sm", k="cc", h=True),
           col(600, 30, 25, "cb"), text(648, 520, "Bridge", "sm", k="cb", h=True),
           g(text(150, 440, "net benefit", "sm good", anchor="end"), text(150, 462, "cost", "sm blue", anchor="end"), k="leg", h=True),
           rect(600, 500 - 30 * B, 44, 12 * B, "hot", k="xb", h=True), rect(652, 500 - 25 * B, 44, 15 * B, "hot", k="xc", h=True),
           text(590, 500 - 24 * B, "+12 lakh", "sm good", k="xbT", h=True, anchor="end"), text(706, 500 - 17.5 * B, "+15 lakh", "sm blue", k="xcT", h=True, anchor="start"),
           tick_mark(288, 400, k="okc", h=True)]
    add("p4-bc", "Benefit cost ratio method", svg, [
        ("The benefit cost ratio puts a public project on one number: what the public gains, minus what it loses, divided by what it costs, all in today's money.",
         [["in", "frac", .1, .4]]),
        ("Above one, the public gets more than it pays, so build it. Below one, don't.", [["in", "gauge", 0, .4]]),
        ("The culvert's net benefit is almost twice its cost: a ratio of 1.8. Worth building.",
         [["in", "leg", 0, .2], ["in", "cc", 0, .3], ["in", "mc", .4, .65]]),
        ("The council had a second plan: a wider bridge that trucks could use too. Its ratio is 1.2, above one as well, and it brings far more benefit. Which would you build?",
         [["in", "cb", .1, .35], ["in", "mb", .4, .6], ["pulse", "cb", .65, .85]]),
        ("Don't just pick the bigger benefit. Look at the extra: the bridge costs 15 lakh more, but adds only 12 lakh of benefit.",
         [["in", "xc", .35, .55], ["in", "xcT", .4, .6], ["in", "xb", .65, .8], ["in", "xbT", .7, .85]]),
        ("Extra benefit over extra cost is 0.8, below one, so the extra money isn't worth it. That's the incremental ratio, and it picks the culvert.",
         [["in", "mx", .1, .35], ["pulse", "mx", .35, .55], ["in", "okc", .7, .9]]),
    ])


for f in (t_decide, t_tvm, t_cfd, t_equiv, t_tax, t_inflation, t_public, t_bc):
    f()
