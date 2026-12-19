// PPV Unit 3, scenes 1–5: cold open (the compound wall fails), what a specification is, its
// types, the specification of materials, the specification of works. Same plot as Units 1–2;
// the compound wall runs along the back boundary.
import React from "react";
import {C, clamp01, lerp, useS, Tx, Chip, Arw} from "./kit";
import {World, rig, projector, Tag, Ov, V3, BoxB, Drops, rnd} from "./k3";
import {Bill, Segs} from "./u5w";
import {Ask, Say, MixUp, Sheet} from "./ppvw";
import {mixc} from "./u4";
import {CW, Wall, Yard, Bench, Office, Bg3, L3, CRACK_X, PANEL, turnCrack, BRICK, MORTAR, YARD} from "./ppv3w";

const ZF = CW.z + CW.t / 2;

// Cameras on the back of the plot (the house is behind the camera).
export const WCAM = {pos: [4.6, 2.6, -7.0] as V3, look: [0.8, 0.8, -15.1] as V3, fov: 42};
export const HOME3 = {pos: [12.5, 7.8, -3.5] as V3, look: [0.5, 0.4, -12.5] as V3, fov: 42};
const CORNER = {pos: [5.4, 1.05, -12.4] as V3, look: [7.0, 0.7, -15.1] as V3, fov: 44};
const KCAM = {pos: [3.0, 1.8, -10.4] as V3, look: [4.5, 0.8, -15.1] as V3, fov: 44};
const CRACKCAM = {pos: [6.3, 1.45, -11.3] as V3, look: [5.0, 0.95, -15.1] as V3, fov: 40};
const BCAM = {pos: [-2.75, 1.55, -8.45] as V3, look: [-3.85, 0.86, -10.05] as V3, fov: 34};
const YCAM3 = {pos: [-0.6, 2.4, -8.0] as V3, look: [-2.4, 0.35, -12.3] as V3, fov: 42};
const SIDE = {pos: [14.5, 6.2, -12.5] as V3, look: [0.0, 1.4, -3.0] as V3, fov: 40};

// Rain over the back of the plot.
const wallRain = (f: number, o: number): V3[] =>
  o <= 0.01
    ? []
    : Array.from({length: 520}, (_, i) => {
        const x = -8.5 + rnd(i) * 17, z = -16.4 + rnd(i + 900) * 3.0;
        const y = 6 - ((f * 0.3 + rnd(i + 400) * 6) % 6);
        return [x, y, z] as V3;
      });

// A panel with a mono heading.
export const Panel: React.FC<{x: number; y: number; w: number; h: number; head: string; c?: string; o: number; children?: React.ReactNode}> = ({x, y, w, h, head, c = C.line, o, children}) =>
  o <= 0.01 ? null : (
    <g opacity={o}>
      <rect x={x} y={y} width={w} height={h} rx={18} fill={C.panel} fillOpacity={0.95} stroke={c} strokeWidth={2.5} />
      <Tx x={x + 28} y={y + 40} s={20} f="mono" c={c === C.line ? C.dim : c}>{head}</Tx>
      {children}
    </g>
  );

/* ---------- 1 · Intro (cold open) ---------- */

