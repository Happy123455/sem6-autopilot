// Unit 5, scenes 6–10: the severe earthquake and capacity design, ductile detailing inside the
// rebuilt frame, the owner's changes that create irregularities, and the recap. Same plot throughout.
import React from "react";
import {C, clamp01, lerp, useS, Tx, Card, Path} from "./kit";
import {World, rig, projector, Tag, Stamp, Arrow3, Drops, Ov, V3, BoxB, Box, Rod, P, rnd, ease} from "./k3";
import {mixc, Dim, ArcArrow, cutPath} from "./u4";
import {Building, Site, Walkers, Diary, Virtues, Note, quake, addQ, Segs, ShearBox, jag, toSegs, LV, K, Z0, FRAME_SHAPE, SOFT_SHAPE} from "./u5w";
import {HOME} from "./u5a";

const NEW = {cx: 0.6, cz: 0.5, bd: 0.6, bw: 0.3};
const JOINT = {pos: [-2, 3.1, 13.5] as V3, look: [-2, 2.9, 4] as V3, fov: 30};
const BEAMV = {pos: [0, 2.9, 12.5] as V3, look: [0, 2.7, 4] as V3, fov: 30};

/* ---------- pieces used by several scenes ---------- */

// Shear failure of one column: X crack, cover falling off, bars bulging out.
const Burst: React.FC<{x: number; z: number; u0: number; u1: number; w: number; d: number; k: number; t: number}> = ({x, z, u0, u1, w, d, k, t}) => {
  if (k <= 0.01) return null;
  const zf = z + d / 2 + 0.012;
  const at = (lx: number, y: number): V3 => [x + lx + u0 + (u1 - u0) * (y / 3), y, zf];
  const c1 = cutPath(jag(0, 0, 1, 1, 8, 3, 0.04).map(([a, b]) => at(-w / 2 + a * w, 0.6 + b * 1.6)), k);
  const c2 = cutPath(jag(0, 0, 1, 1, 8, 9, 0.04).map(([a, b]) => at(w / 2 - a * w, 0.8 + b * 1.3)), k * 0.9);
  const bars: [V3, V3][] = [];
  for (const lx of [-w / 2 + 0.07, w / 2 - 0.07]) {
    const pts: V3[] = Array.from({length: 9}, (_, i) => {
      const s = i / 8, y = 0.85 + s * 1.3;
      const p = at(lx, y);
      return [p[0], y, zf + 0.03 + 0.2 * k * Math.sin(Math.PI * s)];
    });
    bars.push(...toSegs(pts));
  }
  const chunks: V3[] = t > 0 ? Array.from({length: 26}, (_, i) => {
    const t0 = rnd(i * 3.3) * 40, tt = Math.max(0, t - t0);
    const y0 = 0.9 + rnd(i + 7) * 1.3;
    const p = at((rnd(i + 2) - 0.5) * w, y0);
    return [p[0] + (rnd(i + 5) - 0.5) * 0.3 * tt * 0.05, Math.max(0.06, y0 - 0.004 * tt * tt), zf + 0.05 + tt * 0.02];
  }) : [];
  return (
    <>
      <Segs s={[...toSegs(c1), ...toSegs(c2)]} r={0.03} />
      <Segs s={bars} r={0.024} c={P.steel} o={clamp01(k * 2)} ei={0.3} />
      <Drops pts={chunks} r={0.07} c="#8e9bb0" o={chunks.length ? 1 : 0} max={40} />
    </>
  );
};

const Car: React.FC<{x: number; z: number; c: string; g?: number}> = ({x, z, c, g = 0}) => (
  <group position={[x + g, 0, z]}>
    <BoxB a={[-0.85, 0.22, -1.9]} b={[0.85, 0.9, 1.9]} c={c} r={0.4} m={0.3} />
    <BoxB a={[-0.75, 0.9, -0.9]} b={[0.75, 1.4, 0.95]} c="#1d2a3f" r={0.3} m={0.3} />
  </group>
);
const CARS: [number, string][] = [[-4, "#c0504d"], [0, "#e9eef6"], [4, "#4f9dff"]];

// RC wall in a ground-storey bay, moving with the floors above and below.
const RCW: React.FC<{c: [number, number]; L: number; axis: "x" | "z"; u: number[]; s?: number; o?: number; bd?: number}> = ({c, L, axis, u, s = 1, o = 1, bd = 0.6}) =>
  <ShearBox c={c} y0={LV[s - 1]} y1={LV[s] - bd} L={L} t={0.25} axis={axis} d0={[u[s - 1], 0]} d1={[u[s - 1] + (u[s] - u[s - 1]) * ((3 - bd) / 3), 0]} col={K.rcw} o={o} />;
// The three RC walls added to the parking floor (left and right side bays at the back, back middle bay).
const ParkWalls: React.FC<{u: number[]; o?: number}> = ({u, o = 1}) => (
  <>
    <RCW c={[-6, -2]} L={3.5} axis="z" u={u} o={o} />
    <RCW c={[6, -2]} L={3.5} axis="z" u={u} o={o} />
    <RCW c={[0, -4]} L={3.4} axis="x" u={u} o={o} />
  </>
);

// Water tank: on the roof, on its way, or on its own tower.
const TOWER = {x: -13, z: -2};
const Tower: React.FC<{k: number; g?: number}> = ({k, g = 0}) => {
  if (k <= 0.01) return null;
  const h = 9 * ease(k);
  return (
    <group position={[g, 0, 0]}>
      {[[-1.2, -1.2], [1.2, -1.2], [1.2, 1.2], [-1.2, 1.2]].map(([dx, dz], i) => <BoxB key={i} a={[TOWER.x + dx - 0.2, 0, TOWER.z + dz - 0.2]} b={[TOWER.x + dx + 0.2, h, TOWER.z + dz + 0.2]} c={K.col} />)}
      {[3, 6, 9].filter((y) => y <= h + 0.01).map((y) => <BoxB key={y} a={[TOWER.x - 1.4, y - 0.35, TOWER.z - 1.4]} b={[TOWER.x + 1.4, y, TOWER.z + 1.4]} c={K.beam} />)}
    </group>
  );
};
const Tank: React.FC<{p: V3; o?: number}> = ({p, o = 1}) =>
  o <= 0.01 ? null : (
    <group position={p}>
      <mesh position={[0, 1.2, 0]} castShadow>
        <cylinderGeometry args={[1.5, 1.5, 2.4, 40]} />
        <meshStandardMaterial color="#5f7fa6" roughness={0.5} metalness={0.2} />
      </mesh>
      <mesh position={[0, 2.45, 0]}>
        <cylinderGeometry args={[1.55, 1.55, 0.12, 40]} />
        <meshStandardMaterial color="#7f9cc0" roughness={0.5} />
      </mesh>
    </group>
  );
const Gym: React.FC<{u: number; k: number}> = ({u, k}) =>
  k <= 0.01 ? null : (
    <group position={[u, 12, 0]} scale={[1, Math.max(0.01, ease(k)), 1]}>
      <BoxB a={[-5.6, 0, -3.6]} b={[-0.6, 2.8, 3.6]} c="#8090a8" />
      <BoxB a={[-5.7, 2.8, -3.7]} b={[-0.5, 3.0, 3.7]} c={K.slab} />
    </group>
  );

