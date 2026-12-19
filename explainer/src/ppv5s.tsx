// PPV Unit 5, short version: twelve beats on one sunny plot. No panels: the story is told by the
// house, the people and a pile of notes in the yard.
import React from "react";
import {C, clamp01, lerp, useS} from "./kit";
import {rig, projector, V3, Cam, ease, BoxB, Rod} from "./k3";
import {
  DayWorld, Street, Home, Hood, Man, Actor, Notes, Fly, Leaf, Stream, Bills, Board, Jar, Coin, Pump, Cart, ShopPlot, Bank, Book, Plank, Lab, Over,
  stackTop, mixv, walkAt, RT, LAYER_H, SHOP, BANK, GATE,
} from "./ppv5sw";
import {HX, HZ, PH} from "./ppvw";
import {WornPath, BackGate, PATH} from "./ppv5w";

/* ---------- places and people ---------- */

const STK: V3 = [2.6, 0, 4.6]; // the asking-price pile
const VAL: V3 = [4.2, 0, 4.6]; // the value pile
const BILLS: V3 = [1.5, 0, 5.6];
const ME: V3 = [2.4, 0, 7.7]; // you, at the gate
const GATEP: V3 = [-0.7, 0, 7.5];
const J: V3 = [4.4, RT + 0.03, 2.0]; // the roof jar
const PORCH: V3 = [-1.6, 1.3, 3.6];
const YOU = {shirt: "#e07b39", pants: "#3b3f4a"};
const VALUER = {shirt: "#6c5aa8", pants: "#2b2f3a", hair: "#5a5550"};
const BUYER = {shirt: "#5d6670", pants: "#2a2d33"};
const HOME: Cam = {pos: [11.5, 5.2, 16.5], look: [2.6, 1.5, 4.0], fov: 38};
const up = (p: V3, d: number): V3 => [p[0], p[1] + d, p[2]];

// A pile that changes in steps; each step animates over 14 frames. Bundles taken off fly to `to`
// (or up and away); bundles added fly in from `from`.
type Step = {f: number; dv: number; to?: V3; from?: V3};
const pileV = (f: number, v0: number, steps: Step[]) => steps.reduce((v, s) => v + s.dv * ease((f - s.f) / 14), v0);
const Flights: React.FC<{f: number; p: V3; v0: number; steps: Step[]; s?: number}> = ({f, p, v0, steps, s = 1}) => (
  <>
    {steps.map((st, i) => {
      const before = pileV(st.f, v0, steps);
      if (st.dv < 0) {
        const t = (f - st.f) / 30;
        const a = stackTop(p, before + st.dv / 2, s);
        const b = st.to ?? [p[0] + 2.2, p[1] + 3.2, p[2] - 1.5];
        return <Fly key={i} a={a} b={b} t={t} s={s} o={st.to ? 1 : 1 - clamp01((t - 0.5) / 0.5)} />;
      }
      const t = (f - (st.f - 26)) / 26;
      const a = st.from ?? [p[0] - 2, p[1] + 3, p[2] + 1];
      return <Fly key={i} a={a} b={stackTop(p, before, s)} t={t} s={s} o={st.from ? 1 : clamp01(t * 3)} />;
    })}
  </>
);
const You: React.FC<{f: number; keys?: [number, V3][]; o?: number; face?: number}> = ({f, keys, o = 1, face = Math.PI}) =>
  keys ? <Actor f={f} keys={keys} face={face} o={o} {...YOU} /> : <Man p={ME} rot={face} o={o} {...YOU} />;
const fadeIO = (f: number, a: number, b: number, d = 8) => clamp01((f - a) / d) * clamp01((b - f) / d);
const swing = (t: number, n = 2, amp = 1.0) => 0.65 + amp * Math.sin(t * Math.PI * 2 * n);
const Top: React.FC<{t: string; o: number}> = ({t, o}) => <Lab at={[960, 120]} t={t} s={50} o={o} dy={0} />;

/* ---------- 1 · hook ---------- */
export const S1Hook: React.FC = () => {
  const {f, at, pi, span} = useS();
  const cam = rig([{t: 0, pos: [19, 12.5, 30], look: [1.5, 1.2, 1], fov: 40}, {t: 0, d: 260, pos: HOME.pos, look: HOME.look, fov: HOME.fov}], f);
  const pr = projector(cam);
  const lapse = span(2, 0.05, 0.62);
  const v = 14 * ease(span(1, 0.3, 0.85)) - 5 * pi(2, 0.74, 30);
  const t0 = at(2, 0.08);
  const buyers = [0, 1, 2].map((i) => {
    const s = t0 + i * 36;
    const keys: [number, V3][] = [[s, [-5.5, 0, 9.1]], [s + 26, [-0.7, 0, 9.1]], [s + 32, GATEP], [s + 48, GATEP], [s + 54, [-0.7, 0, 9.1]], [s + 80, [5.5, 0, 9.1]]];
    return {keys, o: fadeIO(f, s, s + 80), look: [{shirt: "#3f8f6b"}, {shirt: "#b5485d"}, {shirt: "#3d6fb0"}][i]};
  });
  const dS = at(2, 0.44);
  return (
    <>
      <DayWorld cam={cam} sunA={swing(lapse, 2, 0.9)}>
        <Street />
        <Home />
        <Hood />
        <Board a="FOR SALE" />
        <You f={f} />
        <Bills p={BILLS} k={span(1, 0.0, 0.55)} f={f} />
        <Notes p={STK} v={v} />
        {[0, 1, 2, 3, 4].map((k) => <Fly key={k} a={stackTop(STK, 13.5 - k)} b={[STK[0] + 1.5, 5, STK[2] - 3]} t={(f - at(2, 0.74) - k * 5) / 28} o={1 - clamp01((f - at(2, 0.74) - k * 5 - 14) / 14)} />)}
        {buyers.map((b, i) => <Actor key={i} f={f} keys={b.keys} o={b.o} face={Math.PI} {...b.look} />)}
        <Actor f={f} keys={[[dS, [6.5, 0, 9.1]], [dS + 34, [-0.7, 0, 9.1]], [dS + 40, GATEP]]} face={Math.PI} o={clamp01((f - dS) / 8)} {...BUYER} />
      </DayWorld>
      <Over>
        <Lab at={pr(up(stackTop(STK, 14), 0.4))} t="₹14 lakh" o={pi(1, 0.7) * (1 - pi(2, 0.72, 10))} />
        <Lab at={pr(up(stackTop(STK, 9), 0.4))} t="₹9 lakh" c="#ff9a8a" o={pi(2, 0.8)} />
        <Top t="6 months later" o={pi(2, 0.02) * (1 - pi(2, 0.6))} />
      </Over>
    </>
  );
};

