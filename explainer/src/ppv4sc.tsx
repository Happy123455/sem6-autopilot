// PPV Unit 4, short C: the crossing. The canal behind the village floods the track to the market
// every monsoon. A business would never build a crossing that earns nothing; a council asks whether
// the public gains more than it pays. Lived side by side: no crossing vs the culvert, then the
// culvert vs a wide bridge (judged by the extra).
import React, {useLayoutEffect, useRef} from "react";
import * as THREE from "three";
import {clamp01, lerp, useS} from "./kit";
import {rig, projector, V3, Cam, ease, BoxB, Box, Rod, Drops, rnd} from "./k3";
import {DayWorld, Street, Man, Notes, Lab, Over, LAYER_H, NOTE} from "./ppv5sw";
import {mixc} from "./u4";

const S = 1.15; // pile scale: one layer = ₹1 lakh
const LH = LAYER_H * S;
const GREEN = "#3fbf6f", RED = "#e0533d", BLUE = "#3d7fd6";
const CZ = -40, CW = 1.5; // canal centre line (along x) and half-width
const WATER = "#4b88b4";
const up = (p: V3, d: number): V3 => [p[0], p[1] + d, p[2]];
const lakh = (v: number) => `₹${(Math.round(v * 10) / 10).toString()} lakh`;

/* ---------- the canal, the track, the fields, the market ---------- */

type Kind = "none" | "culvert" | "bridge";
const RAMP = {culvert: {h: 0.6, half: CW + 0.9, run: 2.2, w: 2.2}, bridge: {h: 1.25, half: CW + 1.6, run: 4.2, w: 3.6}};
// Height of the road surface at z (for vehicles).
const deckY = (z: number, k: Kind) => {
  if (k === "none") return 0.03;
  const r = RAMP[k];
  const d = Math.abs(z - CZ);
  if (d <= r.half) return r.h;
  return Math.max(0.03, r.h * (1 - (d - r.half) / r.run));
};

