// DRCS Unit 4 (flat slabs), part 1: shared floor model, intro, why flat slabs, direct design method.
import React, {useEffect, useMemo} from "react";
import * as THREE from "three";
import {C, useS, Tx, Chip, Card, lerp, clamp01} from "./kit";
import {World, Ov, rig, projector, BoxB, Box, Rod, Arrow3, Tag, Log, Stamp, Title, Method, Mat, P, rnd, mix3, V3, LogItem, IO, EO} from "./k3";
import {win3} from "./u3";

export const mixc = (a: string, b: string, t: number) => "#" + new THREE.Color(a).lerp(new THREE.Color(b), clamp01(t)).getHexString();

/* ---------- shared pieces ---------- */

// Flared column head (capital): a frustum hanging below `top`.
export const Head: React.FC<{x: number; z: number; top: number; r0?: number; r1: number; h: number; o?: number; c?: string; e?: string; ei?: number; half?: boolean}> = ({x, z, top, r0 = 0.28, r1, h, o = 1, c = "#8d9bb2", e, ei = 0, half = false}) =>
  o <= 0.01 || h <= 0.01 ? null : (
    <mesh position={[x, top - h / 2, z]} castShadow receiveShadow>
      <cylinderGeometry args={half ? [r1, r0, h, 40, 1, false, Math.PI / 2, Math.PI] : [r1, r0, h, 40]} />
      <Mat c={c} o={o} e={e} ei={ei} ds={half} />
    </mesh>
  );

// Flat polygon in the plane z = const (section faces, the 90° cone in section).
export const SecPoly: React.FC<{pts: [number, number][]; z: number; c?: string; o?: number; e?: string; ei?: number}> = ({pts, z, c = "#c4d0e1", o = 1, e, ei = 0.04}) => {
  const key = pts.map((q) => q[0].toFixed(3) + "," + q[1].toFixed(3)).join(";");
  const geo = useMemo(() => new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key]);
  useEffect(() => () => geo.dispose(), [geo]);
  if (o <= 0.01) return null;
  return (
    <mesh geometry={geo} position={[0, 0, z]}>
      <Mat c={c} o={o} e={e ?? c} ei={ei} ds />
    </mesh>
  );
};

// Slab with a square hole (for the punching-shear plug).
const HoleSlab: React.FC<{ext: [number, number, number, number]; hole: [number, number, number]; y: number; t: number; c: string; o: number}> = ({ext, hole, y, t, c, o}) => {
  const geo = useMemo(() => {
    const [x0, x1, z0, z1] = ext;
    const [hx, hz, hs] = hole;
    const v = (x: number, z: number) => new THREE.Vector2(x, -z);
    const s = new THREE.Shape([v(x0, z0), v(x1, z0), v(x1, z1), v(x0, z1)]);
    s.holes.push(new THREE.Path([v(hx - hs, hz - hs), v(hx - hs, hz + hs), v(hx + hs, hz + hs), v(hx + hs, hz - hs)]));
    return new THREE.ExtrudeGeometry(s, {depth: t, bevelEnabled: false});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ext.join(), hole.join(), t]);
  return (
    <mesh geometry={geo} rotation={[-Math.PI / 2, 0, 0]} position={[0, y, 0]} castShadow receiveShadow>
      <Mat c={c} o={o} />
    </mesh>
  );
};

export type FloorProps = {
  xs: number[]; zs: number[]; y?: number; H?: number; t?: number; cs?: number; ov?: number;
  drop?: number; dropS?: number; dropT?: number; head?: number; headR?: number; headH?: number; headO?: number;
  beams?: number; beamD?: number; slab?: number; cols?: boolean; colO?: (i: number, j: number) => number;
  off?: (i: number, j: number) => [number, number]; ext?: [number, number, number, number];
  hole?: [number, number, number]; slabDy?: number; slabC?: string; colC?: string;
  cutZ?: number; // section plane at the slab's far z edge: columns on it get half heads and light section faces
};