export const P3Intro: React.FC = () => {
  const {f, at, pi, span, win} = useS();
  const cam = rig([{t: 0, ...CORNER}, {t: at(1, 0.55), d: 70, ...CRACKCAM}, {t: at(2, 0.1), d: 100, ...WCAM}, {t: at(5, 0), d: 110, ...HOME3}], f);
  const pr = projector(cam);
  const rainO = 1 - pi(5, 0.1, 40);
  const damp = span(0, 0.1, 0.9) * 0.6 + span(1, 0, 0.3) * 0.4;
  const crumble = span(1, 0.05, 0.4);
  const powder = span(1, 0.35, 0.6);
  const crack = span(1, 0.62, 0.95);
  const qs = ["Which bricks?", "What mix?", "How to lay them?"];
  const cheap = ["cheapest bricks", "least cement", "fastest laying"];
  return (
    <>
      <World cam={cam} sh={16} gy={-1.6} fog={[50, 150]}>
        <Bg3 />
        <Wall kind="old" damp={damp} crumble={crumble} powder={powder} crack={crack} f={f} />
        <Drops pts={wallRain(f, rainO)} r={0.011} c="#b8d8ff" o={0.55 * rainO} max={520} />
      </World>
      <Ov>
        <Tag at={pr([7.2, 0.4, ZF])} t="bricks soak and crumble" c={C.load} dx={-330} dy={-160} o={pi(1, 0.15) * (1 - pi(1, 0.5))} />
        <Tag at={pr([6.0, 1.2, ZF])} t="mortar: powder" c={C.load} dx={-260} dy={-120} o={pi(1, 0.4) * (1 - pi(1, 0.58))} />
        <Tag at={pr([CRACK_X, 1.0, ZF])} t="a crack, straight down" c={C.load} dx={-120} dy={-220} o={pi(1, 0.75) * (1 - pi(2, 0.05))} />
        <Panel x={98} y={270} w={880} h={300} head="CONTRACT · ITEM 7" o={win(2, 4)}>
          <Tx x={128} y={370} s={44} f="head" w={700}>"Brick wall in cement mortar."</Tx>
          {qs.map((q, i) => <Chip key={q} x={128 + i * 270} y={470} a="start" t={q} c={C.load} s={24} o={span(2, 0.35 + i * 0.15, 0.5 + i * 0.15)} />)}
          {cheap.map((q, i) => <Chip key={q} x={128 + i * 270} y={530} a="start" t={q} c={C.dim} s={22} o={span(3, 0.05 + i * 0.1, 0.2 + i * 0.1)} />)}
        </Panel>
        <Say o={win(3, 4) * pi(3, 0.5)} y={610} w={880} head="AND LEGALLY" c={C.load} lines={["Built exactly as written."]} />
        <Bill x={1180} y={820} t="Wall pulled down and rebuilt" amt="₹38,000" o={pi(4, 0.1) * (1 - pi(5, 0.2))} />
        <g opacity={pi(5, 0.05, 24)}>
          <rect x={0} y={0} width={1000} height={1080} fill="url(#lscrim)" />
          <Tx x={140} y={320} s={30} f="mono" c={C.blue}>PPV · UNIT 3</Tx>
          <Tx x={140} y={410} s={92} f="head" w={700}>Specification &</Tx>
          <Tx x={140} y={510} s={92} f="head" w={700}>Rate Analysis</Tx>
          <Chip x={140} y={610} a="start" t="how good · what it costs" c={C.accent} />
          <Chip x={140} y={720} a="start" t="① Specification: exactly what to build" c={C.blue} s={24} o={pi(5, 0.3)} />
          <Chip x={140} y={790} a="start" t="② Rate analysis: what it should cost" c={C.good} s={24} o={pi(5, 0.6)} />
        </g>
        <L3 sc="intro" />
      </Ov>
    </>
  );
};

/* ---------- 2 · Specification ---------- */

const QUOTES = [
  {who: "Contractor A", amt: "₹7 / brick", col: BRICK.bad[2]},
  {who: "Contractor B", amt: "₹9 / brick", col: BRICK.bad[1]},
  {who: "Contractor C", amt: "₹11 / brick", col: BRICK.good[0]},
];
const JOBS = [
  {t: "Tenders can be compared", ours: "", c: C.good},
  {t: "On site: accept or send back", ours: "Ours: nothing to reject those bricks with", c: C.good},
  {t: "In the contract: settles arguments", ours: "Ours: settled for the contractor", c: C.good},
];