const Canal: React.FC<{flood?: number}> = ({flood = 0}) => (
  <>
    <BoxB a={[-70, 0, CZ - CW]} b={[70, 0.05, CZ + CW]} c={WATER} cast={false} r={0.25} m={0.1} />
    {[[CZ - CW - 0.9, CZ - CW], [CZ + CW, CZ + CW + 0.9]].flatMap(([z0, z1], i) =>
      [[-70, -1.6], [1.6, 70]].map(([x0, x1], j) => <BoxB key={i + "_" + j} a={[x0, 0, z0]} b={[x1, 0.4, z1]} c="#6f8f45" r={1} />),
    )}
    {flood > 0.01 ? <BoxB a={[-7, 0, CZ - CW - 0.8 - 2.6 * flood]} b={[3.6, 0.07, CZ + CW + 0.8 + 3.2 * flood]} c={WATER} o={0.92} cast={false} r={0.25} m={0.1} /> : null}
  </>
);
const Track: React.FC<{k: Kind; taken?: number}> = ({k, taken = 0}) => {
  const w = k === "none" ? 1.3 : 2.2;
  return (
    <>
      {[[-58, CZ - CW - 0.9], [CZ + CW + 0.9, -24]].map(([z0, z1], i) => (
        <BoxB key={i} a={[-w, 0, z0]} b={[w, 0.03, z1]} c={k === "none" ? "#b39a73" : "#8d8f93"} cast={false} r={1} />
      ))}
      {k === "none" ? <BoxB a={[-1.3, 0, CZ - CW - 0.9]} b={[1.3, 0.025, CZ + CW + 0.9]} c="#8a7550" cast={false} r={1} /> : null}
      {taken > 0.01 ? <BoxB a={[2.25, 0.21, -37.6]} b={[3.4, 0.25, -32]} c={RED} e={RED} ei={0.7} o={0.85 * taken} cast={false} /> : null}
    </>
  );
};
const Fields: React.FC<{k: Kind}> = ({k}) => (
  <>
    {[[-9, -2.3, -37.6, -32], ...(k === "bridge" ? [] : [[2.3, 3.4, -37.6, -32]]), [2.6, 8.5, -49.2, -43.6]].map(([x0, x1, z0, z1], i) => (
      <group key={i}>
        <BoxB a={[x0, 0, z0]} b={[x1, 0.03, z1]} c="#6b5235" cast={false} r={1} />
        {Array.from({length: 9}, (_, j) => z0 + 0.3 + j * 0.62).map((z) => <BoxB key={z} a={[x0 + 0.15, 0.03, z - 0.14]} b={[x1 - 0.15, 0.2, z + 0.14]} c="#5f9a46" r={1} />)}
      </group>
    ))}
  </>
);
const House: React.FC<{p: V3; c?: string}> = ({p, c = "#e2cfa8"}) => (
  <group position={p}>
    <BoxB a={[-1.4, 0, -1.2]} b={[1.4, 2.4, 1.2]} c={c} />
    <BoxB a={[-1.55, 2.4, -1.35]} b={[1.55, 2.6, 1.35]} c="#9a5b3d" />
    <BoxB a={[-0.35, 0, 1.19]} b={[0.35, 1.7, 1.22]} c="#5a3d2b" cast={false} />
  </group>
);
const STALLS = [-7.2, -4.2, 4.2, 7.2];
const Market: React.FC = () => (
  <>
    {STALLS.map((x, i) => (
      <group key={x} position={[x, 0, -52]}>
        {[[-1, -0.7], [1, -0.7], [-1, 0.7], [1, 0.7]].map(([dx, dz], j) => <BoxB key={j} a={[dx - 0.05, 0, dz - 0.05]} b={[dx + 0.05, 2.0, dz + 0.05]} c="#6b5140" />)}
        <BoxB a={[-1.2, 2.0, -0.9]} b={[1.2, 2.15, 0.9]} c={["#d9534f", "#f0ad4e", "#5bc0de", "#5cb85c"][i]} />
        <BoxB a={[-0.9, 0.7, -0.5]} b={[0.9, 0.85, 0.5]} c="#c9a36a" />
        <BoxB a={[-0.7, 0.85, -0.3]} b={[0.7, 1.0, 0.3]} c={["#e8743b", "#6aa84f", "#f1c232", "#cc4125"][i]} />
      </group>
    ))}
  </>
);
// Crates of vegetables waiting by the track; rot turns them brown.
const Crates: React.FC<{rot: number}> = ({rot}) => (
  <group position={[-2.5, 0, -33.0]}>
    {[[0, 0, 0], [0.62, 0, 0], [0, 0, 0.62], [0.62, 0, 0.62], [0.31, 0.5, 0.31]].map(([x, y, z], i) => (
      <group key={i} position={[x, y, z]}>
        <BoxB a={[-0.28, 0, -0.28]} b={[0.28, 0.42, 0.28]} c="#a5794b" />
        <BoxB a={[-0.24, 0.42, -0.24]} b={[0.24, 0.5, 0.24]} c={mixc(i % 2 ? "#6aa84f" : "#e8743b", "#5a4630", rot)} />
      </group>
    ))}
  </group>
);

/* ---------- the crossings ---------- */

