// PPV Unit 3, scenes 6–10: schedule of rates, a rate as a recipe, materials and manpower for
// 10 m³ of brickwork, overheads and profit, recap. The compound wall is rebuilt in English bond.
import React from "react";
import {C, clamp01, lerp, useS, Tx, Chip, Arw} from "./kit";
import {World, rig, projector, Tag, Ov, V3, BoxB, Box} from "./k3";
import {Folk} from "./u5w";
import {Ask, Say, MixUp, Sheet} from "./ppvw";
import {CW, Wall, Yard, Bench, Office, HeadOffice, HQ, Bg3, L3, Bricks, Br, BRICK, YARD} from "./ppv3w";
import {WCAM, Panel} from "./ppv3a";

const ZF = CW.z + CW.t / 2;
const RCAM3 = {pos: [6.4, 3.6, -5.6] as V3, look: [-0.6, 0.5, -12.6] as V3, fov: 46};
const QCAM = {pos: [4.2, 2.1, -6.6] as V3, look: [1.9, 0.55, -9.9] as V3, fov: 38};
const OCAM = {pos: [10.5, 13.5, -24.0] as V3, look: [-0.5, 0.0, 3.0] as V3, fov: 46};

// The gang laying the new wall: they stand where the current course is being laid.
const Gang: React.FC<{built: number; o?: number; glow?: number; at?: V3}> = ({built, o = 1, at}) => {
  if (o <= 0.01) return null;
  const k = built * CW.n;
  const x = lerp(CW.x0 + 0.5, CW.x1 - 0.5, k - Math.floor(k));
  // colours match the data-book chips: mason yellow, helper blue, water carrier green
  const P: V3[] = at
    ? [at, [at[0] + 0.9, 0, at[2] - 0.6], [at[0] - 0.5, 0, at[2] + 1.0]]
    : [[x, 0, CW.z + 0.75], [x - 1.4, 0, CW.z + 1.6], [YARD.tub.x1 + 0.35, 0, YARD.tub.z1 + 0.55]];
  return (
    <>
      <Folk p={P[0]} c={C.accent} o={o} />
      <Folk p={P[1]} c={C.blue} o={o} />
      <Folk p={P[2]} c={C.good} o={o} />
    </>
  );
};

/* ---------- 6 · Schedule of rates ---------- */

const Book: React.FC<{x: number; y: number; o: number; line: string; sub: string; lc?: string}> = ({x, y, o, line, sub, lc = C.ink}) =>
  o <= 0.01 ? null : (
    <g opacity={o}>
      <rect x={x} y={y} width={820} height={260} rx={10} fill="#1b2b45" stroke={C.accent} strokeWidth={3} />
      <rect x={x} y={y} width={36} height={260} rx={8} fill={C.accent} fillOpacity={0.6} />
      <Tx x={x + 64} y={y + 46} s={22} f="mono" c={C.accent}>SCHEDULE OF RATES · PWD · 2025–26</Tx>
      <line x1={x + 64} y1={y + 80} x2={x + 790} y2={y + 80} stroke={C.line} strokeWidth={2} />
      <Tx x={x + 64} y={y + 140} s={28} c={lc}>{line}</Tx>
      <Tx x={x + 64} y={y + 200} s={22} c={C.dim}>{sub}</Tx>
    </g>
  );

