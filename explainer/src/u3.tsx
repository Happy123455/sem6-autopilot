import React from "react";
import {C, useS, Tx, Card, lerp, clamp01} from "./kit";
import {World, Ov, rig, projector, BoxB, Box, Rod, Arrow3, Rev, ringProf, Drops, Tag, Log, Stamp, Title, Method, Mat, P, rnd, V3, LogItem, IO, BACK} from "./k3";

/* ---------- shared models ---------- */

export const R1 = 4.4, TW = 0.3, RG = 3.0;
type Prof = [number, number][];

// Parabolic shell between radius R at y0 and the crown y0 + h, thickness t.
const shell = (R: number, y0: number, h: number, t: number, n = 18): Prof => {
  const out: Prof = [];
  for (let i = 0; i <= n; i++) {
    const r = R * (1 - i / n);
    out.push([r, y0 + t + h * (1 - (r / R) ** 2)]);
  }
  for (let i = 0; i <= n; i++) {
    const r = R * (i / n);
    out.push([r, y0 + h * (1 - (r / R) ** 2)]);
  }
  return out;
};

export type IntzeP = {m1?: number; m2?: number; cols?: number; body?: number; water?: number; cut?: number; sag?: number; ts?: number; ex?: number; ringHot?: number; ringCool?: number; braces?: number};

// Elevated tank that can morph: flat bottom (m1=0) → dome bottom (m1=1) → Intze (m2=1).
export const IntzeModel: React.FC<IntzeP> = ({m1 = 1, m2 = 1, cols = 1, body = 1, water = 0, cut = 0, sag = 0, ts = 0.45, ex = 0, ringHot = 0, ringCool = 0, braces = 1}) => {
  const w = cut * Math.PI * 0.5;
  const phi0 = Math.PI / 4 + w / 2, phiLen = Math.PI * 2 - w;
  const Rr = lerp(R1 - 0.15, RG, m2);
  const yWb = lerp(9.0, 10.8, m2), yWt = 15.8;
  const Rb = lerp(R1, RG, m2);
  const hb = m1 * lerp(1.4, 1.0, m2);
  const tb = lerp(ts, 0.25, m1);
  const e = (k: number) => ex * k * 1.25;
  const vis = (k: number, n = 8) => clamp01(body * n - k);
  const bot: Prof = [];
  const n = 18;
  const sg = (r: number) => (hb - sag) * (1 - (r / Rb) ** 2);
  for (let i = 0; i <= n; i++) {
    const r = Rb * (1 - i / n);
    bot.push([r, 9.0 + tb + sg(r)]);
  }
  for (let i = 0; i <= n; i++) {
    const r = Rb * (i / n);
    bot.push([r, 9.0 + sg(r)]);
  }
  const cone: Prof = [[Rb, 9.0], [R1, yWb], [R1, yWb + 0.32], [Rb - 0.08, 9.0 + 0.32]];
  const rIn = R1 - TW - 0.03;
  const floorY = (r: number) => (r <= Rb ? 9.0 + tb + sg(r) : lerp(9.0 + 0.32, yWb + 0.32, (r - Rb) / (R1 - Rb)));
  const yw = lerp(9.2, 15.3, water);
  const wat: Prof = [];
  for (let i = 0; i <= 20; i++) {
    const r = rIn * (i / 20);
    wat.push([r, Math.min(yw, floorY(r) + 0.02)]);
  }
  wat.push([rIn, yw], [0, yw]);
  const hot = ringHot > 0 ? C.load : ringCool > 0 ? C.good : undefined;
  const cs = Array.from({length: 8}, (_, k) => (k * Math.PI) / 4 + Math.PI / 8);
  const ch = 8.4 * cols;
  return (
    <group>
      <Rev prof={ringProf(Rr - 1.0, Rr + 1.0, 0, 0.3)} phi0={phi0} phiLen={phiLen} o={clamp01(cols * 4)} pos={[0, -e(1), 0]} />
      {cs.map((a, k) => (
        <Box key={k} p={[Rr * Math.sin(a), ch / 2, Rr * Math.cos(a)]} s={[0.5, Math.max(0.01, ch), 0.5]} o={cols > 0.01 ? 1 : 0} c={P.concD} />
      ))}
      {braces > 0.01 && cols > 0.98
        ? [2.8, 5.6].flatMap((y) =>
            cs.map((a, k) => {
              const b = cs[(k + 1) % 8];
              return <Rod key={y + "-" + k} a={[Rr * Math.sin(a), y, Rr * Math.cos(a)]} b={[Rr * Math.sin(b), y, Rr * Math.cos(b)]} r={0.14} c={P.concD} m={0} ei={0} o={braces} />;
            }),
          )
        : null}
      <Rev prof={ringProf(Rr - 0.45, Rr + 0.22, 8.4, 9.0)} phi0={phi0} phiLen={phiLen} o={vis(0)} pos={[0, e(2), 0]} e={hot} ei={hot ? 0.6 * Math.max(ringHot, ringCool) : 0} />
      <Rev prof={bot} phi0={phi0} phiLen={phiLen} o={vis(1)} pos={[0, e(3), 0]} />
      {m2 > 0.02 ? <Rev prof={cone} phi0={phi0} phiLen={phiLen} o={vis(1) * clamp01(m2 * 3)} pos={[0, e(4), 0]} /> : null}
      {m2 > 0.02 ? <Rev prof={ringProf(R1 - 0.45, R1 + 0.16, yWb - 0.1, yWb + 0.36)} phi0={phi0} phiLen={phiLen} o={vis(2) * clamp01(m2 * 3)} pos={[0, e(5), 0]} /> : null}
      <Rev prof={ringProf(R1 - TW, R1, yWb, yWt)} phi0={phi0} phiLen={phiLen} o={vis(3)} pos={[0, e(6), 0]} />
      <Rev prof={ringProf(R1 - 0.35, R1 + 0.16, yWt, yWt + 0.36)} phi0={phi0} phiLen={phiLen} o={vis(4)} pos={[0, e(7), 0]} />
      <Rev prof={shell(R1 + 0.16, yWt + 0.36, 1.3, 0.16)} phi0={phi0} phiLen={phiLen} o={vis(5)} pos={[0, e(8), 0]} />
      {water > 0.01 && ex < 0.01 ? <Rev prof={wat} phi0={phi0} phiLen={phiLen} c={P.water} cap="#5aa8f0" o={0.62} cast={false} side="front" /> : null}
    </group>
  );
};

