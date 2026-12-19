// PPV Unit 4, scenes 1–5: cold open (the roof leaks again), deciding in steps, the time value of
// money, the cash flow diagram, equivalence. Same plot; the access road's centre line is the time line.
import React from "react";
import {C, clamp01, lerp, useS, Tx, Chip, tw} from "./kit";
import {World, rig, projector, Tag, Ov, V3, Drops} from "./k3";
import {Ask, Say, Sheet, rain} from "./ppvw";
import {Panel} from "./ppv3a";
import {Bg4, RoofFinish, Leak, LEAK, RT, ROOF, TL, zY, yearPt, Rail, Flow, Stack, L4} from "./ppv4w";

// Cameras
export const ROOF4 = {pos: [11.5, 10.0, 14.5] as V3, look: [1.2, 3.4, 0.6] as V3, fov: 40};
export const ROOFLOW = {pos: [12.0, 8.6, 16.5] as V3, look: [0.6, 5.4, 0.6] as V3, fov: 40};
const LEAK4 = {pos: [2.6, 2.2, 11.0] as V3, look: [-1.8, 1.9, 4.4] as V3, fov: 44};
const TVMCLOSE = {pos: [22.0, 4.2, 2.4] as V3, look: [11.5, 1.6, 2.4] as V3, fov: 40};
export const TLCAM = {pos: [35.5, 8.8, -8.8] as V3, look: [11.5, 4.9, -8.8] as V3, fov: 40};

// Year labels under the road's centre line.
export const Years: React.FC<{pr: (p: V3) => [number, number]; o: number; n?: number; hl?: number}> = ({pr, o, n = TL.n, hl = -1}) =>
  o <= 0.01 ? null : (
    <g opacity={o}>
      {Array.from({length: n + 1}, (_, i) => {
        const [x, y] = pr([TL.x, TL.road, zY(i)]);
        return (
          <g key={i}>
            <Tx x={x} y={y + 34} s={i === 0 ? 20 : 18} f="mono" a="middle" c={i === hl ? C.accent : i === 0 ? C.ink : C.dim} w={i === 0 ? 700 : 500}>{String(i)}</Tx>
            {i === 0 ? <Tx x={x} y={y + 58} s={16} f="mono" a="middle" c={C.ink}>now</Tx> : null}
          </g>
        );
      })}
    </g>
  );

// Year marks painted across the road.
export const Marks: React.FC<{o: number; n?: number}> = ({o, n = TL.n}) =>
  o <= 0.01 ? null : (
    <>
      {Array.from({length: n + 1}, (_, i) => (
        <mesh key={i} position={[TL.x, TL.road + 0.012, zY(i)]}>
          <boxGeometry args={[0.9, 0.012, 0.1]} />
          <meshStandardMaterial color={C.accent} emissive={C.accent} emissiveIntensity={0.5} transparent opacity={o} />
        </mesh>
      ))}
    </>
  );

const rs = (v: number) => "₹" + Math.round(v).toLocaleString("en-IN");

/* ---------- 1 · Intro (cold open) ---------- */

