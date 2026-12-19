// Builds feed/data/clips.json from the scene timing files and feed/data/topics.json,
// and grabs one thumbnail per clip from the finished MP4s in videos/.
// usage (from anywhere): node feed/scripts/build_clips.mjs
import fs from "node:fs";
import path from "node:path";
import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, "../..");
const DATA = path.join(ROOT, "feed/data");
const TIMING = path.join(ROOT, "explainer/src/timing");
const VIDEOS = path.join(ROOT, "videos");
const THUMBS = path.join(DATA, "thumbs");
const TR = 16; // frames each transition overlaps (explainer/src/Video.tsx)
const MAX_CLIP = 100; // seconds: longer topic segments are split into parts
const PART = 80;

const cfg = JSON.parse(fs.readFileSync(path.join(DATA, "topics.json"), "utf8"));
fs.mkdirSync(THUMBS, {recursive: true});

const topics = [];
const units = [];
for (const s of cfg.subjects)
  for (const u of s.units) {
    units.push({subject: s.id, subjectName: s.name, code: s.code, unit: u.n, name: u.name});
    u.topics.forEach(([id, name], i) => topics.push({id, name, subject: s.id, unit: u.n, order: i}));
  }
const topicName = Object.fromEntries(topics.map((t) => [t.id, t.name]));

const probe = (file) => {
  try {
    return parseFloat(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]).toString());
  } catch {
    return null;
  }
};

const videos = {};
const clips = [];
const lines = []; // every narrated sentence, with where it is: so each quiz question can point at the moment that teaches it
const problems = [];

for (const [vid, v] of Object.entries(cfg.videos)) {
  const tf = path.join(TIMING, `${vid}.json`);
  if (!fs.existsSync(tf)) { problems.push(`${vid}: no timing file`); continue; }
  const t = JSON.parse(fs.readFileSync(tf, "utf8"));
  const fps = t.fps;
  const file = path.join(VIDEOS, v.file);
  const available = fs.existsSync(file);
  const unitInfo = units.find((u) => u.subject === v.subject && u.unit === v.unit);
  videos[vid] = {
    file: v.file, title: t.title, subject: v.subject, unit: v.unit, kind: v.kind, available,
    duration: available ? probe(file) : null,
  };

  let start = 0; // scene start, in frames of the final video
  t.scenes.forEach((sc, i) => {
    const last = i === t.scenes.length - 1;
    const map = v.scenes[sc.id];
    if (map === undefined) problems.push(`${vid}.${sc.id}: scene not mapped in topics.json`);
    // sentence boundaries inside the scene (frames, relative to the scene)
    const bound = (k) => (k === 0 ? (i === 0 ? 0 : TR / 2) : Math.round((sc.ends[k - 1] + sc.beats[k]) / 2));
    const segs = map == null ? [] : typeof map === "string" ? [{from: 0, topic: map}] : map;
    segs.forEach((seg, si) => {
      const toK = si + 1 < segs.length ? segs[si + 1].from : sc.caps.length;
      const f0 = bound(seg.from);
      const f1 = si + 1 < segs.length ? bound(toK) : sc.dur - (last ? 0 : TR / 2);
      if (seg.topic !== "intro" && seg.topic !== "review" && !topicName[seg.topic]) problems.push(`${vid}.${sc.id}: unknown topic ${seg.topic}`);
      // split long segments into parts, at the sentence boundary nearest each cut
      const len = (f1 - f0) / fps;
      const cuts = [f0];
      if (len > MAX_CLIP) {
        const n = Math.ceil(len / PART);
        const inner = [];
        for (let k = seg.from + 1; k < toK; k++) inner.push(bound(k));
        for (let p = 1; p < n; p++) {
          const want = f0 + ((f1 - f0) * p) / n;
          const best = inner.reduce((a, b) => (Math.abs(b - want) < Math.abs(a - want) ? b : a), inner[0]);
          if (best != null && best > cuts[cuts.length - 1] + 15 * fps) cuts.push(best);
        }
      }
      cuts.push(f1);
      for (let k = seg.from; k < toK; k++) {
        if (!sc.caps[k]) continue;
        lines.push({video: vid, kind: v.kind, scene: sc.id, k, topic: seg.topic, subject: v.subject, unit: v.unit,
          at: +((start + sc.beats[k]) / fps).toFixed(2), end: +((start + sc.ends[k]) / fps).toFixed(2), text: sc.caps[k]});
      }
      // first sentence of each part, shown on the card
      const firstCap = (frame) => {
        let k = seg.from;
        for (let j = seg.from; j < toK; j++) if (sc.beats[j] <= frame + 20) k = j;
        return sc.caps[k] || sc.caps.find((c) => c) || "";
      };
      for (let p = 0; p < cuts.length - 1; p++) {
        const a = (start + cuts[p]) / fps;
        const b = (start + cuts[p + 1]) / fps;
        const id = `${vid}.${sc.id}.${si}.${p}`;
        const title =
          seg.topic === "intro" ? `Intro: ${unitInfo.name}` :
          seg.topic === "review" ? (v.kind === "short" ? "Wrap-up and quick question" : `Recap: ${unitInfo.name}`) :
          topicName[seg.topic];
        clips.push({
          id, video: vid, scene: sc.id, topic: seg.topic, subject: v.subject, unit: v.unit, kind: v.kind,
          start: +a.toFixed(3), end: +b.toFixed(3), part: p + 1, parts: cuts.length - 1,
          title, line: firstCap(cuts[p]), thumb: available ? `${id}.jpg` : null,
        });
        if (available) {
          const out = path.join(THUMBS, `${id}.jpg`);
          if (!fs.existsSync(out)) {
            const at = a + Math.min(6, (b - a) * 0.3);
            try {
              execFileSync("ffmpeg", ["-v", "error", "-y", "-ss", at.toFixed(2), "-i", file, "-frames:v", "1", "-vf", "scale=640:-2", "-q:v", "5", out]);
            } catch (e) {
              problems.push(`${id}: thumbnail failed`);
            }
          }
        }
      }
    });
    start += sc.dur - TR;
  });
}

// syllabus topics with no clip at all
const covered = new Set(clips.map((c) => c.topic));
for (const t of topics) if (!covered.has(t.id)) problems.push(`GAP: ${t.id} "${t.name}" has no clip`);

// which clip each sentence sits in
for (const l of lines) l.clip = clips.find((c) => c.video === l.video && l.at >= c.start - 0.5 && l.at < c.end)?.id ?? null;
fs.writeFileSync(path.join(DATA, "lines.json"), JSON.stringify(lines));
fs.writeFileSync(path.join(DATA, "clips.json"), JSON.stringify({built: new Date().toISOString(), units, topics, videos, clips}, null, 1));
const avail = Object.values(videos).filter((v) => v.available).length;
console.log(`${clips.length} clips from ${Object.keys(videos).length} videos (${avail} rendered), ${topics.length} topics`);
for (const p of problems) console.log("  " + p);