const House: React.FC<{x: number; z: number; w: number; h: number; d: number; a: number; s: number; c?: string}> = ({x, z, w, h, d, a, s, c = "#8c9bb3"}) =>
  s <= 0.01 ? null : (
    <group position={[x, 0, z]} rotation={[0, a, 0]} scale={[1, Math.max(0.01, s), 1]}>
      <Box p={[0, h / 2, 0]} s={[w, h, d]} c={c} edge="#c9d6ea" />
      <mesh position={[0, h + 0.45, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[Math.max(w, d) * 0.74, 0.9, 4]} />
        <Mat c="#5d7192" />
      </mesh>
    </group>
  );

// Point along a polyline at distance s.
const along = (path: V3[], s: number): V3 => {
  let rem = s;
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i], b = path[i + 1];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    if (rem <= L) {
      const t = rem / L;
      return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
    }
    rem -= L;
  }
  return path[path.length - 1];
};
const plen = (path: V3[]) => path.slice(1).reduce((acc, b, i) => acc + Math.hypot(b[0] - path[i][0], b[1] - path[i][1], b[2] - path[i][2]), 0);
// Droplets flowing along a path up to a reach distance.
const flow = (path: V3[], f: number, reach: number, gap = 0.45, speed = 0.09): V3[] => {
  const out: V3[] = [];
  const L = Math.min(reach, plen(path));
  for (let s = (f * speed) % gap; s < L; s += gap) out.push(along(path, s));
  return out;
};
const Pipe: React.FC<{path: V3[]; o?: number; r?: number}> = ({path, o = 1, r = 0.1}) => (
  <>
    {path.slice(1).map((b, i) => (
      <Rod key={i} a={path[i]} b={b} r={r} c="#6f7f98" e="#000" ei={0} m={0.3} o={o} />
    ))}
  </>
);