/* ---------- 6 · Ductility and capacity design ---------- */

export const U5Capacity: React.FC = () => {
  const {f, at, pi, span} = useS();
  const cam = rig([
    {t: 0, ...HOME},
    {t: at(2, 0), d: 60, pos: [9.5, 3, 13.5], look: [2.3, 1.7, 4], fov: 30},
    {t: at(3, 0.1), d: 70, pos: [27, 10, 31], look: [2, 4.2, 0], fov: 30},
    {t: at(4, 0), d: 60, pos: [12, 4.2, 15.5], look: [2.4, 2, 3], fov: 30},
    {t: at(5, 0), d: 60, pos: [28, 13, 32], look: [1.5, 5.4, -1.8], fov: 30},
    {t: at(8, 0), d: 60, ...JOINT},
    {t: at(9, 0), d: 60, pos: [0, 6.4, 50], look: [0, 6.2, 0], fov: 21},
    {t: at(10, 0.1), d: 50, ...JOINT},
    {t: at(11, 0), d: 50, ...BEAMV},
  ], f, 0, [at(0, 0.15), at(0, 0.6), at(2, 0.4), at(3, 0.05)]);
  const pr = projector(cam);
  const lean = ease(span(3, 0, 0.35));
  const qs = quake(f, at(0, 0.1), at(3, 0.3) - at(0, 0.1), 1.9);
  const fail = span(2, 0.15, 0.85);
  const old = 1 - pi(6, 0, 40);
  const uo = qs.u.map((v, i) => v + (i ? 0.9 * lean : 0));
  const dyo = [0, 1, 2, 3, 4].map((i) => (i ? -0.25 * lean : 0));
  const build = 4 * clamp01((f - at(6, 0.45)) / (at(7, 0.35) - at(6, 0.45)));
  // demos on the new frame (front elevation): a storey mechanism, then a beam mechanism
  const dA = f >= at(9, 0.02) && f < at(9, 0.52);
  const dB = f >= at(9, 0.55) && f < at(9, 1);
  const tA = (f - at(9, 0.02)) / 30, tB = (f - at(9, 0.55)) / 30;
  const sw = (t: number) => Math.sin(t * Math.PI * 2 * 0.55) * clamp01(t * 3);
  const crushA = dA ? ease(clamp01((f - at(9, 0.36)) / 18)) : 0;
  const uA = dA ? [0, 0.9, 0.95, 0.98, 1].map((v, i) => (i ? v * (0.7 * sw(tA) + 1.4 * crushA) : 0)) : null;
  const uB = dB ? [0, 0.25, 0.5, 0.75, 1].map((v) => v * 0.9 * sw(tB)) : null;
  const un = uA ?? uB ?? [...Z0];
  const dyn = uA ? [0, -1.2 * crushA, -1.2 * crushA, -1.2 * crushA, -1.2 * crushA] : [...Z0];
  const wallsGhost = 1 - 0.75 * (pi(8, 0, 20) * (1 - pi(12, 0.95, 20)));
  const colHinges: V3[] = dA ? [-6, -2, 2, 6].flatMap((x): V3[] => [[x, 0.35, 4.6], [x + un[1], 3 - NEW.bd - 0.3 + dyn[1], 4.6]]) : [];
  const beamHinges: V3[] = dB ? [1, 2, 3, 4].flatMap((s) => [[-6, -2], [-2, 2], [2, 6]].flatMap(([a, b]): V3[] => [[a + 0.62 + un[s], LV[s] - 0.3, 4.6], [b - 0.62 + un[s], LV[s] - 0.3, 4.6]])).concat([-6, -2, 2, 6].map((x): V3 => [x, 0.3, 4.6])) : [];
  const strong = pi(7, 0.55);
  // beam free body (sentences 11–12)
  const fb = pi(11, 0.1) * (1 - pi(12, 0.98, 10));
  return (
    <>
      <World cam={cam} sh={22}>
        <Site g={qs.g} />
        {old > 0.01 ? (
          <>
            <Building u={uo} dy={dyo} o={old} cx={0.7} cz={0.45} bd={0.6} lin={(s) => (s === 1 ? 0.35 + 0.65 * lean : 0.35)}
              colC={(ix, iz, s) => (s === 1 ? (ix === 2 && iz === 2 ? mixc(K.colJ, K.hot, fail) : mixc(K.colJ, "#d07a6a", lean * 0.7)) : K.colJ)}
              wCrack={span(2, 0.2, 0.8)} glass={span(2, 0.3, 0.7)} />
            <Burst x={2} z={4} u0={uo[0]} u1={uo[1]} w={0.7} d={0.45} k={fail * old} t={f - at(2, 0.2)} />
          </>
        ) : null}
        <Building build={build} u={un} dy={dyn} {...NEW} lin={(s) => (dA && s === 1 ? 1 : 0.35)} walls={() => wallsGhost}
          colC={(ix, iz, s) => (dA && s === 1 ? mixc(K.col, K.hot, 0.6) : mixc(K.col, "#bfe8d2", strong * 0.6))}
          hinge={pi(7, 0.45) * (1 - pi(8, 0.2)) + (dB ? 0 : 0)} />
        <Drops pts={colHinges} r={0.24} c={C.load} o={dA ? 1 : 0} />
        <Drops pts={beamHinges} r={0.22} c={C.accent} o={dB ? 1 : 0} />
        <Walkers n={7} from={[0, 0, 4.6]} to={[7, 0, 14]} t={span(3, 0.3, 0.95)} seed={9} o={1 - pi(6, 0.2)} />
        {/* the joint: beams bend it one way, columns resist */}
        {(() => {
          const o = pi(8, 0.15) * (1 - pi(9, 0)) + pi(10, 0.3) * (1 - pi(11, 0));
          const c1 = pi(10, 0.3) > 0 ? 1.25 : 1;
          return (
            <>
              <ArcArrow c={[-2.95, 2.7, 4.5]} r={0.3} a0={Math.PI * 0.9} sweep={-Math.PI * 1.2} col={C.accent} o={o} />
              <ArcArrow c={[-1.05, 2.7, 4.5]} r={0.3} a0={Math.PI * 0.9} sweep={-Math.PI * 1.2} col={C.accent} o={o} />
              <ArcArrow c={[-2, 3.85, 4.5]} r={0.3 * c1} a0={-Math.PI * 0.1} sweep={Math.PI * 1.2} col={C.blue} w={0.05 * c1} o={o * pi(8, 0.45)} />
              <ArcArrow c={[-2, 1.6, 4.5]} r={0.3 * c1} a0={-Math.PI * 0.1} sweep={Math.PI * 1.2} col={C.blue} w={0.05 * c1} o={o * pi(8, 0.45)} />
            </>
          );
        })()}
        {/* one beam with a hinge at each end */}
        <Drops pts={[[-1.42, 2.7, 4.6], [1.42, 2.7, 4.6]]} r={0.17} c={C.accent} o={fb} />
        <ArcArrow c={[-1.42, 2.7, 4.62]} r={0.34} a0={Math.PI * 0.95} sweep={-Math.PI * 1.25} col={C.accent} o={fb} />
        <ArcArrow c={[1.42, 2.7, 4.62]} r={0.34} a0={Math.PI * 0.95} sweep={-Math.PI * 1.25} col={C.accent} o={fb} />
        <Arrow3 from={[-1.55, 3.9, 4.6]} dir={[0, -1, 0]} len={0.75} c={C.good} w={0.04} o={fb * pi(11, 0.6)} />
        <Arrow3 from={[1.55, 1.5, 4.6]} dir={[0, 1, 0]} len={0.75} c={C.good} w={0.04} o={fb * pi(11, 0.6)} />
        {[-1.0, -0.6, -0.2, 0.2, 0.6, 1.0].map((x) => <Arrow3 key={x} from={[x, 3.75, 4.6]} dir={[0, -1, 0]} len={0.6} c={C.load} w={0.025} o={fb * pi(12, 0.55)} />)}
      </World>
      <Ov>
        <Tag at={pr([2, 6, 4.3])} t="designed for 1/5 of the real force (R = 5)" dx={80} dy={-80} c={C.accent} o={pi(1, 0.2) * (1 - pi(2, 0))} />
        <Stamp t={at(2, 0.55)} text="Column shear failure" x={760} y={330} hold={80} />
        <Stamp t={at(3, 0.5)} text="Condemned" x={760} y={330} hold={70} />
        <Tag at={pr([2 + uo[1] * 0.6, 2.4, 4.3])} t="holds up everything above" dx={90} dy={-120} c={C.load} o={pi(4, 0.15) * (1 - pi(5, 0))} />
        <Tag at={pr([2 + uo[1] * 0.4, 1.4, 4.3])} t="shear crack: sudden, brittle" dx={110} dy={60} c={C.load} o={pi(4, 0.5) * (1 - pi(5, 0))} />
        <Card x={98} y={250} w={600} h={330} o={pi(5, 0) * (1 - pi(6, 0.2))}>
          <Tx x={124} y={288} s={18} f="mono" c={C.dim}>FORCE vs SWAY</Tx>
          <line x1={150} y1={540} x2={660} y2={540} stroke={C.dim} strokeWidth={2} />
          <line x1={150} y1={540} x2={150} y2={320} stroke={C.dim} strokeWidth={2} />
          <Path d="M150,540 L250,380 L270,372 L282,540" p={pi(5, 0.05, 30)} c={C.load} w={4} />
          <Tx x={300} y={420} s={20} c={C.load} w={600} o={pi(5, 0.2)}>shear: snaps</Tx>
          <Path d="M150,540 L240,400 L320,370 L640,362" p={pi(5, 0.4, 40)} c={C.good} w={4} />
          <Tx x={450} y={340} s={20} c={C.good} w={600} o={pi(5, 0.55)}>bending: stretches, warns</Tx>
          <Tx x={655} y={565} s={18} f="mono" a="end" c={C.faint}>sway</Tx>
        </Card>
        <Tag at={pr([1.4 + un[1], 2.7, 4.6])} t="beam ends: the chosen weak link" dx={60} dy={-120} c={C.accent} o={pi(7, 0.5) * (1 - pi(8, 0))} />
        <Tag at={pr([-6 + un[1] * 0.5, 1.5, 4.3])} t="columns, joints, shear: stronger" dx={-40} dy={110} c={C.good} o={pi(7, 0.7) * (1 - pi(8, 0))} />
        <Tag at={pr([-2.95, 2.4, 4.5])} t="beam Mb" dx={-90} dy={60} c={C.accent} o={pi(8, 0.25) * (1 - pi(9, 0))} />
        <Tag at={pr([-1.05, 2.4, 4.5])} t="beam Mb" dx={90} dy={60} c={C.accent} o={pi(8, 0.3) * (1 - pi(9, 0))} />
        <Tag at={pr([-2, 4.2, 4.5])} t="column Mc above" dx={90} dy={-50} c={C.blue} o={pi(8, 0.55) * (1 - pi(9, 0))} />
        <Tag at={pr([-2, 1.25, 4.5])} t="column Mc below" dx={110} dy={-20} c={C.blue} o={pi(8, 0.6) * (1 - pi(9, 0))} />
        <Tag at={pr([-6 + un[1], 1.5, 4.6])} t="column hinges: the storey collapses" dx={-30} dy={-80} c={C.load} o={dA ? clamp01(tA * 2) : 0} />
        <Tag at={pr([6 + un[4], 12, 4.6])} t="beam hinges: frame sways as one, stands" dx={-40} dy={-70} c={C.accent} o={dB ? clamp01(tB * 2) : 0} />
        <Card x={1250} y={290} w={610} h={250} o={pi(10, 0.2) * (1 - pi(11, 0))}>
          <Tx x={1276} y={326} s={18} f="mono" c={C.dim}>IS 13920 · STRONG COLUMN, WEAK BEAM</Tx>
          <Tx x={1276} y={380} s={34} f="mono" w={700} c={C.accent}>ΣMc ≥ 1.4 ΣMb</Tx>
          <Tx x={1276} y={432} s={22} c={C.ink} o={pi(10, 0.45)}>at every beam–column joint</Tx>
          <Tx x={1276} y={472} s={22} c={C.dim} o={pi(10, 0.65)}>1.4: real steel is often stronger than fy,</Tx>
          <Tx x={1276} y={504} s={22} c={C.dim} o={pi(10, 0.65)}>so the beams may come out stronger</Tx>
        </Card>
        <Tag at={pr([-1.42, 3.05, 4.6])} t="MA" dx={-60} dy={-60} c={C.accent} o={fb} />
        <Tag at={pr([1.42, 3.05, 4.6])} t="MB" dx={60} dy={-60} c={C.accent} o={fb} />
        <Tag at={pr([1.55, 1.5, 4.6])} t="V" dx={60} dy={40} c={C.good} o={fb * pi(11, 0.6)} />
        <Tag at={pr([0, 3.75, 4.6])} t="gravity load" dx={60} dy={-50} c={C.load} o={fb * pi(12, 0.6)} />
        <Note x={1250} y={250} w={610} h={400} title="WORKING IT OUT · CAPACITY SHEAR" o={pi(12, 0)} gap={56} lines={[
          {t: at(12, 0.02), s: "Σ M about A = 0", sz: 24},
          {t: at(12, 0.12), s: "V · L = MA + MB", sz: 24},
          {t: at(12, 0.22), s: "V = (MA + MB) / L", sz: 24, c: C.good},
          {t: at(12, 0.4), s: "Vu = V(D+L)", sz: 24},
          {t: at(12, 0.48), s: "     + 1.4 (MA + MB) / L", sz: 24, c: C.accent},
          {t: at(12, 0.75), s: "stirrups for Vu → it bends first", sz: 22, c: C.dim, mono: false},
        ]} />
        <Diary sc="capacity" o={1 - pi(8, 0, 20)} />
        <Virtues sc="capacity" />
      </Ov>
    </>
  );
};

