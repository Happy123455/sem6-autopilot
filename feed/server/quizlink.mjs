// Where each quiz question comes from: the narrated sentence (and so the clip and the second) that teaches
// its answer. Matched by the words and numbers the question, its right answer and its explanation share
// with the narration of the same topic (then the same unit). A question can also name its source itself:
// "src": "<video>.<scene>#<sentence>" in data/quiz/*.json.
const STOP = new Set(("a an the of to in on at for from by with and or is are was be it its this that these those as so if " +
  "what which who why how when where than then into per not no do does can each one two all any your you we our they their " +
  "there here more most less only also just about out up down over under".split(" ")));
const stem = (w) => w.replace(/(ies|es|s|ing|ed|ly)$/,"").slice(0, 9);
export function tokens(s) {
  const out = new Map();
  for (const raw of String(s).toLowerCase().replace(/[’']/g, "").split(/[^a-z0-9.%²³]+/)) {
    const w = raw.replace(/^\.+|\.+$/g, "");
    if (!w || STOP.has(w)) continue;
    const num = /\d/.test(w);
    const t = num ? w.replace(/[²³%]/g, "") : stem(w);
    if (!t || (!num && t.length < 3)) continue;
    out.set(t, num ? 3 : 1); // numbers (25 kN/m³, IS 875, 0.36) say the most
  }
  return out;
}

export function linkQuiz(questions, lines) {
  const idf = new Map();
  const toks = lines.map((l) => tokens(l.text));
  for (const t of toks) for (const w of t.keys()) idf.set(w, (idf.get(w) || 0) + 1);
  const weight = (w) => Math.log(1 + lines.length / (idf.get(w) || 1));
  const byKey = new Map(lines.map((l, i) => [`${l.video}.${l.scene}#${l.k}`, i]));
  for (const q of questions) {
    if (q.src && byKey.has(q.src)) { const l = lines[byKey.get(q.src)]; q.source = {...pick(l), score: 99, how: "named"}; continue; }
    // the question and its right answer count most; the explanation helps find the place
    const want = new Map();
    for (const [part, f] of [[q.why, 0.5], [q.q, 1], [q.options[0], 2]]) for (const [w, wt] of tokens(part)) want.set(w, Math.max(want.get(w) || 0, wt * f));
    const ans = tokens(q.options[0]);
    const [subject, unit] = [q.topic[0] === "d" ? "drcs" : "ppv", Number(q.topic[1])];
    let best = null;
    lines.forEach((l, i) => {
      if (l.subject !== subject || l.unit !== unit) return;
      // a sentence with its neighbours, since an idea often spans two
      const near = [toks[i], toks[i + 1] && lines[i + 1].scene === l.scene ? toks[i + 1] : null];
      let sc = 0;
      for (const [w, wt] of want) {
        if (near[0].has(w)) sc += wt * weight(w);
        else if (near[1]?.has(w)) sc += 0.5 * wt * weight(w);
      }
      if (l.topic === q.topic) sc *= 1.35; // the question's own topic first
      if (l.topic === "review" || l.topic === "intro") sc *= 0.6; // the teaching moment, not the recap that asks it again
      if (l.kind === "full") sc *= 1.1;
      if (!best || sc > best.sc) best = {sc, l, i};
    });
    if (!best || best.sc <= 0) { q.source = null; continue; }
    // is the right answer actually said there (this sentence or the ones either side, same scene)?
    const win = new Set();
    for (const j of [best.i - 1, best.i, best.i + 1]) if (lines[j] && lines[j].scene === best.l.scene && lines[j].video === best.l.video) for (const w of toks[j].keys()) win.add(w);
    let got = 0, tot = 0;
    for (const [w, wt] of ans) { tot += wt; if (win.has(w)) got += wt; }
    q.source = {...pick(best.l), score: +best.sc.toFixed(1), answer: tot ? +(got / tot).toFixed(2) : null, how: "matched"};
  }
  return questions;
}
const pick = (l) => ({clip: l.clip, video: l.video, at: l.at, text: l.text, topic: l.topic, key: `${l.video}.${l.scene}#${l.k}`});
