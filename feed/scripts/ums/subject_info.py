"""What each subject is: credits, weekly hours, marks, units and their topics → data/ums/subject_info.json (owner's
request, 18 Dec 2026). Shown in the planner's subject summary (mcq.html) and in the watch app.

Where it comes from, best first:
1. the subject's syllabus / introduction PDF on UMS, saved by ums_enotes.py as data/ums/<SUBJECT>/Info/Syllabus.pdf
2. the same PDF given by hand (DRCS and PPV: the project's syllabus/ folder)
3. the units the faculty showed in their slides (SLIDES below: BUM slides 2-3, ES slides 3-7 and 10), until 1 arrives

Usage: .venv/bin/python subject_info.py      (also runs at the end of ums_enotes.py)
"""
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
FEED = os.path.abspath(os.path.join(HERE, "..", ".."))
OUT = os.path.join(FEED, "data", "ums")
SYLLABUS = os.path.abspath(os.path.join(FEED, "..", "syllabus"))

SLIDES = {
    "bum": {"code": "2301CV631", "name": "Building Utilities Management", "source": "the faculty's Unit 1 slides (2 and 3)",
            "missing": "Credits are not on the slides; they come with the syllabus PDF.",
            "units": [
                (1, "Introduction", 8, 20, "Concept, Types of Building Services, Importance of repairing of building services, Costs related to maintenance and repair of building services."),
                (2, "Electrical Services", 10, 20, "Types of Electrical Wiring, Building Accessories for electrical system, Electrical layout preparation and general selection criteria, Installation of electrical system, Electrical control and safety devices: fuse, circuit breakers, lightning arresters, Heavy load electrical items installation and wiring system, Architectural aspect of lighting in buildings."),
                (3, "Plumbing, Drainage & Fire Safety Services", 10, 20, "Types of plumbing materials, Storage and distribution of water in buildings, Layout of plumbing system, Test and use criteria, Drainage system: components and types, concept of designing drainage system, Fire safety system concept and requirement criteria."),
                (4, "Mechanical Services", 9, 20, "Types of services, Installation requirements for elevator, Inspection criteria, Layout preparation, Installation of escalators for commercial buildings, Heating Ventilation and Air Conditioning System: planning, designing."),
                (5, "Building Security and Automation", 8, 20, "CCTV system design and installation criteria, Types of security systems, sensors and installation procedures of security systems, Modern automation tools for buildings."),
            ]},
    "es": {"code": "2301MN522", "name": "Entrepreneurship", "source": "the faculty's syllabus orientation slides",
           "missing": "Credits are not on the slides; they come with the syllabus PDF.",
           "marks": {"Semester-end exam": 40, "Internal (plan, presentation, assignments, notes)": 30, "MCQ test": 30},
           "units": [
                (1, "Introduction", None, None, "Concept, myths & realities about entrepreneurship, the concept of entrepreneurship, types of entrepreneurs, models for entrepreneurial development, the process of entrepreneurial development, entrepreneurial qualities, managerial vs entrepreneurial approach, value proposition, business model canvas, business model generation, the role of entrepreneurship in economic development, factors driving success and failure of ventures."),
                (2, "New Venture Creation I", None, None, "Introduction, mobility of entrepreneurs, models for opportunity evaluation, sources of new ideas, methods of generating ideas, creative problem solving, opportunity recognition, environment scanning, competitors and industry analysis, feasibility study-market feasibility, technical/operational feasibility, Financial feasibility, presenting a business plan, the procedure for setting up enterprises, other institutions initiatives, lean start-up, legal forms of business."),
                (3, "Functional plans", None, None, "Marketing research for a new venture, steps in preparing a marketing plan, contingency planning, product costing, product pricing; organizational plan form of ownership, designing organization structure, job design, manpower planning, financial plan- cash budget, working capital, performa income statement, performa cash flow, performa balance sheet, break-even analysis, cost-volume-profit analysis, margin of safety and degree of operating leverage, capital budgeting for comparing projects or opportunities."),
                (4, "Managing Marketing and Growth of Enterprises", None, None, "Essential marketing mix of services, key success factors in service marketing, cost and pricing, branding, new techniques in marketing, international trade, strategic growth in entrepreneurship, the valuation challenges in entrepreneurship, the final harvest of new ventures, business incubation, strategies to develop women entrepreneurs, institutions supporting women entrepreneurship in India."),
                (5, "Customer Discovery", None, None, "The need for customer feedback, product market fit, the customer discovery process, business model canvas presentations, business narrative, presentations of BMC, business model to establish a complete business plan, start-up team & communication method, customer discovery, and validation, the importance of communication system, barriers to communication - listening to people, the power of talk - personal selling, risk- taking & resilience, negotiation."),
            ]},
    "bad": {"code": "2301CV621", "name": "Basic Architectural Design", "source": "the faculty's Unit 1 slides",
            "missing": "Only Unit 1 is known; credits and the other units come with the syllabus PDF.",
            "units": [(1, "Anthropometrics Studies", None, None, "Studies and introduction to human dimensions and functions, Space-activity relationships, Measure drawings of simple living units.")]},
}