/* ---------- 2 · cost, price, value ---------- */
const VPC: Cam = {pos: [8.8, 4.1, 14.8], look: [1.8, 1.3, 5.0], fov: 38};
export const S2Vpc: React.FC = () => {
  const {f, at, pi} = useS();
  const cam = rig([{t: 0, ...HOME}, {t: 0, d: 140, ...VPC}], f);
  const pr = projector(cam);
  const ghost = pi(0, 0.08, 18) * (1 - pi(0, 0.78, 24));
  const shake = at(1, 0.04);
  const vOn = pi(1, 0.55, 24);
  const bob = 11.5 + 2.5 * Math.sin(f / 14);
  const leave = at(2, 0);
  const vk = at(1, 0.78);
  return (
    <>
      <DayWorld cam={cam}>
        <Street />
        <Home />
        <Hood />
        <Board a="FOR SALE" />
        <You f={f} keys={[[0, ME], [shake - 30, ME], [shake, [0.3, 0, 7.6]], [leave + 6, [0.3, 0, 7.6]], [leave + 40, ME]]} face={-Math.PI / 2} />
        <Actor f={f} keys={[[0, GATEP], [leave, GATEP], [leave + 8, [-0.7, 0, 9.1]], [leave + 60, [-9, 0, 9.1]]]} face={Math.PI / 2} o={1 - clamp01((f - leave - 40) / 18)} {...BUYER} />
        <Bills p={BILLS} k={1} f={f} grey={pi(0, 0.3, 30)} />
        <Notes p={STK} v={9} glow={pi(1, 0.08) * (1 - pi(1, 0.45))} o={1 - pi(2, 0.1, 20)} />
        <Notes p={STK} v={14} base={9} o={0.32 * ghost} c="#9a9a9a" />
        <Notes p={VAL} v={bob} o={0.4 * vOn} c="#7fb2ff" glow={0.6} gc="#7fb2ff" />
        <Actor f={f} keys={[[vk, [9, 0, 9.1]], [vk + 70, [-0.7, 0, 9.1]], [vk + 92, [-0.7, 0, 6.0]]]} face={Math.PI} o={clamp01((f - vk) / 8)} carry="clip" {...VALUER} />
      </DayWorld>
      <Over>
        <Lab at={pr(up(stackTop(STK, 14), 0.4))} t="₹14 lakh" c="#d8d8d8" o={ghost} />
        <Lab at={pr(up(stackTop(STK, 9), 0.4))} t="₹9 lakh" c="#ff9a8a" o={(1 - ghost) * (1 - pi(1, 0.5)) * pi(0, 0.85)} />
        <Lab at={pr(up(stackTop(VAL, 14), 0.4))} t="?" s={70} c="#bcd7ff" o={vOn} />
      </Over>
    </>
  );
};