/* ---------- 7 · Ductile detailing (x-ray of the rebuilt frame) ---------- */

// Beam between the columns at x = -2 and x = 2 on the front frame, level 1. Column at x = 2.
const BY0 = 2.44, BY1 = 2.96, BZ0 = 3.88, BZ1 = 4.12;
const hoopLoop = (x: number): [V3, V3][] => toSegs([[x, BY1, BZ1], [x, BY1, BZ0], [x, BY0, BZ0], [x, BY0, BZ1], [x, BY1, BZ1]]);
// 135° hooks bend into the core; 90° hooks lie along the faces and can spring open.
const hooks = (x: number, k135: number, open: number): [V3, V3][] => {
  const c: V3 = [x, BY1, BZ1];
  const L = 0.085;
  const a1 = lerp(-Math.PI / 2, -Math.PI * 0.75, k135) + open * 1.9, a2 = lerp(Math.PI, Math.PI * 0.75 + Math.PI / 2 - Math.PI / 2, k135) - open * 1.9;
  // directions in the (z, y) plane
  const d1: V3 = [x + 0.012, BY1 + Math.sin(a1) * L, BZ1 + Math.cos(a1) * L * (k135 > 0.5 ? 1 : 0.2) + (k135 > 0.5 ? 0 : 0.012)];
  const d2: V3 = [x - 0.012, BY1 + Math.sin(a2) * L * (k135 > 0.5 ? 1 : 0.2) + (k135 > 0.5 ? 0 : 0.012), BZ1 + Math.cos(a2) * L];
  return [[c, d1], [c, d2]];
};
const UNI = Array.from({length: 17}, (_, i) => 1.65 - i * 0.2);
const DENSE = [
  ...Array.from({length: 9}, (_, i) => 1.65 - i * 0.125),
  0.4, 0.13, -0.13, -0.4,
  ...Array.from({length: 9}, (_, i) => -0.65 - i * 0.125),
];
const colTies = [0.05, 0.15, 0.25, 0.35, 0.45, 0.55, 0.8, 1.0, 1.2, 1.4, 1.6, 1.85, 1.95, 2.05, 2.15, 2.25, 2.35, 2.5, 2.6, 2.7, 2.8, 2.9, 3.1, 3.2, 3.3, 3.4, 3.5];
const tie = (y: number): [V3, V3][] => toSegs([[1.76, y, 3.81], [2.24, y, 3.81], [2.24, y, 4.19], [1.76, y, 4.19], [1.76, y, 3.81]]);