export const P3Sor: React.FC = () => {
  const {f, at, pi, span, win} = useS();
  const cam = rig([{t: 0, ...WCAM}, {t: at(3, 0), d: 120, ...RCAM3}], f);
  const pr = projector(cam);
  const built = span(3, 0.05, 0.55) * 0.5;
  const rate = pi(1, 0.5) > 0.5 ? "₹5,700" : "?";
  return (
    <>
      <World cam={cam} sh={16} gy={-1.6} fog={[50, 150]}>
        <Bg3 />
        <Wall kind="new" built={built} f={f} />
        <Gang built={built} o={span(3, 0, 0.1) * (1 - pi(3, 0.6, 30))} />
        <Yard stackCol="good" />
        <Office />
      </World>
      <Ov>
        <Sheet x={98} y={260} w={1100} title="ABSTRACT SHEET (UNIT 1)" o={win(0, 3)}
          cols={[{t: "ITEM", w: 420}, {t: "QTY", w: 200, a: "end"}, {t: "RATE", w: 220, a: "end"}, {t: "AMOUNT", w: 220, a: "end"}]}
          rows={[{cells: ["Brickwork, CM 1 : 6", "5.4 m³", rate, rate === "?" ? "?" : "₹30,780"], o: 1, hl: [2]}]} hlCol={2} />
        <Book x={98} y={530} o={win(1, 3) * pi(1, 0.1)} line="Brickwork, 1st-class, CM 1 : 6 ....... ₹5,700 / m³" sub="one rate for each standard item, for the whole region" />
        <g opacity={win(2, 3)}>
          <Chip x={98} y={860} a="start" t="Government estimates are made from it" c={C.blue} s={24} o={pi(2, 0.05)} />
          <Chip x={700} y={860} a="start" t="Tenders are checked against it" c={C.blue} s={24} o={pi(2, 0.4)} />
        </g>
        {/* the rebuild runs out of money halfway */}
        <Panel x={98} y={270} w={880} h={300} head="REBUILD BUDGET · PRICED FROM THE BOOK" c={C.load} o={win(3, 4)}>
          <rect x={128} y={340} width={820} height={44} rx={8} fill={C.line} />
          <rect x={128} y={340} width={820 * (1 - span(3, 0.05, 0.5))} height={44} rx={8} fill={C.good} />
          <Tx x={128} y={420} s={26} c={C.dim}>bricks on site</Tx>
          <Tx x={128} y={466} s={34} f="mono" w={700} c={span(3, 0.1, 0.4) > 0.5 ? C.load : C.ink}>{span(3, 0.1, 0.4) > 0.5 ? "₹10" : "₹8"} each</Tx>
          <Tx x={420} y={466} s={24} c={C.dim} o={span(3, 0.1, 0.4)}>(book: ₹8, last year's price)</Tx>
          <Tx x={128} y={530} s={30} f="head" w={700} c={C.load} o={pi(3, 0.55)}>Halfway up: the money ran out.</Tx>
        </Panel>
        <Tag at={pr([0, CW.H * 0.5, ZF])} t="work stopped at half height" c={C.load} dx={-80} dy={180} o={win(3, 4) * pi(3, 0.6)} />
        <MixUp o={win(4, 5)} pairs={[["Schedule of rates", "The official price list, revised now and then", "Market rate", "What it costs here, today"]]} />
        <Book x={98} y={270} o={win(5, 6)} lc={C.load} line="Roof waterproofing membrane ....... not listed ✗" sub="a non-schedule item: there's no rate to copy" />
        <Say o={pi(6, 0.05)} head="SO: RATE ANALYSIS" lines={["Work out the rate from what", "the work actually uses."]} w={860} />
        <Chip x={98} y={560} a="start" t="The book's own rates: same method, older prices" c={C.blue} s={24} o={pi(6, 0.55)} />
        <L3 sc="sor" />
      </Ov>
    </>
  );
};

/* ---------- 7 · A rate is a recipe ---------- */

const CAKE = ["Ingredients", "Cook's time", "Oven", "+ something for the shop"];
const BRK = ["Materials", "Labour", "Tools and plant", "+ Overheads and profit"];
const FACT = [
  {t: "Better specification", s: "better materials"},
  {t: "Kiln far away", s: "transport added"},
  {t: "Bigger job", s: "fixed costs spread thinner"},
];

export const P3Rate: React.FC = () => {
  const {f, at, pi, span, win} = useS();
  const cam = rig([{t: 0, ...RCAM3}, {t: at(4, 0), d: 300, pos: [5.4, 3.0, -6.6], look: [-0.8, 0.6, -12.8], fov: 46}], f);
  const pr = projector(cam);
  const cube = win(0, 1);
  return (
    <>
      <World cam={cam} sh={16} gy={-1.6} fog={[50, 150]}>
        <Bg3 />
        <Wall kind="new" built={0.5} f={f} />
        <Yard stackCol="good" />
        <Office />
        <BoxB a={[1.4, 0.001, -10.6]} b={[2.4, 1.0, -9.6]} c={C.accent} e={C.accent} ei={0.4} o={0.85 * cube} edge={C.accent} cast={false} />
      </World>
      <Ov>
        <Tag at={pr([2.4, 1.0, -9.6])} t="1 m³ of brickwork" c={C.accent} dx={70} dy={-90} o={cube * pi(0, 0.3)} />
        <Say o={win(0, 1)} head="RATE ANALYSIS" lines={["The cost of one unit,", "from everything that goes into it."]} w={860} />
        <Panel x={98} y={270} w={1260} h={340} head="A RATE IS A RECIPE" c={C.accent} o={win(1, 4)}>
          <Tx x={128} y={340} s={22} f="mono" c={C.blue}>ONE CAKE</Tx>
          <Tx x={760} y={340} s={22} f="mono" c={C.good} o={pi(2, 0)}>1 m³ OF BRICKWORK</Tx>
          {CAKE.map((c, i) => <Tx key={c} x={128} y={400 + i * 52} s={28} o={span(1, 0.1 + i * 0.15, 0.25 + i * 0.15)} c={i === 3 ? C.dim : C.ink}>{c}</Tx>)}
          {BRK.map((c, i) => (
            <g key={c} opacity={span(2, 0.05 + i * 0.17, 0.2 + i * 0.17)}>
              <Arw x1={560} y1={400 + i * 52} x2={720} y2={400 + i * 52} c={C.dim} w={3} hs={12} />
              <Tx x={760} y={400 + i * 52} s={28} w={600} c={i === 3 ? C.accent : C.ink}>{c}</Tx>
            </g>
          ))}
        </Panel>
        <Chip x={98} y={680} a="start" t="Change any ingredient → the rate changes" c={C.accent} s={26} o={win(3, 4)} />
        <Panel x={98} y={270} w={1100} h={270 + 160 * pi(5, 0, 20)} head="WHAT CHANGES A RATE" c={C.blue} o={pi(4, 0.02)}>
          {FACT.map((x, i) => (
            <g key={x.t} opacity={span(4, 0.05 + i * 0.3, 0.2 + i * 0.3)}>
              <Tx x={128} y={350 + i * 64} s={30} f="head" w={700}>{x.t}</Tx>
              <Tx x={560} y={350 + i * 64} s={26} c={C.dim}>→ {x.s}</Tx>
            </g>
          ))}
          {["Wages", "Height of the work", "Season"].map((t, i) => <Chip key={t} x={[128, 258, 560][i]} y={570} a="start" t={t} c={C.blue} s={24} o={span(5, 0.02 + i * 0.12, 0.12 + i * 0.12)} />)}
          <Tx x={128} y={650} s={26} c={C.accent} o={pi(5, 0.55)}>Same wall, two towns, two rates.</Tx>
        </Panel>
        <L3 sc="rate" />
      </Ov>
    </>
  );
};

/* ---------- 8 · Quantities ---------- */

const CUBE = {x0: 1.4, z0: -10.6};
const BLOCKS: Br[] = (() => {
  const out: Br[] = [];
  let id = 20000;
  for (let k = 0; k < 10; k++)
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 10; j++) {
        const a = CUBE.x0 + i * 0.2, z = CUBE.z0 + j * 0.1;
        out.push({a: a + 0.005, b: a + 0.195, y0: k * 0.1 + 0.005, y1: k * 0.1 + 0.095, z0: z + 0.005, z1: z + 0.095, k, id: id++});
      }
  return out.sort((p, q) => p.k - q.k || p.id - q.id);
})();