// One storey: columns on a grid, slab, optional drop panels, column heads and beams.
export const Floor: React.FC<FloorProps> = (p) => {
  const {xs, zs, y = 0, H = 3.6, t = 0.3, cs = 0.5, ov = 0.4, drop = 0, dropS = 2, dropT = 0.22, head = 0, headR = 1.2, headH = 0.55, headO = 1,
    beams = 0, beamD = 0.6, slab = 1, cols = true, colO, off, ext, hole, slabDy = 0, slabC = P.conc, colC = "#8d9bb2", cutZ} = p;
  const yb = y + H;
  const [x0, x1, z0, z1] = ext ?? [xs[0] - ov, xs[xs.length - 1] + ov, zs[0] - ov, zs[zs.length - 1] + ov];
  const pts = xs.flatMap((x, i) => zs.map((z, j) => {
    const d = off ? off(i, j) : [0, 0];
    return {x: x + d[0], z: z + d[1], o: colO ? colO(i, j) : 1, k: i * 31 + j};
  }));
  const dd = drop > 0.01 ? dropT : 0;
  const hd = (dropS / 2) * (0.35 + 0.65 * drop);
  const bdy = (1 - beams) * 1.4;
  return (
    <group>
      {slab > 0.002 ? (
        hole ? <HoleSlab ext={[x0, x1, z0, z1]} hole={hole} y={yb + slabDy} t={t} c={slabC} o={slab} />
          : <BoxB a={[x0, yb + slabDy, z0]} b={[x1, yb + t + slabDy, z1]} c={slabC} o={slab} edge="#dfe7f2" />
      ) : null}
      {cols ? pts.map((c) => (
        <BoxB key={c.k} a={[Math.max(x0, c.x - cs / 2), y, Math.max(z0, c.z - cs / 2)]} b={[Math.min(x1, c.x + cs / 2), y + H, Math.min(z1, c.z + cs / 2)]} c={colC} o={c.o} />
      )) : null}
      {drop > 0.01 ? pts.map((c) => (
        <BoxB key={"d" + c.k} a={[Math.max(x0, c.x - hd), yb - dropT, Math.max(z0, c.z - hd)]} b={[Math.min(x1, c.x + hd), yb, Math.min(z1, c.z + hd)]}
          c={slabC} o={Math.min(slab, c.o) * clamp01(drop * 4)} />
      )) : null}
      {head > 0.01 ? pts.map((c) => {
        const onCut = cutZ !== undefined && Math.abs(c.z - cutZ) < 1e-6;
        const edge = Math.min(c.x - x0, x1 - c.x, c.z - z0, onCut ? 99 : z1 - c.z);
        const r1 = Math.min(headR, edge);
        if (r1 < cs * 0.56 + 0.05) return null;
        const rr = lerp(cs * 0.56, r1, head), hh = headH * clamp01(head * 3), o = Math.min(slab, c.o) * headO;
        return (
          <React.Fragment key={"h" + c.k}>
            <Head x={c.x} z={c.z} top={yb - dd} r0={cs * 0.56} r1={rr} h={hh} o={o} c={colC} half={onCut} />
            {onCut ? <SecPoly z={cutZ + 0.003} o={o} pts={[[c.x - cs * 0.56, yb - dd - hh], [c.x + cs * 0.56, yb - dd - hh], [c.x + rr, yb - dd], [c.x - rr, yb - dd]]} /> : null}
          </React.Fragment>
        );
      }) : null}
      {cutZ !== undefined && slab > 0.01 ? (
        <>
          <SecPoly z={cutZ + 0.003} o={slab} pts={[[x0, yb], [x1, yb], [x1, yb + t], [x0, yb + t]]} />
          {pts.filter((c) => Math.abs(c.z - cutZ) < 1e-6).map((c) => (
            <React.Fragment key={"sc" + c.k}>
              {cols ? <SecPoly z={cutZ + 0.003} o={Math.min(slab, c.o)} pts={[[c.x - cs / 2, y], [c.x + cs / 2, y], [c.x + cs / 2, yb], [c.x - cs / 2, yb]]} /> : null}
              {drop > 0.01 ? <SecPoly z={cutZ + 0.003} o={Math.min(slab, c.o) * clamp01(drop * 4)} pts={[[Math.max(x0, c.x - hd), yb - dropT], [Math.min(x1, c.x + hd), yb - dropT], [Math.min(x1, c.x + hd), yb], [Math.max(x0, c.x - hd), yb]]} /> : null}
            </React.Fragment>
          ))}
        </>
      ) : null}
      {beams > 0.01 ? (
        <>
          {zs.map((z, j) => <BoxB key={"bz" + j} a={[xs[0], yb - beamD - bdy, z - 0.18]} b={[xs[xs.length - 1], yb - bdy, z + 0.18]} c={slabC} o={beams} />)}
          {xs.map((x, i) => <BoxB key={"bx" + i} a={[x - 0.18, yb - beamD - bdy, zs[0]]} b={[x + 0.18, yb - bdy, zs[zs.length - 1]]} c={slabC} o={beams} />)}
        </>
      ) : null}
    </group>
  );
};

