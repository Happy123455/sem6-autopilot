// The syllabus every part of the server works from: DRCS and PPV from data/clips.json (built from the syllabus
// PDFs), plus three subjects without one (BAD, BUM, ES). Their topics grow from your recorded lectures
// (server/study.mjs adds them to data/topics_extra.json), each filed under its official unit when that file lists
// them (BUM, ES: from their UMS slides), else under the unit whose MCQ segment the lecture falls in (BAD). When an official syllabus PDF arrives, its topics go into data/topics.json like DRCS and PPV.
import fs from "node:fs";
import path from "node:path";

export const ELECTIVES = [
  {id: "bad", name: "BAD", full: "Basic Architectural Design", code: "2301CV621"},
  {id: "bum", name: "BUM", full: "Building Utilities Management", code: "2301CV631"},
  {id: "es", name: "ES", full: "Entrepreneurship", code: "2301MN522"},
];

export function makeSyllabus(DATA) {
  const cache = new Map();
  const read = (file, fallback) => { // parsed once per change of the file
    const f = path.join(DATA, file);
    try {
      const mt = fs.statSync(f).mtimeMs;
      const c = cache.get(f);
      if (c && c.mt === mt) return c.v;
      const v = JSON.parse(fs.readFileSync(f, "utf8"));
      cache.set(f, {mt, v});
      return v;
    } catch { return fallback; }
  };
  const extra = () => read("topics_extra.json", {topics: []});

  /** clips.json with the elective subjects' units and topics added */
  function syllabus() {
    const d = read("clips.json", {units: [], topics: [], videos: {}, clips: []});
    const x = extra();
    const units = [...d.units];
    for (const s of ELECTIVES) {
      for (let u = 1; u <= 5; u++) {
        if (!x.topics.some((t) => t.subject === s.id && t.unit === u)) continue;
        units.push({subject: s.id, subjectName: s.name, code: s.code, unit: u, name: x.units?.[`${s.id}${u}`] || "From your lectures", provisional: true});
      }
    }
    const topics = [...d.topics, ...x.topics.map(({id, name, subject, unit, order}) => ({id, name, subject, unit, order, provisional: true}))];
    return {...d, units, topics};
  }
  /** yt_queries.json plus the search words of the topics grown from lectures */
  function queries() {
    const q = {...read("yt_queries.json", {})};
    for (const t of extra().topics) if (!q[t.id] && t.q) q[t.id] = {q: t.q, k: t.k || []};
    return q;
  }
  /** add topics grown from a lecture; returns the ones that are new */
  function addTopics(list) {
    const x = JSON.parse(JSON.stringify(extra()));
    const added = [];
    for (const t of list) {
      if (x.topics.some((y) => y.id === t.id)) continue;
      t.order = x.topics.filter((y) => y.subject === t.subject && y.unit === t.unit).length;
      x.topics.push(t);
      added.push(t);
    }
    if (added.length) fs.writeFileSync(path.join(DATA, "topics_extra.json"), JSON.stringify({
      _about: "Topics of subjects without a syllabus PDF (BAD, BUM, ES), grown from recorded lectures by server/study.mjs. Edit or delete freely.",
      ...x}, null, 1));
    return added;
  }
  return {syllabus, queries, extra, addTopics};
}