export const P3Quantities: React.FC = () => {
  const {f, at, pi, span, win} = useS();
  const cam = rig([{t: 0, pos: [5.4, 3.0, -6.6], look: [-0.8, 0.6, -12.8], fov: 46}, {t: 0, d: 110, ...QCAM}, {t: at(8, 0), d: 100, ...RCAM3}], f);
  const pr = projector(cam);
  const one = span(2, 0.05, 0.35);
  const fillN = Math.floor(500 * span(2, 0.55, 0.95));
  const blocks = BLOCKS.slice(0, Math.max(fillN, one > 0 ? 1 : 0)).map((b, i) => ({...b, col: BRICK.good[i % 4]}));
  const cubeO = 1 - pi(8, 0, 30);
  const glow = win(4, 5);
  return (
    <>
      <World cam={cam} sh={14} gy={-1.6} fog={[50, 150]}>
        <Bg3 />
        <Wall kind="new" built={0.5} f={f} />
        <Yard stackCol="good" />
        <Office />
        {cubeO > 0.01 ? <Bricks list={blocks} o={cubeO} max={520} /> : null}
        {one > 0.01 && fillN < 2 ? <BoxB a={[CUBE.x0, 0, CUBE.z0]} b={[CUBE.x0 + 0.2, 0.1, CUBE.z0 + 0.1]} c="#8e959d" o={0.45 * one} cast={false} /> : null}
        {glow > 0.01 ? <BoxB a={[CUBE.x0 - 0.005, 0, CUBE.z0 - 0.005]} b={[CUBE.x0 + 1.005, 1.0, CUBE.z0 + 1.005]} c="#8e959d" e="#c7ced6" ei={0.5} o={0.35 * glow} cast={false} /> : null}
        <Gang built={0.5} o={pi(8, 0.1)} at={[2.4, 0, -11.6]} />
      </World>
      <Ov>
        <Panel x={98} y={270} w={900} h={210} head="FILLING IN THE RECIPE" c={C.accent} o={win(0, 2)}>
          <Tx x={128} y={360} s={30} o={pi(0, 0.2)}>Materials ← the shape of the wall</Tx>
          <Tx x={128} y={420} s={30} o={pi(0, 0.55)}>Labour ← a book of measured outputs</Tx>
        </Panel>
        <Chip x={98} y={540} a="start" t="Worked for 10 m³: no awkward fractions" c={C.blue} s={26} o={win(1, 2)} />
        <Tag at={pr([CUBE.x0 + 0.1, 0.1, CUBE.z0 + 0.1])} t="brick + its joint = 20 × 10 × 10 cm" c={C.accent} dx={-420} dy={-160} o={span(2, 0.15, 0.3) * (1 - pi(3, 0))} />
        <Tag at={pr([CUBE.x0 + 1, 1, CUBE.z0 + 1])} t="500 of them = 1 m³" c={C.good} dx={60} dy={-90} o={pi(2, 0.9) * (1 - pi(4, 0))} />
        <Chip x={98} y={300} a="start" t="10 m³ → 5,000 bricks" c={C.good} s={32} o={win(3, 4)} />
        <Tag at={pr([CUBE.x0 + 1, 0.6, CUBE.z0 + 1])} t="the gaps: mortar ≈ ¼ of the wall" c={C.ink} dx={-40} dy={250} o={glow} />
        <Panel x={98} y={270} w={1000} h={380} head="MORTAR SHRINKS WHEN IT'S MIXED" c={C.blue} o={win(5, 7)}>
          <path d="M140,600 L340,420 L540,600 Z" fill="#c9a26b" fillOpacity={0.55} stroke="#c9a26b" strokeWidth={3} />
          {Array.from({length: 26}, (_, i) => <circle key={i} cx={230 + ((i * 37) % 220)} cy={560 - ((i * 23) % 110)} r={5} fill={C.bg} opacity={0.8 * (1 - pi(5, 0.5, 40))} />)}
          <Tx x={340} y={630} s={24} a="middle" c={C.dim}>dry pile: air between the grains</Tx>
          <Arw x1={580} y1={530} x2={680} y2={530} c={C.dim} w={3} o={pi(5, 0.4)} />
          <path d="M700,600 L850,470 L1000,600 Z" fill="#8e959d" fillOpacity={0.8} stroke="#aab3be" strokeWidth={3} opacity={pi(5, 0.45)} />
          <Tx x={850} y={630} s={24} a="middle" c={C.dim} o={pi(5, 0.5)}>wet mortar: gaps filled</Tx>
          <Tx x={128} y={350} s={30} f="head" w={700} c={C.accent} o={pi(6, 0.05)}>Buy about a third more dry than the wet you need</Tx>
        </Panel>
        <Panel x={98} y={270} w={1000} h={270} head="1 : 6  →  SEVEN PARTS" c={C.accent} o={win(7, 8)}>
          {Array.from({length: 7}, (_, i) => <rect key={i} x={128 + i * 110} y={340} width={96} height={96} rx={10} fill={i === 0 ? "#aab3be" : "#c9a26b"} opacity={span(7, 0.1 + i * 0.05, 0.2 + i * 0.05)} />)}
          <Tx x={128} y={480} s={24} c={C.ink} o={pi(7, 0.5)}>cement: 1 of 7</Tx>
          <Tx x={561} y={480} s={24} a="middle" c={C.ink} o={pi(7, 0.6)}>sand: 6 of 7</Tx>
        </Panel>
        <Panel x={98} y={270} w={860} h={300} head="DATA BOOK · BRICKWORK IN CM 1 : 6" c={C.blue} o={win(8, 9)}>
          <Tx x={128} y={350} s={28} o={pi(8, 0.3)}>Per m³: days of a</Tx>
          {["mason", "helper", "water carrier"].map((t, i) => <Chip key={t} x={128 + i * 230} y={420} a="start" t={t} c={[C.accent, C.blue, C.good][i]} s={24} o={pi(8, 0.4 + i * 0.1)} />)}
          <Tx x={128} y={510} s={24} c={C.dim} o={pi(8, 0.7)}>measured on real sites, not guessed</Tx>
        </Panel>
        <Sheet x={98} y={260} w={1000} title="RATE ANALYSIS · 10 m³ OF BRICKWORK" o={pi(9, 0.02)}
          cols={[{t: "ITEM", w: 420}, {t: "QUANTITY", w: 260, a: "end"}, {t: "FROM", w: 280}]}
          rows={[
            {cells: ["Bricks", "5,000", "brick + joint"], o: pi(9, 0.05)},
            {cells: ["Cement", "≈ 14 bags", "dry mortar ÷ 7"], o: pi(9, 0.12)},
            {cells: ["Sand", "≈ 2.9 m³", "dry mortar × 6/7"], o: pi(9, 0.19)},
            {cells: ["Mason, helper, water carrier", "days × wages", "data book"], o: pi(9, 0.3)},
            {cells: ["Tools and scaffolding", "a small %", ""], o: pi(9, 0.55)},
          ]} />
        <L3 sc="quantities" />
      </Ov>
    </>
  );
};