const CONC = "#b8bfc8";
const Ramp: React.FC<{w: number; h: number; z0: number; dir: number; run: number; c?: string; o?: number}> = ({w, h, z0, dir, run, c = CONC, o = 1}) => {
  const L = Math.hypot(run, h), th = Math.atan2(h, run);
  return <Box p={[0, h / 2, z0 + (dir * run) / 2]} s={[2 * w, 0.14, L]} rot={[dir * th, 0, 0]} c={c} o={o} />;
};
const Culvert: React.FC<{o?: number; ghost?: number; glow?: number}> = ({o = 1, ghost = 0, glow = 0}) => {
  if (o <= 0.01) return null;
  const r = RAMP.culvert;
  const c = ghost > 0.5 ? BLUE : mixc(CONC, GREEN, 0.5 * glow);
  const oo = ghost > 0.5 ? 0.45 * o : o;
  return (
    <group>
      <BoxB a={[-r.w, 0, CZ - r.half]} b={[r.w, r.h, CZ + r.half]} c={c} o={oo} e={glow > 0.01 || ghost > 0.5 ? c : undefined} ei={ghost > 0.5 ? 0.5 : 0.5 * glow} />
      {[CZ - 0.8, CZ, CZ + 0.8].map((z) => (
        <mesh key={z} position={[r.w + 0.01, 0.25, z]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.2, 0.2, 0.04, 20]} />
          <meshStandardMaterial color="#1d2a33" transparent={oo < 0.999} opacity={oo} />
        </mesh>
      ))}
      <Ramp w={r.w} h={r.h} z0={CZ + r.half} dir={1} run={r.run} c={c} o={oo} />
      <Ramp w={r.w} h={r.h} z0={CZ - r.half} dir={-1} run={r.run} c={c} o={oo} />
    </group>
  );
};
const Bridge: React.FC<{o?: number; glow?: number}> = ({o = 1, glow = 0}) => {
  if (o <= 0.01) return null;
  const r = RAMP.bridge;
  const c = mixc(CONC, GREEN, 0.5 * glow);
  return (
    <group>
      <BoxB a={[-r.w, r.h - 0.25, CZ - r.half]} b={[r.w, r.h, CZ + r.half]} c={c} o={o} />
      {[-1, 1].map((s) => <BoxB key={s} a={[-r.w, 0, CZ + s * (CW + 0.2) - 0.35]} b={[r.w, r.h - 0.25, CZ + s * (CW + 0.2) + 0.35]} c="#a9b0ba" o={o} />)}
      {[-1, 1].map((s) => <Rod key={"r" + s} a={[s * (r.w - 0.1), r.h + 0.9, CZ - r.half]} b={[s * (r.w - 0.1), r.h + 0.9, CZ + r.half]} r={0.05} c="#e6e9ee" ei={0} o={o} />)}
      {[-1, 1].flatMap((s) => [-2, -1, 0, 1, 2].map((k) => <Rod key={s + "_" + k} a={[s * (r.w - 0.1), r.h, CZ + k * 1.2]} b={[s * (r.w - 0.1), r.h + 0.9, CZ + k * 1.2]} r={0.04} c="#e6e9ee" ei={0} o={o} />))}
      <Ramp w={r.w} h={r.h} z0={CZ + r.half} dir={1} run={r.run} c={c} o={o} />
      <Ramp w={r.w} h={r.h} z0={CZ - r.half} dir={-1} run={r.run} c={c} o={o} />
    </group>
  );
};

/* ---------- traffic ---------- */

const Wheel: React.FC<{p: V3; r: number; w?: number}> = ({p, r, w = 0.28}) => (
  <mesh position={p} rotation={[0, 0, Math.PI / 2]} castShadow>
    <cylinderGeometry args={[r, r, w, 18]} />
    <meshStandardMaterial color="#1d2230" roughness={0.9} />
  </mesh>
);
type Veh = {p: V3; rot: number; o?: number};
const VS = 0.7; // vehicle scale
const Tractor: React.FC<Veh> = ({p, rot, o = 1}) =>
  o <= 0.01 ? null : (
    <group position={p} rotation={[0, rot, 0]} scale={VS}>
      <BoxB a={[-0.45, 0.45, -0.6]} b={[0.45, 1.05, 0.4]} c="#3f8f3f" o={o} />
      <BoxB a={[-0.3, 0.4, 0.4]} b={[0.3, 0.85, 1.2]} c="#3f8f3f" o={o} />
      <BoxB a={[-0.4, 1.05, -0.6]} b={[0.4, 1.12, -0.1]} c="#222" o={o} />
      <Wheel p={[0.58, 0.48, -0.35]} r={0.48} /><Wheel p={[-0.58, 0.48, -0.35]} r={0.48} />
      <Wheel p={[0.4, 0.26, 0.95]} r={0.26} w={0.18} /><Wheel p={[-0.4, 0.26, 0.95]} r={0.26} w={0.18} />
      <BoxB a={[-0.7, 0.45, -2.9]} b={[0.7, 0.85, -0.95]} c="#8a6a45" o={o} />
      {[[-0.3, -2.4], [0.3, -2.4], [-0.3, -1.6], [0.3, -1.6], [0, -2.0]].map(([x, z], i) => <BoxB key={i} a={[x - 0.24, 0.85, z - 0.3]} b={[x + 0.24, 1.15 + (i === 4 ? 0.25 : 0), z + 0.3]} c="#d8c7a0" o={o} />)}
      <Wheel p={[0.75, 0.32, -2.2]} r={0.32} w={0.2} /><Wheel p={[-0.75, 0.32, -2.2]} r={0.32} w={0.2} />
    </group>
  );