export const U5Ductile: React.FC = () => {
  const {f, at, pi, span, win} = useS();
  const cam = rig([
    {t: 0, ...BEAMV},
    {t: at(0, 0), d: 60, pos: [3.4, 3.5, 6.9], look: [1.15, 2.68, 4], fov: 30},
    {t: at(4, 0), d: 50, pos: [1.4, 3.6, 7.8], look: [0.6, 2.65, 4], fov: 32},
    {t: at(5, 0.9), d: 50, pos: [0.4, 3.4, 8.6], look: [0.4, 2.7, 4], fov: 34},
    {t: at(7, 0), d: 60, pos: [5.4, 2.7, 8.4], look: [2, 2.05, 4], fov: 30},
    {t: at(9, 0), d: 50, pos: [6.6, 2.1, 11.2], look: [2, 1.6, 4], fov: 30},
    {t: at(10, 0), d: 80, ...HOME},
  ], f, 0, [at(2, 0.1), at(2, 0.45), at(10, 0.4)]);
  const pr = projector(cam);
  const xray = pi(0, 0, 30) * (1 - pi(10, 0, 30));
  const q = quake(f, at(10, 0.35), at(10, 0.95) - at(10, 0.35), 1.0, FRAME_SHAPE, 0.5);
  const k135 = pi(3, 0.05, 30);
  const open = span(2, 0.35, 0.75) * (1 - k135);
  const buckle = span(2, 0.45, 0.85) * (1 - pi(3, 0, 24));
  const dense = pi(4, 0.15, 30);
  const cage = pi(0, 0.25) * (1 - pi(10, 0.1, 20));
  const pos = (set: number[], o: number) => (o <= 0.01 ? [] : set.flatMap((x) => [...hoopLoop(x), ...hooks(x, k135, x > 0.9 ? open : 0)]));
  const bottom = (z: number): V3[] => {
    const pts: V3[] = [[-1.9, 2.47, z], [-0.2, 2.47, z]];
    for (let i = 0; i <= 8; i++) {
      const x = 0.9 + (0.7 * i) / 8, b = Math.sin((Math.PI * i) / 8) * buckle;
      if (i === 0) pts.push([0.9, 2.47, z]);
      pts.push([x, 2.47 - 0.07 * b, z + (z > 4.05 ? 0.08 : 0.02) * b]);
    }
    pts.push([2.22, 2.47, z], [2.22, 2.75, z]);
    return pts;
  };
  const topBar = (z: number): V3[] => [[-1.9, 2.93, z], [2.22, 2.93, z], [2.22, 2.6, z]];
  const bars = [3.9, 4.0, 4.1].flatMap((z) => [...toSegs(topBar(z)), ...toSegs(bottom(z))]);
  const hl = 0.5 + 0.5 * Math.sin(f / 5);
  const spall: V3[] = f > at(2, 0.3) && f < at(3, 0.2) ? Array.from({length: 30}, (_, i): V3 => {
    const t = Math.max(0, f - at(2, 0.3) - rnd(i) * 40);
    return [0.95 + rnd(i + 3) * 0.7, Math.max(0.05, 2.4 - 0.004 * t * t), 3.9 + rnd(i + 8) * 0.28];
  }) : [];
  const colCage = pi(7, 0.05) * (1 - pi(10, 0.1, 20));
  const colBars: [V3, V3][] = [[1.76, 3.81], [2.24, 3.81], [2.24, 4.19], [1.76, 4.19], [2, 3.81], [2, 4.19]].map(([x, z]) => [[x, 0, z], [x, 3.6, z]] as [V3, V3]);
  const lapB = pi(9, 0.05) * (1 - pi(10, 0.1, 20));
  const jointGlow = pi(9, 0.5) * (1 - pi(10, 0.1, 20));
  return (
    <>
      <World cam={cam} sh={22}>
        <Site g={q.g} />
        <Building u={q.u} {...NEW} o={1 - 0.86 * xray} bCrack={0.5 * span(10, 0.5, 0.8)} hinge={0.35 * win(10, undefined) * span(10, 0.5, 0.8)} />
        <Segs s={bars} r={0.016} c={P.steel} o={cage} ei={0.3 + 0.4 * hl * win(5, 6)} />
        <Segs s={pos(UNI, 1 - dense)} r={0.009} c={P.steel} o={cage * (1 - dense)} ei={0.3} />
        <Segs s={pos(DENSE, dense)} r={0.009} c={P.steel} o={cage * dense} ei={0.3} />
        <Drops pts={spall} r={0.035} c="#9aa7b8" o={spall.length ? 1 : 0} />
        {/* laps: mid-span is fine, at the joint face is not */}
        <Segs s={[[[-0.75, 2.47, 4.065], [0.15, 2.47, 4.065]]]} r={0.016} c={C.good} o={pi(6, 0.05) * (1 - pi(7, 0))} ei={0.6} />
        <Segs s={[[[1.1, 2.47, 4.065], [2.0, 2.47, 4.065]]]} r={0.016} c={C.load} o={pi(6, 0.4) * (1 - pi(7, 0)) * 0.9} ei={0.6} />
        <Dim a={[0.6, 2.3, 4.2]} b={[1.7, 2.3, 4.2]} o={pi(4, 0.35) * (1 - pi(5, 0.5))} />
        {/* the column below the joint */}
        <Segs s={colBars} r={0.016} c={P.steel} o={colCage} ei={0.3} />
        <Segs s={colTies.flatMap(tie)} r={0.009} c={P.steel} o={colCage} ei={0.3} />
        <Segs s={[2.5, 2.6, 2.7, 2.8, 2.9].flatMap(tie)} r={0.013} c={C.accent} o={jointGlow} ei={0.7} />
        <Segs s={[[1.795, 3.81], [2.205, 4.19]].map(([x, z]) => [[x, 0.6, z], [x, 1.8, z]] as [V3, V3])} r={0.016} c={C.good} o={lapB} ei={0.6} />
        <Dim a={[2.42, 1.8, 4.3]} b={[2.42, 2.4, 4.3]} tick={[0.12, 0, 0]} o={pi(7, 0.35) * (1 - pi(9, 0))} />
        <Dim a={[2.42, 0.6, 4.3]} b={[2.42, 1.8, 4.3]} tick={[0.12, 0, 0]} c={C.good} o={pi(9, 0.15) * (1 - pi(10, 0))} />
      </World>
      <Ov>
        <Tag at={pr([1.4, 2.5, 4.15])} t="hinge zone: the beam end" dx={-60} dy={-180} c={C.accent} o={pi(0, 0.5) * (1 - pi(1, 0))} />
        <Tag at={pr([1.25, 2.96, 4.12])} t="90° hooks: quick to tie" dx={-80} dy={-150} c={C.blue} o={pi(1, 0.15) * (1 - pi(2, 0.2))} />
        <Stamp t={at(2, 0.62)} text="Hooks opened, bars buckled" x={760} y={330} hold={85} />
        <Tag at={pr([1.25, 2.96, 4.12])} t="135° hooks into the core · 6d ≥ 65 mm" dx={-80} dy={-150} c={C.good} o={pi(3, 0.25) * (1 - pi(4, 0))} />
        <Tag at={pr([1.15, 2.3, 4.2])} t="2d from the face" dx={-40} dy={110} c={C.accent} o={pi(4, 0.4) * (1 - pi(5, 0.5))} />
        <Tag at={pr([1.2, 2.96, 4.1])} t="s ≤ d/4, 6φ, 100 mm" dx={-60} dy={-140} c={C.good} o={pi(4, 0.55) * (1 - pi(5, 0))} />
        <Tag at={pr([-0.4, 2.96, 4.1])} t="d/2 elsewhere" dx={-60} dy={-90} c={C.dim} o={pi(4, 0.85) * (1 - pi(5, 0))} />
        <Tag at={pr([-0.6, 2.93, 4.1])} t="≥ 2 bars top, full length" dx={-50} dy={-110} c={C.accent} o={pi(5, 0.1) * (1 - pi(6, 0))} />
        <Tag at={pr([0.2, 2.47, 4.1])} t="bottom ≥ ½ top at the face" dx={-40} dy={110} c={C.accent} o={pi(5, 0.4) * (1 - pi(6, 0))} />
        <Tag at={pr([-0.3, 2.47, 4.07])} t="lap here: mid-span ✓" dx={-80} dy={100} c={C.good} o={pi(6, 0.1) * (1 - pi(7, 0))} />
        <Tag at={pr([1.6, 2.47, 4.07])} t="not in the joint, not within 2d ✗" dx={40} dy={110} c={C.load} o={pi(6, 0.45) * (1 - pi(7, 0))} />
        <Tag at={pr([2.42, 2.1, 4.3])} t="l₀ ≥ D, lc/6, 450 mm" dx={80} dy={-60} c={C.accent} o={pi(7, 0.45) * (1 - pi(9, 0))} />
        <Card x={1250} y={300} w={610} h={220} o={pi(8, 0) * (1 - pi(9, 0.2))}>
          <Tx x={1276} y={336} s={18} f="mono" c={C.dim}>SPECIAL CONFINING HOOPS · COLUMN</Tx>
          <Tx x={1276} y={386} s={28} f="mono" w={600} c={C.accent}>s ≤ B/4, 6φ, 100 mm</Tx>
          <Tx x={1276} y={434} s={22} c={C.ink} o={pi(8, 0.3)}>B = smaller side of the column</Tx>
          <Tx x={1276} y={476} s={22} c={C.dim} o={pi(8, 0.6)}>confined concrete squeezes further</Tx>
        </Card>
        <Tag at={pr([2.24, 1.2, 4.19])} t="laps only in the middle half" dx={90} dy={40} c={C.good} o={pi(9, 0.15) * (1 - pi(10, 0))} />
        <Tag at={pr([2.24, 2.7, 4.19])} t="hoops carry on through the joint" dx={90} dy={-70} c={C.accent} o={pi(9, 0.5) * (1 - pi(10, 0))} />
        <Tag at={pr([-2 + q.u[1], 2.6, 4.3])} t="neat bending cracks: plaster and paint" dx={-40} dy={-140} c={C.good} o={pi(10, 0.6)} />
        <Diary sc="ductile" o={win(2, 4) + pi(10, 0.1)} />
        <Virtues sc="ductile" />
      </Ov>
    </>
  );
};

