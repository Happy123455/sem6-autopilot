// PPV Unit 1, scenes 1–4: cold open, units, approximate estimates, measurement and abstract sheets.
// One plot, one house, one street throughout.
import React from "react";
import {C, clamp01, useS, Tx, Chip} from "./kit";
import {World, rig, projector, Tag, Title, Drops, Ov, V3, BoxB, Rod} from "./k3";
import {Folk, Bill} from "./u5w";
import {House, Layer, Street, Neighbour, Hostel, Shed, Ledger, Ask, Say, Sheet, rain, HX, HZ, T, PH, NEIGH, SHED} from "./ppvw";

export const HOME = {pos: [12, 8, 17] as V3, look: [2.6, 1.7, 0] as V3, fov: 34};

const Family: React.FC<{o: number}> = ({o}) => (
  <>
    <Folk p={[1.6, 0, 6.6]} o={o} c={C.accent} />
    <Folk p={[2.3, 0, 6.9]} o={o} c={C.blue} />
    <group scale={0.7} position={[2.95, 0, 7.0]}>
      <Folk p={[0, 0, 0]} o={o} c={C.good} />
    </group>
  </>
);

/* ---------- 1 · Intro (cold open) ---------- */

export const P1Intro: React.FC = () => {
  const {f, at, pi, span, win} = useS();
  const cam = rig([{t: 0, pos: [17, 7, 21], look: [0.5, 1.9, 0], fov: 32}, {t: at(2, 0), d: 90, pos: [15, 9, 22], look: [2.4, 1.6, 0.5], fov: 34}, {t: at(4, 0.5), d: 120, ...HOME}], f);
  const pr = projector(cam);
  const stopped = 3.0 * (1 - span(2, 0.0, 0.3));
  const ghostH = 3.0 * span(3, 0.0, 0.5);
  const wet = 1 - pi(2, 0.15, 30);
  return (
    <>
      <World cam={cam} sh={16} exposure={1 - 0.25 * wet}>
        <Street />
        {stopped > 0.02 ? <House h={stopped} fills={0} /> : null}
        {ghostH > 0.02 ? <House h={ghostH} ghost={1} /> : null}
        <Drops pts={rain(f, 380, wet)} r={0.03} c={C.water} o={0.7 * wet} />
        <Family o={pi(2, 0.45)} />
      </World>
      <Ov>
        <Bill x={1260} y={250} t="Work stopped: money ran out" amt="no roof" o={win(0, 2) * pi(0, 0.3)} />
        <g opacity={pi(1, 0.1, 20) * (1 - pi(2, 0.15, 20))}>
          <Title kicker="PPV · UNIT 1" l1="Introduction" l2="to Estimation" chip="estimates · IS 1200" />
        </g>
        <Tag at={pr([0, 4.2, 0])} t="₹ ?" s={34} dx={70} dy={-70} c={C.accent} o={pi(3, 0.4) * (1 - pi(5, 0))} />
        <g opacity={pi(4, 0.05) * (1 - pi(5, 0.05))}>
          <Chip x={98} y={300} a="start" t="Too high → the bank says no" c={C.load} s={28} />
          <Chip x={98} y={380} a="start" t="Too low → it stops halfway" c={C.load} s={28} o={pi(4, 0.45)} />
        </g>
        <Say o={pi(5, 0.05)} head="ESTIMATE" lines={["The probable cost of the work,", "worked out before it's built."]} />
        <Ledger sc="intro" />
      </Ov>
    </>
  );
};

/* ---------- 2 · Units ---------- */

const QUOTES: [string, string][] = [["Painter A", "₹ per litre"], ["Painter B", "₹ per room"], ["Painter C", "₹ per day"]];