/* ---------- 3 · worn, and out of date ---------- */
const WEAR_STEPS = (at: (i: number, f?: number) => number): Step[] => [
  {f: at(0, 0.5), dv: -0.5},
  {f: at(0, 0.7), dv: -0.5},
  {f: at(0, 0.9), dv: -0.5},
  {f: at(1, 0.55), dv: -0.5},
  {f: at(1, 0.64), dv: -0.5},
  {f: at(1, 0.84), dv: -0.4},
  {f: at(1, 0.92), dv: -0.3},
  {f: at(3, 0.3), dv: -0.8},
];
const TOPC: Cam = {pos: [1.5, 16, 12.5], look: [0, 0.3, -0.2], fov: 42};
export const S3Wear: React.FC = () => {
  const {f, at, pi, span} = useS();
  const cam = rig([
    {t: 0, ...VPC},
    {t: at(0, 0.05), d: 90, pos: [10.5, 4.6, 14.5], look: [2.2, 1.6, 3.2], fov: 38},
    {t: at(1, 0.2), d: 60, pos: [8.6, 3.0, 11.8], look: [3.4, 1.0, 4.4], fov: 38},
    {t: at(2, 0), d: 60, ...TOPC},
    {t: at(3, 0.1), d: 70, ...HOME},
  ], f);
  const pr = projector(cam);
  const steps = WEAR_STEPS(at);
  const settle = pi(0, 0.0, 30);
  const v = lerp(11.5 + 2.5 * Math.sin(f / 14), 13, settle);
  const vv = pileV(f, v, steps);
  const lift = 5.5 * ease(span(2, 0, 0.12)) * (1 - ease(span(3, 0.35, 0.9)));
  const roofO = 1 - clamp01(span(2, 0.04, 0.12) * (1 - span(3, 0.35, 0.9))) ;
  const roofShow = Math.min(roofO, 1);
  const cS = at(2, 0.2);
  const couple = (dx: number, lag: number, look: object) => {
    const s = cS + lag;
    const keys: [number, V3][] = [
      [s, [-0.7 + dx, 0, 8.4]], [s + 18, [-0.7 + dx, 0, 6.2]], [s + 34, [-2.6 + dx, 0, 4.2]], [s + 44, [-2.6 + dx, PH, 2.6]],
      [s + 58, [-2.4 + dx, PH, 0.2]], [s + 72, [0, PH, 0 + dx]], [s + 86, [1.8, PH, -0.3 + dx]], [s + 116, [1.8, PH, -0.3 + dx]],
      [s + 130, [0, PH, 0 + dx]], [s + 144, [-2.4 + dx, PH, 0.2]], [s + 158, [-2.6 + dx, PH, 2.6]], [s + 168, [-2.6 + dx, 0, 4.2]], [s + 184, [-0.7 + dx, 0, 6.2]], [s + 200, [-0.7 + dx, 0, 8.6]],
    ];
    return <Actor f={f} keys={keys} o={fadeIO(f, s, s + 206)} face={-Math.PI / 2} {...look} />;
  };
  const vk: [number, V3][] = [
    [0, [-0.7, 0, 6.0]], [at(0, 0.1), [-0.7, 0, 6.0]], [at(0, 0.32), [3.4, 0, 3.4]], [at(0, 0.5), [3.4, 0, 3.4]], [at(0, 0.62), [-0.2, 0, 3.5]],
    [at(0, 0.76), [-0.2, 0, 3.5]], [at(0, 0.86), [2.4, 0, 3.4]], [at(1, 0.2), [2.4, 0, 3.4]], [at(1, 0.35), [5.3, 0, 3.6]], [at(2, 0.05), [5.3, 0, 3.6]], [at(2, 0.2), [-1.0, 0, 4.6]],
  ];
  const vFace = f < at(1, 0.2) ? Math.PI : f < at(2, 0.05) ? -Math.PI / 2 : Math.PI * 0.8;
  const bath = pi(2, 0.42, 14) * (1 - pi(2, 0.75, 14));
  return (
    <>
      <DayWorld cam={cam}>
        <Street />
        <Home cracks={span(0, 0.42, 0.55)} fade={span(0, 0.62, 0.74)} rust={span(0, 0.8, 0.95)} lift={lift} roofO={roofShow} floor={pi(2, 0, 10) * (1 - pi(3, 0.9, 10))} />
        <Hood />
        <Board a="FOR SALE" />
        <You f={f} />
        <Bills p={BILLS} k={1} f={f} grey={1} />
        <Notes p={VAL} v={vv} o={lerp(0.4, 1, settle)} c={settle < 1 ? "#a9b8c8" : undefined} />
        <Flights f={f} p={VAL} v0={v} steps={steps} />
        <Actor f={f} keys={vk} face={vFace} carry="clip" {...VALUER} />
        {couple(0, 0, {shirt: "#d65a8a", pants: "#3a3550"})}
        {couple(0.6, 8, {shirt: "#3aa0a0", pants: "#2e3340"})}
        {bath > 0.01 ? <BoxB a={[2.2, PH, -4.8]} b={[4.8, PH + 2.6, -2.7]} c="#7fb2ff" e="#7fb2ff" ei={0.6} o={0.3 * bath} edge="#7fb2ff" cast={false} /> : null}
      </DayWorld>
      <Over>
        <Lab at={pr(up(stackTop(VAL, vv), 0.4))} t={`₹${(Math.round(vv * 10) / 10).toString()} lakh`} o={pi(0, 0.45) * (1 - pi(2, 0, 10)) + pi(3, 0.25) } c={f > at(3, 0.25) ? "#ff9a8a" : "#ffffff"} />
        <Lab at={pr([3.5, PH + 2.8, -3.75])} t="no bathroom" s={36} c="#bcd7ff" o={bath} />
      </Over>
    </>
  );
};

