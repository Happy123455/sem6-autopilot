// DRCS Unit 4 (flat slabs), part 2: strips, moment transfer, punching shear, DDM limits and EFM, recap.
import React, {useEffect, useMemo} from "react";
import * as THREE from "three";
import {C, useS, Tx, Chip, Card, lerp, clamp01} from "./kit";
import {World, Ov, rig, projector, BoxB, Box, Rod, Arrow3, Tag, Log, Stamp, Mat, P, V3, LogItem, IO} from "./k3";
import {win3} from "./u3";
import {Flip} from "./u1";
import {Floor, DPanel, ArcArrow, Dim} from "./u4";

/* ---------- 4 · Column strip and middle strip ---------- */

const ramp = (v: number) => {
  const a = new THREE.Color("#1f4a8a"), b = new THREE.Color("#ffd166"), c = new THREE.Color("#ff5d73");
  return v < 0.55 ? a.lerp(b, v / 0.55) : b.lerp(c, (v - 0.55) / 0.45);
};

// Moment intensity over the slab: highest near the column lines.
const heatFn = (x: number, z: number) => {
  const dz = Math.min(...[-6, 0, 6].map((c) => Math.abs(z - c)));
  const dx = Math.min(...[-10.5, -3.5, 3.5].map((c) => Math.abs(x - c)));
  return (0.25 + 0.75 * Math.exp(-((dz / 1.7) ** 2))) * (0.4 + 0.6 * Math.exp(-((dx / 1.8) ** 2)));
};