export const P3Spec: React.FC = () => {
  const {f, at, pi, span, win} = useS();
  const cam = rig([{t: 0, ...HOME3}, {t: 0, d: 90, ...WCAM}, {t: at(3, 0), d: 300, pos: [3.6, 2.4, -7.6], look: [1.6, 0.8, -15.1], fov: 42}], f);
  return (
    <>
      <World cam={cam} sh={16} gy={-1.6} fog={[50, 150]}>
        <Bg3 />
        <Wall kind="old" damp={1} crumble={1} powder={0.6} crack={1} f={f} />
      </World>
      <Ov>
        <Say o={win(0, 1)} head="SPECIFICATION" lines={["Exactly what materials to use,", "and exactly how the work is done."]} w={900} />
        <g opacity={win(1, 2)}>
          <Panel x={98} y={270} w={560} h={300} head="DRAWING · HOW BIG" c={C.blue} o={1}>
            <rect x={150} y={380} width={440} height={90} fill={C.blue} fillOpacity={0.12} stroke={C.blue} strokeWidth={3} />
            <Arw x1={370} y1={500} x2={150} y2={500} c={C.blue} w={2} hs={12} />
            <Arw x1={370} y1={500} x2={590} y2={500} c={C.blue} w={2} hs={12} />
            <Tx x={370} y={530} s={22} f="mono" a="middle" c={C.blue}>15.8 m</Tx>
            <Tx x={610} y={425} s={22} f="mono" c={C.blue}>1.8 m</Tx>
          </Panel>
          <Panel x={690} y={270} w={700} h={300} head="SPECIFICATION · HOW GOOD" c={C.accent} o={pi(1, 0.35)}>
            {["First-class bricks, as per IS 1077", "Cement mortar 1 : 6", "Soaked, English bond, 10 mm joints", "Kept wet for 7 days"].map((l, i) => <Tx key={l} x={720} y={360 + i * 50} s={26} o={pi(1, 0.4 + i * 0.1)}>{l}</Tx>)}
          </Panel>
        </g>
        <Panel x={98} y={270} w={1290} h={330} head={'"GOOD BRICKS"  →  THREE DIFFERENT BRICKS'} c={C.load} o={win(2, 3)}>
          {QUOTES.map((q, i) => (
            <g key={q.who} opacity={span(2, 0.15 + i * 0.15, 0.3 + i * 0.15)}>
              <rect x={150 + i * 410} y={360} width={180} height={80} rx={6} fill={q.col} />
              <line x1={150 + i * 410} y1={400} x2={330 + i * 410} y2={400} stroke="#00000033" strokeWidth={3} />
              <Tx x={150 + i * 410} y={480} s={24} c={C.dim}>{q.who}</Tx>
              <Tx x={150 + i * 410} y={530} s={34} f="mono" w={700}>{q.amt}</Tx>
            </g>
          ))}
        </Panel>
        <Panel x={98} y={270} w={1000} h={420} head="WHAT A SPECIFICATION DOES" c={C.good} o={win(3, 6)}>
          {JOBS.map((j, k) => (
            <g key={j.t} opacity={pi(3 + k, k === 0 ? 0.25 : 0.05)}>
              <circle cx={150} cy={360 + k * 110} r={24} fill={C.good} />
              <Tx x={150} y={361 + k * 110} s={24} f="mono" w={700} a="middle" c={C.bg}>{String(k + 1)}</Tx>
              <Tx x={195} y={360 + k * 110} s={32} f="head" w={700}>{j.t}</Tx>
              {j.ours ? <Tx x={195} y={402 + k * 110} s={24} c={C.load} o={pi(3 + k, 0.55)}>{j.ours}</Tx> : null}
            </g>
          ))}
        </Panel>
        <g opacity={pi(6, 0.05)}>
          <Say o={1} head="AND IT SETS THE COST" lines={["Better quality, higher rate.", "Specification first, then the rate."]} w={900} />
        </g>
        <L3 sc="spec" />
      </Ov>
    </>
  );
};

/* ---------- 3 · Types ---------- */

const GEN = [
  {p: "Foundation", a: "CC 1:4:8 bed, brick footing", b: "Brick in lime mortar"},
  {p: "Walls", a: "1st-class brick, CM 1 : 6", b: "2nd-class brick, mud mortar"},
  {p: "Roof", a: "RCC slab, waterproofed", b: "Sheet roof"},
  {p: "Floor", a: "Tiles on concrete base", b: "Brick on edge"},
  {p: "Finishes", a: "Plaster and paint", b: "Mud plaster"},
  {p: "Compound wall", a: "Brick wall in cement mortar", b: ""},
];