const Bus: React.FC<Veh> = ({p, rot, o = 1}) =>
  o <= 0.01 ? null : (
    <group position={p} rotation={[0, rot, 0]} scale={VS}>
      <BoxB a={[-1.0, 0.4, -3.0]} b={[1.0, 2.5, 3.0]} c="#e8b23a" o={o} />
      <BoxB a={[-1.01, 1.45, -2.6]} b={[1.01, 2.1, 2.4]} c="#2b3b4f" o={o} cast={false} />
      <BoxB a={[-0.9, 1.3, 3.0]} b={[0.9, 2.2, 3.02]} c="#2b3b4f" o={o} cast={false} />
      {[-2.0, 2.0].flatMap((z) => [-1, 1].map((s) => <Wheel key={z + "_" + s} p={[s * 0.95, 0.42, z]} r={0.42} />))}
    </group>
  );
const Truck: React.FC<Veh> = ({p, rot, o = 1}) =>
  o <= 0.01 ? null : (
    <group position={p} rotation={[0, rot, 0]} scale={VS}>
      <BoxB a={[-1.05, 0.45, 1.6]} b={[1.05, 2.4, 3.1]} c="#c0392b" o={o} />
      <BoxB a={[-1.06, 1.5, 2.6]} b={[1.06, 2.15, 3.0]} c="#2b3b4f" o={o} cast={false} />
      <BoxB a={[-1.15, 0.55, -3.4]} b={[1.15, 2.9, 1.5]} c="#dcd6c8" o={o} />
      {[-2.6, -1.4, 2.4].flatMap((z) => [-1, 1].map((s) => <Wheel key={z + "_" + s} p={[s * 1.0, 0.46, z]} r={0.46} w={0.32} />))}
    </group>
  );
const Z0 = -29.5, Z1 = -58;
// A vehicle looping across: s = 0…1 along one trip; it goes to the market on the left lane and back.
const across = (s: number, k: Kind, dir: number): {p: V3; rot: number; o: number} => {
  const z = dir > 0 ? lerp(Z0, Z1, s) : lerp(Z1, Z0, s);
  return {p: [dir > 0 ? -1.0 : 1.0, deckY(z, k), z], rot: dir > 0 ? Math.PI : 0, o: Math.min(1, s / 0.06, (1 - s) / 0.06)};
};
// A vehicle that drives up to the water (or a too-narrow crossing), waits, and turns back.
const stuck = (s: number, stopZ: number): {p: V3; rot: number; o: number} => {
  const go = ease(clamp01(s / 0.35)), back = ease(clamp01((s - 0.65) / 0.35));
  const z = back > 0 ? lerp(stopZ, Z0, back) : lerp(Z0, stopZ, go);
  return {p: [back > 0 ? 1.0 : -1.0, 0.03, z], rot: back > 0.02 ? 0 : Math.PI, o: back > 0 ? Math.min(1, (1 - back) / 0.15) : Math.min(1, go / 0.1)};
};
const Traffic: React.FC<{f: number; k: Kind; trucks?: boolean; truckStuck?: boolean; o?: number}> = ({f, k, trucks = false, truckStuck = false, o = 1}) => {
  const T = (per: number, ph: number) => (((f / per + ph) % 1) + 1) % 1;
  const a1 = across(T(260, 0.0), k, 1), a2 = across(T(300, 0.45), k, -1), bus = across(T(340, 0.7), k, 1);
  const tr = truckStuck ? stuck(T(360, 0.2), CZ + RAMP.culvert.half + RAMP.culvert.run + 0.9) : across(T(320, 0.25), k, -1);
  return (
    <>
      <Tractor {...a1} o={a1.o * o} />
      <Tractor {...a2} o={a2.o * o} />
      <Bus {...bus} o={bus.o * o} />
      {trucks ? <Truck {...tr} o={tr.o * o} /> : null}
    </>
  );
};
// Dust from the road drifting over the houses beside it.
const dustPts = (f: number): V3[] =>
  Array.from({length: 70}, (_, i) => {
    const ph = (f * 0.008 + rnd(i * 2.3)) % 1;
    return [lerp(-2.4, -6.8, ph), 0.3 + rnd(i * 5.1) * 1.8 + ph * 0.5, lerp(-49, -44, rnd(i * 7.7))] as V3;
  });