// Slab panel that deflects like a wide beam (dir 0: spans x, 1: spans z); mcol paints the 65/35 moment split.
export const DPanel: React.FC<{L: number; W: number; t: number; pos: V3; sag: number; dir?: number; mcol?: number; c?: string; o?: number}> = ({L, W, t, pos, sag, dir = 0, mcol = 0, c = "#9fb0c8", o = 1}) => {
  const geo = useMemo(() => {
    const g = new THREE.BoxGeometry(L, t, W, 56, 1, 48);
    const pa = g.attributes.position;
    const col = new Float32Array(pa.count * 3);
    const base = new THREE.Color(c), neg = new THREE.Color(C.load), pos_ = new THREE.Color(C.blue), tmp = new THREE.Color();
    for (let i = 0; i < pa.count; i++) {
      const u = pa.getX(i) / L + 0.5, v = pa.getZ(i) / W + 0.5;
      const sx = 16 * u * u * (1 - u) * (1 - u), sz = 16 * v * v * (1 - v) * (1 - v);
      pa.setY(i, pa.getY(i) - sag * lerp(sx, sz, dir));
      const m = 4 * u * (1 - u) - 0.65;
      tmp.copy(base);
      if (mcol > 0) tmp.lerp(m < 0 ? neg : pos_, mcol * 0.92 * (m < 0 ? Math.min(1, -m / 0.65) : Math.min(1, m / 0.35)));
      col[i * 3] = tmp.r;
      col[i * 3 + 1] = tmp.g;
      col[i * 3 + 2] = tmp.b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  }, [L, W, t, sag, dir, mcol, c]);
  useEffect(() => () => geo.dispose(), [geo]);
  if (o <= 0.01) return null;
  return (
    <mesh geometry={geo} position={pos} castShadow receiveShadow>
      <meshStandardMaterial key={o < 0.999 ? "t" : "o"} vertexColors roughness={0.8} metalness={0.05} transparent={o < 0.999} opacity={o} />
    </mesh>
  );
};

// Curved moment arrow in the xy-plane (rotate the group for other planes).
export const ArcArrow: React.FC<{c: V3; r: number; a0: number; sweep: number; col?: string; w?: number; o?: number; rot?: V3}> = ({c, r, a0, sweep, col = C.load, w = 0.05, o = 1, rot = [0, 0, 0]}) => {
  if (o <= 0.01 || Math.abs(sweep) < 0.02) return null;
  const start = sweep > 0 ? a0 : a0 + sweep;
  const ae = a0 + sweep;
  const tx = sweep > 0 ? -Math.sin(ae) : Math.sin(ae), ty = sweep > 0 ? Math.cos(ae) : -Math.cos(ae);
  const head = w * 5;
  return (
    <group position={c} rotation={rot}>
      <mesh rotation={[0, 0, start]}>
        <torusGeometry args={[r, w, 10, 48, Math.abs(sweep)]} />
        <Mat c={col} o={o} e={col} ei={0.55} />
      </mesh>
      <mesh position={[r * Math.cos(ae) + tx * head * 0.4, r * Math.sin(ae) + ty * head * 0.4, 0]} rotation={[0, 0, Math.atan2(ty, tx) - Math.PI / 2]}>
        <coneGeometry args={[w * 2.6, head, 16]} />
        <Mat c={col} o={o} e={col} ei={0.55} />
      </mesh>
    </group>
  );
};

export const Person: React.FC<{p: V3; o?: number; c?: string}> = ({p, o = 1, c = C.accent}) =>
  o <= 0.01 ? null : (
    <group position={p}>
      <Rod a={[0, 0.05, 0]} b={[0, 1.38, 0]} r={0.19} c={c} ei={0.2} o={o} />
      <mesh position={[0, 1.64, 0]} castShadow>
        <sphereGeometry args={[0.17, 18, 14]} />
        <Mat c={c} e={c} ei={0.2} o={o} />
      </mesh>
    </group>
  );

const plen = (p: V3[]) => p.slice(1).reduce((s, b, i) => s + Math.hypot(b[0] - p[i][0], b[1] - p[i][1], b[2] - p[i][2]), 0);
export const cutPath = (p: V3[], frac: number): V3[] => {
  const L = plen(p) * clamp01(frac);
  const out: V3[] = [p[0]];
  let acc = 0;
  for (let i = 1; i < p.length; i++) {
    const l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1], p[i][2] - p[i - 1][2]);
    if (acc + l >= L) {
      out.push(mix3(p[i - 1], p[i], l > 0 ? (L - acc) / l : 0));
      return out;
    }
    out.push(p[i]);
    acc += l;
  }
  return out;
};

export const Duct: React.FC<{path: V3[]; r?: number; c?: string; o?: number}> = ({path, r = 0.2, c = "#7f93b0", o = 1}) =>
  o <= 0.01 || path.length < 2 ? null : (
    <>
      {path.slice(1).map((b, i) => <Rod key={i} a={path[i]} b={b} r={r} c={c} e="#000000" ei={0} m={0.45} o={o} seg={18} />)}
      {path.slice(1, -1).map((q, i) => (
        <mesh key={"j" + i} position={q}>
          <sphereGeometry args={[r, 18, 12]} />
          <Mat c={c} o={o} m={0.45} />
        </mesh>
      ))}
    </>
  );