export const P4Intro: React.FC = () => {
  const {f, at, pi, span, win} = useS();
  const cam = rig([{t: 0, ...LEAK4}, {t: at(0, 0.45), d: 120, ...ROOF4}, {t: at(1, 0), d: 90, ...ROOFLOW}], f);
  const pr = projector(cam);
  const rainO = 1 - pi(3, 0.1, 40);
  const ghost = span(1, 0.5, 0.7) * (1 - pi(2, 0.3, 30));
  return (
    <>
      <World cam={cam} sh={22} gy={-1.6} fog={[60, 170]}>
        <Bg4 hq={0} />
        <RoofFinish coat={1} wear={1} pond={1} ghost={ghost} />
        <Leak o={1} f={f} drip={rainO} />
        <Drops pts={rain(f, 420, rainO)} r={0.012} c="#b8d8ff" o={0.5 * rainO} max={420} />
      </World>
      <Ov>
        <Tag at={pr([LEAK.x, 0.34, LEAK.z])} t="leaking into a bucket" c={C.load} dx={140} dy={-60} o={win(0, 1) * pi(0, 0.1) * (1 - pi(0, 0.42))} />
        <Tag at={pr([-1.0, RT + 0.02, -0.4])} t="third coat in eight years" c={C.load} dx={-60} dy={-120} o={win(0, 1) * pi(0, 0.7)} />
        <Panel x={98} y={240} w={980} h={270} head="EIGHT YEARS AGO: TWO CHOICES" o={win(1, 3)}>
          <Tx x={128} y={340} s={32} f="head" w={700}>Cheap coating</Tx>
          <Tx x={128} y={390} s={26} f="mono" c={C.ink}>₹28,000</Tx>
          <Tx x={128} y={440} s={24} c={C.dim}>lasts about 4 years</Tx>
          <Tx x={600} y={340} s={32} f="head" w={700} c={C.blue} o={pi(1, 0.4)}>Membrane</Tx>
          <Tx x={600} y={390} s={26} f="mono" c={C.blue} o={pi(1, 0.4)}>₹65,000</Tx>
          <Tx x={600} y={440} s={24} c={C.dim} o={pi(1, 0.5)}>lasts 15 years</Tx>
          <Chip x={128} y={480} a="start" t="✓ picked" c={C.load} s={22} o={pi(2, 0.1)} />
          <Chip x={600} y={480} a="start" t="cheapest on the day, not over its life" c={C.load} s={22} o={pi(2, 0.4)} />
        </Panel>
        <Tag at={pr([3.2, RT + 0.05, 1.2])} t="membrane (not chosen)" c={C.blue} dx={60} dy={-90} o={ghost} />
        <g opacity={pi(3, 0.05, 24)}>
          <rect x={0} y={0} width={1000} height={1080} fill="url(#lscrim)" />
          <Tx x={140} y={320} s={30} f="mono" c={C.blue}>PPV · UNIT 4</Tx>
          <Tx x={140} y={410} s={92} f="head" w={700}>Construction</Tx>
          <Tx x={140} y={510} s={92} f="head" w={700}>Economics</Tx>
          <Chip x={140} y={610} a="start" t="money that comes and goes at different times" c={C.accent} />
          <Chip x={140} y={720} a="start" t="① Compare at the same moment" c={C.blue} s={24} o={pi(3, 0.3)} />
          <Chip x={140} y={790} a="start" t="② Public projects: benefit cost ratio" c={C.good} s={24} o={pi(3, 0.55)} />
        </g>
        <L4 sc="intro" />
      </Ov>
    </>
  );
};

/* ---------- 2 · Decide in steps ---------- */

const STEPS = ["List every real option", "Every rupee, over the whole life", "Same footing, then compare", "Then weigh what money can't measure"];
const OPTS: {t: string; c: string; flows: [number, number][]; note?: string}[] = [
  {t: "Cheap coating", c: C.ink, flows: [[0, 28000], [4, 28000], [8, 28000], [12, 28000]]},
  {t: "Membrane", c: C.blue, flows: [[0, 65000]]},
  {t: "Do nothing", c: C.dim, flows: Array.from({length: 15}, (_, i) => [i + 1, 7000] as [number, number]), note: "buckets, damp ceiling"},
];