// Monsoon rain over the canal: thin falling streaks.
const N_RAIN = 1200;
const Rain: React.FC<{f: number; o: number}> = ({f, o}) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const t = new THREE.Matrix4();
    for (let i = 0; i < N_RAIN; i++) {
      t.makeTranslation(-14 + 30 * rnd(i * 1.3), 12 - ((f * 0.9 + rnd(i * 3.3) * 12) % 12), -58 + 36 * rnd(i * 1.7));
      m.setMatrixAt(i, t);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  if (o <= 0.01) return null;
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, N_RAIN]} frustumCulled={false}>
      <boxGeometry args={[0.012, 0.42, 0.012]} />
      <meshBasicMaterial color="#e4eef7" transparent opacity={0.55 * o} />
    </instancedMesh>
  );
};

/* ---------- the money ---------- */

const PG: V3 = [4.3, 0, -34.4], PR: V3 = [5.9, 0, -34.4], PB: V3 = [7.5, 0, -34.4];
const tint = (c: string) => mixc(NOTE, c, 0.55);
const Pile: React.FC<{p: V3; v: number; c: string; base?: number; o?: number; glow?: number}> = ({p, v, c, base = 0, o = 1, glow = 0.35}) =>
  v - base > 0.01 ? <Notes p={p} v={v} base={base} s={S} c={tint(c)} glow={glow} gc={c} o={o} /> : null;
const top = (p: V3, v: number): V3 => [p[0], v * LH, p[2]];

/* ---------- one scene world ---------- */

type W = {cam: Cam; f: number; k: Kind; rain?: number; flood?: number; rot?: number; ghost?: number; taken?: number; dust?: number; traffic?: number; trucks?: boolean; truckStuck?: boolean; glow?: number; bridgeO?: number; stuckT?: number; man?: boolean; children?: React.ReactNode};
const World: React.FC<W> = ({cam, f, k, rain = 0, flood = 0, rot = 0, ghost = 0, taken = 0, dust = 0, traffic = 1, trucks = false, truckStuck = false, glow = 0, bridgeO = 1, stuckT, man = false, children}) => {
  const st = stuckT !== undefined ? stuck(stuckT, CZ + CW + 3.3) : null;
  return (
    <DayWorld cam={cam} rain={rain}>
      <Street />
      <Canal flood={flood} />
      <Track k={k} taken={taken} />
      <Fields k={k} />
      <House p={[-5.6, 0, -46.5]} />
      <House p={[10.5, 0, -46.5]} c="#d8c3a0" />
      <House p={[-6.2, 0, -26.5]} c="#e6d6b4" />
      <Market />
      {k === "none" ? <Crates rot={rot} /> : null}
      {man ? <Man p={[-1.55, 0, -31.5]} rot={Math.PI} shirt="#e07b39" pants="#3b3f4a" /> : null}
      {k === "culvert" ? <Culvert glow={glow} /> : null}
      {k === "bridge" ? <Bridge o={bridgeO} glow={glow} /> : null}
      {k === "none" && ghost > 0.01 ? <Culvert ghost={1} o={ghost} /> : null}
      {k !== "none" ? <Traffic f={f} k={k} trucks={trucks} truckStuck={truckStuck} o={traffic} /> : null}
      {st ? <Tractor {...st} /> : null}
      {dust > 0.01 ? <Drops pts={dustPts(f)} r={0.16} c="#d8c9a8" o={0.4 * dust} /> : null}
      <Rain f={f} o={rain} />
      {children}
    </DayWorld>
  );
};

/* ---------- split screen ---------- */