/* ---------- 8 · Vertical irregularities ---------- */

const RIGHTV = {pos: [30, 12.5, 31] as V3, look: [8.5, 5, 0] as V3, fov: 30};

// The owner's ideas we try out as see-through sketch models beside the building.
const Ghost: React.FC<{a: V3; b: V3; o: number; c?: string}> = ({a, b, o, c = C.blue}) =>
  o <= 0.01 ? null : <BoxB a={a} b={b} c={c} o={0.28 * o} e={c} ei={0.4} edge={c} cast={false} />;

export const U5Vertical: React.FC = () => {
  const {f, at, pi, span, win} = useS();
  const cam = rig([
    {t: 0, ...HOME},
    {t: at(5, 0), d: 60, pos: [27, 17.5, 30], look: [1.5, 8, -1.8], fov: 30},
    {t: at(6, 0), d: 50, pos: [26, 17, 38], look: [-3.5, 6.5, -2], fov: 32},
    {t: at(7, 0), d: 60, ...RIGHTV},
    {t: at(8, 0), d: 60, pos: [-1, 4.6, 24], look: [-2, 3.4, 4], fov: 30},
    {t: at(9, 0), d: 60, ...RIGHTV},
  ], f, 0, [at(2, 0.1), at(5, 0.4)]);
  const pr = projector(cam);
  const qv = quake(f, at(2, 0.05), at(2, 0.95) - at(2, 0.05), 1.2, SOFT_SHAPE);
  const qm = quake(f, at(5, 0.35), at(5, 0.85) - at(5, 0.35), 1.0, [0, 0.2, 0.45, 0.75, 1.35]);
  const q = addQ(qv, qm);
  const u = q.u;
  const noWall = pi(0, 0.35, 40);
  const cars = pi(0, 0.6, 60);
  const dmg = span(2, 0.35, 0.9) * (1 - pi(4, 0.2));
  const rc = pi(4, 0.1, 40);
  const top = span(5, 0.5, 0.85) * (1 - pi(6, 0.5));
  const mv = pi(6, 0.3, 50);
  const tankP: V3 = [lerp(2.5 + u[4], TOWER.x, mv), lerp(12.8, 9.0, mv) + 4 * Math.sin(Math.PI * mv), lerp(-1.5, TOWER.z, mv)];
  // floating column on the front frame, ground storey, x = -2
  const floatOn = f >= at(8, 0.15) && f < at(8, 0.72);
  const fl = pi(8, 0.15) * (1 - pi(8, 0.72));
  const ringsY = [0.25, 3 - 0.6 - 0.2];
  const rings: [V3, V3][] = dmg > 0.02 ? [-6, -2, 2, 6].flatMap((x) => ringsY.flatMap((y) => toSegs(cutPath(jag(0, 0, 1, 0, 4, x * 3 + y, 0.06).map(([a, b]): V3 => [x - 0.3 + a * 0.6 + u[0] + (u[1] - u[0]) * (y / 3), y + b * 0.4, 4.27]), dmg)))) : [];
  // ghost sketches beside the building
  const gS = win(7, 8, 16);
  const swS = gS * Math.sin(f / 4.5) * clamp01((f - at(7, 0.45)) / 10) * (1 - clamp01((f - at(7, 0.85)) / 10)) * 0.25;
  const gI = win(9, undefined, 16) * (1 - pi(9, 0.62));
  const path = cutPath([[18.6, 12, 3.2], [18.6, 3, 3.2], [15.2, 3, 3.2], [15.2, 0.2, 3.2]], pi(9, 0.25, 50));
  return (
    <>
      <World cam={cam} sh={24}>
        <Site g={q.g} />
        <Building u={u} {...NEW} walls={(s) => (s === 1 ? 1 - noWall : 1)} lin={(s) => (s === 1 ? 0.35 + 0.65 * noWall : 0.35)}
          colC={(ix, iz, s) => (s === 1 ? mixc(K.col, K.hot, 0.65 * dmg) : s === 4 ? mixc(K.col, K.hot, 0.65 * top) : K.col)}
          skipCol={(ix, iz, s) => floatOn && s === 1 && ix === 1 && iz === 2} />
        <Segs s={rings} r={0.028} />
        {CARS.map(([x, c]) => <Car key={x} x={x} z={lerp(14.5, 2, cars)} c={c} g={q.g} />)}
        {[-4, 0, 4].flatMap((x) => [-2, 2].map((z) => <Rod key={`${x}${z}`} a={[x + u[0], 0, z]} b={[x + u[1], 2.85, z]} r={0.06} c={C.accent} ei={0.2} o={pi(2, 0.9) * (1 - pi(4, 0.15))} />))}
        <ParkWalls u={u} o={rc} />
        <Gym u={u[4]} k={pi(5, 0.0, 40)} />
        <Tower k={pi(6, 0.0, 30)} g={q.g} />
        {mv > 0.98 ? <BoxB a={[TOWER.x - 1.5, 8.85, TOWER.z - 1.5]} b={[TOWER.x + 1.5, 9.0, TOWER.z + 1.5]} c={K.slab} /> : null}
        <Tank p={tankP} o={pi(5, 0.0, 30)} />
        <Arrow3 from={[-11.5 + u[4], 13.6, 0]} dir={[1, 0, 0]} len={4} c={C.load} w={0.12} o={pi(5, 0.3) * (1 - pi(6, 0))} />
        {/* floating column: the beam now carries a whole column */}
        <Box p={[-2 + u[1], 2.62, 4]} s={[7.6, 0.5, 0.42]} c={C.load} o={0.45 * fl * (0.6 + 0.4 * Math.sin(f / 4))} e={C.load} ei={0.6} cast={false} />
        <Arrow3 from={[-2 + u[2], 6.6, 4.5]} dir={[0, -1, 0]} len={2.4} c={C.load} w={0.08} o={fl} />
        {/* sketch 1: set-back storeys */}
        <Ghost a={[11.5 + swS * 0.5, 0, -3]} b={[20.5 + swS * 0.5, 6, 3]} o={gS} />
        <Ghost a={[11.5 + swS, 6, -3]} b={[15.5 + swS, 12, 3]} o={gS} />
        <Segs s={toSegs(cutPath(jag(0, 0, 1, 1, 5, 4, 0.05).map(([a, b]): V3 => [15.5 + swS * 0.75 + a * 1.4, 6 - b * 1.6, 3.05]), span(7, 0.5, 0.8)))} r={0.05} c={C.load} o={gS} ei={0.6} />
        {/* sketch 2: walls that jump sideways */}
        <Ghost a={[11.5, 0, -3]} b={[20.5, 12, 3]} o={gI * 0.6} />
        <Ghost a={[17.2, 3, 2.7]} b={[20.2, 12, 3]} o={gI} c={C.purple} />
        <Ghost a={[13.6, 0, 2.7]} b={[16.6, 3, 3]} o={gI} c={C.purple} />
        <Segs s={toSegs(path)} r={0.07} c={C.load} o={gI} ei={0.7} />
      </World>
      <Ov>
        <Tag at={pr([-2 + u[2], 4.8, 4.2])} t="brick walls stiffen every storey" dx={-40} dy={-160} c={C.blue} o={pi(1, 0.05) * (1 - pi(2, 0))} />
        <Tag at={pr([2 + u[1] * 0.5, 1.6, 4.3])} t="open: only columns" dx={90} dy={70} c={C.accent} o={pi(1, 0.3) * (1 - pi(2, 0))} />
        <Stamp t={at(3, 0.05)} text="Soft storey" x={760} y={330} hold={70} />
        <Tag at={pr([6 + u[1] * 0.5, 1.4, 4.3])} t="stiffness less than the storey above" dx={80} dy={80} c={C.load} o={pi(3, 0.3) * (1 - pi(4, 0))} />
        <Tag at={pr([6 + u[1], 1.4, -2])} t="RC walls: stiffness back" dx={80} dy={-60} c={C.good} o={pi(4, 0.25) * (1 - pi(4, 0.65))} />
        <Tag at={pr([6 + u[1], 1.4, -2])} t="weak storey: strength < storey above" dx={80} dy={-60} c={C.accent} o={pi(4, 0.68) * (1 - pi(5, 0))} />
        <Tag at={pr([2.5 + u[4], 14, -1.5])} t="roof > 150% of the floor below" dx={70} dy={-70} c={C.load} o={pi(5, 0.15) * (1 - pi(6, 0))} />
        <Tag at={pr([-9 + u[4], 13.6, 0])} t="heavy and high: big force" dx={-190} dy={20} c={C.load} o={pi(5, 0.55) * (1 - pi(6, 0))} />
        <Tag at={pr([TOWER.x, 9, TOWER.z])} t="tank on its own tower" dx={-30} dy={-150} c={C.good} o={pi(6, 0.7) * (1 - pi(7, 0.1))} />
        <Tag at={pr([15.5, 12, 0])} t="owner's idea: set back the top" dx={60} dy={-70} c={C.blue} o={gS * (1 - pi(7, 0.45))} />
        <Tag at={pr([15.9, 5.5, 3])} t="the step cracks" dx={80} dy={60} c={C.load} o={gS * pi(7, 0.6)} />
        <Tag at={pr([15.5, 9, 0])} t="width > 125% of the next storey" dx={-60} dy={-140} c={C.accent} o={gS * pi(7, 0.65)} />
        <Tag at={pr([-2 + u[1], 2.4, 4.2])} t="floating column: stops on a beam" dx={-60} dy={-130} c={C.load} o={fl} />
        <Tag at={pr([-2, 0.2, 4.2])} t="straight down to the foundation ✓" dx={80} dy={-80} c={C.good} o={pi(8, 0.78) * (1 - pi(9, 0))} />
        <Tag at={pr([15.2, 1.5, 3.2])} t="in-plane discontinuity: force detours" dx={-80} dy={-200} c={C.load} o={gI * pi(9, 0.3)} />
        <Card x={98} y={250} w={640} h={420} o={pi(9, 0.62)}>
          <Tx x={124} y={288} s={18} f="mono" c={C.dim}>VERTICAL IRREGULARITIES · IS 1893</Tx>
          {[
            ["Soft storey", "stiffness < storey above"],
            ["Weak storey", "strength < storey above"],
            ["Mass", "> 150% of the floor below"],
            ["Vertical geometry", "> 125% of the next storey"],
            ["In-plane discontinuity", "walls jump sideways"],
            ["Floating or stub columns", "column stops on a beam"],
            ["Irregular modes", "odd ways of swaying"],
          ].map(([a, b], i) => (
            <g key={a} opacity={pi(9, 0.64 + i * 0.03)}>
              <Tx x={124} y={336 + i * 46} s={22} w={600}>{a}</Tx>
              <Tx x={712} y={336 + i * 46} s={20} a="end" c={C.dim}>{b}</Tx>
            </g>
          ))}
        </Card>
        <Diary sc="vertical" o={1 - win(7, 8, 16) - win(9, undefined, 16)} />
        <Virtues sc="vertical" />
      </Ov>
    </>
  );
};