export const P4Decide: React.FC = () => {
  const {f, at, pi, span, win} = useS();
  const cam = rig([{t: 0, ...ROOFLOW}], f, 0.00008);
  const step = (i: number) => pi(i + 1, 0.05);
  const cur = [1, 2, 3, 4].reduce((a, i) => (f >= at(i, 0) ? i - 1 : a), -1);
  const skipped = pi(5, 0.15);
  const X0 = 940, DX = 32; // option strips: year 0 at X0
  return (
    <>
      <World cam={cam} sh={22} gy={-1.6} fog={[60, 170]}>
        <Bg4 hq={0} />
        <RoofFinish coat={1} wear={1} pond={0.6} ghost={win(1, 2) * pi(1, 0.5) * 0.7} />
        <Leak o={1} f={f} drip={win(1, 2) * pi(1, 0.6)} />
      </World>
      <Ov>
        <Panel x={98} y={260} w={1000} h={170} head="EVERY CHOICE IS A SET OF CASH FLOWS" c={C.accent} o={win(0, 1)}>
          {[["pay now", C.load], ["pay later", C.load], ["save", C.good]].map(([t, c], i) => <Chip key={t} x={128 + i * 230} y={370} a="start" t={t} c={c} s={28} o={span(0, 0.35 + i * 0.15, 0.5 + i * 0.15)} />)}
        </Panel>
        <Panel x={98} y={260} w={600} h={380} head="DECIDE IN STEPS" c={C.accent} o={pi(1, 0.02)}>
          {STEPS.map((s, i) => {
            const on = cur === i;
            const c = i === 1 && skipped > 0.01 ? C.load : on ? C.accent : C.ink;
            return (
              <g key={s} opacity={step(i)}>
                <Tx x={128} y={340 + i * 64} s={26} f="mono" c={c} w={700}>{"①②③④"[i]}</Tx>
                <Tx x={170} y={340 + i * 64} s={i === 1 ? 26 : 25} c={c} w={on || (i === 1 && skipped > 0.01) ? 700 : 500}>{s}</Tx>
              </g>
            );
          })}
          <g opacity={skipped}>
            <line x1={165} y1={404} x2={610} y2={404} stroke={C.load} strokeWidth={4} />
            <Chip x={128} y={598} a="start" t="the family skipped ②" c={C.load} s={22} />
          </g>
        </Panel>
        <Panel x={730} y={260} w={720} h={330} head="THE OPTIONS · YEARS 0 → 15" o={pi(1, 0.25)}>
          {OPTS.map((op, r) => {
            const y = 360 + r * 78;
            return (
              <g key={op.t} opacity={pi(1, 0.3 + r * 0.15)}>
                <Tx x={760} y={y} s={24} f="head" w={700} c={op.c}>{op.t}</Tx>
                {op.note ? <Tx x={760} y={y + 28} s={18} c={C.dim}>{op.note}</Tx> : null}
                <line x1={X0} y1={y + 14} x2={X0 + 15 * DX} y2={y + 14} stroke={C.line} strokeWidth={2} />
                {op.flows.map(([n, v], j) => {
                  const show = n === 0 ? pi(1, 0.5 + r * 0.1) : span(2, 0.1 + (n / 15) * 0.6, 0.15 + (n / 15) * 0.6);
                  const hide = n === 0 ? 1 : 1 - skipped;
                  const h = Math.max(4, v / 1300);
                  return <rect key={j} x={X0 + n * DX - 6} y={y + 14 - h} width={12} height={h} fill={C.load} opacity={show * hide * (n === 0 && skipped > 0.01 ? 1 : 0.85)} />;
                })}
              </g>
            );
          })}
          <Tx x={X0} y={572} s={18} f="mono" c={C.dim} o={pi(2, 0.2)}>0</Tx>
          <Tx x={X0 + 15 * DX} y={572} s={18} f="mono" a="end" c={C.dim} o={pi(2, 0.2)}>15 yr</Tx>
          <g opacity={span(3, 0.2, 0.4) * (1 - skipped)}>
            <rect x={X0 - 14} y={318} width={15 * DX + 28} height={222} rx={10} fill="none" stroke={C.accent} strokeWidth={2.5} strokeDasharray="8 6" />
          </g>
          <Chip x={1090} y={572} t="price tags only" c={C.load} s={20} o={skipped} />
        </Panel>
        <Chip x={98} y={640} a="start" t="then compare on the same footing" c={C.accent} s={24} o={win(3, 4) * pi(3, 0.3)} />
        <g opacity={win(4, 5)}>
          {["safety", "comfort", "looks"].map((t, i) => <Chip key={t} x={98 + i * 180} y={640} a="start" t={t} c={C.purple} s={26} o={pi(4, 0.25 + i * 0.12)} />)}
        </g>
        <L4 sc="decide" />
      </Ov>
    </>
  );
};

/* ---------- 3 · Time value of money ---------- */