// Dimension line with end ticks.
export const Dim: React.FC<{a: V3; b: V3; c?: string; o?: number; tick?: V3}> = ({a, b, c = C.accent, o = 1, tick = [0, 0.18, 0]}) =>
  o <= 0.01 ? null : (
    <>
      <Rod a={a} b={b} r={0.035} c={c} e={c} ei={0.6} o={o} />
      <Rod a={[a[0] - tick[0], a[1] - tick[1], a[2] - tick[2]]} b={[a[0] + tick[0], a[1] + tick[1], a[2] + tick[2]]} r={0.035} c={c} e={c} ei={0.6} o={o} />
      <Rod a={[b[0] - tick[0], b[1] - tick[1], b[2] - tick[2]]} b={[b[0] + tick[0], b[1] + tick[1], b[2] + tick[2]]} r={0.035} c={c} e={c} ei={0.6} o={o} />
    </>
  );

/* ---------- 1 · Intro ---------- */

export const U4Intro: React.FC = () => {
  const {f, at} = useS();
  const cam = rig([{t: 0, pos: [38, 18, 40], look: [-12, 5, 0], fov: 32}, {t: 20, d: 520, pos: [34, 14, 35], look: [-12, 5.5, 0]}], f);
  const xs = [-9, -3, 3, 9], zs = [-7.5, -2.5, 2.5, 7.5], st = 3.9;
  return (
    <>
      <World cam={cam} sh={24}>
        <group rotation={[0, 0.35 + f * 0.0022, 0]}>
          {[0, 1, 2].map((k) => {
            const c = IO(clamp01((f - 6 - k * 50) / 28));
            const s = IO(clamp01((f - 26 - k * 50) / 30));
            return (
              <group key={k}>
                <group position={[0, k * st, 0]} scale={[1, Math.max(0.001, c), 1]}>
                  <Floor xs={xs} zs={zs} slab={0} colO={() => (c > 0.01 ? 1 : 0)} />
                </group>
                <Floor xs={xs} zs={zs} y={k * st + (1 - s) * 3} cols={false} slab={s} drop={1} head={1} />
              </group>
            );
          })}
        </group>
      </World>
      <Ov>
        <Title kicker="DRCS · UNIT 4" l1="Design of" l2="Flat Slabs" chip="IS 456 · clause 31" />
        <Method t={at(2, 0.25)} />
      </Ov>
    </>
  );
};

/* ---------- 2 · From beams to flat slab ---------- */