export const P1Units: React.FC = () => {
  const {f, at, pi, win} = useS();
  const cam = rig([{t: 0, ...HOME}, {t: at(3, 0), d: 120, pos: [13, 8.5, 16], look: [2.2, 1.7, 0.5], fov: 34}, {t: at(7, 0), d: 80, pos: [12, 7, 18], look: [1.6, 1.2, 1.5], fov: 34}], f);
  const pr = projector(cam);
  const H = 3.0;
  const vol = win(3, 4), area = win(4, 5), len = win(5, 6), num = win(6, 7), kg = win(7, 8);
  return (
    <>
      <World cam={cam} sh={16}>
        <Street />
        <House H={H} ghost={1} />
        <Layer w={T + 0.02} y0={PH} y1={PH + H} c={C.accent} o={0.55 * vol} />
        <BoxB a={[-HX - 0.15, PH, HZ + 0.155]} b={[HX + 0.15, PH + H, HZ + 0.175]} c={C.good} o={0.6 * area} cast={false} />
        <BoxB a={[-HX + 0.15, PH + 0.01, -HZ + 0.15]} b={[HX - 0.15, PH + 0.04, HZ - 0.15]} c={C.good} o={0.45 * area} cast={false} />
        <Rod a={[-HX - 0.15, PH + 0.12, HZ + 0.2]} b={[HX + 0.15, PH + 0.12, HZ + 0.2]} r={0.05} c={C.blue} o={len} />
        <Rod a={[HX + 0.2, PH + 0.12, HZ + 0.15]} b={[HX + 0.2, PH + 0.12, -HZ - 0.15]} r={0.05} c={C.blue} o={len} />
        {kg > 0.01 ? [0, 1, 2, 3, 4, 5].map((i) => <Rod key={i} a={[-4.6, 0.08 + (i % 2) * 0.07, 4.2 + i * 0.12]} b={[-0.6, 0.08 + (i % 2) * 0.07, 4.2 + i * 0.12]} r={0.035} c={C.steel} o={kg} />) : null}
      </World>
      <Ov>
        {QUOTES.map(([a, b], i) => (
          <g key={a} opacity={pi(0, 0.3 + i * 0.12) * (1 - pi(2, 0.1))}>
            <rect x={98} y={270 + i * 120} width={460} height={96} rx={16} fill={C.panel} fillOpacity={0.94} stroke={C.line} strokeWidth={2} />
            <Tx x={124} y={306 + i * 120} s={20} f="mono" c={C.dim}>{a.toUpperCase()}</Tx>
            <Tx x={124} y={344 + i * 120} s={30} f="head" w={700}>{b}</Tx>
            <Tx x={530} y={330 + i * 120} s={44} f="head" w={700} a="end" c={C.load} o={pi(1, 0.35)}>?</Tx>
          </g>
        ))}
        <Chip x={98} y={650} a="start" t="Can't compare them" c={C.load} s={26} o={pi(1, 0.5) * (1 - pi(2, 0.1))} />
        <Tag at={pr([-2, PH + 2.6, HZ])} t="fills space → cubic metres" dx={-60} dy={-120} c={C.accent} o={vol} />
        <Tag at={pr([1, PH + 2.4, HZ + 0.2])} t="covers a surface → square metres" dx={-40} dy={-150} c={C.good} o={area} />
        <Tag at={pr([3.8, PH + 0.12, HZ + 0.2])} t="runs along a line → running metres" dx={60} dy={110} c={C.blue} o={len} />
        <Tag at={pr([-2.6, PH + 1.05, HZ + 0.2])} t="1" dx={-50} dy={-70} c={C.accent} o={num} />
        <Tag at={pr([2.5, PH + 1.5, HZ + 0.2])} t="2" dx={40} dy={-80} c={C.accent} o={num * pi(6, 0.2)} />
        <Tag at={pr([HX + 0.2, PH + 2.55, 0])} t="3 · come whole → count them" dx={-60} dy={-150} c={C.accent} o={num * pi(6, 0.4)} />
        <Tag at={pr([-2.6, 0.15, 4.5])} t="sold by weight → kilograms" dx={-40} dy={90} c={C.steel} o={kg} />
        <Say o={pi(8, 0.05)} head="THE RULE" lines={["Measure it the way it's bought,", "and the way it's built."]} />
        <Ledger sc="units" />
        {f < 0 ? <Tx x={0} y={0}>{at(0)}</Tx> : null}
      </Ov>
    </>
  );
};