/* ---------- 1 · Intro ---------- */

export const U3Intro: React.FC = () => {
  const {f, pi, at} = useS();
  const cam = rig([{t: 0, pos: [34, 15, 36], look: [-9, 8, 0], fov: 32}, {t: 20, d: 540, pos: [30, 12, 31], look: [-9, 8.5, 0]}], f);
  const houses = Array.from({length: 26}, (_, i) => {
    const a = rnd(i) * Math.PI * 2, r = 10 + rnd(i + 50) * 16;
    return {x: Math.cos(a) * r, z: Math.sin(a) * r, w: 1.8 + rnd(i + 9) * 1.4, h: 1.4 + rnd(i + 3) * 2.6, d: 1.8 + rnd(i + 7) * 1.2, a: rnd(i + 11) * 3, t: i * 4};
  });
  return (
    <>
      <World cam={cam} sh={30}>
        <group rotation={[0, f * 0.0022, 0]}>
          <IntzeModel cols={pi(0, 0.2, 60, IO)} body={pi(1, 0, 110, IO)} water={pi(1, 0.5, 120, IO)} />
          {houses.map((h, i) => (
            <House key={i} {...h} s={BACK(pi(0, 0, 40) > 0 ? clamp01((f - 10 - h.t) / 18) : 0)} />
          ))}
        </group>
      </World>
      <Ov>
        <Title kicker="DRCS · UNIT 3" l1="Design of" l2="Water Tanks" chip="12 hours · 20% of marks" />
        <Method t={at(2, 0.25)} />
      </Ov>
    </>
  );
};

/* ---------- 2 · Classification ---------- */

// Soil diorama with a pit x[-2,2], z[-4,0], y[-2.4,0], cut open at z = 0.
const Diorama: React.FC<{o?: number; fill?: number}> = ({o = 1, fill = 0}) => (
  <group>
    <BoxB a={[-9, -5, -9]} b={[-2, 0, 0]} c={P.soil} o={o} edge="#b08658" />
    <BoxB a={[2, -5, -9]} b={[9, 0, 0]} c={P.soil} o={o} edge="#b08658" />
    <BoxB a={[-2, -5, -9]} b={[2, 0, -4]} c={P.soil} o={o} edge="#b08658" />
    <BoxB a={[-2, -5, -4]} b={[2, -2.4, 0]} c={P.soil} o={o} edge="#b08658" />
    <BoxB a={[-2, -2.4, -4]} b={[2, 0, 0]} c={P.soilD} o={o * fill} />
    <BoxB a={[-9, -0.12, -9]} b={[-2, 0.02, 0]} c="#3f5236" o={o} cast={false} />
    <BoxB a={[2, -0.12, -9]} b={[9, 0.02, 0]} c="#3f5236" o={o} cast={false} />
    <BoxB a={[-2, -0.12, -9]} b={[2, 0.02, -4]} c="#3f5236" o={o} cast={false} />
  </group>
);

const Lining: React.FC<{o?: number; water?: number; y?: number}> = ({o = 1, water = 0, y = 0}) => (
  <group position={[0, y, 0]}>
    <BoxB a={[-2, -2.4, -4]} b={[2, -2.15, 0]} o={o} edge="#dfe7f2" />
    <BoxB a={[-2, -2.15, -4]} b={[2, 0, -3.75]} o={o} edge="#dfe7f2" />
    <BoxB a={[-2, -2.15, -3.75]} b={[-1.75, 0, 0]} o={o} edge="#dfe7f2" />
    <BoxB a={[1.75, -2.15, -3.75]} b={[2, 0, 0]} o={o} edge="#dfe7f2" />
    {water > 0.01 ? <BoxB a={[-1.75, -2.15, -3.75]} b={[1.75, -2.15 + 1.95 * water, -0.02]} c={P.water} o={0.6 * o} cast={false} /> : null}
  </group>
);