export const U4Why: React.FC = () => {
  const {f, at, pi} = useS();
  const xs = [-6, 0, 6], zs = [-6, 0, 6], yb = 3.6, t = 0.3, top = 3.9;
  const beams = 1 - pi(2, 0.1, 40, IO);
  const flat = pi(2, 0.3, 30, IO);
  const ductO = 1 - pi(3, 0, 20);
  const load = pi(3, 0.05, 30) * (1 - pi(4, 0, 20));
  const punch = pi(3, 0.42, 12, EO) * (1 - pi(4, 0, 30, IO));
  const holeOn = f >= at(3, 0.3) && f < at(4, 0.2);
  const drop = pi(4, 0.25, 40, IO);
  const head = pi(5, 0.12, 40, IO);
  const cone = pi(5, 0.45, 20) * (1 - pi(6, 0, 20));
  const plugDy = 0.45 * punch;
  const slide = pi(4, 0.22, 40, IO);
  const cam = rig([
    {t: 0, pos: [-15, 2.3, 13], look: [0, 2.7, -0.5], fov: 36},
    {t: at(3, 0), d: 60, pos: [-8.5, 8.5, 10], look: [0, 3.4, 0], fov: 34},
    {t: at(4, 0.12), d: 60, pos: [-1.6, 2.6, 8.2], look: [0, 3.1, -1], fov: 34},
    {t: at(5, 0), d: 50, pos: [-0.6, 2.8, 6.2], look: [0.5, 3.0, -0.5], fov: 32},
    {t: at(6, 0), d: 70, pos: [4, 3.4, 13], look: [-0.5, 2.6, -2.5], fov: 36},
  ], f, 0, [at(3, 0.42)]);
  const pr = projector(cam);
  const yh = 3.32, yl = lerp(2.72, yh, flat);
  const dpath = (z: number): V3[] => [[-5.6, yh, z], [-0.85, yh, z], [-0.45, yl, z], [0.45, yl, z], [0.85, yh, z], [5.6, yh, z]];
  const reveal = pi(1, 0.05, 60, IO);
  const loads: V3[] = [];
  for (const x of [-4.5, -1.5, 1.5, 4.5]) for (const z of [-4.5, -1.5, 1.5, 4.5]) loads.push([x, 0, z]);
  const Lg: LogItem[] = [
    {t: at(0, 0.1), k: "v", n: "V1", s: "Slab on beams"},
    {t: at(1, 0.3), k: "x", s: "Beams steal headroom"},
    {t: at(2, 0.3), k: "v", n: "V2", s: "Flat plate: no beams"},
    {t: at(3, 0.5), k: "x", s: "Punching shear"},
    {t: at(4, 0.3), k: "up", s: "Drop panel ≥ L/3"},
    {t: at(5, 0.2), k: "up", s: "Column head (capital)"},
    {t: at(6, 0.1), k: "up", s: "= Flat slab"},
  ];
  return (
    <>
      <World cam={cam} sh={12} light={[16, 9, 12]}>
        {f < at(4, 0.2) ? (
          <Floor xs={xs} zs={zs} t={t} beams={beams} drop={drop} head={head} headR={1.3} hole={holeOn ? [0, 0, 0.55] : undefined} />
        ) : (
          <>
            <Floor xs={xs} zs={[-6, 0]} t={t} ext={[-6.4, 6.4, -6.4, 0]} cutZ={0} drop={drop} dropT={0.3} head={head} headR={1.3} />
            <group position={[0, 0, 10 * slide]}>
              <Floor xs={xs} zs={[6]} t={t} ext={[-6.4, 6.4, 0, 6.4]} drop={drop} dropT={0.3} head={head} headR={1.3} slab={1 - slide} colO={() => 1 - slide} />
            </group>
          </>
        )}
        <directionalLight position={[-8, -6, 10]} intensity={0.8} color="#cfe0ff" />
        {holeOn && plugDy > 0.01 ? <Box p={[0, yb + plugDy / 2, 0]} s={[0.5, plugDy, 0.5]} c="#8d9bb2" /> : null}
        {holeOn ? (
          <mesh position={[0, yb + t / 2 + plugDy, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <cylinderGeometry args={[0.78, 0.354, t, 4]} />
            <Mat c={mixc(P.conc, C.load, punch)} e={C.load} ei={0.5 * punch} />
          </mesh>
        ) : null}
        {holeOn && punch > 0.02
          ? Array.from({length: 8}, (_, k) => {
              const a = (k * Math.PI) / 4 + 0.3 * (rnd(k) - 0.5);
              const r1 = 0.62 + 1.4 * punch * (0.7 + 0.3 * rnd(k + 9));
              const yy = top + 0.015;
              return <Rod key={k} a={[0.62 * Math.cos(a), yy, 0.62 * Math.sin(a)]} b={[r1 * Math.cos(a), yy, r1 * Math.sin(a)]} r={0.03} c="#141a24" e="#000000" ei={0} />;
            })
          : null}
        <Duct path={cutPath(dpath(-3), reveal)} o={ductO} />
        <Duct path={cutPath(dpath(3), reveal)} c="#c58b5a" r={0.16} o={ductO} />
        <Person p={[-1.6, 0, -1.2]} o={1 - pi(3, 0, 20)} />
        {loads.map((q, i) => (
          <Arrow3 key={i} from={[q[0], top + 0.12 + 1.1 + (1 - load) * 3, q[2]]} dir={[0, -1, 0]} len={1.1} o={load} w={0.06} />
        ))}
        <SecPoly z={0.008} pts={[[0, 2.5], [0.8, 3.3], [-0.8, 3.3]]} c={C.good} e={C.good} ei={0.6} o={0.8 * cone} />
        <SecPoly z={0.008} pts={[[0.28, 2.75], [1.3, 3.3], [0.8, 3.3], [0.25, 2.75]]} c={C.load} e={C.load} ei={0.4} o={0.6 * cone} />
        <SecPoly z={0.008} pts={[[-0.25, 2.75], [-0.8, 3.3], [-1.3, 3.3], [-0.28, 2.75]]} c={C.load} e={C.load} ei={0.4} o={0.6 * cone} />
        <Dim a={[-1, yb - 0.44, 0.06]} b={[1, yb - 0.44, 0.06]} o={win3(f, at(4, 0.45), at(5, 0.05))} tick={[0, 0.1, 0]} />
      </World>
      <Ov>
        <Log items={Lg} />
        <Tag at={pr([1.5, 3.0, 0])} t="beams hang 600 mm below the slab" dx={40} dy={110} c={C.load} o={win3(f, at(0, 0.3), at(1, 0.1))} />
        <Tag at={pr([-0.45, yl - 0.2, -3])} t="ducts dip under every beam" dx={-80} dy={120} c={C.accent} o={win3(f, at(1, 0.3), at(1, 0.62))} />
        <Tag at={pr([-3, 3.2, 0])} t="slow, complex formwork" dx={-60} dy={140} c={C.load} o={win3(f, at(1, 0.62), at(2, 0.08))} />
        <Tag at={pr([1.5, 3.6, -1.5])} t="clean, flat ceiling" dx={60} dy={-80} c={C.good} o={win3(f, at(2, 0.45), at(3, 0))} />
        <Tag at={pr([0, top + plugDy, 0])} t="column punches through" dx={90} dy={-110} c={C.load} o={win3(f, at(3, 0.55), at(4, 0.05))} />
        <Tag at={pr([0, yb - 0.44, 0.06])} t="drop panel: ≥ L/3 each way" dx={60} dy={130} c={C.accent} o={win3(f, at(4, 0.45), at(5, 0.05))} />
        <Tag at={pr([-0.9, 3.08, 0])} t="column head (capital)" dx={-80} dy={130} c={C.blue} o={win3(f, at(5, 0.2), at(5, 0.5))} />
        <Tag at={pr([0, 2.9, 0.01])} t="only this 90° cone counts" dx={-120} dy={150} c={C.good} o={win3(f, at(5, 0.5), at(6, 0.05))} />
        <Tag at={pr([1.0, 3.2, 0.01])} t="outside the cone: ignored" dx={60} dy={150} c={C.load} o={win3(f, at(5, 0.6), at(6, 0.05))} />
        <Stamp t={at(2, 0.5)} text="Flat plate" k="up" />
        <Stamp t={at(3, 0.45)} text="Punching shear" />
        <Stamp t={at(6, 0.05)} text="Flat slab" k="up" />
        <Chip x={96} y={215} a="start" t="minimum thickness: 125 mm" s={28} c={C.accent} o={pi(6, 0.25)} />
        <Chip x={96} y={280} a="start" t="no drops → span/depth × 0.9" s={28} c={C.blue} o={pi(6, 0.55)} />
      </Ov>
    </>
  );
};

/* ---------- 3 · Direct design method ---------- */

// Slab outline minus a rectangular panel, as four boxes.
const SlabMinus: React.FC<{ext: [number, number, number, number]; cut: [number, number, number, number]; y0: number; y1: number; o: number}> = ({ext, cut, y0, y1, o}) => {
  const [x0, x1, z0, z1] = ext, [a0, a1, b0, b1] = cut;
  return (
    <>
      <BoxB a={[x0, y0, z0]} b={[a0, y1, z1]} o={o} edge="#dfe7f2" />
      <BoxB a={[a1, y0, z0]} b={[x1, y1, z1]} o={o} edge="#dfe7f2" />
      <BoxB a={[a0, y0, z0]} b={[a1, y1, b0]} o={o} edge="#dfe7f2" />
      <BoxB a={[a0, y0, b1]} b={[a1, y1, z1]} o={o} edge="#dfe7f2" />
    </>
  );
};

export const U4DDM: React.FC = () => {
  const {f, at, pi} = useS();
  const xs = [-10.5, -3.5, 3.5, 10.5], zs = [-9, -3, 3, 9], yb = 3.6, t = 0.3, top = 3.9;
  const ghost = 1 - 0.7 * pi(2, 0, 30);
  const eBeams = pi(1, 0.1, 24) * (1 - pi(1, 0.66, 16));
  const flash = pi(1, 0.55, 10);
  const sagOn = pi(2, 0.1, 30, IO);
  const dirZ = pi(2, 0.55, 30, IO) * (1 - pi(3, 0, 30, IO));
  const sag = 0.55 * sagOn;
  const mcol = pi(5, 0.05, 30);
  const hr = lerp(0.25, 1.45, pi(4, 0.15, 60, IO) * (1 - pi(5, 0, 30, IO)));
  const endHi = pi(6, 0.1, 24);
  const panelC = mixc(mixc("#5f9dff", "#ffa14d", sagOn * (1 - dirZ)), "#c3cfe0", pi(3, 0.2, 30));
  const cam = rig([
    {t: 0, pos: [16, 17, 22], look: [0, 2.6, 0], fov: 32},
    {t: at(2, 0), d: 60, pos: [11, 11, 16], look: [0, 3.0, 0], fov: 32},
    {t: at(3, 0), d: 50, pos: [8, 8.5, 15.5], look: [0, 3.2, 0.3], fov: 32},
    {t: at(5, 0), d: 50, pos: [9, 10, 14.5], look: [0, 3.2, 0], fov: 32},
    {t: at(6, 0), d: 70, pos: [0, 11, 17], look: [-6.5, 3.0, 0], fov: 32},
  ], f);
  const pr = projector(cam);
  const hrEff = Math.max(0.25, hr);
  const LnAct = 7 - 2 * hrEff, Ln = Math.max(LnAct, 0.65 * 7), clamped = LnAct < 0.65 * 7 - 0.01;
  const loadO = pi(2, 0.05) * (1 - pi(5, 0, 20));
  const shape = (u: number) => 16 * u * u * (1 - u) * (1 - u);
  const Lg: LogItem[] = [
    {t: at(1, 0.05), k: "v", n: "V1", s: "Share load both ways"},
    {t: at(1, 0.6), k: "x", s: "No beams → wrong"},
    {t: at(2, 0.2), k: "up", s: "Full load each way"},
    {t: at(3, 0.2), k: "up", s: "M₀ = W·Ln / 8"},
    {t: at(4, 0.5), k: "i", s: "Ln ≥ 0.65 L1"},
    {t: at(5, 0.3), k: "i", s: "65% −  ·  35% +"},
    {t: at(6, 0.2), k: "i", s: "End span: uses αc"},
  ];
  const card = pi(3, 0.1);
  const bars = pi(5, 0.2) * (1 - pi(6, 0.05));
  const endRows = pi(6, 0.15);
  return (
    <>
      <World cam={cam} sh={18}>
        <Floor xs={xs} zs={zs} slab={0} colO={(i, j) => (i >= 1 && i <= 2 && j >= 1 && j <= 2 ? 1 : ghost)} />
        <SlabMinus ext={[-10.9, 10.9, -9.4, 9.4]} cut={[-3.5, 3.5, -3, 3]} y0={yb} y1={top} o={ghost} />
        <DPanel L={7} W={6} t={t} pos={[0, yb + t / 2, 0]} sag={sag} dir={dirZ} mcol={mcol} c={panelC} />
        {[-3, 3].map((z) => <BoxB key={"ex" + z} a={[-3.5, yb - 0.5, z - 0.15]} b={[3.5, yb, z + 0.15]} c={flash > 0.5 ? C.load : C.purple} o={eBeams * 0.85} />)}
        {[-3.5, 3.5].map((x) => <BoxB key={"ez" + x} a={[x - 0.15, yb - 0.5, -3]} b={[x + 0.15, yb, 3]} c={flash > 0.5 ? C.load : C.purple} o={eBeams * 0.85} />)}
        {(() => {
          const o = pi(1, 0.15) * (1 - pi(2, 0, 16));
          return (
            <>
              <Arrow3 from={[0.3, top + 0.25, 0]} dir={[1, 0, 0]} len={2.6} c={C.steel} o={o} />
              <Arrow3 from={[-0.3, top + 0.25, 0]} dir={[-1, 0, 0]} len={2.6} c={C.steel} o={o} />
              <Arrow3 from={[0, top + 0.25, 0.3]} dir={[0, 0, 1]} len={2.2} c={C.blue} o={o} />
              <Arrow3 from={[0, top + 0.25, -0.3]} dir={[0, 0, -1]} len={2.2} c={C.blue} o={o} />
            </>
          );
        })()}
        {[-2.3, 0, 2.3].flatMap((x) => [-2, 0, 2].map((z) => {
          const tip = top - sag * lerp(shape(x / 7 + 0.5), shape(z / 6 + 0.5), dirZ);
          return <Arrow3 key={x + "_" + z} from={[x, tip + 1.05, z]} dir={[0, -1, 0]} len={1.0} o={loadO} w={0.055} />;
        }))}
        {[-3.5, 3.5].flatMap((x) => [-3, 3].map((z) => (
          <Head key={"hd" + x + z} x={x} z={z} top={yb} r0={0.28} r1={hrEff} h={0.6 * clamp01((hr - 0.25) * 3)} />
        )))}
        <Dim a={[-Ln / 2, 3.12, 3]} b={[Ln / 2, 3.12, 3]} c={clamped ? C.load : C.accent} o={pi(3, 0.3) * (1 - pi(5, 0, 20))} />
        <BoxB a={[-10.5, top + 0.01, -3]} b={[-3.5, top + 0.04, 3]} c={C.accent} e={C.accent} ei={0.4} o={0.55 * endHi} cast={false} />
        {[-3, 3].map((z) => <Box key={"gc" + z} p={[-10.5, 1.8, z]} s={[0.56, 3.6, 0.56]} c={C.accent} e={C.accent} ei={0.5} o={endHi} />)}
        <Dim a={[-3.5, top + 0.12, 3.75]} b={[3.5, top + 0.12, 3.75]} c={C.blue} o={pi(0, 0.35) * (1 - pi(2, 0, 20))} tick={[0, 0, 0.18]} />
        <Dim a={[4.25, top + 0.12, -3]} b={[4.25, top + 0.12, 3]} c={C.blue} o={pi(0, 0.5) * (1 - pi(2, 0, 20))} tick={[0.18, 0, 0]} />
      </World>
      <Ov>
        <Log items={Lg} x={96} y={210} w={430} />
        <Tag at={pr([0, top + 0.12, 3.75])} t="L1 = 7 m" dx={40} dy={90} c={C.blue} o={pi(0, 0.4) * (1 - pi(2, 0, 20))} />
        <Tag at={pr([4.25, top + 0.12, 0])} t="L2 = 6 m" dx={70} dy={-70} c={C.blue} o={pi(0, 0.55) * (1 - pi(2, 0, 20))} />
        <Tag at={pr([0, top + 0.3, 0])} t="split the load between directions?" dx={60} dy={-120} c={C.purple} o={win3(f, at(1, 0.15), at(1, 0.6))} />
        <Tag at={pr([2.4, top - sag * 0.5, 0])} t="100% of the load spans L1" dx={60} dy={-120} c={C.steel} o={win3(f, at(2, 0.15), at(2, 0.55))} />
        <Tag at={pr([0, top - sag * 0.5, 2.0])} t="…and 100% spans L2 too" dx={60} dy={-120} c={C.blue} o={win3(f, at(2, 0.62), at(3, 0.05))} />
        <Tag at={pr([0, 3.12, 3])} t={clamped ? `Ln = 0.65 L1 = ${Ln.toFixed(2)} m (minimum)` : `Ln = ${Ln.toFixed(2)} m, face to face`} dx={40} dy={120} c={clamped ? C.load : C.accent} o={pi(3, 0.3) * (1 - pi(5, 0, 20))} />
        <Tag at={pr([-3.3, top, 0])} t="−0.65 M₀ at supports" dx={-60} dy={-130} c={C.load} o={pi(5, 0.2) * (1 - pi(6, 0, 16))} />
        <Tag at={pr([0, top - sag, 0])} t="+0.35 M₀ at midspan" dx={60} dy={-140} c={C.blue} o={pi(5, 0.4) * (1 - pi(6, 0, 16))} />
        <Tag at={pr([-10.5, 2.2, 3])} t="edge column stiffness → αc" dx={60} dy={110} c={C.accent} o={pi(6, 0.3)} />
        <Stamp t={at(1, 0.6)} text="Wrong for a flat slab" />
        <g opacity={card}>
          <Card x={1330} y={190} w={530} h={470} />
          <Tx x={1360} y={232} s={18} f="mono" c={C.dim}>TOTAL STATIC MOMENT</Tx>
          <Tx x={1595} y={300} s={50} f="mono" w={600} a="middle" c={C.steel}>M₀ = W·Ln / 8</Tx>
          <Tx x={1595} y={350} s={22} a="middle" c={C.dim}>W = total design load on L2 × Ln</Tx>
          <Tx x={1595} y={410} s={30} f="mono" a="middle" c={C.accent} o={pi(4, 0.5)}>Ln ≥ 0.65 L1</Tx>
          <g opacity={bars}>
            <Tx x={1360} y={475} s={20} c={C.dim}>negative · at supports</Tx>
            <rect x={1360} y={492} width={420 * 0.65 * pi(5, 0.2, 30)} height={26} rx={6} fill={C.load} />
            <Tx x={1360 + 420 * 0.65 + 16} y={506} s={24} f="mono" w={700} c={C.load}>65%</Tx>
            <Tx x={1360} y={565} s={20} c={C.dim}>positive · at midspan</Tx>
            <rect x={1360} y={582} width={420 * 0.35 * pi(5, 0.4, 30)} height={26} rx={6} fill={C.blue} />
            <Tx x={1360 + 420 * 0.35 + 16} y={596} s={24} f="mono" w={700} c={C.blue}>35%</Tx>
          </g>
          <g opacity={endRows}>
            <Tx x={1360} y={475} s={18} f="mono" c={C.dim}>END SPAN · fraction of M₀</Tx>
            <Tx x={1360} y={520} s={21} f="mono" c={C.ink}>ext −  0.65 / (1 + 1/αc)</Tx>
            <Tx x={1360} y={565} s={21} f="mono" c={C.ink}>int −  0.75 − 0.10 / (1 + 1/αc)</Tx>
            <Tx x={1360} y={610} s={21} f="mono" c={C.ink}>+      0.63 − 0.28 / (1 + 1/αc)</Tx>
          </g>
        </g>
      </Ov>
    </>
  );
};