export const P3Types: React.FC = () => {
  const {f, at, pi, span, win} = useS();
  const cam = rig([{t: 0, pos: [3.6, 2.4, -7.6], look: [1.6, 0.8, -15.1], fov: 42}, {t: 0, d: 110, ...SIDE}, {t: at(4, 0), d: 120, ...WCAM}], f);
  const sheet = win(0, 4);
  const third = span(2, 0.1, 0.6);
  return (
    <>
      <World cam={cam} sh={18} gy={-1.6} fog={[50, 150]}>
        <Bg3 />
        <Wall kind="old" damp={1} crumble={1} powder={0.6} crack={1} f={f} />
      </World>
      <Ov>
        {sheet > 0.01 ? (
          <Sheet x={98} y={260} w={1300} title="GENERAL SPECIFICATION · ONE LINE PER PART" o={sheet}
            cols={[{t: "PART", w: 260}, {t: "FIRST-CLASS BUILDING", w: 520}, {t: "THIRD-CLASS BUILDING", w: 480}]}
            rows={GEN.map((g, i) => ({cells: [g.p, g.a, third > 0.01 ? g.b : ""], o: i === 5 ? pi(0, 0.3) : span(1, 0.1 + i * 0.1, 0.25 + i * 0.1), hl: i === 5 ? [0, 1] : undefined}))}
            hlc={C.load} hlCol={third > 0.01 && pi(3, 0) < 0.5 ? 2 : -1} />
        ) : null}
        <Chip x={830} y={700 + 100} t="← our whole contract was this one line" c={C.load} s={22} o={pi(0, 0.5) * (1 - pi(1, 0.1))} />
        <g opacity={win(3, 4)}>
          <Chip x={98} y={760 + 60} a="start" t="✓ prices the estimate" c={C.good} s={26} o={pi(3, 0.05)} />
          <Chip x={480} y={760 + 60} a="start" t="✗ not something to build from" c={C.load} s={26} o={pi(3, 0.4)} />
        </g>
        <MixUp o={win(4, 6)} y={250} pairs={[["General (brief)", "One line per part, for the estimate", "Detailed", "A page per item, for the contract"]]} />
        <Panel x={98} y={510} w={1340} h={250} head="DETAILED SPECIFICATION · BRICKWORK IN CM 1 : 6" c={C.blue} o={win(4, 6) * pi(4, 0.3)}>
          {[["Materials", "1st-class bricks (IS 1077), fresh cement, clean sand, clean water"], ["Method", "soak, frog up, English bond, 10 mm joints, cure 7 days"], ["Measurement", "in m³, deductions as IS 1200"]].map(([a, b], i) => (
            <g key={a} opacity={pi(4, 0.4 + i * 0.15)}>
              <Tx x={128} y={600 + i * 54} s={26} f="head" w={700} c={C.blue}>{a}</Tx>
              <Tx x={330} y={600 + i * 54} s={25}>{b}</Tx>
            </g>
          ))}
        </Panel>
        <g opacity={win(5, 6)}>
          <Chip x={98} y={830} a="start" t="Standard specs: PWD / CPWD" c={C.accent} s={26} o={pi(5, 0.05)} />
          <Chip x={560} y={830} a="start" t="Manufacturer's spec: e.g. waterproofing" c={C.accent} s={26} o={pi(5, 0.45)} />
        </g>
        <Panel x={98} y={270} w={1100} h={360} head="DRAFTING: ONE MEANING PER SENTENCE" c={C.accent} o={pi(6, 0.02)}>
          <Tx x={128} y={370} s={34} f="head" w={700} c={C.load} o={pi(6, 0.1)}>✗  "Best quality bricks, etc."</Tx>
          <line x1={168} y1={372} x2={590} y2={372} stroke={C.load} strokeWidth={3} opacity={pi(6, 0.3)} />
          <Tx x={128} y={450} s={34} f="head" w={700} c={C.good} o={pi(6, 0.45)}>✓  "First-class bricks, as per IS 1077"</Tx>
          <Tx x={128} y={540} s={24} c={C.dim} o={pi(6, 0.7)}>In the order the work is done · no "etc." · refer to the IS code</Tx>
        </Panel>
        <L3 sc="types" />
      </Ov>
    </>
  );
};

/* ---------- 4 · Materials ---------- */

const B = YARD.bench;
const GOOD_X = -4.45, BAD_X = -3.75, BZ = -10.1;
const brick = (x: number, y: number, z: number, col: string, o = 1, key?: string) => <BoxB key={key} a={[x - 0.095, y, z - 0.045]} b={[x + 0.095, y + 0.09, z + 0.045]} c={col} o={o} />;