def parse_syllabus(text):
    """Darshan's syllabus PDF as text → the fields, or None when it isn't one."""
    t = text.replace("\xa0", " ")
    m = re.search(r"^\s*(.+?)\s*\((\d{4}[A-Z]{2}\d{3})\)\s*$", t, re.M)
    if not m or "Course Content" not in t:
        return None
    info = {"name": m.group(1).strip(), "code": m.group(2)}
    # the scheme's numbers: semester, credit, L, T, P, SEE, CE, SEE, CE, total ("-" = none)
    head = t[m.end():t.find("Course Objective") if "Course Objective" in t else t.find("Course Content")]
    n = re.findall(r"(?<![\w/])(\d{1,3}|-)(?![\w/])", re.sub(r"[A-Za-z()]+", " ", head))
    if len(n) >= 10:
        v = [0 if x == "-" else int(x) for x in n[-10:]]
        if v[9] == sum(v[5:9]):   # the marks add up to the total, so the columns were read right
            info.update(semester=v[0], credit=v[1], hours={"L": v[2], "T": v[3], "P": v[4]})
            names = ["Theory exam (SEE)", "Theory internal (CE)", "Practical exam (SEE)", "Practical internal (CE)"]
            info["marks"] = {k: x for k, x in zip(names, v[5:9]) if x}
    body = t[t.find("Course Content"):]
    end = re.search(r"^\s*(Reference Books|Suggested List|Text ?books?)", body, re.M | re.I)
    body = body[:end.start()] if end else body
    units, cur = [], None
    for line in body.splitlines()[1:]:
        s = re.sub(r"\s+", " ", line).strip()
        if not s or re.match(r"(Sr\.? ?(No\.?)? ?Topics|Printed on|Page \d)", s, re.I):
            continue
        u = re.match(r"(\d{1,2}) (.+?) (\d{1,3}) ?hrs? (\d{1,3}) ?%$", s)
        if u:
            cur = {"no": int(u.group(1)), "name": u.group(2), "hours": int(u.group(3)), "weight": int(u.group(4)), "topics": ""}
            units.append(cur)
        elif cur:
            cur["topics"] = (cur["topics"] + ("" if cur["topics"].endswith("Co-") else " ") + s).strip()
    if not units:
        return None
    info["units"] = units
    return info


def pdf_text(path):
    """The PDF's text with each printed line kept on one line (table cells joined left to right)."""
    try:
        import pymupdf as fitz
    except ImportError:
        import fitz
    out = []
    with fitz.open(path) as doc:
        for page in doc:
            rows = []
            for x0, y0, x1, y1, w, *_ in sorted(page.get_text("words"), key=lambda w: ((w[1] + w[3]) / 2, w[0])):
                mid = (y0 + y1) / 2
                if rows and abs(rows[-1][0] - mid) < 3.5:
                    rows[-1][1].append((x0, w))
                else:
                    rows.append([mid, [(x0, w)]])
            out += [" ".join(w for _, w in sorted(r[1])) for r in rows]
    return "\n".join(out)


def build(log=print):
    with open(os.path.join(HERE, "config.json"), encoding="utf-8") as f:
        subjects = json.load(f)["subjects"]
    given = [os.path.join(SYLLABUS, x) for x in sorted(os.listdir(SYLLABUS)) if x.lower().endswith(".pdf")] if os.path.isdir(SYLLABUS) else []
    out = {}
    for sub in subjects:
        key, rel = sub["key"], os.path.join(sub["dir"], "Info", "Syllabus.pdf")
        code = next((m for m in sub.get("match", []) if re.match(r"\d{4}[A-Z]{2}\d{3}$", m)), "")
        for path, source in [(os.path.join(OUT, rel), "the syllabus PDF on UMS")] + [(g, "Darshan's syllabus PDF") for g in given if code and code in g]:
            if not os.path.exists(path):
                continue
            try:
                info = parse_syllabus(pdf_text(path))
            except Exception as err:
                log(f"Subject info: {os.path.basename(path)} of {key} could not be read ({type(err).__name__})")
                continue
            if info and (not code or info["code"] == code):
                out[key] = {**info, "source": source, **({"pdf": rel} if path.startswith(OUT) else {})}
                break
        else:
            s = SLIDES.get(key)
            if s:
                units = [dict(zip(("no", "name", "hours", "weight", "topics"), u)) for u in s.get("units", [])]
                out[key] = {**{k: v for k, v in s.items() if k != "units"}, "units": units}
                # the PDF is there but isn't laid out as expected: still let it be opened
                if os.path.exists(os.path.join(OUT, rel)):
                    out[key]["pdf"] = rel
    dest = os.path.join(OUT, "subject_info.json")
    with open(dest + ".tmp", "w", encoding="utf-8") as f:
        json.dump({"subjects": out}, f, indent=1, ensure_ascii=False)
    os.replace(dest + ".tmp", dest)
    return out


if __name__ == "__main__":
    for k, v in build().items():
        print(k, v.get("code"), "credit", v.get("credit"), v.get("hours"), v.get("marks"), "|", v["source"])
        for u in v["units"]:
            print("   ", u["no"], u["name"], u["hours"], u["weight"], (u["topics"] or "")[:110])