/* ---------- 4 · the roof ---------- */
const ROOFC: Cam = {pos: [10.5, 9.2, 12.5], look: [2.2, 3.7, 1.0], fov: 38};
const EDGE: V3[][] = [
  [[-5.3, RT + 0.05, 2.78], [-4.4, RT + 0.05, 2.62], [-3.6, RT + 0.05, 2.74], [-2.9, RT + 0.05, 2.6]],
  [[1.0, RT + 0.05, 2.78], [1.8, RT + 0.05, 2.6], [2.6, RT + 0.05, 2.72], [3.3, RT + 0.05, 2.58]],
  [[5.28, RT + 0.05, 2.4], [5.12, RT + 0.05, 1.6], [5.26, RT + 0.05, 0.8], [5.1, RT + 0.05, 0.1]],
  [[5.28, RT + 0.05, -1.0], [5.1, RT + 0.05, -1.7], [5.26, RT + 0.05, -2.6]],
];
const Cracks: React.FC<{k: number}> = ({k}) => (
  <>
    {EDGE.map((l, j) => l.slice(1).map((q, i) => <Rod key={j + "_" + i} a={l[i]} b={mixv(l[i], q, clamp01(k * l.length - i))} r={0.018} c="#d9cbb2" e={C.load} ei={0.35 * k} m={0} />))}
  </>
);
export const S4Roof: React.FC = () => {
  const {f, at, pi, span} = useS();
  const cam = rig([{t: 0, ...HOME}, {t: 0, d: 80, ...ROOFC}, {t: at(1, 0.1), d: 120, pos: [8.6, 7.6, 8.4], look: [3.6, 4.3, 1.8], fov: 36}], f);
  const pr = projector(cam);
  const lapse = span(1, 0.06, 0.95);
  const fill = lapse;
  const gold = 0.45 * Math.pow(fill, 1.4);
  const yr = Math.min(23, 8 + Math.floor(15 * lapse));
  const f0 = at(1, 0.06), f1 = at(1, 0.95);
  const tgt: V3 = [3.0, RT + 0.03, 1.4];
  return (
    <>
      <DayWorld cam={cam} sunA={swing(lapse, 3, 0.9)}>
        <Street />
        <Home />
        <Hood />
        <Board a="FOR SALE" />
        <Cracks k={span(0, 0.08, 0.45)} />
        <Jar p={J} fill={fill} gold={gold} s={1.3} o={pi(0, 0.6)} />
        {Array.from({length: 15}, (_, i) => <Coin key={i} p={up(J, 0.9)} t={(f - (f0 + (i * (f1 - f0)) / 15)) / 12} />)}
        {Array.from({length: 12}, (_, i) => <Coin key={"g" + i} gold p={up(J, 0.9)} t={(f - (f0 + ((i + 3.5) * (f1 - f0)) / 15.5)) / 12} />)}
        <Notes p={tgt} v={1.5} o={0.35 * pi(0, 0.42) * (1 - span(1, 0.4, 0.95))} c="#e07a6a" />
      </DayWorld>
      <Over>
        <Lab at={pr(up(tgt, 0.6))} t="₹1.5 lakh" c="#ff9a8a" o={pi(0, 0.45) * (1 - pi(1, 0.1))} />
        <Top t={`Year ${yr}`} o={pi(1, 0.04) * (1 - pi(2, 0.1))} />
        <Lab at={pr(up(J, 1.15))} t="interest" s={36} c="#ffd166" o={pi(2, 0.55)} />
      </Over>
    </>
  );
};

/* ---------- 5 · which value? ---------- */
const TYPC: Cam = {pos: [6.0, 4.6, 15.8], look: [4.2, 1.1, 4.6], fov: 40};
const PUMPC: Cam = {pos: [-10.5, 4.4, 10.2], look: [-6.0, 0.4, 4.2], fov: 38};
const GH: {p: V3; v: number; t: string; c: string; i: number; fr: number}[] = [
  {p: [1.4, 0, 4.6], v: 10, t: "market", c: "#7fb2ff", i: 1, fr: 0.25},
  {p: [2.8, 0, 4.6], v: 8, t: "book", c: "#c8c8c8", i: 1, fr: 0.62},
  {p: [5.6, 0, 4.6], v: 12, t: "replacement", c: "#8fe0b0", i: 2, fr: 0.2},
  {p: [7.0, 0, 4.6], v: 9, t: "distress", c: "#ff9a8a", i: 2, fr: 0.72},
];
const P1: V3 = [-7.2, 0, 3.9], P2: V3 = [-5.8, 0, 4.1];
export const S5Types: React.FC = () => {
  const {f, at, pi} = useS();
  const cam = rig([{t: 0, ...HOME}, {t: 0, d: 90, ...TYPC}, {t: at(3, 0), d: 60, ...PUMPC}], f);
  const pr = projector(cam);
  const cartT = pi(3, 0.62, 70, (x) => x);
  const cart = walkAt([P2, [-6.4, 0, 5.6]], cartT);
  return (
    <>
      <DayWorld cam={cam}>
        <Street />
        <Home cracks={1} fade={1} rust={1} />
        <Hood />
        <Board a="FOR SALE" />
        <Jar p={J} s={1.3} />
        <You f={f} />
        <Actor f={f} keys={[[0, [-1.0, 0, 4.6]], [20, [0.3, 0, 6.0]]]} face={Math.PI / 2} carry="clip" {...VALUER} />
        <Notes p={VAL} v={9} />
        {GH.map((g, k) => <Notes key={k} p={g.p} v={g.v * ease(pi(g.i, g.fr, 30))} o={0.78} c={g.c} glow={0.55} gc={g.c} />)}
        <Pump p={P1} crush={pi(3, 0.3, 24)} />
        <Cart p={cart.p} rot={cart.rot - Math.PI / 2} spin={cartT * 12} />
        <group position={[cart.p[0] - P2[0], 0.45, cart.p[2] - P2[2]]}>
          <Pump p={P2} rust={0.2} />
        </group>
      </DayWorld>
      <Over>
        {GH.map((g, k) => <Lab key={k} at={pr(up(stackTop(g.p, g.v), 0.35))} t={g.t} s={32} c={g.c} o={pi(g.i, g.fr + 0.1) * (1 - pi(3, 0, 10))} />)}
        <Lab at={pr(up(P1, 1.0))} t="scrap" s={36} c="#d8d8d8" o={pi(3, 0.42)} />
        <Lab at={pr(up(cart.p, 1.9))} t="salvage" s={36} c="#8fe0b0" o={pi(3, 0.78)} />
      </Over>
    </>
  );
};