const WCAM: Cam = {pos: [6.5, 8.0, -22.5], look: [2.6, -0.6, -38.0], fov: 50};
const PRW = projector(WCAM);
const Half: React.FC<{left: boolean; children: React.ReactNode}> = ({left, children}) => (
  <div style={{position: "absolute", top: 0, left: left ? 0 : 960, width: 960, height: 1080, overflow: "hidden"}}>
    <div style={{position: "absolute", top: 0, left: -480, width: 1920, height: 1080}}>{children}</div>
  </div>
);
const Frame: React.FC<{tl: string; tr: string; winL?: number; winR?: number; pill?: string; sub?: string; children: React.ReactNode}> = ({tl, tr, winL = 0, winR = 0, pill, sub, children}) => (
  <>
    {children}
    <svg viewBox="0 0 1920 1080" width={1920} height={1080} style={{position: "absolute", inset: 0}}>
      <rect x={955} y={0} width={10} height={1080} fill="#ffffff" />
      <rect x={7} y={7} width={943} height={1066} fill="none" stroke={GREEN} strokeWidth={12} opacity={winL} />
      <rect x={970} y={7} width={943} height={1066} fill="none" stroke={GREEN} strokeWidth={12} opacity={winR} />
      <Lab at={[480, 78]} t={winL > 0.5 ? `${tl} ✓` : tl} s={54} c={winL > 0.5 ? "#8fe0b0" : "#ffffff"} dy={0} />
      <Lab at={[1440, 78]} t={winR > 0.5 ? `${tr} ✓` : tr} s={54} c={winR > 0.5 ? "#8fe0b0" : "#ffffff"} dy={0} />
      {pill ? (
        <g>
          <rect x={960 - 150} y={40} width={300} height={76} rx={38} fill="#141414" opacity={0.82} />
          <text x={960} y={80} fontSize={42} fontWeight={800} fill="#ffd84a" textAnchor="middle" dominantBaseline="central" fontFamily="Space Grotesk, Helvetica, sans-serif">{pill}</text>
          {sub ? (
            <>
              <rect x={960 - 140} y={124} width={280} height={42} rx={21} fill="#141414" opacity={0.6} />
              <text x={960} y={146} fontSize={24} fontWeight={700} fill="#ffffff" textAnchor="middle" dominantBaseline="central" fontFamily="Space Grotesk, Helvetica, sans-serif">{sub}</text>
            </>
          ) : null}
        </g>
      ) : null}
    </svg>
  </>
);
const yearPill = (y: number) => (y <= 0 ? "TODAY" : `YEAR ${Math.min(20, Math.max(1, Math.ceil(y - 1e-6)))}`);
// A pile's amount at its top, its name at its foot.
const PileLabs: React.FC<{pr: (p: V3) => [number, number]; p: V3; v: number; name: string; c: string; o?: number; amt?: string; low?: number}> = ({pr, p, v, name, c, o = 1, amt, low = 0}) =>
  o <= 0.01 ? null : (
    <>
      <Lab at={pr(up(top(p, v), 0.1))} t={amt ?? lakh(Math.round(v))} s={36} c="#ffffff" o={o} dy={-24} />
      <Lab at={pr([p[0], 0, p[2] + 0.55])} t={name} s={30} c={c} o={o} dy={18 + low} />
    </>
  );

/* ---------- C1 · the flood ---------- */
const FULL: Cam = {pos: [6.0, 5.4, -27.0], look: [-0.4, -0.2, -40.5], fov: 46};
export const C1Flood: React.FC = () => {
  const {f, at, pi} = useS();
  const cam = rig([{t: 0, pos: [3.2, 3.2, -29.0], look: [-0.6, 0.0, -40.0], fov: 48}, {t: at(1, 0.0), d: 120, ...FULL}], f);
  const pr = projector(cam);
  const ghost = pi(2, 0.45, 20);
  return (
    <>
      <World cam={cam} f={f} k="none" rain={1} flood={1} rot={ease(pi(1, 0.55, 50))} ghost={ghost} stuckT={clamp01((f - at(0, 0.2)) / 300)} man />
      <Over>
        <Lab at={pr([0, 1.4, CZ])} t="culvert: ₹10 lakh" s={42} c="#9cc8ff" o={ghost} />
      </Over>
    </>
  );
};

/* ---------- C2 · the business test ---------- */
export const C2Business: React.FC = () => {
  const {f, pi} = useS();
  const pr = projector(FULL);
  const rain = 1 - pi(0, 0.0, 40);
  const ghost = 1 - pi(1, 0.25, 24);
  return (
    <>
      <World cam={FULL} f={f} k="none" rain={rain} flood={1 - 0.6 * pi(0, 0.0, 60)} rot={1} ghost={ghost} man />
      <Over>
        <Lab at={pr([0, 1.2, CZ])} t="earns: ₹0" s={46} c="#ff9a8a" o={pi(0, 0.6) * ghost} dy={22} />
        <Lab at={pr([0, 1.2, CZ])} t="costs: ₹10 lakh" s={40} c="#9cc8ff" o={pi(0, 0.3) * ghost} dy={-36} />
      </Over>
    </>
  );
};