const Heat: React.FC<{x0: number; x1: number; z0: number; z1: number; y: number; o: number}> = ({x0, x1, z0, z1, y, o}) => {
  const geo = useMemo(() => {
    const W = x1 - x0, D = z1 - z0;
    const g = new THREE.PlaneGeometry(W, D, 96, 84);
    g.rotateX(-Math.PI / 2);
    const pa = g.attributes.position;
    const col = new Float32Array(pa.count * 3);
    for (let i = 0; i < pa.count; i++) {
      const cc = ramp(clamp01(heatFn(x0 + W / 2 + pa.getX(i), z0 + D / 2 + pa.getZ(i))));
      col[i * 3] = cc.r;
      col[i * 3 + 1] = cc.g;
      col[i * 3 + 2] = cc.b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return g;
  }, [x0, x1, z0, z1]);
  if (o <= 0.01) return null;
  return (
    <mesh geometry={geo} position={[(x0 + x1) / 2, y, (z0 + z1) / 2]}>
      <meshBasicMaterial vertexColors transparent opacity={o} depthWrite={false} polygonOffset polygonOffsetFactor={-2} />
    </mesh>
  );
};

export const U4Strips: React.FC = () => {
  const {f, at, pi} = useS();
  const xs = [-10.5, -3.5, 3.5], zs = [-6, 0, 6], top = 3.9;
  const X0 = -10.9, X1 = 3.9;
  const heat = 0.92 * pi(0, 0.2, 30) * (1 - 0.7 * pi(1, 0.2, 30)) * (1 - pi(3, 0, 20));
  const csO = pi(1, 0.25, 24);
  const msO = pi(2, 0.55, 24);
  const g3 = pi(3, 0.15, 30, IO) * (1 - pi(5, 0, 20));
  const g4 = pi(4, 0.05, 30, IO) * (1 - pi(5, 0, 20));
  const g4b = pi(4, 0.5, 30, IO) * (1 - pi(5, 0, 20));
  const steel = pi(5, 0.12, 50, IO);
  const cam = rig([
    {t: 0, pos: [-11, 14, 18.5], look: [-2.2, 3.6, 0], fov: 34},
    {t: at(3, 0), d: 60, pos: [-14, 11, 17], look: [-4.5, 4.4, 0], fov: 34},
    {t: at(5, 0), d: 60, pos: [-11, 14, 18.5], look: [-2.2, 3.6, 0], fov: 34},
  ], f);
  const pr = projector(cam);
  const band = (z0: number, z1: number, c: string, o: number, k: string) => (
    <BoxB key={k} a={[X0, top + 0.012, z0]} b={[X1, top + 0.05, z1]} c={c} e={c} ei={0.45} o={o} cast={false} />
  );
  const bar = (x: number, z0: number, z1: number, h: number, c: string, k: string) =>
    h > 0.02 ? <BoxB key={k} a={[x - 0.24, top + 0.05, z0]} b={[x + 0.24, top + 0.05 + h, z1]} c={c} e={c} ei={0.35} o={0.95} /> : null;
  const Lg: LogItem[] = [
    {t: at(0, 0.3), k: "x", s: "Moment not uniform"},
    {t: at(1, 0.3), k: "up", s: "Column strip ± L2/4"},
    {t: at(3, 0.2), k: "i", s: "Interior −: CS 75%"},
    {t: at(4, 0.1), k: "i", s: "Exterior −: CS 100%"},
    {t: at(4, 0.55), k: "i", s: "Positive: CS 60%"},
    {t: at(5, 0.1), k: "up", s: "Middle strip: the rest"},
  ];
  const rods: React.ReactNode[] = [];
  if (steel > 0.01) {
    const zsC = Array.from({length: 10}, (_, i) => -1.35 + i * 0.3);
    const zsM = [1.8, 2.6, 3.4, 4.2, -1.8, -2.6, -3.4, -4.2];
    const run = (xa: number, xb: number, z: number, c: string, k: string) => (
      <Rod key={k} a={[xa, top + 0.08, z]} b={[lerp(xa, xb, steel), top + 0.08, z]} r={0.045} c={c} o={1} />
    );
    zsC.forEach((z, i) => {
      rods.push(run(-5.6, -1.4, z, C.steel, "ci" + i));
      rods.push(run(-10.8, -8.8, z, C.steel, "ce" + i));
    });
    zsM.forEach((z, i) => rods.push(run(-5.6, -1.4, z, C.blue, "mi" + i)));
  }
  return (
    <>
      <World cam={cam} sh={16}>
        <Floor xs={xs} zs={zs} drop={0} />
        <Heat x0={X0} x1={X1} z0={-6.4} z1={6.4} y={top + 0.01} o={heat} />
        {band(-1.5, 1.5, C.steel, 0.55 * csO, "cs")}
        {band(4.5, 6.4, C.steel, 0.55 * csO, "cs2")}
        {band(-6.4, -4.5, C.steel, 0.55 * csO, "cs3")}
        {band(1.5, 4.5, C.blue, 0.45 * msO, "ms1")}
        {band(-4.5, -1.5, C.blue, 0.45 * msO, "ms2")}
        <Dim a={[-7, top + 0.12, 0]} b={[-7, top + 0.12, 1.5]} c={C.accent} o={win3(f, at(2, 0.1), at(3, 0))} tick={[0.18, 0, 0]} />
        <Dim a={[-7, top + 0.12, 0]} b={[-7, top + 0.12, -1.5]} c={C.accent} o={win3(f, at(2, 0.1), at(3, 0))} tick={[0.18, 0, 0]} />
        {bar(-3.5, -1.5, 1.5, 2.4 * g3, C.steel, "b1")}
        {bar(-3.5, 1.5, 4.5, 0.8 * g3, C.blue, "b2")}
        {bar(-3.5, -4.5, -1.5, 0.8 * g3, C.blue, "b3")}
        {bar(-10.5, -1.5, 1.5, 3.2 * g4, C.steel, "b4")}
        {bar(-7, -1.5, 1.5, 1.92 * g4b, C.steel, "b5")}
        {bar(-7, 1.5, 4.5, 1.28 * g4b, C.blue, "b6")}
        {bar(-7, -4.5, -1.5, 1.28 * g4b, C.blue, "b7")}
        {rods}
      </World>
      <Ov>
        <Log items={Lg} />
        <Tag at={pr([-3.5, top, 0])} t="more moment near the column lines" dx={60} dy={-130} c={C.accent} o={win3(f, at(0, 0.3), at(1, 0.15))} />
        <Tag at={pr([0, top + 0.05, 0])} t="column strip" dx={80} dy={-90} c={C.steel} o={win3(f, at(1, 0.35), at(3, 0))} />
        <Tag at={pr([0, top + 0.05, 3])} t="middle strip" dx={80} dy={-60} c={C.blue} o={win3(f, at(2, 0.6), at(3, 0))} />
        <Tag at={pr([-7, top + 0.12, 0.75])} t="L2/4 = 1.5 m each side (≤ L1/4)" dx={-60} dy={140} c={C.accent} o={win3(f, at(2, 0.15), at(3, 0))} />
        <Tag at={pr([-3.5, top + 2.4 * g3, 0])} t="interior −: column strip 75%" dx={60} dy={-90} c={C.steel} o={win3(f, at(3, 0.3), at(4, 0))} />
        <Tag at={pr([-3.5, top + 0.8 * g3, 3])} t="middle strip 25%" dx={70} dy={-50} c={C.blue} o={win3(f, at(3, 0.45), at(4, 0))} />
        <Tag at={pr([-10.5, top + 3.2 * g4, 0])} t="exterior −: 100%" dx={-60} dy={-80} c={C.steel} o={win3(f, at(4, 0.15), at(5, 0))} />
        <Tag at={pr([-7, top + 1.92 * g4b, 0])} t="positive: 60% · 40%" dx={60} dy={-110} c={C.good} o={win3(f, at(4, 0.6), at(5, 0))} />
        <Tag at={pr([-3.5, top + 0.1, 0])} t="each strip designed like a beam" dx={60} dy={-120} c={C.good} o={pi(5, 0.4)} />
      </Ov>
    </>
  );
};

/* ---------- 5 · Moment and shear transfer ---------- */

// Column that bends with the joint: dx grows toward the slab end (atTop: joint at the top).
const DCol: React.FC<{p: V3; s: number; H: number; amp: number; atTop: boolean; c?: string; e?: string; ei?: number; o?: number}> = ({p, s, H, amp, atTop, c = "#8d9bb2", e, ei = 0, o = 1}) => {
  const geo = useMemo(() => {
    const g = new THREE.BoxGeometry(s, H, s, 1, 16, 1);
    const pa = g.attributes.position;
    for (let i = 0; i < pa.count; i++) {
      const v = pa.getY(i) / H + 0.5;
      const w = atTop ? v : 1 - v;
      pa.setX(i, pa.getX(i) + amp * w * w);
    }
    g.computeVertexNormals();
    return g;
  }, [s, H, amp, atTop]);
  useEffect(() => () => geo.dispose(), [geo]);
  if (o <= 0.01) return null;
  return (
    <mesh geometry={geo} position={p} castShadow receiveShadow>
      <Mat c={c} e={e} ei={ei} o={o} />
    </mesh>
  );
};

export const U4Transfer: React.FC = () => {
  const {f, at, pi} = useS();
  const yb = 3.6, t = 0.35, top = yb + t, cs = 0.6;
  const load = pi(0, 0.3, 24);
  const sagL = 0.32 * pi(1, 0.05, 30, IO);
  const unb = pi(1, 0.45, 30, IO);
  const split = pi(2, 0.45, 30, IO);
  const bend = 0.16 * unb;
  const crit = pi(2, 0.15, 20);
  const steel = pi(3, 0.1, 50, IO);
  const shear = pi(4, 0.15, 30, IO);
  const colGlow = pi(5, 0.1, 24);
  const cam = rig([
    {t: 0, pos: [3, 6.2, 11], look: [0, 3.5, 0], fov: 34},
    {t: at(2, 0), d: 55, pos: [2.4, 6.0, 8.0], look: [0, 3.7, 0.2], fov: 34},
    {t: at(4, 0), d: 50, pos: [3.0, 6.6, 8.2], look: [0, 3.8, 0], fov: 34},
    {t: at(5, 0), d: 60, pos: [6.5, 6.5, 14.5], look: [0, 4.6, 0], fov: 34},
  ], f);
  const pr = projector(cam);
  const h = (cs + 0.3) / 2;
  const zf = 1.72, yc = top - t / 2;
  const alpha = 0.6, sw = -3.0 * unb;
  const sq: [V3, V3][] = [[[-h, top + 0.02, -h], [h, top + 0.02, -h]], [[h, top + 0.02, -h], [h, top + 0.02, h]], [[h, top + 0.02, h], [-h, top + 0.02, h]], [[-h, top + 0.02, h], [-h, top + 0.02, -h]]];
  const perim: V3[] = [];
  for (let i = 0; i < 6; i++) {
    const s = -h + (2 * h * i) / 5;
    perim.push([s, 0, -h], [s, 0, h], [-h, 0, s], [h, 0, s]);
  }
  const Lg: LogItem[] = [
    {t: at(0, 0.4), k: "x", s: "One side loaded"},
    {t: at(1, 0.4), k: "x", s: "Moments don't balance"},
    {t: at(2, 0.35), k: "up", s: "α·M by flexure"},
    {t: at(3, 0.2), k: "up", s: "Steel over the column"},
    {t: at(4, 0.2), k: "up", s: "(1 − α)·M by shear"},
    {t: at(5, 0.2), k: "up", s: "Column: P + M"},
  ];
  return (
    <>
      <World cam={cam} sh={10}>
        <DPanel L={6} W={3} t={t} pos={[-3, yb + t / 2, 0]} sag={sagL} c={P.conc} />
        <DPanel L={6} W={3} t={t} pos={[3, yb + t / 2, 0]} sag={0.04 * pi(1, 0.05, 30)} c={P.conc} />
        <DCol p={[0, yb / 2, 0]} s={cs} H={yb} amp={-bend} atTop c="#8d9bb2" e={C.accent} ei={0.5 * colGlow} />
        <DCol p={[0, top + 1.75, 0]} s={cs} H={3.5} amp={bend * 0.8} atTop={false} c="#8d9bb2" o={0.75} e={C.accent} ei={0.5 * colGlow} />
        <Box p={[-6, yb / 2, 0]} s={[cs, yb, cs]} c="#8d9bb2" o={0.4} />
        <Box p={[6, yb / 2, 0]} s={[cs, yb, cs]} c="#8d9bb2" o={0.4} />
        {[-5, -3.6, -2.2].flatMap((x) => [-0.9, 0.9].map((z) => {
          const u = (x + 6) / 6;
          const tip = top - sagL * 16 * u * u * (1 - u) * (1 - u);
          return <Arrow3 key={x + "_" + z} from={[x, tip + 1.1 + (1 - load) * 2, z]} dir={[0, -1, 0]} len={1.0} o={load} w={0.055} />;
        }))}
        <ArcArrow c={[-1.3, yc, zf]} r={0.42} a0={2.4} sweep={-3.4 * pi(1, 0.15, 24)} col={C.steel} o={1 - pi(2, 0, 20)} w={0.05} />
        <ArcArrow c={[1.3, yc, zf]} r={0.3} a0={0.7} sweep={1.2 * pi(1, 0.15, 24)} col={C.steel} o={1 - pi(2, 0, 20)} w={0.04} />
        <ArcArrow c={[0, yc, zf + 0.05]} r={0.85} a0={2.5} sweep={sw * (1 - split * (1 - alpha))} col={split > 0.5 ? C.steel : C.load} o={unb} w={0.065} />
        <ArcArrow c={[0, yc, zf + 0.05]} r={0.85} a0={2.5 + sw * alpha} sweep={sw * (1 - alpha) * split} col={C.purple} o={unb * split} w={0.065} />
        {sq.map(([a, b], i) => <Rod key={"q" + i} a={a} b={b} r={0.035} c={C.accent} e={C.accent} ei={0.7} o={crit} />)}
        {steel > 0.01 ? Array.from({length: 13}, (_, i) => -0.75 + i * 0.125).map((z, i) => (
          <Rod key={"s" + i} a={[-2.3, top + 0.06, z]} b={[lerp(-2.3, 2.3, steel), top + 0.06, z]} r={0.035} c={C.steel} />
        )) : null}
        {steel > 0.01 ? [-1.25, 1.25].map((z, i) => (
          <Rod key={"r" + i} a={[-2.3, top + 0.06, z]} b={[lerp(-2.3, 2.3, steel), top + 0.06, z]} r={0.035} c={C.steel} o={0.6} />
        )) : null}
        {shear > 0.01 ? perim.map((q, i) => {
          const hh = (0.12 + 0.6 * (0.5 - q[0] / (2 * h))) * shear;
          return <BoxB key={"v" + i} a={[q[0] - 0.035, top + 0.03, q[2] - 0.035]} b={[q[0] + 0.035, top + 0.03 + hh, q[2] + 0.035]} c={C.purple} e={C.purple} ei={0.5} />;
        }) : null}
        <Arrow3 from={[0, top + 5.4, 0]} dir={[0, -1, 0]} len={1.8} c={C.load} o={colGlow} w={0.09} />
      </World>
      <Ov>
        <Log items={Lg} x={96} y={210} w={430} />
        <Tag at={pr([3, top, 0])} t="empty panel" dx={60} dy={-90} c={C.dim} o={win3(f, at(0, 0.45), at(1, 0.2))} />
        <Tag at={pr([0, yc + 0.85, zf])} t="unbalanced moment → column" dx={80} dy={-100} c={C.load} o={win3(f, at(1, 0.55), at(2, 0.3))} />
        <Tag at={pr([0, top, h])} t="a1 × a2 at d/2 from the face" dx={-70} dy={150} c={C.accent} o={win3(f, at(2, 0.2), at(3, 0))} />
        <Tag at={pr([-0.9, yc + 0.6, zf])} t="α·M by flexure" dx={-80} dy={-90} c={C.steel} o={win3(f, at(2, 0.55), at(3, 0.1))} />
        <Tag at={pr([-1.6, top + 0.06, 0.4])} t="extra steel over the column" dx={-60} dy={140} c={C.steel} o={win3(f, at(3, 0.3), at(4, 0.05))} />
        <Tag at={pr([-h, top + 0.7 * shear, 0])} t="highest shear on this face" dx={-60} dy={-110} c={C.purple} o={win3(f, at(4, 0.35), at(5, 0.05))} />
        <Tag at={pr([0, top + 2.6, 0])} t="column: axial load + unbalanced moment" dx={-90} dy={-40} c={C.accent} o={pi(5, 0.3)} />
        <g opacity={pi(2, 0.3)}>
          <Card x={1330} y={190} w={530} h={300} />
          <Tx x={1360} y={232} s={18} f="mono" c={C.dim}>UNBALANCED MOMENT M</Tx>
          <Tx x={1595} y={300} s={30} f="mono" w={600} a="middle" c={C.ink}>α = 1 / (1 + ⅔·√(a1/a2))</Tx>
          <Tx x={1360} y={360} s={24} c={C.steel}>by flexure:  α · M</Tx>
          <Tx x={1360} y={405} s={24} c={C.purple} o={pi(4, 0.1)}>by eccentric shear:  (1 − α) · M</Tx>
          <Tx x={1360} y={455} s={22} f="mono" c={C.accent} o={pi(2, 0.7)}>square column → α = 0.6</Tx>
        </g>
      </Ov>
    </>
  );
};

/* ---------- 6 · Punching shear ---------- */

export const U4Shear: React.FC = () => {
  const {f, at, pi} = useS();
  const yb = 3.6, t = 0.5, top = yb + t, cs = 0.6, d = 0.44;
  const rd = pi(5, 0.55, 40, IO);
  const dropG = pi(5, 0.4, 40, IO);
  const h = lerp(cs / 2 + d / 2, 1.4 + d / 2, rd);
  const fy0 = lerp(yb + 0.02, yb - 0.35 + 0.02, rd);
  const studs = pi(4, 0.4, 30) * (1 - pi(5, 0.45, 20));
  const v = lerp(lerp(lerp(0.9, 1.6, pi(4, 0.1, 30, IO)), 2.2, pi(5, 0.05, 30, IO)), 1.0, pi(5, 0.6, 40, IO));
  const cam = rig([
    {t: 0, pos: [4.4, 7.6, 7.0], look: [0, 3.8, 0], fov: 32},
    {t: at(5, 0.3), d: 60, pos: [7.0, 7.2, 10.0], look: [0, 3.5, 0], fov: 32},
  ], f);
  const pr = projector(cam);
  const fence = (k: number) => {
    const o = pi(0, 0.3, 20);
    const y0 = fy0, y1 = yb + d + 0.02;
    const b: [V3, V3][] = [[[-h, y0, -h - 0.015], [h, y1, -h + 0.015]], [[-h, y0, h - 0.015], [h, y1, h + 0.015]], [[-h - 0.015, y0, -h], [-h + 0.015, y1, h]], [[h - 0.015, y0, -h], [h + 0.015, y1, h]]];
    return b.map(([a, c], i) => <BoxB key={k + "_" + i} a={a} b={c} c={C.accent} e={C.accent} ei={0.7} o={0.75 * o} cast={false} />);
  };
  const studPts: V3[] = [];
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4, m = k % 2 ? 1.3 : 1;
    for (const r of [0.48, 0.72, 0.96, 1.2]) studPts.push([r * m * Math.cos(a), 0, r * m * Math.sin(a)]);
  }
  const Lg: LogItem[] = [
    {t: at(0, 0.1), k: "v", n: "V1", s: "Slab on a column"},
    {t: at(0, 0.45), k: "i", s: "Check at d/2 from face"},
    {t: at(3, 0.6), k: "up", s: "τv ≤ ks·τc → safe"},
    {t: at(4, 0.1), k: "x", s: "τv > ks·τc"},
    {t: at(4, 0.45), k: "up", s: "Add shear reinforcement"},
    {t: at(5, 0.1), k: "x", s: "τv > 1.5 τc"},
    {t: at(5, 0.5), k: "up", s: "Thicken slab / drop panel"},
  ];
  const gx = 1365, gw = 470, sc = gw / 2.5, gy = 640;
  return (
    <>
      <World cam={cam} sh={8}>
        <BoxB a={[-3.5, yb, -3.5]} b={[3.5, top, 3.5]} o={0.5} edge="#dfe7f2" cast={false} />
        <Box p={[0, yb / 2, 0]} s={[cs, yb, cs]} c="#8d9bb2" />
        {dropG > 0.01 ? <BoxB a={[-1.4, yb - 0.35 * dropG, -1.4]} b={[1.4, yb, 1.4]} o={0.85} edge="#dfe7f2" /> : null}
        {fence(0)}
        {[[-h, -h, h, -h], [h, -h, h, h], [h, h, -h, h], [-h, h, -h, -h]].map((q, i) => (
          <Rod key={"p" + i} a={[q[0], top + 0.02, q[1]]} b={[q[2], top + 0.02, q[3]]} r={0.03} c={C.accent} e={C.accent} ei={0.8} o={pi(0, 0.3, 20)} />
        ))}
        {[-2.4, 0, 2.4].flatMap((x) => [-2.4, 0, 2.4].map((z) => (x === 0 && z === 0 ? null : (
          <Arrow3 key={x + "_" + z} from={[x, top + 0.8, z]} dir={[0, -1, 0]} len={0.7} o={pi(0, 0.05) * (1 - pi(2, 0, 20))} w={0.04} />
        ))))}
        <Arrow3 from={[0, 0.5, cs / 2 + 0.25]} dir={[0, 1, 0]} len={2.4} c={C.load} o={pi(1, 0.1) * (1 - pi(2, 0.5))} w={0.08} />
        {studs > 0.01 ? studPts.map((q, i) => (
          <Rod key={"st" + i} a={[q[0], yb + 0.06, q[2]]} b={[q[0], yb + 0.06 + (t - 0.12) * studs, q[2]]} r={0.035} c={C.steel} />
        )) : null}
      </World>
      <Ov>
        <Log items={Lg} x={96} y={210} w={430} />
        <Tag at={pr([h, top + 0.02, 0])} t="critical section at d/2 from the face" dx={60} dy={-110} c={C.accent} o={win3(f, at(0, 0.35), at(1, 0.05))} />
        <Tag at={pr([0, top + 0.02, h])} t="b₀ = perimeter of this section" dx={-60} dy={140} c={C.accent} o={win3(f, at(1, 0.15), at(2, 0))} />
        <Tag at={pr([h, yb + d / 2, h])} t="depth d" dx={90} dy={60} c={C.accent} o={win3(f, at(1, 0.3), at(2, 0))} />
        <Tag at={pr([0, 1.7, cs / 2 + 0.25])} t="V" dx={-60} dy={30} c={C.load} o={pi(1, 0.15) * (1 - pi(2, 0.5))} />
        <Tag at={pr([-0.72, top - 0.1, 0])} t="shear studs around the column" dx={-60} dy={150} c={C.steel} o={win3(f, at(4, 0.5), at(5, 0.1))} />
        <Tag at={pr([-1.4, yb - 0.2, 1.4])} t="drop panel: bigger b₀ and d" dx={60} dy={120} c={C.good} o={pi(5, 0.6)} />
        <Stamp t={at(4, 0.4)} text="Shear reinforcement" k="up" />
        <Stamp t={at(5, 0.15)} text="Redesign" />
        <g opacity={pi(1, 0.25)}>
          <Card x={1330} y={170} w={540} h={560} />
          <Tx x={1360} y={210} s={18} f="mono" c={C.dim}>PUNCHING SHEAR</Tx>
          <Tx x={1600} y={275} s={42} f="mono" w={600} a="middle" c={C.steel}>τv = V / (b₀·d)</Tx>
          <Tx x={1360} y={340} s={26} c={C.ink} o={pi(2, 0.05)}>allowed:  ks · τc</Tx>
          <Tx x={1360} y={385} s={25} f="mono" c={C.ink} o={pi(2, 0.3)}>τc = 0.25 √fck</Tx>
          <Tx x={1360} y={428} s={25} f="mono" c={C.ink} o={pi(2, 0.6)}>ks = 0.5 + βc ≤ 1</Tx>
          <Tx x={1360} y={462} s={18} c={C.dim} o={pi(2, 0.6)}>βc = short side / long side of column</Tx>
          <Tx x={1360} y={515} s={22} f="mono" c={C.accent} o={pi(3, 0.1)}>M25: τc = 0.25 × 5 = 1.25 N/mm²</Tx>
          <Tx x={1360} y={555} s={22} f="mono" c={C.accent} o={pi(3, 0.5)}>square: βc = 1 → ks = 1</Tx>
          <g opacity={pi(4, 0)}>
            <rect x={gx} y={gy} width={1.25 * sc} height={22} fill={C.good} opacity={0.85} />
            <rect x={gx + 1.25 * sc} y={gy} width={0.625 * sc} height={22} fill={C.accent} opacity={0.85} />
            <rect x={gx + 1.875 * sc} y={gy} width={0.625 * sc} height={22} fill={C.load} opacity={0.85} />
            <Tx x={gx + 1.25 * sc} y={gy + 46} s={17} f="mono" a="middle" c={C.dim}>ks·τc</Tx>
            <Tx x={gx + 1.875 * sc} y={gy + 46} s={17} f="mono" a="middle" c={C.dim}>1.5 τc</Tx>
            <Tx x={gx + 0.6 * sc} y={gy - 16} s={16} a="middle" c={C.good}>safe</Tx>
            <Tx x={gx + 1.56 * sc} y={gy - 16} s={16} a="middle" c={C.accent}>+ shear steel</Tx>
            <Tx x={gx + 2.19 * sc} y={gy - 16} s={16} a="middle" c={C.load}>redesign</Tx>
            <path d={`M ${gx + v * sc} ${gy + 26} l -10 18 l 20 0 Z`} fill={C.ink} />
            <line x1={gx + v * sc} y1={gy - 4} x2={gx + v * sc} y2={gy + 26} stroke={C.ink} strokeWidth={4} />
          </g>
        </g>
      </Ov>
    </>
  );
};