/* ---------- 6 · the land ---------- */
const WIDE: Cam = {pos: [27, 21, 33], look: [1.5, 0, -3], fov: 40};
const SHOPV: Cam = {pos: [-1.0, 5.6, 9.0], look: [-12.5, 1.4, 20.5], fov: 40};
const BusM: React.FC<{z: number; x?: number; o?: number}> = ({z, x = 12.5, o = 1}) =>
  o <= 0.01 ? null : (
    <group position={[x, 0, z]}>
      <BoxB a={[-1.15, 0.4, -4.6]} b={[1.15, 3.0, 4.6]} c="#f2b632" o={o} />
      <BoxB a={[-1.17, 1.6, -4.3]} b={[1.17, 2.5, 4.0]} c="#2e4a6b" o={o} cast={false} />
      <BoxB a={[-1.0, 1.0, 4.6]} b={[1.0, 2.6, 4.62]} c="#2e4a6b" o={o} cast={false} />
      {[-3.2, 3.0].flatMap((zz) => [-1, 1].map((s) => (
        <mesh key={zz + "_" + s} position={[s * 1.0, 0.45, zz]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.45, 0.45, 0.3, 18]} />
          <meshStandardMaterial color="#1d2230" />
        </mesh>
      )))}
    </group>
  );
const Outline: React.FC<{o: number; c: string}> = ({o, c}) =>
  o <= 0.01 ? null : (
    <>
      {[[-8.3, 8.3, 6.6, 6.8], [-8.3, 8.3, -15.5, -15.3], [-8.5, -8.3, -15.5, 6.8], [8.3, 8.5, -15.5, 6.8]].map(([a, b, z0, z1], i) => (
        <BoxB key={i} a={[a, 0.02, z0]} b={[b, 0.14, z1]} c={c} e={c} ei={1.2} o={o} cast={false} />
      ))}
    </>
  );
export const S6Land: React.FC = () => {
  const {f, at, pi, span} = useS();
  const cam = rig([{t: 0, ...TYPC}, {t: 0, d: 90, ...WIDE}, {t: at(1, 0), d: 70, ...SHOPV}, {t: at(3, 0), d: 55, pos: [12.5, 9.5, 19], look: [0, 0.5, -1], fov: 42}], f);
  const pr = projector(cam);
  const busZ = lerp(-70, 4, ease(span(0, 0.05, 0.6)));
  const steps: Step[] = [{f: at(0, 0.62), dv: 1}, {f: at(0, 0.7), dv: 1}];
  const v = pileV(f, 9, steps);
  const sand = 1 - span(2, 0.3, 0.92);
  const glow = pi(0, 0.55, 20) * (1 - pi(1, 0, 20));
  return (
    <>
      <DayWorld cam={cam}>
        <Street />
        <Home cracks={1} fade={1} rust={1} />
        <Hood />
        <Board a="FOR SALE" />
        <Jar p={J} s={1.3} />
        <You f={f} />
        <BusM z={busZ} />
        <Notes p={VAL} v={v} glow={glow} gc={C.good} />
        <Flights f={f} p={VAL} v0={9} steps={steps.map((s) => ({...s, from: [12, 3, 2] as V3}))} />
        {glow > 0.01 ? <BoxB a={[-7.9, 0.013, -15]} b={[7.9, 0.03, 6.2]} c={C.good} e={C.good} ei={0.4} o={0.28 * glow} cast={false} /> : null}
        <ShopPlot sand={sand} fence={pi(2, 0.94, 18)} />
        <Notes p={[-12.6, 0, 17.9]} v={4.5} o={pi(1, 0.3)} />
        <Outline o={pi(3, 0.1) * 0.9} c={C.good} />
      </DayWorld>
      <Over>
        <Lab at={pr(up(stackTop(VAL, v), 0.5))} t={`₹${Math.round(v * 10) / 10} lakh`} o={pi(0, 0.75) * (1 - pi(1, 0, 10))} />
        <Lab at={pr(up(stackTop([-12.6, 0, 17.9], 4.5), 0.4))} t="half price" s={38} o={pi(1, 0.4) * (1 - pi(2, 0.25))} />
        <Lab at={pr([SHOP.x1 - 0.8, 2.3, SHOP.z0 + 0.6])} t={`${Math.max(0, Math.ceil(9 * sand))} years left`} s={38} c="#ffd166" o={pi(2, 0.2) * (1 - pi(3, 0, 10))} />
      </Over>
    </>
  );
};

/* ---------- 7 · the path ---------- */
const BACKC: Cam = {pos: [6.5, 12.5, -28], look: [-1.5, 0, -8.5], fov: 44};
export const S7Path: React.FC = () => {
  const {f, at, pi, span} = useS();
  const cam = rig([{t: 0, pos: [12.5, 9.5, 19], look: [0, 0.5, -1], fov: 42}, {t: 0, d: 80, ...BACKC}], f);
  const lapse = span(1, 0.08, 0.92);
  const n = 7;
  const cyc = (lapse * n) % 1;
  const w = walkAt(PATH, cyc);
  const wear = 0.25 + 0.75 * lapse;
  const pathPx = projector(cam);
  return (
    <>
      <DayWorld cam={cam} sunA={swing(lapse, 3, 0.9)}>
        <Street />
        <Home cracks={1} fade={1} rust={1} />
        <Hood neighGlow={pi(2, 0.45, 24)} />
        <BackGate />
        <WornPath o={wear} k={1} glow={pi(2, 0.3) * (1 - pi(2, 0.75))} />
        {pi(2, 0.6) > 0.01 ? <BoxB a={[-7.9, 0.02, -15]} b={[7.9, 0.04, 6.2]} c="#1a1a1a" o={0.28 * pi(2, 0.6, 24)} cast={false} /> : null}
        <Jar p={J} s={1.3} />
        <Actor f={f} keys={[[0, [-1.0, 0, -4.2]], [at(0, 0.5), [1.5, 0, -6.6]]]} face={Math.PI * 1.1} carry="clip" {...VALUER} />
        {lapse > 0 && lapse < 1 ? <Man p={w.p} rot={w.rot} ph={w.ph * 0.25} walk={1} o={clamp01(cyc * 12) * clamp01((1 - cyc) * 12)} shirt="#3f8f6b" pants="#4a3b2a" /> : null}
        {f < at(1, 0.08) || f > at(1, 0.92) ? <Man p={[-9.2, 0, -8.6]} rot={Math.PI / 2} o={pi(0, 0.6)} shirt="#3f8f6b" pants="#4a3b2a" /> : null}
      </DayWorld>
      <Over>
        <Top t={`${Math.min(20, Math.floor(1 + 19 * lapse))} years`} o={pi(1, 0.06) * (1 - pi(2, 0.05))} />
        <Lab at={pathPx([-17, 4.2, -1])} t="+ value" s={36} c="#ffd166" o={pi(2, 0.5)} />
        <Lab at={pathPx([0, 0.4, -6])} t="− value" s={36} c="#ff9a8a" o={pi(2, 0.7)} />
      </Over>
    </>
  );
};