/* ---------- 9 · Plan irregularities ---------- */

const WING_X = [2, 6];
const TOP = {pos: [18, 34, 30] as V3, look: [1, 2, -2.5] as V3, fov: 30};
const PIV: [number, number] = [-4.8, -2.8];
// Lift core walls in the back-left corner, and the matching walls added later at the front right.
const Core: React.FC<{x0: number; z0: number; k: number; u?: number[]; th?: number[]}> = ({x0, z0, k, u = Z0, th = Z0}) => {
  if (k <= 0.01) return null;
  const h = 13.2 * ease(k);
  const walls: [number, number, number, number][] = [[x0, z0, x0 + 2.4, z0 + 0.25], [x0, z0 + 2.15, x0 + 2.4, z0 + 2.4], [x0, z0, x0 + 0.25, z0 + 2.4], [x0 + 2.15, z0, x0 + 2.4, z0 + 1.2]];
  const off = Math.max(...u.map(Math.abs)) * 0 + 0;
  return (
    <group>
      {walls.map(([a, b, c, d], i) => <BoxB key={i} a={[a + off, 0, b]} b={[c + off, h, d]} c={K.rcw} />)}
    </group>
  );
};

export const U5Plan: React.FC = () => {
  const {f, at, pi, span} = useS();
  const cam = rig([
    {t: 0, ...RIGHTV},
    {t: at(0, 0), d: 70, ...TOP},
    {t: at(8, 0.2), d: 90, pos: [32, 24, 40], look: [-1, 4, -2], fov: 30},
  ], f, 0, [at(1, 0.2), at(5, 0.3)]);
  const pr = projector(cam);
  const wingB = 4 * pi(0, 0.15, 70);
  const sep = pi(3, 0.1, 40);
  const wz = [-10, -7, -4].map((z) => z - 0.4 * sep);
  // two arms fighting: the wing moves out of step with the main block
  const qa = quake(f, at(1, 0.05), at(2, 0.0) - at(1, 0.05), 1.0);
  const qw = quake(f - 6, at(1, 0.05), at(2, 0.0) - at(1, 0.05), 0.7, FRAME_SHAPE, 0.55);
  const qb = quake(f, at(3, 0.5), at(3, 1) - at(3, 0.5), 1.0);
  const qbw = quake(f - 6, at(3, 0.5), at(3, 1) - at(3, 0.5), 0.7, FRAME_SHAPE, 0.55);
  // torsion, then the fixed building translating
  const tq = quake(f, at(5, 0.05), at(5, 0.95) - at(5, 0.05), 1.0);
  const fixW = pi(6, 0.55, 40);
  const tq2 = quake(f, at(6, 0.85), at(6, 1) - at(6, 0.85) + 20, 0.9);
  const g = qa.g + qb.g + tq.g + tq2.g;
  const r = tq.env ? (tq.u[4] - tq.g) / 0.3 : 0;
  const th = FRAME_SHAPE.map((ph) => 0.05 * ph * r);
  const um = Z0.map((_, i) => qa.u[i] + qb.u[i] + tq.g + tq2.u[i]);
  const uw = Z0.map((_, i) => qw.u[i] + qbw.u[i] + tq.g + tq2.u[i]);
  const crack = span(1, 0.35, 0.9) * (1 - pi(3, 0.05));
  const corner = span(5, 0.4, 0.9) * (1 - pi(6, 0.5));
  const junction: [V3, V3][] = crack > 0.01 ? [1, 2, 3, 4].flatMap((s) => toSegs(cutPath(jag(0, 0, 1, 0, 8, s * 5, 0.08).map(([a, b]): V3 => [2 + a * 4 + (um[s] + uw[s]) / 2, LV[s] + 0.03, -4 + b * 0.5]), crack))) : [];
  const vu = pi(0, 0.0);
  const coreK = pi(4, 0.1, 40);
  const cr: V3 = [lerp(-4.2, 0, fixW), 12.4, lerp(-2.4, 0, fixW)];
  const markers = pi(5, 0.2) * (1 - pi(8, 0));
  return (
    <>
      <World cam={cam} sh={26}>
        <Site g={g} />
        <Building u={um} th={th} piv={PIV} {...NEW} walls={(s) => (s === 1 ? 0 : 1)}
          colC={(ix, iz, s) => (ix === 2 && iz === 0 ? mixc(K.col, K.hot, crack) : ix === 3 && iz === 2 ? mixc(K.col, K.hot, corner) : K.col)} />
        <Building u={uw} xs={WING_X} zs={wz} build={wingB} {...NEW} walls={(s, k) => (k[0] === "f" ? 0 : 1)} skipCol={(ix, iz) => iz === 2 && sep < 0.5} />
        <Segs s={junction} r={0.06} c={C.load} ei={0.6} />
        <ParkWalls u={um} />
        {CARS.map(([x, c]) => <Car key={x} x={x} z={2} c={c} g={g} />)}
        <Gym u={um[4]} k={1} />
        <Tower k={1} g={g} />
        <BoxB a={[TOWER.x - 1.5 + g, 8.85, TOWER.z - 1.5]} b={[TOWER.x + 1.5 + g, 9.0, TOWER.z + 1.5]} c={K.slab} />
        <Tank p={[TOWER.x + g, 9.0, TOWER.z]} />
        <Core x0={-6.1} z0={-4.1} k={coreK} />
        <Core x0={3.7} z0={1.7} k={fixW} />
        <Drops pts={[[um[4], 12.45, 0]]} r={0.45} c={C.accent} o={markers} />
        <Drops pts={[cr]} r={0.42} c={C.blue} o={markers} />
        <Dim a={[6.8, 12.4, -4]} b={[6.8, 12.4, -10]} tick={[0.25, 0, 0]} o={pi(2, 0.3) * (1 - pi(3, 0.1)) * vu} />
      </World>
      <Ov>
        <Tag at={pr([4, 12, -7])} t="new wing: now an L" dx={80} dy={-60} c={C.blue} o={pi(0, 0.6) * (1 - pi(1, 0.3))} />
        <Tag at={pr([2 + um[2], 6, -4])} t="the arms fight at the inside corner" dx={-80} dy={-90} c={C.load} o={pi(1, 0.45) * (1 - pi(2, 0.2))} />
        <Stamp t={at(2, 0.05)} text="Re-entrant corner cracks" x={760} y={330} hold={70} />
        <Tag at={pr([6.8, 12.4, -7])} t="projection 6 m > 15% of 14 m" dx={80} dy={-40} c={C.accent} o={pi(2, 0.4) * (1 - pi(3, 0.1))} />
        <Tag at={pr([4, 6, -4.2])} t="separation gap: two simple blocks" dx={-80} dy={-100} c={C.good} o={pi(3, 0.4) * (1 - pi(4, 0))} />
        <Tag at={pr([-4.8, 13.2, -2.8])} t="lift + stairs: stiff walls in one corner" dx={-60} dy={-80} c={C.blue} o={pi(4, 0.3) * (1 - pi(5, 0.2))} />
        <Tag at={pr([um[4], 12.45, 0])} t="CM" dx={60} dy={55} c={C.accent} o={markers} />
        <Tag at={pr(cr)} t="CR" dx={-60} dy={55} c={C.blue} o={markers} />
        <Tag at={pr([6, 12, 4])} t="far corner swings: columns crack" dx={-60} dy={120} c={C.load} o={pi(5, 0.45) * (1 - pi(6, 0.5))} />
        <Tag at={pr([6, 12, 4])} t="Δmax > 1.5 Δmin: torsional irregularity" dx={-60} dy={120} c={C.accent} o={pi(6, 0.05) * (1 - pi(6, 0.5))} />
        <Tag at={pr([4.9, 13.2, 2.9])} t="matching walls: CR moves to CM" dx={60} dy={-70} c={C.good} o={pi(6, 0.6) * (1 - pi(7, 0))} />
        <Card x={98} y={250} w={660} h={330} o={pi(7, 0) * (1 - pi(8, 0.3))}>
          <Tx x={124} y={288} s={18} f="mono" c={C.dim}>PLAN IRREGULARITIES · IS 1893</Tx>
          {[
            ["Torsional", "Δmax > 1.5 Δmin"],
            ["Re-entrant corners", "projection > 15%"],
            ["Floor openings", "> 50% of the area"],
            ["Out-of-plane offsets", "columns step out of line"],
            ["Non-parallel systems", "frames not on main axes"],
          ].map(([a, b], i) => (
            <g key={a} opacity={i < 2 ? 1 : pi(7, 0.05 + i * 0.22)}>
              <Tx x={124} y={340 + i * 46} s={22} w={600}>{a}</Tx>
              <Tx x={732} y={340 + i * 46} s={20} a="end" c={C.dim}>{b}</Tx>
            </g>
          ))}
        </Card>
        <Diary sc="plan" o={1 - pi(8, 0.2)} />
        <Virtues sc="plan" hl={f > at(9, 0) ? Math.min(3, Math.floor(span(9, 0, 0.85) * 4)) : -1} />
      </Ov>
    </>
  );
};