/* ---------- 3 · Approximate estimates ---------- */

const NEIV = {pos: [-6.5, 7, 15] as V3, look: [-14, 2.2, -1] as V3, fov: 34};
const HOSV = {pos: [9, 8, 21] as V3, look: [16.5, 4.6, -2] as V3, fov: 36};
const SHEDV = {pos: [3, 13, 6] as V3, look: [2.2, 3.2, -24] as V3, fov: 36};

export const P1Approx: React.FC = () => {
  const {f, at, pi, win, span} = useS();
  const cam = rig([
    {t: 0, ...HOME},
    {t: at(1, 0.05), d: 70, ...NEIV},
    {t: at(2, 0.1), d: 70, ...HOME},
    {t: at(5, 0), d: 70, ...HOSV},
    {t: at(8, 0), d: 70, ...SHEDV},
    {t: at(9, 0), d: 70, pos: [12, 7.5, 16], look: [1.5, 1.6, 0.5], fov: 34},
    {t: at(10, 0.2), d: 90, ...HOME},
  ], f);
  const pr = projector(cam);
  const H = 3 + 0.6 * pi(3, 0.25, 40);
  const floor = win(2, 3);
  const band = pi(3, 0.3) * (1 - pi(4, 0.2));
  const cube = pi(4, 0.15) * (1 - pi(5, 0));
  const svc = pi(7, 0.05) * (1 - pi(8, 0.1));
  const bays = 1 + 3 * span(8, 0.3, 0.8);
  const slice = pi(9, 0.05) * (1 - pi(10, 0.1));
  const sweep = span(9, 0.45, 0.9);
  // the centre line, traced as the "× total length" sweep
  const cl: [V3, V3][] = [[[-HX, 0, HZ], [HX, 0, HZ]], [[HX, 0, HZ], [HX, 0, -HZ]], [[HX, 0, -HZ], [-HX, 0, -HZ]], [[-HX, 0, -HZ], [-HX, 0, HZ]], [[0, 0, HZ], [0, 0, -HZ]]];
  const lens = cl.map(([a, b]) => Math.hypot(b[0] - a[0], b[2] - a[2]));
  const tot = lens.reduce((a, b) => a + b, 0);
  let left = sweep * tot;
  const yTop = PH + H + 0.08;
  return (
    <>
      <World cam={cam} sh={26}>
        <Street />
        <Neighbour glow={win(1, 3)} />
        <Hostel k={pi(5, 0, 40)} />
        <Shed n={bays} hlBay={win(8, 9) > 0.5 ? 0 : -1} />
        <House H={H} ghost={1} />
        <BoxB a={[-HX - 0.15, PH + 0.02, -HZ - 0.15]} b={[HX + 0.15, PH + 0.06, HZ + 0.15]} c={C.accent} o={0.6 * floor} cast={false} />
        <Layer w={T + 0.03} y0={PH + 3} y1={PH + H} c={C.load} o={0.75 * band} />
        <BoxB a={[-HX - 0.15, 0.01, -HZ - 0.15]} b={[HX + 0.15, PH + H, HZ + 0.15]} c={C.accent} o={0.22 * cube} cast={false} />
        <BoxB a={[-HX - 0.2, 0, HZ - 0.2]} b={[-HX + 0.8, PH + H, HZ + 0.2]} c={C.accent} o={0.8 * slice} />
        {slice > 0.01
          ? cl.map(([a, b], i) => {
              const k = clamp01(left / lens[i]);
              left -= lens[i];
              if (k <= 0) return null;
              const e: V3 = [a[0] + (b[0] - a[0]) * k, yTop, a[2] + (b[2] - a[2]) * k];
              return <Rod key={i} a={[a[0], yTop, a[2]]} b={e} r={0.07} c={C.accent} o={slice} />;
            })
          : null}
      </World>
      <Ov>
        <Tag at={pr([0, PH + 3.3, HZ])} t="only the size is known" dx={60} dy={-90} c={C.blue} o={win(0, 1)} />
        <Tag at={pr([NEIGH.x + 1, 3.6, NEIGH.z])} t="last year's cost ÷ its floor area = ₹ per m²" dx={60} dy={-90} c={C.accent} o={win(1, 2)} />
        <Tag at={pr([-1, PH + 0.06, 0])} t="× our floor area: plinth area method" dx={-40} dy={-150} c={C.accent} o={floor} />
        <Tag at={pr([-2, PH + 3.3, HZ])} t="same floor, more wall" dx={-40} dy={-110} c={C.load} o={band} />
        <Tag at={pr([1, PH + H, HZ])} t="₹ per m³: cube rate method" dx={60} dy={-90} c={C.accent} o={cube} />
        <Ask q="How would you price a hostel?" o={pi(5, 0.45) * (1 - pi(7, 0.05))} />
        <Chip x={98} y={520} a="start" t="= the service unit method" c={C.good} s={26} o={svc * pi(7, 0.75)} />
        <g opacity={svc * pi(7, 0.45)}>
          <Chip x={98} y={300} a="start" t="hostel → per bed" c={C.accent} s={26} />
          <Chip x={98} y={370} a="start" t="hospital → per patient" c={C.accent} s={26} />
          <Chip x={98} y={440} a="start" t="school → per student" c={C.accent} s={26} />
        </g>
        <Tag at={pr([SHED.x0 + SHED.bay / 2, 6.3, SHED.z])} t="price one bay × number of bays: bay method" dx={60} dy={-80} c={C.accent} o={win(8, 9) * pi(8, 0.2)} />
        <Tag at={pr([-HX + 0.3, PH + 2.5, HZ])} t="₹ per running metre of wall" dx={-60} dy={-120} c={C.accent} o={slice * (1 - pi(9, 0.45))} />
        <Tag at={pr([HX, yTop, 0])} t="× total wall length: approximate quantity method" dx={-80} dy={-130} c={C.accent} o={slice * pi(9, 0.5)} />
        <Say o={pi(10, 0.05)} head="APPROXIMATE ESTIMATES" lines={["Quick figures, before drawings:", "to decide if it's worth it,", "and to get the money approved."]} />
        <Ledger sc="approx" />
      </Ov>
    </>
  );
};