/* ---------- 8 · rent it out ---------- */
const RP: V3 = [3.6, 0, 7.9];
const RENTC: Cam = {pos: [10.5, 5.0, 16.8], look: [2.2, 1.5, 5.0], fov: 38};
const Family: React.FC<{f: number; s: number}> = ({f, s}) => (
  <>
    {[
      {dx: 0, lag: 0, sc: 1, shirt: "#3aa0a0"},
      {dx: 0.5, lag: 6, sc: 0.95, shirt: "#d65a8a"},
      {dx: 0.25, lag: 14, sc: 0.62, shirt: "#ffd166"},
    ].map((m, i) => {
      const t = s + m.lag;
      const keys: [number, V3][] = [[t, [-8, 0, 9.1 + m.dx]], [t + 50, [-0.9 + m.dx, 0, 9.1]], [t + 66, [-0.9 + m.dx, 0, 6.2]], [t + 88, [-2.4 + m.dx, 0, 4.0]], [t + 100, [-2.4 + m.dx, 0, 2.7]]];
      return <Actor key={i} f={f} keys={keys} o={fadeIO(f, t, t + 104)} s={m.sc} shirt={m.shirt} pants="#33384a" />;
    })}
  </>
);
export const S8Rent: React.FC = () => {
  const {f, at, pi, span} = useS();
  const cam = rig([{t: 0, ...BACKC}, {t: 0, d: 80, ...RENTC}, {t: at(2, 0.2), d: 60, pos: [8.2, 3.4, 13.6], look: [2.6, 1.0, 7.4], fov: 38}], f);
  const pr = projector(cam);
  const v = 11 - 0.5 * pi(0, 0.02, 14);
  const pile = 12 * span(1, 0.28, 0.62) - 3 * pi(2, 0.58, 14);
  const cap = pi(2, 0.4, 24);
  const capY = lerp(1.6, 9 * LAYER_H * 0.5 + 0.0, cap);
  const meH = up(ME, 1.25);
  return (
    <>
      <DayWorld cam={cam}>
        <Street />
        <Home cracks={1} fade={1} rust={1} />
        <Hood />
        <Board a="FOR SALE" b="TO LET" flip={pi(0, 0.78, 26)} />
        <Jar p={J} s={1.3} />
        <You f={f} />
        <Notes p={VAL} v={v} o={1 - pi(1, 0, 20)} />
        <Family f={f} s={at(1, 0)} />
        <Stream a={PORCH} b={meH} f={f} f0={at(1, 0.28)} f1={at(1, 0.6)} n={4} per={28} />
        <Leaf a={[-8, 3.5, 13]} b={meH} t={(f - at(1, 0.64)) / 22} c="#ffffff" />
        <Stream a={meH} b={PORCH} f={f} f0={at(1, 0.78)} f1={at(1, 0.98)} n={3} per={24} />
        <Notes p={RP} v={pile} s={0.5} />
        {[0, 1, 2].map((k) => <Fly key={k} a={stackTop(RP, 11.5 - k, 0.5)} b={PORCH} t={(f - at(2, 0.58) - k * 4) / 30} s={0.5} />)}
        {cap > 0.01 ? [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([dx, dz], i) => <BoxB key={i} a={[RP[0] + (dx ? dx * 0.4 - 0.025 : -0.42), capY, RP[2] + (dz ? dz * 0.4 - 0.025 : -0.42)]} b={[RP[0] + (dx ? dx * 0.4 + 0.025 : 0.42), capY + 0.05, RP[2] + (dz ? dz * 0.4 + 0.025 : 0.42)]} c={C.accent} e={C.accent} ei={1.0} o={cap} />) : null}
      </DayWorld>
      <Over>
        <Lab at={pr(up(stackTop(VAL, v), 0.4))} t="₹10.5 lakh" o={pi(0, 0.1) * (1 - pi(1, 0, 12))} />
        <Lab at={pr(up(RP, 1.4))} t="₹12,000 a month" s={38} o={pi(1, 0.32) * (1 - pi(2, 0.4))} />
        <Lab at={pr(up(RP, 1.0))} t="₹9,000" s={46} c="#ffd166" o={pi(2, 0.8)} />
      </Over>
    </>
  );
};