const G = 1.08;
export const P4Tvm: React.FC = () => {
  const {f, at, pi, span, win} = useS();
  const cam = rig([{t: 0, ...ROOFLOW}, {t: 0, d: 120, ...TVMCLOSE}, {t: at(3, 0), d: 90, ...TLCAM}], f);
  const pr = projector(cam);
  const marks = pi(0, 0.1, 40);
  // beat 1: today's lakh goes in the bank and arrives at year 1 with interest
  const move1 = span(1, 0.3, 0.75);
  // beat 3: it keeps going to year 12, leaving a trail
  const run = span(3, 0.05, 0.85) * 11;
  const yr = beatPos(move1, run);
  const val = 100000 * Math.pow(G, yr);
  const ghostO = 0.35 * pi(3, 0.05) * (1 - pi(4, 0.05));
  // beat 4: a bill in year 12 travels back to year 0
  const back = span(4, 0.25, 0.9);
  const billYr = 12 * (1 - back);
  const billV = 100000 / Math.pow(G, 12 - billYr);
  const mainO = 1 - pi(4, 0, 20);
  return (
    <>
      <World cam={cam} sh={26} gy={-1.6} fog={[70, 190]}>
        <Bg4 hq={0} />
        <RoofFinish coat={1} wear={1} />
        <Marks o={marks} />
        <Stack n={yr} v={val} top={val - 100000 * Math.pow(G, Math.max(0, Math.ceil(yr - 1e-6) - 1))} o={mainO} />
        <Stack n={1} v={100000} o={win(0, 1) * pi(0, 0.3) * (1 - pi(1, 0.2))} c="#4f7f9e" />
        <Stack n={0} v={100000} o={win(2, 3) * pi(2, 0.1) * 0.45} />
        {Array.from({length: 13}, (_, i) => i).filter((i) => i < yr - 0.5).map((i) => <Stack key={i} n={i} v={100000 * Math.pow(G, i)} o={ghostO} />)}
        <Stack n={billYr} v={billV} c="#b4464b" o={pi(4, 0.1)} />
        <Stack n={12} v={100000} c="#b4464b" o={pi(4, 0.25) * 0.25} />
      </World>
      <Ov>
        <Years pr={pr} o={marks} n={12} />
        <Say o={win(0, 1)} y={240} w={1000} head="WHICH WOULD YOU RATHER HAVE?" lines={["₹1 lakh today, or ₹1 lakh a year from now?"]} />
        <Tag at={pr([TL.x, TL.road + 1.0, zY(0)])} t="today" c={C.good} dx={-40} dy={-70} o={win(0, 1) * pi(0, 0.3) * (1 - pi(1, 0.25))} />
        <Tag at={pr([TL.x, TL.road + 1.0, zY(1)])} t="a year from now" c={C.blue} dx={60} dy={-70} o={win(0, 1) * pi(0, 0.3) * (1 - pi(1, 0.2))} />
        <Panel x={98} y={240} w={1000} h={190} head="TODAY'S LAKH, IN THE BANK AT 8%" c={C.good} o={win(1, 2)}>
          <Tx x={128} y={330} s={40} f="mono" w={700}>₹1,00,000</Tx>
          <Tx x={420} y={330} s={34} c={C.dim}>→ one year →</Tx>
          <Tx x={700} y={330} s={40} f="mono" w={700} c={C.good} o={pi(1, 0.6)}>₹1,08,000</Tx>
          <Tx x={700} y={384} s={22} c={C.accent} o={pi(1, 0.75)}>+ ₹8,000 interest</Tx>
        </Panel>
        <Say o={win(2, 3)} y={240} w={1000} head="TIME VALUE OF MONEY" lines={["₹1,08,000 next year = ₹1,00,000 today", "The sooner you have it, the more it's worth."]} />
        <Panel x={98} y={240} w={1000} h={190} head="COMPOUNDING" c={C.accent} o={win(3, 4)}>
          <Tx x={128} y={330} s={32} f="head" w={700}>Interest on last year's interest</Tx>
          <Tx x={128} y={385} s={26} f="mono" c={C.dim} o={pi(3, 0.3)}>× 1.08 every year</Tx>
          <Tx x={560} y={385} s={26} f="mono" c={C.accent} o={pi(3, 0.85)}>year 12: ₹2,52,000</Tx>
        </Panel>
        <Tag at={pr([TL.x, TL.road + val / 100000, zY(yr)])} t={rs(Math.round(val / 1000) * 1000)} c={C.good} dx={-30} dy={-70} o={pi(1, 0.5) * mainO * (1 - win(2, 3) * 0.0)} />
        <Panel x={98} y={240} w={1000} h={190} head="DISCOUNTING: RUN IT BACKWARDS" c={C.load} o={pi(4, 0, 14)}>
          <Tx x={128} y={330} s={32} f="head" w={700}>A ₹1 lakh bill in year 12</Tx>
          <Tx x={128} y={385} s={26} f="mono" c={C.dim} o={pi(4, 0.3)}>÷ 1.08 for every year back</Tx>
          <Tx x={620} y={385} s={26} f="mono" c={C.load} o={pi(4, 0.85)}>today: ≈ ₹40,000</Tx>
        </Panel>
        <Tag at={pr([TL.x, TL.road + billV / 100000, zY(billYr)])} t={rs(Math.round(billV / 100) * 100)} c={C.load} dx={40} dy={-80} o={pi(4, 0.2)} />
        <Chip x={98} y={480} a="start" t="far-off bills cost less than their price tag" c={C.load} s={24} o={pi(5, 0.2)} />
        <L4 sc="tvm" />
      </Ov>
    </>
  );
};
// Position of the travelling stack: 0 → 1 in beat 1, then 1 → 12 in beat 3.
const beatPos = (move1: number, run: number) => move1 + run;