/* ---------- 9 · Overheads ---------- */

const QUOTE_BARS = [
  {t: "Our rate", v: 6000, c: C.blue},
  {t: "Contractor A", v: 6850, c: C.load},
  {t: "Contractor B", v: 6900, c: C.load},
  {t: "Contractor C", v: 7000, c: C.load},
];
const ITEMS = ["Concrete: + formwork", "RCC: + steel", "Plaster: per m²", "Flooring: per m²"];

export const P3Overheads: React.FC = () => {
  const {f, at, pi, span, win} = useS();
  const cam = rig([{t: 0, ...RCAM3}, {t: at(3, 0), d: 90, pos: [-0.4, 3.3, -2.4], look: [-6.3, 0.9, -8.7], fov: 40}, {t: at(4, 0), d: 110, ...OCAM}, {t: at(6, 0), d: 110, ...RCAM3}], f);
  const pr = projector(cam);
  const built = 0.5 + span(6, 0.05, 0.75) * 0.5;
  const job = win(3, 4) * pi(3, 0.1);
  const gen = win(4, 5) * pi(4, 0.2);
  const O = YARD.office;
  return (
    <>
      <World cam={cam} sh={f > at(4, 0) && f < at(6, 0.3) ? 40 : 16} gy={-1.6} fog={[60, 170]}>
        <Bg3 />
        <Wall kind="new" built={built} coping={span(6, 0.75, 0.95)} f={f} />
        <Gang built={built} o={span(6, 0, 0.05) * (1 - pi(6, 0.85))} />
        <Yard stackCol="good" />
        <Office glow={job} />
        <Folk p={[O.x0 + 0.8, 0, O.z1 + 0.6]} c={C.purple} o={1} />
        <Folk p={[O.x1 + 0.5, 0, O.z1 + 0.2]} c="#ff9f43" o={1} />
        <HeadOffice glow={gen} />
      </World>
      <Ov>
        <Panel x={98} y={270} w={1000} h={330} head="RATE PER m³ · OURS vs THE QUOTES" c={C.line} o={win(0, 2)}>
          {QUOTE_BARS.map((q, i) => (
            <g key={q.t} opacity={span(0, 0.1 + i * 0.12, 0.25 + i * 0.12)}>
              <Tx x={128} y={350 + i * 60} s={24} c={C.dim}>{q.t}</Tx>
              <rect x={340} y={330 + i * 60} width={(q.v / 7000) * 560} height={36} rx={6} fill={q.c} fillOpacity={0.75} />
              <Tx x={350 + (q.v / 7000) * 560} y={349 + i * 60} s={22} f="mono" c={C.ink}>₹{q.v.toLocaleString("en-IN")}</Tx>
            </g>
          ))}
        </Panel>
        <Ask q="Every quote ≈ 15% higher. All cheating?" o={win(1, 2) * pi(1, 0)} y={640} w={1000} />
        <Say o={win(2, 3)} head="NO" lines={["They pay for costs that sit", "inside no single brick."]} w={860} />
        <Tag at={pr([(O.x0 + O.x1) / 2, O.h, (O.z0 + O.z1) / 2])} t="site office" c={C.accent} dx={120} dy={-60} o={job} />
        <Tag at={pr([O.x0 + 0.8, 1.8, O.z1 + 0.6])} t="supervisor" c={C.accent} dx={-150} dy={90} o={job * pi(3, 0.3)} />
        <Tag at={pr([O.x1 + 0.5, 1.8, O.z1 + 0.2])} t="watchman" c={C.accent} dx={70} dy={40} o={job * pi(3, 0.45)} />
        <Chip x={98} y={880} a="start" t="JOB OVERHEADS: only because this job exists" c={C.accent} s={28} o={job * pi(3, 0.6)} />
        <Tag at={pr([(HQ.x0 + HQ.x1) / 2, HQ.h, HQ.z0])} t="contractor's head office" c={C.blue} dx={120} dy={40} o={gen} />
        <MixUp o={win(4, 5) * pi(4, 0.45)} y={620} pairs={[["Job overheads", "Exist only for this job: site office, watchman", "General overheads", "The firm's head office, shared by all jobs"]]} />
        <Say o={win(5, 6)} head="AND PROFIT" lines={["The reward for taking the risk."]} w={860} />
        <Sheet x={98} y={250} w={1000} title="RATE ANALYSIS · 10 m³ · COMPLETE" o={win(6, 7)}
          cols={[{t: "", w: 520}, {t: "₹", w: 360, a: "end"}]}
          rows={[
            {cells: ["Materials + labour + tools", "60,000"], o: pi(6, 0.05)},
            {cells: ["+ Overheads and profit (≈ 15%)", "9,000"], o: pi(6, 0.2)},
            {cells: ["Total for 10 m³", "69,000"], o: pi(6, 0.35)},
            {cells: ["÷ 10  →  rate per m³", "6,900"], o: pi(6, 0.5), hl: [0, 1]},
          ]} />
        <Chip x={98} y={640 + 60} a="start" t="→ into the abstract sheet" c={C.good} s={26} o={win(6, 7) * pi(6, 0.65)} />
        <Panel x={98} y={270} w={1100} h={300} head="EVERY ITEM: SAME RECIPE, DIFFERENT INGREDIENTS" c={C.good} o={pi(7, 0.02)}>
          {ITEMS.map((t, i) => (
            <g key={t} opacity={pi(7, 0.15 + i * 0.12)}>
              <rect x={128 + (i % 2) * 520} y={330 + Math.floor(i / 2) * 100} width={490} height={76} rx={10} fill={C.bg} stroke={C.good} strokeWidth={2} />
              <Tx x={150 + (i % 2) * 520} y={368 + Math.floor(i / 2) * 100} s={28} f="head" w={700}>{t}</Tx>
            </g>
          ))}
        </Panel>
        <L3 sc="overheads" />
      </Ov>
    </>
  );
};