/* ---------- 10 · Recap ---------- */

const RC: {i: number; title: string; lines: string[]}[] = [
  {i: 1, title: "DESIGN PHILOSOPHY", lines: ["Minor shaking → no damage", "Moderate → repairable damage", "Severe → damage, no collapse"]},
  {i: 2, title: "BASE SHEAR · IS 1893:2016", lines: ["Vb = Ah · W", "Ah = (Z/2)·(I/R)·(Sa/g)", "Zone III: Z = 0.16 · R = 5 SMRF, 3 OMRF"]},
  {i: 3, title: "PERIOD, FLOOR FORCES, DRIFT", lines: ["Ta = 0.075 h^0.75 (bare RC frame)", "Ta = 0.09 h/√d (with infill)", "Qi ∝ Wi·hi² · drift ≤ 0.004 h"]},
  {i: 4, title: "CAPACITY DESIGN", lines: ["Strong column, weak beam", "ΣMc ≥ 1.4 ΣMb", "Vu = V(D+L) + 1.4 (MA + MB)/L"]},
  {i: 5, title: "IS 13920 DETAILING", lines: ["135° hooks · hoops ≤ d/4 within 2d", "Column hoops over l₀ ≥ D, lc/6, 450", "Column laps in the middle half"]},
  {i: 6, title: "IRREGULARITIES", lines: ["Soft storey · mass > 150% · geometry > 125%", "Re-entrant > 15% · torsion > 1.5", "Floating columns, offsets, openings > 50%"]},
];