/* ---------- 9 · what you keep ---------- */
const KEEPC: Cam = {pos: [12.5, 8.6, 18], look: [2.4, 2.0, 4.6], fov: 40};
const GS: V3 = [3.7, 0, 7.9];
const MASON: V3 = [6.4, 0, 5.4], AGENT: V3 = [0.6, 0, 9.1];
export const S9Keep: React.FC = () => {
  const {f, at, pi, span} = useS();
  const cam = rig([{t: 0, pos: [8.2, 3.4, 13.6], look: [2.6, 1.0, 7.4], fov: 38}, {t: 0, d: 70, ...KEEPC}], f);
  const pr = projector(cam);
  const steps: Step[] = [
    {f: at(0, 0.6), dv: -1.2, to: [-16, 4, 13]},
    {f: at(0, 0.68), dv: -0.8, to: up(MASON, 1.0)},
    {f: at(0, 0.78), dv: -0.4, to: up(AGENT, 1.0)},
    {f: at(0, 0.93), dv: -0.4, to: up(J, 0.6)},
  ];
  const v0 = 10.8 * ease(span(0, 0.0, 0.3));
  const v = pileV(f, v0, steps);
  return (
    <>
      <DayWorld cam={cam}>
        <Street />
        <Home cracks={1} fade={1} rust={1} />
        <Hood />
        <Board a="TO LET" fg="#1e7a4c" />
        <Jar p={J} s={1.3} fill={0.08 + 0.1 * pi(0, 0.97)} />
        <You f={f} />
        <Stream a={PORCH} b={up(GS, 1.0)} f={f} f0={at(0, 0)} f1={at(0, 0.28)} n={5} per={26} />
        <Notes p={GS} v={v} glow={pi(1, 0.5)} gc={C.good} />
        <Flights f={f} p={GS} v0={10.8} steps={steps} />
        <Man p={MASON} rot={Math.PI * 0.7} carry="trowel" shirt="#9a7b58" pants="#4a4038" o={pi(0, 0.5)} />
        <Man p={AGENT} rot={Math.PI} carry="case" shirt="#ffffff" pants="#2a2d36" o={pi(0, 0.6)} />
      </DayWorld>
      <Over>
        <Lab at={pr(up(stackTop(GS, 10.8), 0.4))} t="₹1,08,000" o={pi(0, 0.25) * (1 - pi(0, 0.58, 10))} />
        <Lab at={[230, 470]} t="tax" s={40} c="#ff9a8a" o={pi(0, 0.66) * (1 - pi(1, 0.1))} />
        <Lab at={pr(up(MASON, 2.3))} t="repairs" s={36} c="#ff9a8a" o={pi(0, 0.72) * (1 - pi(1, 0.1))} />
        <Lab at={pr(up(AGENT, 2.3))} t="insurance" s={36} c="#ff9a8a" o={pi(0, 0.82) * (1 - pi(1, 0.1))} />
        <Lab at={pr(up(stackTop(GS, 8), 0.4))} t="₹80,000" s={48} c="#8fe0b0" o={pi(1, 0.55)} />
      </Over>
    </>
  );
};

/* ---------- 10 · worth keeping? ---------- */
const WORTHC: Cam = {pos: [19, 11, 13], look: [3.2, 0.8, 12.5], fov: 48};
const DS: V3 = [5.6, 0, 18.1];
const BOOK: V3 = [8.6, 0, 18.0];
export const S10Worth: React.FC = () => {
  const {f, at, pi} = useS();
  const cam = rig([{t: 0, ...KEEPC}, {t: 0, d: 90, ...WORTHC}], f);
  const pr = projector(cam);
  const dv = 10 * ease(pi(1, 0.1, 50));
  const split = pi(2, 0.25, 40);
  const n = 12.5, slice = 10 / n;
  const meH = up(ME, 1.25);
  return (
    <>
      <DayWorld cam={cam}>
        <Street />
        <Home cracks={1} fade={1} rust={1} />
        <Hood />
        <Board a="TO LET" fg="#1e7a4c" />
        <Jar p={J} s={1.3} fill={0.18} />
        <You f={f} />
        <Bank rise={pi(0, 0.05, 40)} />
        <Stream a={PORCH} b={meH} f={f} f0={0} f1={600} n={3} per={46} />
        {split < 0.01 ? <Notes p={DS} v={dv} /> : Array.from({length: 13}, (_, k) => (
          <Notes key={k} p={[DS[0], k * (slice * LAYER_H + 0.09 * split), DS[2]]} v={k < 12 ? slice : slice / 2} glow={k % 2 ? 0.4 * split : 0} />
        ))}
        <Stream a={up(DS, 1.4)} b={meH} f={f} f0={at(1, 0.6)} f1={600} n={3} per={46} />
        <BoxB a={[BOOK[0] - 0.35, 0, BOOK[2] - 0.3]} b={[BOOK[0] + 0.35, 0.9, BOOK[2] + 0.3]} c="#8a6a45" o={pi(2, 0.55)} />
        <Book p={up(BOOK, 0.9)} shut={pi(2, 0.86, 22)} o={pi(2, 0.55)} />
      </DayWorld>
      <Over>
        <Lab at={pr([4.5, 2.6, 7.0])} t="₹80,000 a year" s={38} o={pi(0, 0.5) * (1 - pi(1, 0.1))} />
        <Lab at={pr(up(stackTop(DS, 10), 0.5 + 1.0 * split))} t="₹10 lakh" s={46} o={pi(1, 0.3)} />
        <Lab at={pr(up(DS, -0.1))} t="12½ years" s={38} c="#ffd166" o={pi(2, 0.4)} dy={50} />
      </Over>
    </>
  );
};