const JOINT_H = 3;
// Wall on a base slab, drawn as slices so it can slide, rotate or bend.
const Joint: React.FC<{x: number; kind: "flex" | "hinge" | "fixed"; a: number}> = ({x, kind, a}) => {
  const N = 10;
  const d = (y: number) => {
    const u = y / JOINT_H;
    if (kind === "flex") return a;
    if (kind === "hinge") return a * u * 1.1;
    return a * 1.3 * u * u * (3 - u) / 2;
  };
  return (
    <group position={[x, 0, 0]}>
      <BoxB a={[-1.8, 0, -1.3]} b={[1.6, 0.4, 1.3]} edge="#dfe7f2" />
      {kind === "flex" ? <BoxB a={[0.25, 0.4, -1.3]} b={[0.85, 0.5, 1.3]} c="#26303f" /> : null}
      {kind === "hinge" ? <Rod a={[0.55, 0.52, -1.32]} b={[0.55, 0.52, 1.32]} r={0.11} c={C.accent} /> : null}
      <BoxB a={[-1.8, 0.4, -1.3]} b={[0.25 + d(0.4), 0.4 + 2.5, 1.3]} c={P.water} o={0.5} cast={false} />
      {Array.from({length: N}, (_, i) => {
        const y0 = 0.4 + (kind === "flex" ? 0.1 : 0) + (i * (JOINT_H - 0.1)) / N;
        const ym = y0 + (JOINT_H - 0.1) / N / 2;
        const tilt = -(d(ym - 0.4 + 0.05) - d(ym - 0.4 - 0.05)) / 0.1;
        return <Box key={i} p={[0.55 + d(ym - 0.4), ym, 0]} s={[0.6, (JOINT_H - 0.1) / N + 0.03, 2.6]} rot={[0, 0, tilt]} c={kind === "fixed" && i < 3 && a > 0.05 ? "#d9a0a8" : P.conc} />;
      })}
      {[0.8, 1.6, 2.4].map((y) => (
        <Arrow3 key={y} from={[-1.2, y, 1.35]} dir={[1, 0, 0]} len={0.45 + (2.9 - y) * 0.35} c={C.water} w={0.05} o={a > 0.02 ? 1 : 0} />
      ))}
    </group>
  );
};