/* ---------- 7 · DDM limits and the equivalent frame method ---------- */

export const U4EFM: React.FC = () => {
  const {f, at, pi} = useS();
  const k1 = IO(win3(f, at(1, 0.1), at(2, 0), 24));
  const k2 = IO(win3(f, at(2, 0.1), at(3, 0), 30));
  const k3a = IO(win3(f, at(3, 0.08), at(3, 0.5), 24));
  const k3b = IO(win3(f, at(3, 0.55), at(4, 0), 24));
  const k4 = win3(f, at(4, 0.1), at(5, 0), 16);
  const sx = lerp(1, 2.3, k2);
  const xsN = [-9, -3, 3 + 4 * k3b, lerp(9, 3, k1) + 4 * k3b].map((x) => x * sx);
  const zs = [-7.5, -2.5, 2.5, 7.5];
  const bld = f >= at(5, 0);
  const rise = (k: number) => IO(pi(5, 0.02 + k * 0.08, 36));
  const gap = 2.4 * pi(5, 0.55, 50, IO);
  const slice = pi(5, 0.3, 16) * (1 - pi(5, 0.55, 20));
  const iso = pi(6, 0, 25);
  const flo = pi(6, 0.25, 25) * (1 - pi(6, 0.72, 25));
  const lat = pi(6, 0.75, 25);
  const bounds = [-7.9, -5, 0, 5, 7.9];
  const cam = rig([
    {t: 0, pos: [20, 15, 24], look: [0, 2.5, 0], fov: 34},
    {t: at(2, 0.05), d: 50, pos: [33, 21, 36], look: [0, 2, 0], fov: 34},
    {t: at(3, 0), d: 50, pos: [22, 16, 26], look: [2, 2.5, 0], fov: 34},
    {t: at(5, 0), d: 60, pos: [31, 22, 37], look: [0, 5, 0], fov: 34},
    {t: at(6, 0), d: 70, pos: [10, 9.5, 40], look: [0, 6, 3.7], fov: 34},
  ], f);
  const pr = projector(cam);
  const Lg: LogItem[] = [
    {t: at(1, 0.05), k: "i", s: "≥ 3 spans each way"},
    {t: at(2, 0.05), k: "i", s: "Long / short ≤ 2"},
    {t: at(3, 0.05), k: "i", s: "Column offset ≤ 10%"},
    {t: at(3, 0.5), k: "i", s: "Spans differ ≤ 1/3"},
    {t: at(4, 0.05), k: "i", s: "LL ≤ 3 × DL"},
    {t: at(5, 0.1), k: "up", s: "Else: equivalent frame"},
  ];
  const frames: React.ReactNode[] = [];
  if (bld) {
    for (let j = 0; j < 4; j++) {
      const dz = (j - 1.5) * gap, z0 = bounds[j] + dz, z1 = bounds[j + 1] + dz, zc = zs[j] + dz;
      const fo = j === 2 ? 1 : 1 - 0.88 * iso;
      for (let k = 0; k < 3; k++) {
        const r = rise(k);
        if (r <= 0.01) continue;
        const y = k * 3.9 + (1 - r) * 3;
        const keepSlab = j === 2 ? (k === 1 ? 1 : 1 - 0.85 * flo) : 1;
        const keepCol = j === 2 ? (k === 0 ? 1 - 0.85 * flo : 1) : 1;
        frames.push(<BoxB key={`s${j}${k}`} a={[-9.4, y + 3.6, z0]} b={[9.4, y + 3.9, z1]} o={r * fo * keepSlab} edge="#dfe7f2" e={j === 2 && k === 1 ? C.accent : undefined} ei={j === 2 && k === 1 ? 0.25 * flo : 0} />);
        [-9, -3, 3, 9].forEach((x, i) => frames.push(<Box key={`c${j}${k}${i}`} p={[x, y + 1.8, zc]} s={[0.5, 3.6, 0.5]} c="#8d9bb2" o={r * fo * keepCol} />));
      }
      if (j === 2) {
        [-9, -3, 3, 9].forEach((x, i) => {
          frames.push(<Box key={`fb${i}`} p={[x, 3.9 - 0.07, zc]} s={[1.1, 0.14, 1.1]} c="#2b3a52" e={C.accent} ei={0.4} o={flo} />);
          frames.push(<Box key={`ft${i}`} p={[x, 11.4 + 0.07, zc]} s={[1.1, 0.14, 1.1]} c="#2b3a52" e={C.accent} ei={0.4} o={flo} />);
        });
        for (let k = 0; k < 3; k++) frames.push(<Arrow3 key={`l${k}`} from={[-13.2, k * 3.9 + 3.75, zc]} dir={[1, 0, 0]} len={3.2} c={C.wind} o={lat} w={0.09} />);
      }
    }
    [-5, 0, 5].forEach((z, i) => frames.push(<BoxB key={`cut${i}`} a={[-10.2, -0.2, z - 0.03]} b={[10.2, 12.2, z + 0.03]} c={C.accent} e={C.accent} ei={0.8} o={0.55 * slice} cast={false} />));
  }
  const loads: React.ReactNode[] = [];
  if (k4 > 0.01) {
    [-7.5, -4.5, -1.5, 1.5, 4.5, 7.5].forEach((x) => [-6, -2, 2, 6].forEach((z) => {
      loads.push(<Arrow3 key={`d${x}${z}`} from={[x - 0.3, 3.95 + 0.7, z]} dir={[0, -1, 0]} len={0.6} c="#9fb0c8" o={k4} w={0.05} />);
      loads.push(<Arrow3 key={`l${x}${z}`} from={[x + 0.3, 3.95 + 2.6, z]} dir={[0, -1, 0]} len={2.5} c={C.load} o={k4} w={0.06} />);
    }));
  }
  return (
    <>
      <World cam={cam} sh={26}>
        {!bld ? (
          <Floor xs={xsN} zs={zs} ext={[xsN[0] - 0.4, Math.max(xsN[2], xsN[3]) + 0.4, -7.9, 7.9]} slab={1 - 0.6 * Math.max(k3a, k3b)}
            colO={(i) => (i === 3 ? 1 - k1 : 1)} off={(i, j) => (i === 1 && j === 1 ? [0, 1.6 * k3a] : [0, 0])} />
        ) : null}
        {k3a > 0.01 ? <Rod a={[xsN[0], 0.05, -2.5]} b={[xsN[3], 0.05, -2.5]} r={0.04} c={C.accent} e={C.accent} ei={0.6} o={k3a} /> : null}
        {loads}
        {frames}
      </World>
      <Ov>
        <Log items={Lg} title="DDM CONDITIONS" />
        <Stamp t={at(0, 0.35)} text="Regular → DDM works" k="up" hold={60} />
        <Stamp t={at(1, 0.45)} text="Only 2 spans" hold={50} />
        <Stamp t={at(2, 0.45)} text="Long / short > 2" hold={60} />
        <Stamp t={at(3, 0.28)} text="Offset > 10%" hold={60} />
        <Stamp t={at(3, 0.78)} text="Spans differ > 1/3" hold={50} />
        <Stamp t={at(4, 0.35)} text="LL > 3 × DL" hold={50} />
        <Stamp t={at(5, 0.12)} text="Equivalent frame method" k="up" hold={70} />
        <Tag at={pr([-3 * sx, 1.8, -2.5 + 1.6 * k3a])} t="column off its line" dx={-60} dy={120} c={C.accent} o={win3(f, at(3, 0.15), at(3, 0.5))} />
        {[0, 1, 2].map((i) => (
          <Tag key={"sp" + i} at={pr([(xsN[i] + xsN[i + 1]) / 2, 3.9, 7.9])} t={`${(xsN[i + 1] - xsN[i]).toFixed(0)} m`} dx={0} dy={90} c={i === 1 ? C.load : C.accent} o={win3(f, at(3, 0.6), at(4, 0))} />
        ))}
        <Tag at={pr([0, 12.2, 0])} t="slice along the column lines" dx={60} dy={-60} c={C.accent} o={win3(f, at(5, 0.32), at(5, 0.6))} />
        <Tag at={pr([-9, 7.65, 2.5 + 0.5 * gap])} t="each floor separately" dx={-40} dy={-120} c={C.accent} o={win3(f, at(6, 0.3), at(6, 0.72))} />
        <Tag at={pr([3, 11.5, 2.5 + 0.5 * gap])} t="far ends of columns fixed" dx={60} dy={-70} c={C.accent} o={win3(f, at(6, 0.4), at(6, 0.72))} />
        <Tag at={pr([-11.6, 7.65, 2.5 + 0.5 * gap])} t="lateral loads too" dx={-40} dy={-110} c={C.wind} o={pi(6, 0.8)} />
      </Ov>
    </>
  );
};