/* ---------- C3 · live both: no crossing vs the culvert ---------- */
export const C3Live: React.FC = () => {
  const {f, at, pi} = useS();
  const y = 20 * clamp01((f - at(1, 0.0)) / (at(3, 0.95) - at(1, 0.0)));
  const fr = y - Math.floor(y);
  const mon = y > 0 && y < 20 ? Math.pow(Math.sin(Math.PI * fr), 2) : 0;
  const g = y / 20;
  const gA = ease(pi(1, 0.15, 20)), dA = ease(pi(2, 0.0, 20)), cA = ease(pi(3, 0.0, 20));
  const green = 20 * g * gA, red = (1 + g) * dA, blue = (8 + 2 * g) * cA, lost = 20 * g;
  return (
    <Frame tl="NO CROSSING" tr="CULVERT" pill={yearPill(y)} sub="ITS WHOLE LIFE">
      <Half left>
        <World cam={WCAM} f={f} k="none" rain={0.25 + 0.75 * mon} flood={mon} rot={0.25 + 0.75 * mon} stuckT={fr}>
          <Pile p={PG} v={lost} c={RED} glow={0.5} />
        </World>
        <Over>
          <PileLabs pr={PRW} p={PG} v={lost} name="crops lost" c="#ff9a8a" o={pi(1, 0.05)} />
        </Over>
      </Half>
      <Half left={false}>
        <World cam={WCAM} f={f} k="culvert" rain={0.25 + 0.75 * mon} taken={pi(2, 0.1, 14) * (1 - pi(3, 0.0, 14))} dust={pi(2, 0.45, 20)}>
          <Pile p={PG} v={green} c={GREEN} />
          <Pile p={PR} v={red} c={RED} />
          <Pile p={PB} v={blue} c={BLUE} />
        </World>
        <Over>
          <PileLabs pr={PRW} p={PG} v={green} name="benefit" c="#8fe0b0" o={gA} />
          <PileLabs pr={PRW} p={PR} v={red} name="disbenefit" c="#ff9a8a" o={dA} low={30} />
          <PileLabs pr={PRW} p={PB} v={blue} name="cost" c="#9cc8ff" o={cA} />
        </Over>
      </Half>
    </Frame>
  );
};

/* ---------- C4 · one number ---------- */
const PILES: Cam = {pos: [2.5, 4.0, -25.0], look: [3.6, 0.6, -36.0], fov: 46};
export const C4Ratio: React.FC = () => {
  const {f, at, pi} = useS();
  const cam = rig([{t: 0, ...WCAM, fov: 50}, {t: at(0, 0.05), d: 60, ...PILES}, {t: at(2, 0.0), d: 60, ...FULL}], f);
  const pr = projector(cam);
  const eat = ease(pi(0, 0.3, 30)); // disbenefits come off the benefits
  const slide = ease(pi(0, 0.55, 24)); // cost moves next to them
  const pB: V3 = [lerp(PB[0], PR[0], slide), 0, PB[2]];
  return (
    <>
      <World cam={cam} f={f} k="culvert" glow={pi(2, 0.1)} traffic={0}>
        <Pile p={PG} v={20 - 2 * eat} c={GREEN} />
        <Pile p={PR} v={2 * (1 - eat)} c={RED} o={1 - eat} />
        <Pile p={pB} v={10} c={BLUE} />
      </World>
      <Over>
        <PileLabs pr={pr} p={PG} v={20 - 2 * eat} name={eat > 0.5 ? "benefit − disbenefit" : "benefit"} c="#8fe0b0" o={1 - pi(2, 0.0)} />
        <PileLabs pr={pr} p={PR} v={2} name="disbenefit" c="#ff9a8a" o={(1 - eat) * (1 - pi(2, 0.0))} low={30} />
        <PileLabs pr={pr} p={pB} v={10} name="cost" c="#9cc8ff" o={1 - pi(2, 0.0)} low={30 * slide} />
        <Lab at={[960, 250]} t={pi(1, 0.1) > 0.5 ? "18 ÷ 10 = 1.8" : "benefit cost ratio"} s={64} c="#ffd84a" o={pi(0, 0.75) * (1 - pi(2, 0.0))} dy={0} />
        <Lab at={pr([0, 1.6, CZ])} t="1.8 > 1: build it" s={48} c="#8fe0b0" o={pi(2, 0.15)} />
      </Over>
    </>
  );
};