export const U5Recap: React.FC = () => {
  const {f, at, pi} = useS();
  const cam = rig([{t: 0, pos: [32, 24, 40], look: [-1, 4, -2], fov: 30}], f, -0.0006);
  return (
    <>
      <World cam={cam} sh={26}>
        <Site />
        <Building {...NEW} walls={(s) => (s === 1 ? 0 : 1)} />
        <Building xs={WING_X} zs={[-10.4, -7.4, -4.4]} {...NEW} walls={(s, k) => (k[0] === "f" ? 0 : 1)} />
        <ParkWalls u={Z0} />
        {CARS.map(([x, c]) => <Car key={x} x={x} z={2} c={c} />)}
        <Gym u={0} k={1} />
        <Tower k={1} />
        <BoxB a={[TOWER.x - 1.5, 8.85, TOWER.z - 1.5]} b={[TOWER.x + 1.5, 9.0, TOWER.z + 1.5]} c={K.slab} />
        <Tank p={[TOWER.x, 9.0, TOWER.z]} />
        <Core x0={-6.1} z0={-4.1} k={1} />
        <Core x0={3.7} z0={1.7} k={1} />
      </World>
      <Ov>
        {RC.map((c, k) => {
          const o = pi(c.i, 0, 16) * (k === RC.length - 1 ? 1 : 1 - pi(c.i + 1, 0, 12));
          if (o <= 0.01) return null;
          return (
            <Card key={c.title} x={98} y={270} w={820} h={290} o={o}>
              <Tx x={130} y={316} s={20} f="mono" c={C.blue}>{c.title}</Tx>
              {c.lines.map((l, j) => <Tx key={l} x={130} y={384 + j * 62} s={j === 0 ? 34 : 28} f={j === 0 ? "head" : "mono"} w={600} c={j === 0 ? C.ink : C.accent} o={pi(c.i, 0.1 + j * 0.15)}>{l}</Tx>)}
            </Card>
          );
        })}
        <Virtues sc="recap" />
        <g opacity={pi(6, 0.7)}>
          <rect x={1530} y={940} width={330} height={56} rx={28} fill={C.good} fillOpacity={0.15} stroke={C.good} strokeWidth={2} />
          <Tx x={1695} y={969} s={22} f="mono" w={600} a="middle" c={C.good}>DRCS · ALL 5 UNITS ✓</Tx>
        </g>
        {f < 0 ? <Tx x={0} y={0}>{at(0)}</Tx> : null}
      </Ov>
    </>
  );
};