/* ---------- 11 · three ways, one answer ---------- */
const METHC: Cam = {pos: [9.6, 4.4, 15.2], look: [3.9, 1.1, 4.8], fov: 38};
const WIDE2: Cam = {pos: [31, 24, 27], look: [3, 0, -6], fov: 44};
const M1: V3 = [2.8, 0, 4.6], M2: V3 = [4.2, 0, 4.6], M3: V3 = [5.6, 0, 4.6];
export const S11Methods: React.FC = () => {
  const {f, at, pi, span} = useS();
  const cam = rig([{t: 0, pos: [11, 6, 13], look: [4, 1.6, 9], fov: 44}, {t: 0, d: 80, ...METHC}, {t: at(2, 0), d: 130, ...WIDE2}], f);
  const pr = projector(cam);
  const v1 = 10.5 * ease(span(0, 0.1, 0.36));
  const land = 5 * ease(span(0, 0.55, 0.68));
  const bld = 7 * ease(span(0, 0.7, 0.84));
  const wear: Step[] = [{f: at(0, 0.92), dv: -1.5}];
  const v2 = pileV(f, 5 + bld, wear);
  const v3 = 10.5 * ease(span(1, 0.02, 0.45));
  const lvl = 10.5 * LAYER_H;
  return (
    <>
      <DayWorld cam={cam}>
        <Street />
        <Home cracks={1} fade={1} rust={1} />
        <Hood neighGlow={pi(0, 0.12) * (1 - pi(0, 0.45))} hostelGlow={pi(2, 0.35)} fieldGlow={pi(2, 0.7)} />
        <Board a="TO LET" fg="#1e7a4c" />
        <Jar p={J} s={1.3} fill={0.18} />
        <You f={f} />
        <Notes p={M1} v={v1} glow={0.25} gc="#7fb2ff" />
        <Notes p={M2} v={land} glow={0.6} gc={C.good} />
        {bld > 0.01 ? <Notes p={M2} v={v2} base={5} /> : null}
        <Flights f={f} p={M2} v0={12} steps={wear} />
        <Stream a={PORCH} b={up(M3, 1.0)} f={f} f0={at(1, 0)} f1={at(1, 0.45)} n={5} per={24} />
        <Notes p={M3} v={v3} glow={0.25} gc={C.accent} />
        <Plank a={[M1[0], lvl, M1[2]]} b={[M3[0], lvl, M3[2]]} o={pi(1, 0.55)} />
      </DayWorld>
      <Over>
        <Lab at={pr([M1[0], 0, M1[2] + 0.5])} t="comparison" s={28} c="#bcd7ff" o={pi(0, 0.3) * (1 - pi(2, 0.1))} dy={22} />
        <Lab at={pr([M2[0], 0, M2[2] + 0.5])} t="land + building" s={28} c="#8fe0b0" o={pi(0, 0.6) * (1 - pi(2, 0.1))} dy={58} />
        <Lab at={pr([M3[0], 0, M3[2] + 0.5])} t="rental" s={28} c="#ffd166" o={pi(1, 0.05) * (1 - pi(2, 0.1))} dy={22} />
        <Lab at={pr(up(stackTop(M2, 10.5), 0.35))} t="₹10.5 lakh" s={46} c="#8fe0b0" o={pi(1, 0.62) * (1 - pi(2, 0.1))} dy={-40} />
        <Lab at={pr([18, 10.2, 4.6])} t="profits" s={38} c="#ffd166" o={pi(2, 0.45)} />
        <Lab at={pr([-10, 1.5, -22])} t="crops" s={38} c="#ffd166" o={pi(2, 0.8)} />
      </Over>
    </>
  );
};

/* ---------- 12 · end ---------- */
const ANS: V3 = [5.8, 0, 4.6];
export const S12End: React.FC = () => {
  const {f, at, pi, dur} = useS();
  const cam = rig([{t: 0, ...WIDE2}, {t: 0, d: 200, pos: [21, 11, 29], look: [1.5, 1.2, 1], fov: 40}, {t: at(2, 0), d: 90, pos: [11.5, 5.6, 16.8], look: [3.4, 1.3, 4.6], fov: 38}], f);
  const pr = projector(cam);
  const tone = clamp01(f / 240) * 0.85;
  const v = 10.5 + 1.5 * clamp01(f / dur);
  const ans = 5 * ease(pi(4, 0.0, 30));
  return (
    <>
      <DayWorld cam={cam} tone={tone} sunA={0.65 + 0.6 * clamp01(f / 300)}>
        <Street />
        <Home cracks={1} fade={1} rust={1} />
        <Hood />
        <Board a="LET" fg="#1e7a4c" />
        <Jar p={J} s={1.3} fill={0.25} />
        <You f={f} />
        <Notes p={VAL} v={v} o={pi(0, 0.5)} />
        <Stream a={PORCH} b={[-36, 7, 14]} f={f} f0={0} f1={at(1, 1)} n={5} per={70} h={3} />
        <Notes p={ANS} v={ans} glow={0.5} />
      </DayWorld>
      <Over>
        <Lab at={pr(up(stackTop(ANS, 5), 0.4))} t="₹5 lakh" s={50} c="#ffd166" o={pi(4, 0.15)} />
      </Over>
    </>
  );
};

export const P5S: Record<string, React.FC> = {
  hook: S1Hook, vpc: S2Vpc, wear: S3Wear, roof: S4Roof, types: S5Types, land: S6Land,
  path: S7Path, rent: S8Rent, keep: S9Keep, worth: S10Worth, methods: S11Methods, end: S12End,
};
export {HX, HZ, BANK, GATE};