export const U3Classify: React.FC = () => {
  const {f, at, pi, p, span} = useS();
  const shakes = [at(0, 0.55), at(1, 0.62), at(2, 0.66)];
  const cam = rig([
    {t: 0, pos: [12, 8.5, 19], look: [3.6, -1.2, -2], fov: 30},
    {t: at(2, 0), d: 70, pos: [15, 9.5, 23], look: [5.6, 1.4, -2], fov: 30},
    {t: at(3, 0), d: 70, pos: [19, 13, 30], look: [6.8, 3.6, -2], fov: 30},
    {t: at(4, 0), d: 80, pos: [56, 9, 32], look: [56, 2.0, 0], fov: 30},
    {t: at(4, 0.48), d: 70, pos: [87, 11, 31], look: [87, 3, 0], fov: 30},
    {t: at(5, 0), d: 80, pos: [120, 7, 23], look: [120, 1.6, 0], fov: 30},
    {t: at(6, 0.2), d: 50, pos: [120, 9, 27], look: [120, 3.6, 0], fov: 30},
  ], f, 0, shakes);
  const pr = projector(cam);
  // V1: pit fills then drains
  const fill1 = pi(0, 0.15, 40) * (1 - pi(0, 0.45, 70, IO));
  const drops1: V3[] = [];
  const dr = span(0, 0.42, 1);
  if (dr > 0 && dr < 1) {
    for (let i = 0; i < 160; i++) {
      const sx = (rnd(i) - 0.5) * 3.6, sz = -0.3 - rnd(i + 3) * 3.4, sy = -2.4 + rnd(i + 7) * 1.4;
      const dir: V3 = [Math.sign(sx) * (0.4 + rnd(i + 9)), -0.6 - rnd(i + 11), -rnd(i + 13) * 0.5];
      const k = dr * 3.2;
      drops1.push([sx * 0.9 + dir[0] * k, sy + dir[1] * k, 0.07 + 0 * sz]);
    }
  }
  const lin = pi(1, 0.05, 40);
  const lift3 = pi(2, 0.05, 55, IO) * 2.4;
  const lift4 = pi(3, 0.05, 70, IO) * 6;
  const ty = lift3 + lift4;
  const water = lin > 0 ? pi(1, 0.2, 50) : 0;
  const v34 = f >= at(2, 0);
  const pathV3: V3[] = [[2.0, 0.3, -1.8], [5.1, 0.3, -1.8], [5.1, 5.4, -1.8]];
  const pathV4: V3[] = [[0, 6.0, -1.8], [0, 0.3, -1.8], [5.1, 0.3, -1.8], [5.1, 5.4, -1.8]];
  const flowO = (f >= at(2, 0.35) ? 1 : 0) * (1 - pi(4, 0, 12));
  const drops2 = f < at(3, 0.25) ? flow(pathV3, f, 3.1 + span(2, 0.35, 0.6) * 1.5) : flow(pathV4, f, 5.7 + 5.1 + span(3, 0.3, 0.6) * 5.1);
  const dioO = 1 - pi(4, 0, 30);
  const Lg: LogItem[] = [
    {t: at(0, 0), k: "v", n: "V1", s: "Dig a pit"},
    {t: at(0, 0.55), k: "x", s: "Water soaks away"},
    {t: at(1, 0), k: "v", n: "V2", s: "Line it with concrete"},
    {t: at(1, 0.62), k: "x", s: "Needs a pump"},
    {t: at(2, 0), k: "v", n: "V3", s: "Rest it on the ground"},
    {t: at(2, 0.66), k: "x", s: "Too little head"},
    {t: at(3, 0), k: "v", n: "V4", s: "Lift it on a staging"},
    {t: at(3, 0.55), k: "up", s: "Gravity gives pressure"},
  ];
  // line-up positions
  const lp = (k: number) => pi(4, 0.06 + k * 0.1, 26, BACK);
  const sp = (k: number) => pi(4, 0.55 + k * 0.1, 26, BACK);
  const jt = (k: number) => pi(5, 0.3 + k * 0.18, 40, IO);
  return (
    <>
      <World cam={cam} ground={false} sh={24}>
        {dioO > 0.01 ? (
          <group>
            <Diorama o={dioO} fill={pi(2, 0.1, 40) * dioO} />
            <BoxB a={[-1.98, -2.4, -3.98]} b={[1.98, -2.4 + 1.9 * fill1, -0.02]} c={P.water} o={0.6 * dioO * (fill1 > 0.01 ? 1 : 0)} cast={false} />
            <Drops pts={drops1} r={0.05} o={dioO} />
            <Lining o={lin * dioO} water={water} y={ty} />
            {lift4 > 0.01
              ? [[-1.7, -3.6], [1.7, -3.6], [-1.7, -0.3], [1.7, -0.3]].map(([x, z], i) => (
                  <Box key={i} p={[x, (lift4 - 0.1) / 2, z]} s={[0.4, Math.max(0.01, lift4 - 0.1), 0.4]} c={P.concD} o={dioO} />
                ))
              : null}
            <Pipe path={[[1.2, -2.0, -1.5], [1.2, 0.6, -1.5], [3.4, 0.6, -1.5]]} o={pi(1, 0.5, 20) * (1 - pi(2, 0, 15))} />
            <Box p={[3.8, 0.5, -1.5]} s={[0.9, 1.0, 0.9]} c={C.load} o={pi(1, 0.55, 20) * (1 - pi(2, 0, 15))} e={C.load} ei={0.2} />
            <group position={[6.6, 0, -1.8]}>
              <Box p={[0, 1.25, 0]} s={[2.6, 2.5, 2.6]} c="#8c9bb3" o={pi(2, 0.25, 30) * dioO} edge="#c9d6ea" />
              <Box p={[0, 3.8, 0]} s={[2.6, 2.5, 2.6]} c="#8c9bb3" o={pi(2, 0.25, 30) * dioO} edge="#c9d6ea" />
            </group>
            {v34 ? <Pipe path={f < at(3, 0.2) ? pathV3 : pathV4} o={pi(2, 0.3, 20) * dioO} r={0.08} /> : null}
            <Drops pts={v34 ? drops2 : []} r={0.11} o={flowO} />
          </group>
        ) : null}
        {/* positions line-up */}
        <group position={[48, 0, 0]} scale={lp(0)}>
          <BoxB a={[-2.4, -2.6, -2.4]} b={[2.4, 0, 2.4]} c={P.soil} o={0.45} cast={false} />
          <BoxB a={[-1.5, -2.2, -1.5]} b={[1.5, -0.3, 1.5]} edge="#dfe7f2" />
          <BoxB a={[-1.3, -2.0, -1.3]} b={[1.3, -0.8, 1.3]} c={P.water} o={0.7} />
        </group>
        <group position={[56, 0, 0]} scale={lp(1)}>
          <BoxB a={[-1.6, 0, -1.6]} b={[1.6, 2.2, 1.6]} edge="#dfe7f2" o={0.95} />
          <BoxB a={[-1.4, 0.2, -1.4]} b={[1.4, 1.8, 1.42]} c={P.water} o={0.7} />
        </group>
        <group position={[64, 0, 0]} scale={lp(2)}>
          {[[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]].map(([x, z], i) => (
            <Box key={i} p={[x, 2.4, z]} s={[0.3, 4.8, 0.3]} c={P.concD} />
          ))}
          <BoxB a={[-1.6, 4.8, -1.6]} b={[1.6, 6.8, 1.6]} edge="#dfe7f2" />
        </group>
        {/* shapes line-up */}
        <group position={[76, 0, 0]} scale={sp(0)}>
          <BoxB a={[-2.2, 0, -1.4]} b={[2.2, 0.25, 1.4]} edge="#dfe7f2" />
          <BoxB a={[-2.2, 0.25, -1.4]} b={[2.2, 2.4, -1.15]} edge="#dfe7f2" />
          <BoxB a={[-2.2, 0.25, 1.15]} b={[2.2, 2.4, 1.4]} edge="#dfe7f2" o={0.35} />
          <BoxB a={[-2.2, 0.25, -1.15]} b={[-1.95, 2.4, 1.15]} edge="#dfe7f2" />
          <BoxB a={[1.95, 0.25, -1.15]} b={[2.2, 2.4, 1.15]} edge="#dfe7f2" />
          <BoxB a={[-1.95, 0.25, -1.15]} b={[1.95, 1.9, 1.15]} c={P.water} o={0.6} cast={false} />
        </group>
        <group position={[83, 0, 0]} scale={sp(1)}>
          <Rev prof={ringProf(1.5, 1.7, 0.2, 2.6)} seg={64} />
          <Rev prof={ringProf(0.001, 1.7, 0, 0.2)} seg={64} />
          <Rev prof={ringProf(0.001, 1.5, 0.2, 2.1)} seg={64} c={P.water} cap={P.water} o={0.6} cast={false} />
        </group>
        <group position={[90, 0, 0]} scale={sp(2)}>
          <Rev prof={ringProf(0, 0.35, 0, 3.2)} seg={24} />
          <mesh position={[0, 4.6, 0]} castShadow>
            <sphereGeometry args={[1.7, 48, 32]} />
            <Mat />
          </mesh>
        </group>
        <group position={[97.5, 0, 0]} scale={sp(3) * 0.42}>
          <IntzeModel />
        </group>
        {/* base joints */}
        <Joint x={113.5} kind="flex" a={0.55 * jt(0)} />
        <Joint x={120} kind="hinge" a={0.5 * jt(1)} />
        <Joint x={126.5} kind="fixed" a={0.5 * jt(2)} />
      </World>
      <Ov>
        <Log items={Lg} o={1 - pi(4, 0, 20)} />
        <Stamp t={at(0, 0.55)} text="Water soaks away" x={760} y={300} />
        <Stamp t={at(1, 0.62)} text="Needs a pump" x={760} y={300} />
        <Stamp t={at(2, 0.66)} text="Too little head" x={760} y={300} />
        <Stamp t={at(3, 0.55)} text="Pressure by gravity" k="up" x={760} y={300} />
        <Tag at={pr([0, -1.3, -1])} t="soil" dx={-130} dy={90} c={C.soilL} o={win3(f, at(0, 0.1), at(1, 0))} />
        <Tag at={pr([6.6, 4.6, -0.5])} t="upper floor: dry" dx={90} dy={50} c={C.load} o={win3(f, at(2, 0.7), at(3, 0))} />
        <Tag at={pr([6.6, 4.6, -0.5])} t="upper floor: water ✓" dx={90} dy={50} c={C.good} o={win3(f, at(3, 0.6), at(4, 0))} />
        {/* line-up labels */}
        {["UNDERGROUND", "RESTING ON GROUND", "ELEVATED"].map((t, k) => (
          <Tag key={t} at={pr([48 + k * 8, 0, 2.4])} t={t} dx={0} dy={110} c={C.blue} o={lp(k) * (1 - pi(4, 0.5, 20))} s={22} />
        ))}
        {["RECTANGULAR", "CIRCULAR", "SPHERICAL", "INTZE"].map((t, k) => (
          <Tag key={t} at={pr([76 + k * 7 + (k === 3 ? 0.5 : 0), 0, 2.0])} t={t} dx={0} dy={80} c={C.accent} o={sp(k) * (1 - pi(5, 0, 20))} s={22} />
        ))}
        <Tx x={960} y={215} s={26} f="mono" a="middle" c={C.dim} o={pi(4, 0.06) * (1 - pi(4, 0.5, 20))}>BY POSITION</Tx>
        <Tx x={960} y={215} s={26} f="mono" a="middle" c={C.dim} o={pi(4, 0.55) * (1 - pi(5, 0, 20))}>BY SHAPE</Tx>
        <Tx x={960} y={215} s={26} f="mono" a="middle" c={C.dim} o={pi(5, 0.05) * (1 - pi(6, 0.2, 14))}>BY THE WALL–BASE JOINT</Tx>
        {(["FLEXIBLE · slides", "HINGED · rotates", "FIXED · bends"] as const).map((t, k) => (
          <Tag key={t} at={pr([113.5 + k * 6.5 + 0.55, 0.2, 1.3])} t={t} dx={0} dy={110} c={[C.blue, C.accent, C.load][k]} o={pi(5, 0.3 + k * 0.18)} s={22} />
        ))}
        <Card x={560} y={200} w={800} h={170} o={pi(6, 0.35)} c={C.blue}>
          <Tx x={600} y={250} s={22} f="mono" c={C.blue}>IS 3370 (PART 4) · DESIGN TABLES</Tx>
          <Tx x={600} y={296} s={26}>Moment and hoop-tension coefficients</Tx>
          <Tx x={600} y={334} s={24} c={C.dim}>for circular and rectangular tanks, for each base joint</Tx>
          {Array.from({length: 4}, (_, r) =>
            Array.from({length: 5}, (_, c2) => <rect key={r + "-" + c2} x={1200 + c2 * 26} y={240 + r * 24} width={22} height={18} rx={3} fill={C.blue} opacity={0.15 + 0.5 * rnd(r * 7 + c2) * p(at(6, 0.4) + (r * 5 + c2) * 2, 10)} />),
          )}
        </Card>
      </Ov>
    </>
  );
};

// Fade-in at a, fade-out at b.
export const win3 = (f: number, a: number, b: number, d = 12) => clamp01((f - a) / d) * (1 - clamp01((f - b) / d));