export const P3Materials: React.FC = () => {
  const {f, at, pi, span, win} = useS();
  const cam = rig([{t: 0, ...WCAM}, {t: 0, d: 110, ...BCAM}, {t: at(7, 0), d: 90, ...YCAM3}], f);
  const pr = projector(cam);
  // strike: the top brick of each pair drops onto the one below
  const hitG = span(3, 0.08, 0.22), hitB = span(3, 0.5, 0.64);
  const yTop = (h: number) => B.y + 0.09 + 0.004 + (1 - h) * 0.25 * (1 - h);
  const soak = span(5, 0.05, 0.3) * (1 - span(5, 0.55, 0.75));
  const wetG = span(5, 0.3, 0.5) * 0.25, wetB = span(5, 0.3, 0.5) * 0.85;
  const ringG = (k: number) => clamp01((f - at(3, 0.22)) / 40 - k * 0.25);
  const scratch = span(4, 0.2, 0.5);
  const tank = {x0: -3.55, x1: -3.12};
  const toTank = (x: number) => lerp(x, (tank.x0 + tank.x1) / 2, soak);
  const mix = (n: number, k: number, x: number, y: number, o: number) =>
    Array.from({length: n}, (_, i) => <rect key={i} x={x + i * 64} y={y} width={56} height={56} rx={6} fill={i < k ? "#aab3be" : "#c9a26b"} opacity={o * clamp01(o * 3 - i * 0.12)} />);
  return (
    <>
      <World cam={cam} sh={14} gy={-1.6} fog={[50, 150]}>
        <Bg3 />
        <Wall kind="old" damp={1} crumble={1} powder={0.5} crack={1} f={f} />
        <Yard stackCol="good" />
        <Bench />
        <BoxB a={[tank.x0, B.y, BZ - 0.17]} b={[tank.x1, B.y + 0.2, BZ + 0.17]} c={C.water} e={C.water} ei={0.25} o={0.45 * pi(5, 0)} cast={false} />
        {/* the good pair and the bad pair */}
        {brick(GOOD_X, B.y, BZ, BRICK.good[0])}
        {brick(BAD_X, B.y, BZ, BRICK.bad[0])}
        {brick(toTank(GOOD_X), lerp(yTop(hitG), B.y + 0.04, soak), BZ - 0.08 * soak, mixc(BRICK.good[1], BRICK.wet, wetG))}
        {brick(toTank(BAD_X), lerp(yTop(hitB), B.y + 0.04, soak), BZ + 0.08 * soak, mixc(BRICK.bad[1], BRICK.wet, wetB))}
        {scratch > 0.01 ? <BoxB a={[BAD_X - 0.06, B.y + 0.09, BZ - 0.004]} b={[BAD_X - 0.06 + 0.12 * scratch, B.y + 0.093, BZ + 0.004]} c="#6a4430" o={1 - pi(5, 0)} cast={false} /> : null}
        <Office />
      </World>
      <Ov>
        <Say o={win(0, 1)} head="SPECIFICATION OF MATERIALS" lines={["Every line: something you", "can check on site."]} w={760} />
        <Ask q="No lab on site. How would you check a brick?" o={win(1, 3)} w={1000} />
        {/* ring vs thud */}
        {[0, 1, 2].map((k) => {
          const r = ringG(k);
          const [x, y] = pr([GOOD_X, B.y + 0.1, BZ]);
          return r > 0 && r < 1 ? <circle key={k} cx={x} cy={y} r={30 + r * 160} fill="none" stroke={C.accent} strokeWidth={4} opacity={(1 - r) * (1 - pi(4, 0))} /> : null;
        })}
        <Tag at={pr([GOOD_X, B.y + 0.18, BZ])} t="rings: well burnt" c={C.good} dx={-200} dy={-140} o={pi(3, 0.25) * (1 - pi(5, 0))} />
        <Tag at={pr([BAD_X, B.y + 0.18, BZ])} t="dull thud: soft" c={C.load} dx={60} dy={-140} o={pi(3, 0.66) * (1 - pi(4, 0))} />
        <Tag at={pr([BAD_X, B.y + 0.09, BZ])} t="fingernail leaves a mark" c={C.load} dx={60} dy={-150} o={pi(4, 0.4) * (1 - pi(5, 0))} />
        <Tag at={pr([GOOD_X, B.y + 0.09, BZ])} t="no mark" c={C.good} dx={-170} dy={-150} o={pi(4, 0.55) * (1 - pi(5, 0))} />
        <Panel x={98} y={700} w={900} h={170} head="SOAKED 24 h, WEIGHED AGAIN" c={C.blue} o={win(5, 6) * pi(5, 0.35)}>
          <Tx x={128} y={790} s={28} f="mono" c={C.good}>good: 3.0 → 3.3 kg   (+10%)  ✓</Tx>
          <Tx x={128} y={836} s={28} f="mono" c={C.load} o={pi(5, 0.6)}>soft: 3.0 → 3.9 kg   (+30%)  ✗</Tx>
        </Panel>
        <Say o={win(6, 7)} head="ALL THREE ASK ONE QUESTION" lines={["Was this brick burnt properly?"]} w={900} />
        <Tag at={pr([YARD.cement[0], 0.27, YARD.cement[1]])} t="cement: fresh, no lumps" c={C.blue} dx={-60} dy={-150} o={pi(7, 0.3) * (1 - pi(8, 0))} />
        <Tag at={pr([YARD.sand[0], 0.5, YARD.sand[1]])} t="sand: clean, no silt" c={C.blue} dx={-120} dy={-110} o={pi(7, 0.5) * (1 - pi(8, 0))} />
        <Tag at={pr([YARD.drum[0], 0.88, YARD.drum[1]])} t="water: fit to drink" c={C.blue} dx={-160} dy={-210} o={pi(7, 0.7) * (1 - pi(8, 0))} />
        <Panel x={98} y={270} w={1000} h={330} head="THE MIX IS WRITTEN AS A RATIO" c={C.accent} o={pi(8, 0.02)}>
          <Tx x={128} y={350} s={30} f="head" w={700} o={pi(8, 0.1)}>Cement mortar 1 : 6</Tx>
          {mix(7, 1, 128, 380, pi(8, 0.15))}
          <Tx x={600} y={350} s={24} c={C.dim} o={pi(8, 0.4)}>more cement: stronger, and dearer</Tx>
          <g opacity={pi(9, 0.05)}>
            <Tx x={128} y={500} s={30} f="head" w={700} c={C.load}>Ours: "cement mortar"  →  1 : ?</Tx>
            {mix(13, 1, 128, 530, pi(9, 0.15)).map((r, i) => React.cloneElement(r, {key: i, width: 30, height: 30, x: 128 + i * 36}))}
          </g>
        </Panel>
        <L3 sc="materials" />
      </Ov>
    </>
  );
};