/* ---------- 10 · Recap ---------- */

const RC: {i: number; title: string; lines: string[]}[] = [
  {i: 1, title: "SPECIFICATION", lines: ["Drawing: how big · specification: how good", "General (brief): one line per part, for the estimate", "Detailed: a page per item · standard (PWD/CPWD) · manufacturer's"]},
  {i: 2, title: "MATERIALS AND WORKS", lines: ["Brick: rings, no nail mark, absorbs ≤ 20% in 24 h", "Soak bricks · joints ≈ 10 mm · staggered", "Cure brickwork at least 7 days"]},
  {i: 3, title: "SCHEDULE OF RATES", lines: ["PWD / CPWD (e.g. DSR), revised now and then", "Out of date, or item not listed → analyse the rate", "Market rate: what it costs here, today"]},
  {i: 4, title: "RATE ANALYSIS (per 10 m³)", lines: ["≈ 500 bricks per m³ (20 × 10 × 10 cm with joint)", "Wet mortar ≈ 0.25–0.30 m³/m³ · dry = 1.27–1.33 × wet", "1 : 6 → cement = dry ÷ 7 · 1 bag = 50 kg ≈ 0.035 m³", "+ overheads and profit ≈ 15% · water ≈ 1–1.5%"]},
];

export const P3Recap: React.FC = () => {
  const {f, pi} = useS();
  const cam = rig([{t: 0, ...RCAM3}, {t: 0, d: 110, pos: [10.5, 5.2, -5.0], look: [0.0, 0.8, -13.5], fov: 42}], f, -0.00012);
  const q1 = pi(5, 0) * (1 - pi(8, 0));
  const q2 = pi(8, 0);
  return (
    <>
      <World cam={cam} sh={18} gy={-1.6} fog={[60, 170]}>
        <Bg3 />
        <Wall kind="new" built={1} coping={1} f={f} />
        <Office />
      </World>
      <Ov>
        {RC.map((c, k) => {
          const o = pi(c.i, 0, 16) * (1 - pi(k === RC.length - 1 ? 5 : c.i + 1, 0, 12));
          if (o <= 0.01) return null;
          return (
            <g key={c.title} opacity={o}>
              <rect x={98} y={270} width={1100} height={110 + c.lines.length * 60} rx={18} fill={C.panel} fillOpacity={0.94} stroke={C.line} strokeWidth={2} />
              <Tx x={128} y={314} s={20} f="mono" c={C.blue}>{c.title}</Tx>
              {c.lines.map((l, j) => <Tx key={l} x={128} y={370 + j * 60} s={j === 0 ? 30 : 26} f={j === 0 ? "head" : "mono"} w={600} c={j === 0 ? C.ink : C.accent} o={pi(c.i, 0.1 + j * 0.15)}>{l}</Tx>)}
            </g>
          );
        })}
        {q1 > 0.01 ? (
          <g opacity={q1}>
            <Ask q="Why soak bricks before laying them?" o={1} w={1000} />
            <Say o={pi(7, 0.02)} y={440} w={1000} head="ANSWER" lines={["So they don't suck the water out of the mortar."]} c={C.good} />
          </g>
        ) : null}
        {q2 > 0.01 ? (
          <g opacity={q2}>
            <Ask q="Which overheads exist only for this job?" o={1} w={1000} />
            <Say o={pi(10, 0.02)} y={440} w={1000} head="ANSWER" lines={["Job overheads: site office, supervisor, watchman."]} c={C.good} />
          </g>
        ) : null}
        <Chip x={1560} y={900} t="Next → Unit 4: construction economics" c={C.good} s={22} o={pi(10, 0.5)} />
        <L3 sc="recap" />
      </Ov>
    </>
  );
};

export {Box, Bench, clamp01};