/* ---------- 4 · Cash flow diagram ---------- */

export const COAT: [number, number][] = [[0, 28000], [4, 28000], [8, 28000], [12, 28000]];
export const RailLabel: React.FC<{pr: (p: V3) => [number, number]; y: number; t: string; c: string; o: number; yr?: number}> = ({pr, y, t, c, o, yr = 0.5}) => {
  if (o <= 0.01) return null;
  const [x, yy] = pr(yearPt(yr, y));
  const w = tw(t, 18) * 1.05 + 18 * 1.4;
  return (
    <g opacity={o}>
      <rect x={x} y={yy - 30 - 17} width={w} height={34} rx={17} fill={C.bg} fillOpacity={0.9} />
      <Chip x={x} y={yy - 30} a="start" t={t} c={c} s={18} />
    </g>
  );
};

export const P4Cfd: React.FC = () => {
  const {f, pi, span, win} = useS();
  const cam = rig([{t: 0, ...TLCAM}], f);
  const pr = projector(cam);
  const railB = span(0, 0.2, 0.7);
  const railA = span(2, 0.0, 0.3);
  const glow = pi(4, 0.25);
  return (
    <>
      <World cam={cam} sh={26} gy={-1.6} fog={[70, 190]}>
        <Bg4 hq={0} />
        <RoofFinish coat={1} wear={1} />
        <Marks o={1 - pi(0, 0.6)} />
        <Rail y={TL.yB} k={railB} />
        <Rail y={TL.yA} k={railA} />
        <Flow n={1} y={TL.yB} v={30000} o={win(1, 2) * pi(1, 0.35)} />
        <Flow n={3} y={TL.yB} v={30000} up o={win(1, 2) * pi(1, 0.6)} />
        {COAT.map(([n, v], i) => <Flow key={n} n={n} y={TL.yA} v={v} o={pi(2, 0.2 + i * 0.15)} c={glow > 0.01 ? "#ff7b6b" : undefined} />)}
        <Flow n={0} y={TL.yB} v={65000} o={pi(3, 0.25)} />
      </World>
      <Ov>
        <Years pr={pr} o={railB} hl={0} />
        <Say o={win(0, 1)} y={240} w={1000} head="CASH FLOW DIAGRAM" lines={["A time line, marked in years."]} />
        <Tag at={pr(yearPt(0, TL.yB))} t="year 0 = today" c={C.accent} dx={40} dy={-110} o={win(1, 2) * pi(1, 0.05)} />
        <Tag at={pr([TL.x, TL.yB - 0.66, zY(1)])} t="paid out ↓" c={C.load} dx={60} dy={60} o={win(1, 2) * pi(1, 0.4)} />
        <Tag at={pr([TL.x, TL.yB + 0.66, zY(3)])} t="in, or saved ↑" c={C.good} dx={60} dy={-60} o={win(1, 2) * pi(1, 0.65)} />
        <RailLabel pr={pr} y={TL.yA} t="CHEAP COATING" c={C.ink} o={railA} />
        <RailLabel pr={pr} y={TL.yB} t="MEMBRANE" c={C.blue} o={pi(3, 0.1)} />
        {COAT.map(([n, v], i) => {
          const [x, y] = pr([TL.x, TL.yA - v / TL.k, zY(n)]);
          return <Tx key={n} x={x + 14} y={y + 4} s={18} f="mono" c={C.load} o={pi(2, 0.3 + i * 0.15)}>₹28k</Tx>;
        })}
        {(() => {
          const [x, y] = pr([TL.x, TL.yB - 65000 / TL.k, zY(0)]);
          return <Tx x={x + 14} y={y + 4} s={18} f="mono" c={C.load} o={pi(3, 0.35)}>₹65k</Tx>;
        })()}
        <Say o={pi(4, 0.4)} y={240} w={1000} head="WHAT THE FAMILY MISSED" c={C.load} lines={["Lots of small arrows can add up", "to more than one big one."]} />
        <L4 sc="cfd" />
      </Ov>
    </>
  );
};