/* ---------- 5 · Works ---------- */

export const P3Works: React.FC = () => {
  const {f, at, pi, span, win} = useS();
  const cam = rig([{t: 0, ...YCAM3}, {t: 0, d: 110, ...KCAM}, {t: at(5, 0), d: 70, pos: [3.6, 1.6, -11.6], look: [4.8, 0.95, -15.1], fov: 40}, {t: at(8, 0.2), d: 90, ...WCAM}], f);
  const pr = projector(cam);
  const panelOut = span(2, 0.35, 0.9);
  const panel = span(3, 0, 0.9);
  const wet = span(4, 0.1, 0.6);
  const down = span(8, 0.35, 0.95);
  const tc = span(6, 0.05, 0.6);
  const hose: V3 = [1.6, 1.4, -12.6]; // off-screen left: the hose comes in from the side
  const spray: V3[] = wet > 0 && pi(5, 0) < 1
    ? Array.from({length: 160}, (_, i) => {
        const t = (f * 0.03 + rnd(i * 3.1)) % 1;
        const tx = PANEL.a + rnd(i * 7.7) * (PANEL.b - PANEL.a), ty = 0.3 + rnd(i * 5.3) * 1.4;
        return [lerp(hose[0], tx, t), lerp(hose[1], ty, t) + Math.sin(t * Math.PI) * 0.35, lerp(hose[2], ZF + 0.02, t)] as V3;
      })
    : [];
  const inset = win(1, 2);
  const suck = span(1, 0.3, 0.8);
  return (
    <>
      <World cam={cam} sh={14} gy={-1.6} fog={[50, 150]}>
        <Bg3 />
        <Wall kind="old" damp={0.8} crumble={1} powder={0.4} crack={1} panelOut={panelOut} panel={panel} panelWet={wet} hlJoint={win(5, 6) * pi(5, 0.2)} down={down} f={f} />
        <Yard stackCol="good" tubBricks={span(2, 0.0, 0.7)} />
        <Office />
        <Drops pts={spray} r={0.01} c="#b8d8ff" o={0.85 * win(4, 5)} max={160} />
        {pi(6, 0) > 0.01 && down < 0.05 ? <Segs s={turnCrack(tc).slice(1).map((p, i, a) => [turnCrack(tc)[i], p] as [V3, V3])} r={0.012} c={C.load} ei={0.6} o={1} /> : null}
      </World>
      <Ov>
        <Say o={win(0, 1)} head="SPECIFICATION OF WORKS" lines={["How the work is done."]} w={760} />
        {/* the joint, magnified: water pulled out of the mortar into dry bricks */}
        <Panel x={98} y={270} w={760} h={360} head="ONE JOINT, MAGNIFIED" c={C.blue} o={inset}>
          <rect x={150} y={340} width={250} height={230} fill={BRICK.bad[0]} />
          <rect x={430} y={340} width={250} height={230} fill={BRICK.bad[0]} />
          <rect x={400} y={340} width={30} height={230} fill={lerp(0, 1, suck) > 0.5 ? MORTAR.powder : MORTAR.good} />
          {[0, 1, 2, 3].map((i) => (
            <g key={i} opacity={suck * (1 - ((f * 0.02 + i * 0.25) % 1) * 0.6)}>
              <Arw x1={410} y1={370 + i * 55} x2={330 - ((f * 1.2 + i * 20) % 60)} y2={370 + i * 55} c={C.water} w={4} hs={12} />
              <Arw x1={420} y1={395 + i * 55} x2={500 + ((f * 1.2 + i * 20) % 60)} y2={395 + i * 55} c={C.water} w={4} hs={12} />
            </g>
          ))}
          <Tx x={710} y={420} s={26} c={C.ink}>dry brick</Tx>
          <Tx x={710} y={460} s={26} c={C.ink}>= sponge</Tx>
          <Tx x={710} y={530} s={22} c={C.load} o={suck}>mortar can't harden</Tx>
        </Panel>
        <Tag at={pr([0.9, 0.42, -13.35])} t="soak the bricks first" c={C.good} dx={-40} dy={-200} o={win(2, 3) * pi(2, 0.15)} />
        <Panel x={98} y={630} w={600} h={290} head="CURING" c={C.accent} o={win(3, 5) * pi(3, 0.2)}>
          <Chip x={128} y={712} a="start" t="cement + water → hardens" c={C.good} s={28} o={pi(3, 0.3)} />
          <Chip x={128} y={792} a="start" t="dries out → weak, powdery" c={C.load} s={28} o={pi(3, 0.55)} />
          <Chip x={128} y={872} a="start" t="keep it wet ≥ 7 days" c={C.accent} s={28} o={pi(4, 0.2)} />
        </Panel>
        <Tag at={pr([CRACK_X, 1.2, ZF])} t="joints stacked → straight crack" c={C.load} dx={-230} dy={200} o={win(5, 7) * pi(5, 0.3)} />
        <Tag at={pr([4.0, 1.5, ZF])} t="staggered: it turns, and stops" c={C.good} dx={-260} dy={120} o={win(6, 7) * pi(6, 0.4)} />
        <Say o={win(7, 8)} head="THE REST, EACH WITH A REASON" lines={["Frog up: mortar locks the courses", "Joints ≈ 10 mm, full", "Every course level, wall plumb"]} w={860} />
        <Say o={pi(8, 0.05) * (1 - pi(8, 0.85))} head="AND OURS?" c={C.load} lines={["None of it was in the contract."]} w={860} />
        <L3 sc="works" />
      </Ov>
    </>
  );
};