/* ---------- 8 · Recap ---------- */

export const U4Recap: React.FC = () => {
  const {f, pi} = useS();
  const cam = rig([{t: 0, pos: [42, 17, 42], look: [-14, 3, 14], fov: 30}], f);
  const xs = [-9, -3, 3, 9], zs = [-7.5, -2.5, 2.5, 7.5];
  const dim = 1 - 0.5 * pi(5);
  return (
    <>
      <World cam={cam} sh={22}>
        <group rotation={[0, 0.4 + f * 0.003, 0]}>
          <Floor xs={xs} zs={zs} drop={1} head={1} />
          <Floor xs={xs} zs={zs} y={3.9} drop={1} head={1} />
        </group>
      </World>
      <Ov>
        <Flip x={110} y={220} w={540} h={300} p={pi(1, 0, 22)} o={dim}>
          <Tx x={380} y={280} s={22} f="mono" a="middle" c={C.dim}>FLAT SLAB</Tx>
          <Tx x={380} y={350} s={52} f="head" w={700} a="middle" c={C.accent}>t ≥ 125 mm</Tx>
          <Tx x={380} y={410} s={26} a="middle" c={C.ink}>drop ≥ L/3 each way</Tx>
          <Tx x={380} y={455} s={26} a="middle" c={C.ink}>head: inside a 90° cone</Tx>
        </Flip>
        <Flip x={680} y={220} w={540} h={300} p={pi(2, 0, 22)} o={dim}>
          <Tx x={950} y={280} s={22} f="mono" a="middle" c={C.dim}>DIRECT DESIGN METHOD</Tx>
          <Tx x={950} y={350} s={46} f="mono" w={600} a="middle" c={C.steel}>M₀ = W·Ln/8</Tx>
          <Tx x={950} y={410} s={26} a="middle" c={C.ink}>Ln ≥ 0.65 L1</Tx>
          <Tx x={950} y={455} s={26} a="middle" c={C.ink}>interior: 65% − · 35% +</Tx>
        </Flip>
        <Flip x={110} y={550} w={540} h={300} p={pi(3, 0, 22)} o={dim}>
          <Tx x={380} y={610} s={22} f="mono" a="middle" c={C.dim}>COLUMN STRIP SHARE</Tx>
          <Tx x={380} y={690} s={52} f="head" w={700} a="middle" c={C.steel}>75 · 100 · 60 %</Tx>
          <Tx x={380} y={750} s={24} a="middle" c={C.dim}>interior − · exterior − · positive</Tx>
          <Tx x={380} y={795} s={24} a="middle" c={C.blue}>middle strip takes the rest</Tx>
        </Flip>
        <Flip x={680} y={550} w={540} h={300} p={pi(4, 0, 22)} o={dim}>
          <Tx x={950} y={610} s={22} f="mono" a="middle" c={C.dim}>PUNCHING SHEAR AT d/2</Tx>
          <Tx x={950} y={685} s={44} f="mono" w={600} a="middle" c={C.accent}>τc = 0.25√fck</Tx>
          <Tx x={950} y={745} s={26} a="middle" c={C.ink}>allowed ks·τc, ks ≤ 1</Tx>
          <Tx x={950} y={790} s={26} a="middle" c={C.load}>above 1.5 τc → redesign</Tx>
        </Flip>
        <Chip x={665} y={905} t="DDM: ≥ 3 spans · ratio ≤ 2 · LL ≤ 3 DL" s={28} c={C.good} o={pi(5, 0.05) * (1 - pi(5, 0.7))} />
        <Chip x={665} y={905} t="Next → Unit 5: Earthquake resistant design" s={30} c={C.blue} o={pi(5, 0.72)} />
      </Ov>
    </>
  );
};