/* ---------- 5 · Equivalence ---------- */

const pw = (v: number, n: number) => v / Math.pow(G, n);
const PW_COAT = COAT.reduce((a, [n, v]) => a + pw(v, n), 0); // ≈ 74,800
const AW_COAT = 8450, AW_MEM = 7590;

export const P4Equiv: React.FC = () => {
  const {f, at, pi, span, win} = useS();
  const cam = rig([{t: 0, ...TLCAM}, {t: at(9, 0.1), d: 130, ...ROOF4}], f);
  const pr = projector(cam);
  const slide = span(3, 0.2, 0.9) * 0.6 + span(4, 0.05, 0.5) * 0.4; // 0 → 1: arrows reach year 0
  const stackT = span(4, 0.35, 0.65);
  const awT = span(5, 0.1, 0.55);
  const fwT = span(7, 0.1, 0.7);
  const pwO = 1 - awT;
  const awO = awT * (1 - fwT);
  const mem = span(9, 0.45, 0.95);
  // coating arrows sliding back to year 0, shrinking by discounting, then stacking end to end
  let off = 0;
  const coat = COAT.map(([n, v]) => {
    const at0 = lerp(n, 0, slide);
    const val = pw(v, n - at0);
    const y = TL.yA - off * stackT;
    off += pw(v, n) / TL.k;
    return {n: at0, v: val, y};
  });
  return (
    <>
      <World cam={cam} sh={26} gy={-1.6} fog={[70, 190]}>
        <Bg4 hq={0} />
        <RoofFinish coat={1 - mem} wear={1} mem={mem} />
        <Rail y={TL.yA} />
        <Rail y={TL.yB} />
        {coat.map((a, i) => <Flow key={i} n={a.n} y={a.y} v={a.v} o={pwO} />)}
        <Flow n={0} y={TL.yB} v={65000} o={pwO} />
        {Array.from({length: 15}, (_, i) => i + 1).map((n) => (
          <React.Fragment key={n}>
            <Flow n={n} y={TL.yA} v={AW_COAT} o={awO * span(5, 0.1 + n * 0.02, 0.2 + n * 0.02)} />
            <Flow n={n} y={TL.yB} v={AW_MEM} o={awO * span(5, 0.15 + n * 0.02, 0.25 + n * 0.02)} />
          </React.Fragment>
        ))}
        <Flow n={lerp(0, 15, fwT)} y={TL.yA} v={PW_COAT * Math.pow(G, 15 * fwT)} s={1 / 3} o={fwT * (1 - pi(9, 0.05))} />
        <Flow n={lerp(0, 15, fwT)} y={TL.yB} v={65000 * Math.pow(G, 15 * fwT)} s={1 / 3} o={fwT * (1 - pi(9, 0.05))} />
      </World>
      <Ov>
        <Years pr={pr} o={1 - pi(9, 0.05)} />
        <RailLabel pr={pr} y={TL.yA} t="CHEAP COATING" c={C.ink} o={1 - pi(9, 0.05)} />
        <RailLabel pr={pr} y={TL.yB} t="MEMBRANE" c={C.blue} o={1 - pi(9, 0.05)} yr={2.4} />
        <Panel x={98} y={225} w={1000} h={200} head="FIRST TRY: JUST ADD THEM" c={C.load} o={win(0, 1)}>
          <Tx x={128} y={310} s={28} f="mono">Coating 4 × ₹28,000 = ₹1,12,000</Tx>
          <Tx x={128} y={356} s={28} f="mono" c={C.blue}>Membrane ₹65,000</Tx>
          <Chip x={128} y={398} a="start" t="✗ counts a rupee in year 12 like a rupee today" c={C.load} s={22} o={pi(0, 0.45)} />
        </Panel>
        <Ask q="How do you put them on the same footing?" o={win(1, 3)} y={250} w={1000} />
        <Say o={win(3, 4)} y={240} w={1000} head="MOVE EVERY ARROW TO THE SAME MOMENT" lines={["Using interest. Only then add them."]} />
        <Sheet x={98} y={222} w={760} title="EQUIVALENT WORTH AT 8%" o={pi(4, 0.4) * (1 - pi(9, 0.1))} hlCol={pi(8, 0.1) > 0.5 ? 2 : -1} hlc={C.good}
          cols={[{t: "", w: 250}, {t: "COATING", w: 230, a: "end"}, {t: "MEMBRANE", w: 230, a: "end"}]}
          rows={[
            {cells: ["Present worth", rs(Math.round(PW_COAT / 100) * 100), "₹65,000"], o: pi(4, 0.6)},
            {cells: ["Annual worth", "₹8,450 / yr", "₹7,590 / yr"], o: pi(5, 0.5)},
            {cells: ["Future worth (yr 15)", "≈ ₹2.37 lakh", "≈ ₹2.06 lakh"], o: pi(7, 0.6)},
          ]} />
        <Chip x={900} y={268} a="start" t="lower PW wins (for costs)" c={C.good} s={22} o={win(4, 5) * pi(4, 0.75)} />
        <Chip x={900} y={268} a="start" t="like the EMI on a loan" c={C.accent} s={22} o={win(5, 6) * pi(5, 0.6)} />
        <Chip x={900} y={268} a="start" t="each option over its own life" c={C.accent} s={22} o={win(6, 7) * pi(6, 0.1)} />
        <Chip x={900} y={268} a="start" t="arrows drawn at ⅓ scale" c={C.dim} s={20} o={win(7, 8) * pi(7, 0.5)} />
        <Chip x={900} y={268} a="start" t="same winner, all three ways" c={C.good} s={22} o={win(8, 9) * pi(8, 0.3)} />
        {(() => {
          const [x, y] = pr([TL.x, TL.yA - PW_COAT / TL.k, zY(0)]);
          return <Tx x={x + 16} y={y + 4} s={18} f="mono" c={C.load} o={win(4, 5) * pi(4, 0.65)}>PW ≈ ₹74,800</Tx>;
        })()}
        <g opacity={win(6, 7) * pi(6, 0.2)}>
          {[0, 4, 8, 12].map((n) => {
            const [x0, y0] = pr(yearPt(n, TL.yA - 0.5)), [x1] = pr(yearPt(Math.min(n + 4, 15), TL.yA - 0.5));
            return <path key={n} d={`M${x0 + 4},${y0 - 8} L${x0 + 4},${y0} L${x1 - 4},${y0} L${x1 - 4},${y0 - 8}`} fill="none" stroke={C.accent} strokeWidth={2.5} />;
          })}
          {(() => {
            const [x0, y0] = pr(yearPt(0, TL.yB - 0.5)), [x1] = pr(yearPt(15, TL.yB - 0.5));
            return <path d={`M${x0 + 4},${y0 - 8} L${x0 + 4},${y0} L${x1 - 4},${y0} L${x1 - 4},${y0 - 8}`} fill="none" stroke={C.blue} strokeWidth={2.5} />;
          })()}
          <Tx x={pr(yearPt(2, TL.yA - 0.5))[0]} y={pr(yearPt(2, TL.yA - 0.5))[1] + 24} s={18} f="mono" a="middle" c={C.accent}>one coat: 4 yr</Tx>
          <Tx x={pr(yearPt(7.5, TL.yB - 0.5))[0]} y={pr(yearPt(7.5, TL.yB - 0.5))[1] + 24} s={18} f="mono" a="middle" c={C.blue}>one membrane: 15 yr</Tx>
        </g>
        <Say o={win(8, 9) * pi(8, 0.5)} y={560} x={98} w={760} head="EQUIVALENCE" c={C.good} lines={["Different amounts, different times,", "worth the same."]} />
        <Tag at={pr([-0.5, RT + 0.04, 0.6])} t="membrane laid in year 8" c={C.good} dx={60} dy={-120} o={pi(9, 0.7)} />
        <L4 sc="equiv" />
      </Ov>
    </>
  );
};

export {clamp01, ROOF};