/* ---------- 4 · Measurement and abstract sheets ---------- */

const MCOLS = [{t: "ITEM", w: 226}, {t: "NO.", w: 56}, {t: "L", w: 92, a: "end" as const}, {t: "B", w: 76, a: "end" as const}, {t: "H", w: 76, a: "end" as const}, {t: "QTY", w: 126, a: "end" as const}];
const ACOLS = [{t: "ITEM", w: 170}, {t: "QTY", w: 128, a: "end" as const}, {t: "RATE", w: 120, a: "end" as const}, {t: "AMOUNT", w: 150, a: "end" as const}];

export const P1Sheets: React.FC = () => {
  const {f, at, pi, win} = useS();
  const cam = rig([{t: 0, ...HOME}, {t: 10, d: at(6, 1), pos: [15, 9, 20], look: [0.5, 1.8, 0], fov: 34}], f);
  const H = 3.6;
  const messy = pi(1, 0.05) * (1 - pi(3, 0.2));
  const bad = pi(2, 0.3);
  const split = pi(3, 0.35, 24);
  const newRate = pi(6, 0.35, 20);
  const rate = newRate > 0.5 ? "₹7,400" : "₹7,000";
  const amt = newRate > 0.5 ? "₹2,77,352" : "₹2,62,360";
  return (
    <>
      <World cam={cam} sh={16}>
        <Street />
        <Neighbour />
        <Hostel />
        <Shed />
        <House H={H} ghost={1 - 0.45 * pi(0, 0.2, 40)} />
      </World>
      <Ov>
        <rect x={0} y={0} width={1460} height={1080} fill="url(#lscrim)" opacity={0.85 * Math.max(messy, split)} />
        <Say o={win(0, 1)} head="DETAILED ESTIMATE" lines={["Item by item, from the drawings."]} />
        <Sheet
          x={98} y={270} w={1080} title="ONE BIG PAGE" o={messy} c={bad > 0.5 ? C.load : C.line} hlc={C.load}
          cols={[{t: "ITEM", w: 260}, {t: "MEASURE AND PRICE, ALL TOGETHER", w: 620}, {t: "AMOUNT", w: 170, a: "end"}]}
          rows={[
            {cells: ["Earthwork", "1 × 35.0 × 0.9 × 0.9  @ ₹320", "₹9,072"], o: pi(1, 0.1)},
            {cells: ["Brickwork, long walls", "2 × 10.3 × 0.3 × 3.6  @ ₹7,000", "₹1,55,736"], o: pi(1, 0.2), hl: bad > 0.5 ? [1, 2] : []},
            {cells: ["Brickwork, short walls", "3 × 4.7 × 0.3 × 3.6  @ ₹7,000", "₹1,06,596"], o: pi(1, 0.3), hl: bad > 0.5 ? [1, 2] : []},
            {cells: ["Brick plinth", "… × 0.45  @ ₹7,000", "₹…"], o: pi(1, 0.4), hl: bad > 0.5 ? [1, 2] : []},
            {cells: ["Plaster", "… @ ₹260", "₹…"], o: pi(1, 0.5)},
          ]}
        />
        <Chip x={98} y={700} a="start" t="Brick rate changed → redo every line" c={C.load} s={26} o={pi(2, 0.4) * (1 - pi(3, 0.2))} />
        <g opacity={split} transform={`translate(${(1 - split) * 200} 0)`}>
          <Sheet
            x={98} y={270} w={690} title="MEASUREMENT SHEET · how much?" c={C.blue} o={pi(4, 0)}
            cols={MCOLS}
            rows={[
              {cells: ["Brickwork: long walls", "2", "10.30", "0.30", "3.60", "22.25 m³"], o: pi(4, 0.3)},
              {cells: ["Brickwork: short walls", "3", "4.70", "0.30", "3.60", "15.23 m³"], o: pi(4, 0.45)},
              {cells: ["Plaster: outer face", "1", "31.20", "—", "3.60", "112.32 m²"], o: pi(4, 0.6)},
            ]}
          />
          <Sheet
            x={812} y={270} w={636} title="ABSTRACT SHEET · how much money?" c={C.good} o={pi(5, 0)} hlCol={newRate > 0.01 ? 2 : -1}
            cols={ACOLS}
            rows={[
              {cells: ["Brickwork", "37.48 m³", rate, amt], o: pi(5, 0.3), hl: newRate > 0.5 ? [2, 3] : []},
              {cells: ["Plaster", "112.32 m²", "₹260", "₹29,203"], o: pi(5, 0.45)},
            ]}
          />
          <Chip x={98} y={590} a="start" t="quantities: unchanged ✓" c={C.good} s={24} o={pi(6, 0.5)} />
          <Chip x={812} y={590} a="start" t="new rate: change one column" c={C.accent} s={24} o={pi(6, 0.4)} />
        </g>
        <Ledger sc="sheets" />
        {f < 0 ? <Tx x={0} y={0}>{at(0)}</Tx> : null}
      </Ov>
    </>
  );
};