/* ---------- C5 · two plans ---------- */
export const C5Plans: React.FC = () => {
  const {f, at, pi} = useS();
  const y = 20 * clamp01((f - at(1, 0.0)) / (at(1, 0.7) - at(1, 0.0)));
  const g = y / 20;
  const bridgeO = ease(pi(0, 0.15, 24));
  const ext = pi(3, 0.05, 20);
  const ratios = pi(1, 0.72);
  const pill = f < at(1, 0.0) ? "TODAY" : yearPill(y);
  return (
    <Frame tl="CULVERT" tr="BRIDGE" pill={pill} sub="ITS WHOLE LIFE" winL={pi(4, 0.85, 12)}>
      <Half left>
        <World cam={WCAM} f={f} k="culvert" trucks truckStuck>
          <Pile p={PG} v={18 * g} c={GREEN} />
          <Pile p={PB} v={10} c={BLUE} />
        </World>
        <Over>
          <PileLabs pr={PRW} p={PG} v={18 * g} name="net benefit" c="#8fe0b0" o={pi(1, 0.0)} />
          <PileLabs pr={PRW} p={PB} v={10} name="cost" c="#9cc8ff" />
          <Lab at={[PRW(PR)[0], 250]} t="B/C 1.8" s={46} c="#ffd84a" o={ratios} />
        </Over>
      </Half>
      <Half left={false}>
        <World cam={WCAM} f={f} k="bridge" bridgeO={bridgeO} trucks traffic={bridgeO}>
          <Pile p={PG} v={Math.min(18, 30 * g)} c={mixc(GREEN, "#8c8c8c", 0.75 * ext)} glow={0.35 * (1 - ext)} />
          <Pile p={PG} base={18} v={Math.max(18, 30 * g)} c={GREEN} glow={0.35 + 0.6 * ext} />
          <Pile p={PB} v={10} c={mixc(BLUE, "#8c8c8c", 0.75 * ext)} o={bridgeO} glow={0.35 * (1 - ext)} />
          <Pile p={PB} base={10} v={25} c={BLUE} o={bridgeO} glow={0.35 + 0.6 * ext} />
        </World>
        <Over>
          <PileLabs pr={PRW} p={PG} v={30 * g} name="net benefit" c="#8fe0b0" o={pi(1, 0.0) * (1 - ext)} />
          <PileLabs pr={PRW} p={PB} v={25} name="cost" c="#9cc8ff" o={bridgeO * (1 - ext)} />
          <Lab at={PRW(up(top(PG, 30), 0.1))} dy={-24} t="+₹12 lakh" s={40} c="#8fe0b0" o={ext} />
          <Lab at={PRW(up(top(PB, 25), 0.1))} dy={-24} t="+₹15 lakh" s={40} c="#9cc8ff" o={ext} />
          <Lab at={PRW([0, 3.2, CZ])} t="₹25 lakh" s={40} c="#9cc8ff" o={pi(0, 0.6) * (1 - pi(1, 0.1))} />
          <Lab at={[PRW(PR)[0], 250]} t={pi(4, 0.05) > 0.5 ? "extra: 12 ÷ 15 = 0.8" : "B/C 1.2"} s={46} c={pi(4, 0.05) > 0.5 ? "#ff9a8a" : "#ffd84a"} o={ratios} />
        </Over>
      </Half>
    </Frame>
  );
};

/* ---------- C6 · one question ---------- */
export const C6Quiz: React.FC = () => {
  const {f, pi} = useS();
  const pr = projector(PILES);
  const no = pi(2, 0.0, 14);
  return (
    <>
      <World cam={PILES} f={f} k="culvert" traffic={0}>
        <Pile p={PG} v={9} c={GREEN} />
        <Pile p={PB} v={10} c={BLUE} />
      </World>
      <Over>
        <PileLabs pr={pr} p={PG} v={9} name="benefit" c="#8fe0b0" amt="₹9 lakh" />
        <PileLabs pr={pr} p={PB} v={10} name="cost" c="#9cc8ff" amt="₹10 lakh" />
        <Lab at={[960, 250]} t={no > 0.5 ? "0.9 < 1: don't build" : "B/C = 0.9"} s={64} c={no > 0.5 ? "#ff9a8a" : "#ffd84a"} o={pi(0, 0.3)} dy={0} />
      </Over>
    </>
  );
};

export const P4C: Record<string, React.FC> = {flood: C1Flood, business: C2Business, live: C3Live, ratio: C4Ratio, plans: C5Plans, quiz: C6Quiz};
