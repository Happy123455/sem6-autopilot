// Unit 5 world: one plot, one building that is built, shaken, cracked, repaired and rebuilt.
// Every scene of Unit 5 uses these pieces, so the environment never changes between topics.
import React, {useEffect, useMemo} from "react";
import * as THREE from "three";
import {C, clamp01, useS, Tx, Chip, Card} from "./kit";
import {V3, Mat, BoxB, Rod, Drops, rnd} from "./k3";
import {cutPath, mixc} from "./u4";

export const XS = [-6, -2, 2, 6], ZS = [-4, 0, 4], HS = 3;
export const LV = [0, 3, 6, 9, 12];
export const Z0 = [0, 0, 0, 0, 0];
export const SC = ["intro", "philosophy", "coeff", "dist", "stiff", "capacity", "ductile", "vertical", "plan", "recap"];

export const K = {
  col: "#a7b5ca", colJ: "#d3dceb", beam: "#9cadc4", slab: "#b8c4d6", wall: "#b98b6c", wallD: "#a57655",
  glass: "#3a5f8c", crack: "#0a0e16", rcw: "#8796ad", hot: "#ff5d73", hinge: "#ffd166",
};

/* ---------- earthquake motion ---------- */

export type Q = {g: number; u: number[]; env: number};
export const FRAME_SHAPE = [0, 0.3, 0.58, 0.82, 1];
export const SOFT_SHAPE = [0, 0.86, 0.92, 0.96, 1];
export const RIGID = [0, 1, 1, 1, 1];

// Ground displacement g and level displacements u (u[0] = g) for a shake starting at t0 lasting d frames.
export const quake = (f: number, t0: number, d: number, amp: number, shape = FRAME_SHAPE, resp = 1): Q => {
  const t = f - t0;
  if (t < 0 || t > d) return {g: 0, u: [...Z0], env: 0};
  const env = clamp01(t / 14) * clamp01((d - t) / 30);
  const w = (2 * Math.PI) / 17;
  const s = Math.sin(w * t) * 0.8 + Math.sin(w * 1.73 * t + 1.3) * 0.35;
  const g = 0.1 * amp * env * s;
  const r = Math.sin(w * t - 0.9) + 0.22 * Math.sin(w * 2.1 * t + 0.4);
  const R = 0.3 * amp * env * resp;
  return {g, u: shape.map((ph, i) => g + (i === 0 ? 0 : R * ph * r)), env};
};
export const addQ = (...qs: Q[]): Q => ({g: qs.reduce((a, q) => a + q.g, 0), u: Z0.map((_, i) => qs.reduce((a, q) => a + q.u[i], 0)), env: Math.max(0, ...qs.map((q) => q.env))});
export const shiftU = (q: Q, add: number[]): Q => ({...q, u: q.u.map((v, i) => v + (add[i] ?? 0))});

/* ---------- small geometry helpers ---------- */

const UBOX = new THREE.BoxGeometry(1, 1, 1);

// Box with its top face sheared sideways (walls between two floors that move differently).
// axis "x": spans along x, thickness along z. d0/d1 are [dx, dz] offsets at the bottom and top.
export const ShearBox: React.FC<{c: [number, number]; y0: number; y1: number; L: number; t: number; axis: "x" | "z"; d0: [number, number]; d1: [number, number]; col: string; o?: number; e?: string; ei?: number; cast?: boolean}> = ({c, y0, y1, L, t, axis, d0, d1, col, o = 1, e, ei = 0, cast = true}) => {
  if (o <= 0.01) return null;
  const sx = axis === "x" ? L : t, sz = axis === "x" ? t : L, sy = y1 - y0;
  const m = new THREE.Matrix4().set(sx, d1[0] - d0[0], 0, c[0] + (d0[0] + d1[0]) / 2, 0, sy, 0, (y0 + y1) / 2, 0, d1[1] - d0[1], sz, c[1] + (d0[1] + d1[1]) / 2, 0, 0, 0, 1);
  return (
    <mesh geometry={UBOX} matrixAutoUpdate={false} matrix={m} castShadow={cast && o > 0.6} receiveShadow>
      <Mat c={col} o={o} e={e} ei={ei} />
    </mesh>
  );
};

// Many thin square bars in one draw call (cracks, stick models, outlines).
export const Segs: React.FC<{s: [V3, V3][]; r?: number; c?: string; o?: number; ei?: number}> = ({s, r = 0.022, c = K.crack, o = 1, ei = 0}) => {
  const key = s.map(([a, b]) => a.map((v) => v.toFixed(3)).join(",") + ";" + b.map((v) => v.toFixed(3)).join(",")).join("|") + r;
  const geo = useMemo(() => {
    const pos: number[] = [];
    const up = new THREE.Vector3();
    for (const [a, b] of s) {
      const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
      const d = B.clone().sub(A);
      if (d.length() < 1e-5) continue;
      d.normalize();
      up.set(0, 1, 0);
      if (Math.abs(d.y) > 0.9) up.set(1, 0, 0);
      const n1 = new THREE.Vector3().crossVectors(d, up).normalize().multiplyScalar(r);
      const n2 = new THREE.Vector3().crossVectors(d, n1).normalize().multiplyScalar(r);
      const ring = (q: THREE.Vector3) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([p, q2]) => q.clone().addScaledVector(n1, p).addScaledVector(n2, q2));
      const ca = ring(A), cb = ring(B);
      for (let k = 0; k < 4; k++) {
        const k2 = (k + 1) % 4;
        for (const v of [ca[k], ca[k2], cb[k2], ca[k], cb[k2], cb[k]]) pos.push(v.x, v.y, v.z);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return g;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => () => geo.dispose(), [geo]);
  if (o <= 0.01 || s.length === 0) return null;
  return (
    <mesh geometry={geo}>
      <Mat c={c} o={o} e={c} ei={ei} ds />
    </mesh>
  );
};

// Jagged crack from (a0,b0) to (a1,b1) in a unit square, seeded so it is the same every frame.
export const jag = (a0: number, b0: number, a1: number, b1: number, n: number, seed: number, amp = 0.05): [number, number][] =>
  Array.from({length: n + 1}, (_, i) => {
    const t = i / n;
    const j = i === 0 || i === n ? 0 : (rnd(seed + i * 7.1) - 0.5) * 2 * amp;
    return [a0 + (a1 - a0) * t + j, b0 + (b1 - b0) * t - j * 0.6];
  });
export const toSegs = (pts: V3[]): [V3, V3][] => pts.slice(1).map((p, i) => [pts[i], p]);

/* ---------- the building ---------- */

type CSeg = {x: number; z: number; y0: number; y1: number; p0: [number, number]; p1: [number, number]; w: number; d: number; c: string; h: number};
const TPL = new THREE.BoxGeometry(1, 1, 1, 1, 8, 1);
const colGeo = (segs: CSeg[]) => {
  const tp = TPL.attributes.position.array as ArrayLike<number>;
  const ti = TPL.index!.array as ArrayLike<number>;
  const nv = tp.length / 3;
  const pos = new Float32Array(segs.length * nv * 3), col = new Float32Array(segs.length * nv * 3);
  const idx = new Uint32Array(segs.length * ti.length);
  const cc = new THREE.Color();
  segs.forEach((g, k) => {
    cc.set(g.c);
    for (let v = 0; v < nv; v++) {
      const vx = tp[v * 3], vy = tp[v * 3 + 1], vz = tp[v * 3 + 2];
      const eta = vy + 0.5;
      const sh = (1 - g.h) * (3 * eta * eta - 2 * eta * eta * eta) + g.h * eta;
      const o = (k * nv + v) * 3;
      pos[o] = g.x + vx * g.w + g.p0[0] + (g.p1[0] - g.p0[0]) * sh;
      pos[o + 1] = g.y0 + eta * (g.y1 - g.y0);
      pos[o + 2] = g.z + vz * g.d + g.p0[1] + (g.p1[1] - g.p0[1]) * sh;
      col[o] = cc.r;
      col[o + 1] = cc.g;
      col[o + 2] = cc.b;
    }
    for (let i = 0; i < ti.length; i++) idx[k * ti.length + i] = ti[i] + k * nv;
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeVertexNormals();
  return geo;
};

const Cols: React.FC<{segs: CSeg[]; o: number}> = ({segs, o}) => {
  const key = segs.map((s) => [s.x, s.z, s.y0, s.y1, s.p0[0], s.p0[1], s.p1[0], s.p1[1], s.w, s.d, s.h].map((v) => v.toFixed(3)).join(",") + s.c).join("|");
  const geo = useMemo(() => colGeo(segs),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key]);
  useEffect(() => () => geo.dispose(), [geo]);
  if (o <= 0.01 || segs.length === 0) return null;
  return (
    <mesh geometry={geo} castShadow={o > 0.6} receiveShadow>
      <meshStandardMaterial key={o < 0.999 ? "t" : "o"} vertexColors roughness={0.82} metalness={0.05} transparent={o < 0.999} opacity={o} depthWrite={o >= 0.999} />
    </mesh>
  );
};

export type BP = {
  u?: number[]; th?: number[]; piv?: [number, number]; dy?: number[];
  build?: number; xs?: number[]; zs?: number[];
  cx?: number; cz?: number; bd?: number; bw?: number;
  colC?: (ix: number, iz: number, s: number) => string;
  skipCol?: (ix: number, iz: number, s: number) => boolean;
  lin?: number | ((s: number) => number);
  walls?: (s: number, k: string) => number; wallC?: string; windows?: boolean;
  plaster?: number; wCrack?: number; glass?: number; bCrack?: number;
  hinge?: number; hingeC?: string; hingeAll?: boolean;
  o?: number; slabO?: number; beamC?: string;
};

// Perimeter infill panels of storey s, keyed f0.. (front, +z), b0.. (back), l0.. (left, -x), r0.. (right, +x).
export const panels = (xs: number[], zs: number[]) => {
  const out: {k: string; axis: "x" | "z"; line: number; a: number; b: number; n: [number, number]}[] = [];
  const zf = zs[zs.length - 1], zb = zs[0], xl = xs[0], xr = xs[xs.length - 1];
  xs.slice(1).forEach((x, i) => {
    out.push({k: "f" + i, axis: "x", line: zf, a: xs[i], b: x, n: [0, 1]});
    out.push({k: "b" + i, axis: "x", line: zb, a: xs[i], b: x, n: [0, -1]});
  });
  zs.slice(1).forEach((z, i) => {
    out.push({k: "l" + i, axis: "z", line: xl, a: zs[i], b: z, n: [-1, 0]});
    out.push({k: "r" + i, axis: "z", line: xr, a: zs[i], b: z, n: [1, 0]});
  });
  return out;
};

export const Building: React.FC<BP> = (p) => {
  const xs = p.xs ?? XS, zs = p.zs ?? ZS;
  const u = p.u ?? Z0, th = p.th ?? Z0, dy = p.dy ?? Z0, piv = p.piv ?? [0, 0];
  const build = p.build ?? 4;
  const cx = p.cx ?? 0.3, cz = p.cz ?? cx, bd = p.bd ?? 0.45, bw = p.bw ?? 0.25, o = p.o ?? 1;
  const off = (lv: number, x: number, z: number): [number, number] => {
    const a = th[lv];
    if (!a) return [u[lv], 0];
    const dx = x - piv[0], dz = z - piv[1];
    return [dx * Math.cos(a) + dz * Math.sin(a) - dx + u[lv], -dx * Math.sin(a) + dz * Math.cos(a) - dz];
  };
  const cp = (s: number) => clamp01((build - (s - 1)) / 0.45);
  const sp = (s: number) => clamp01((build - (s - 1) - 0.45) / 0.35);
  const wp = (s: number) => clamp01((build - (s - 1) - 0.8) / 0.2);

  const segs: CSeg[] = [];
  for (let s = 1; s <= 4; s++) {
    const c = cp(s);
    if (c <= 0) continue;
    xs.forEach((x, ix) =>
      zs.forEach((z, iz) => {
        if (p.skipCol?.(ix, iz, s)) return;
        const y0 = LV[s - 1] + dy[s - 1], y1 = LV[s] + dy[s];
        segs.push({x, z, y0, y1: y0 + (y1 - y0) * c, p0: off(s - 1, x, z), p1: off(s, x, z), w: cx, d: cz, c: p.colC?.(ix, iz, s) ?? K.col, h: typeof p.lin === "function" ? p.lin(s) : p.lin ?? 0.35});
      }),
    );
  }

  const cracks: [V3, V3][] = [];
  const gcr: [V3, V3][] = [];
  const glassP: React.ReactNode[] = [];
  const wallsP: React.ReactNode[] = [];
  const pans = panels(xs, zs);
  for (let s = 1; s <= 4; s++) {
    const w = wp(s);
    if (w <= 0) continue;
    for (const pn of pans) {
      const wo = w * (p.walls?.(s, pn.k) ?? 1) * o;
      if (wo <= 0.01) continue;
      const ca = pn.axis === "x" ? cx : cz;
      const a0 = pn.a + ca / 2, a1 = pn.b - ca / 2, L = a1 - a0, mid = (a0 + a1) / 2;
      const y0 = LV[s - 1] + dy[s - 1], y1 = LV[s] - bd + dy[s];
      const ctr: [number, number] = pn.axis === "x" ? [mid, pn.line] : [pn.line, mid];
      const d0 = off(s - 1, ctr[0], ctr[1]), d1 = off(s, ctr[0], ctr[1]);
      // the wall reaches the beam soffit, so its top moves almost as much as the floor above
      const top: [number, number] = [d0[0] + (d1[0] - d0[0]) * ((y1 - y0) / HS), d0[1] + (d1[1] - d0[1]) * ((y1 - y0) / HS)];
      wallsP.push(<ShearBox key={`w${s}${pn.k}`} c={ctr} y0={y0} y1={y1} L={L} t={0.2} axis={pn.axis} d0={d0} d1={top} col={p.wallC ?? K.wall} o={wo} />);
      const at = (aa: number, bb: number, out = 0.115): V3 => {
        const dd: [number, number] = [d0[0] + (top[0] - d0[0]) * bb, d0[1] + (top[1] - d0[1]) * bb];
        const along = a0 + aa * L;
        return pn.axis === "x" ? [along + dd[0], y0 + bb * (y1 - y0), pn.line + pn.n[1] * out + dd[1]] : [pn.line + pn.n[0] * out + dd[0], y0 + bb * (y1 - y0), along + dd[1]];
      };
      const hasWin = p.windows !== false && L > 2;
      const ww = Math.min(1.6, L * 0.45) / L, wy0 = 0.9 / (y1 - y0), wy1 = Math.min(0.92, 2.15 / (y1 - y0));
      if (hasWin) {
        const gb0 = p.glass ?? 0;
        const wa = 0.5 - ww / 2, wb = 0.5 + ww / 2;
        const g0: [number, number] = [d0[0] + (top[0] - d0[0]) * wy0, d0[1] + (top[1] - d0[1]) * wy0];
        const g1: [number, number] = [d0[0] + (top[0] - d0[0]) * wy1, d0[1] + (top[1] - d0[1]) * wy1];
        const gc: [number, number] = pn.axis === "x" ? [mid, pn.line + pn.n[1] * 0.12] : [pn.line + pn.n[0] * 0.12, mid];
        glassP.push(<ShearBox key={`g${s}${pn.k}`} c={gc} y0={y0 + wy0 * (y1 - y0)} y1={y0 + wy1 * (y1 - y0)} L={ww * L} t={0.03} axis={pn.axis} d0={g0} d1={g1} col={mixc(K.glass, "#070b14", gb0)} o={wo} e={K.glass} ei={0.3 * (1 - gb0)} cast={false} />);
        // hairline plaster cracks start at the window corners
        const pl = p.plaster ?? 0;
        if (pl > 0.01 && (pn.k[0] === "f" || pn.k[0] === "r")) {
          const sd = s * 13 + pn.k.charCodeAt(1);
          const c1 = cutPath(jag(wb, wy1, wb + 0.16, Math.min(0.99, wy1 + 0.18), 4, sd, 0.02).map(([aa, bb]) => at(aa, bb)), pl);
          const c2 = cutPath(jag(wa, wy0, wa - 0.15, Math.max(0.01, wy0 - 0.25), 4, sd + 3, 0.02).map(([aa, bb]) => at(aa, bb)), pl);
          cracks.push(...toSegs(c1), ...toSegs(c2));
        }
        const gb = p.glass ?? 0;
        if (gb > 0.05 && (pn.k[0] === "f" || pn.k[0] === "r")) {
          const cxm = 0.5 + (rnd(s * 5 + pn.k.charCodeAt(1)) - 0.5) * ww * 0.4, cym = (wy0 + wy1) / 2;
          for (let k = 0; k < 5; k++) {
            const ang = (k / 5) * Math.PI * 2 + s;
            const tip: [number, number] = [cxm + Math.cos(ang) * ww * 0.5, cym + Math.sin(ang) * (wy1 - wy0) * 0.5];
            gcr.push(...toSegs(cutPath([at(cxm, cym, 0.15), at(tip[0], tip[1], 0.15)], gb)));
          }
        }
      }
      const wc = p.wCrack ?? 0;
      if (wc > 0.01 && (pn.k[0] === "f" || pn.k[0] === "r")) {
        // not every wall cracks the same: some get one diagonal, some two, some only part-way
        const sd = s * 31 + pn.k.charCodeAt(1) * 3;
        const sev = 0.35 + 0.65 * rnd(sd + 9);
        cracks.push(...toSegs(cutPath(jag(0.02, 0.03, 0.98, 0.97, 9, sd, 0.03).map(([aa, bb]) => at(aa, bb, 0.125)), wc * sev)));
        if (rnd(sd + 4) > 0.45) cracks.push(...toSegs(cutPath(jag(0.98, 0.04, 0.03, 0.96, 9, sd + 50, 0.03).map(([aa, bb]) => at(aa, bb, 0.125)), wc * sev * 0.85)));
      }
    }
  }

  // beam-end cracks and hinge marks on the front frame (z = zs.last)
  const zf = zs[zs.length - 1];
  const bc = p.bCrack ?? 0, hg = p.hinge ?? 0;
  const hingePts: V3[] = [];
  for (let s = 1; s <= 4; s++) {
    if (sp(s) < 0.99) continue;
    const fz = (p.hingeAll ? zs : [zf]);
    xs.slice(1).forEach((xb, i) => {
      const xa = xs[i];
      for (const [xe, dir] of [[xa + cx / 2, 1], [xb - cx / 2, -1]] as [number, number][]) {
        for (const zl of fz) {
          const d = off(s, xe, zl);
          if (hg > 0.01) hingePts.push([xe + dir * 0.32 + d[0], LV[s] - bd / 2 + dy[s], zl + bw / 2 + 0.06 + d[1]]);
          if (bc > 0.01 && zl === zf) {
            for (let k = 0; k < 3; k++) {
              const x = xe + dir * (0.1 + k * 0.17);
              const pts = jag(0, 0, 0.02, 1, 3, s * 7 + i * 3 + k + (dir > 0 ? 0 : 40), 0.012).map(([aa, bb]): V3 => [x + aa + d[0], LV[s] - bd + dy[s] + bb * (bd - 0.15) * (0.75 - k * 0.15), zf + bw / 2 + 0.012 + d[1]]);
              cracks.push(...toSegs(cutPath(pts, bc)));
            }
          }
        }
      }
    });
  }

  const levels: React.ReactNode[] = [];
  for (let s = 1; s <= 4; s++) {
    const sl = sp(s);
    if (sl <= 0.01) continue;
    const so = sl * o * (p.slabO ?? 1);
    const beams: React.ReactNode[] = [];
    zs.forEach((z) =>
      xs.slice(1).forEach((xb, i) => beams.push(<BoxB key={`bx${z}${i}`} a={[xs[i] + cx / 2, -bd, z - bw / 2]} b={[xb - cx / 2, -0.15, z + bw / 2]} c={p.beamC ?? K.beam} o={sl * o} />)),
    );
    xs.forEach((x) =>
      zs.slice(1).forEach((zb, i) => beams.push(<BoxB key={`bz${x}${i}`} a={[x - bw / 2, -bd, zs[i] + cz / 2]} b={[x + bw / 2, -0.15, zb - cz / 2]} c={p.beamC ?? K.beam} o={sl * o} />)),
    );
    levels.push(
      <group key={"lv" + s} position={[piv[0] + u[s], LV[s] + dy[s] + (1 - sl) * 1.6, piv[1]]} rotation={[0, th[s], 0]}>
        <group position={[-piv[0], 0, -piv[1]]}>
          <BoxB a={[xs[0] - cx / 2 - 0.06, -0.15, zs[0] - cz / 2 - 0.06]} b={[xs[xs.length - 1] + cx / 2 + 0.06, 0, zs[zs.length - 1] + cz / 2 + 0.06]} c={K.slab} o={so} />
          {beams}
        </group>
      </group>,
    );
  }

  return (
    <group>
      <Cols segs={segs} o={o} />
      {levels}
      {wallsP}
      {glassP}
      <Segs s={cracks} r={0.024} o={o} />
      <Segs s={gcr} r={0.012} c="#cfe6ff" o={o} ei={0.4} />
      <Drops pts={hingePts} r={0.2} c={p.hingeC ?? K.hinge} o={hg * o} max={200} />
    </group>
  );
};

/* ---------- the plot around it ---------- */

const Tree: React.FC<{p: V3; s?: number}> = ({p, s = 1}) => (
  <group position={p} scale={s}>
    <Rod a={[0, 0, 0]} b={[0, 2.3, 0]} r={0.16} c="#6b5140" ei={0} m={0} />
    <mesh position={[0, 3.3, 0]} castShadow>
      <sphereGeometry args={[1.45, 18, 14]} />
      <Mat c="#2f5c4b" r={0.9} />
    </mesh>
  </group>
);

export const Site: React.FC<{g?: number}> = ({g = 0}) => (
  <group position={[g, 0, 0]}>
    <BoxB a={[-28, -0.4, -18]} b={[28, -0.005, 22]} c="#16233a" cast={false} />
    <BoxB a={[-28, -0.005, 10.6]} b={[28, 0.11, 11.8]} c="#2b3b56" cast={false} />
    <BoxB a={[-28, -0.005, 11.8]} b={[28, 0.02, 18.6]} c="#212b3b" cast={false} />
    {Array.from({length: 14}, (_, i) => <BoxB key={i} a={[-27 + i * 4, 0.02, 15.1]} b={[-25.2 + i * 4, 0.03, 15.3]} c="#7d889b" cast={false} />)}
    <Tree p={[-14.5, 0, 7.2]} />
    <Tree p={[15.5, 0, 7.6]} s={0.9} />
    <Tree p={[-16.5, 0, -8]} s={1.1} />
    <Tree p={[17, 0, -9]} />
  </group>
);

// Small person, from u4's Person but shorter in code: body + head.
export const Folk: React.FC<{p: V3; o?: number; c?: string}> = ({p, o = 1, c = C.accent}) =>
  o <= 0.01 ? null : (
    <group position={p}>
      <Rod a={[0, 0.05, 0]} b={[0, 1.35, 0]} r={0.18} c={c} ei={0.2} o={o} />
      <mesh position={[0, 1.6, 0]} castShadow>
        <sphereGeometry args={[0.16, 16, 12]} />
        <Mat c={c} e={c} ei={0.2} o={o} />
      </mesh>
    </group>
  );

// People walking between two points; t is 0..1 along the walk.
export const Walkers: React.FC<{n: number; from: V3; to: V3; t: number; o?: number; seed?: number}> = ({n, from, to, t, o = 1, seed = 1}) => (
  <>
    {Array.from({length: n}, (_, i) => {
      const lag = i * 0.12, tt = clamp01((t - lag) / (1 - lag * 0.5));
      if (tt <= 0 || tt >= 1) return null;
      const side = (rnd(seed + i) - 0.5) * 2.4;
      const p: V3 = [from[0] + (to[0] - from[0]) * tt + side * 0.3, 0, from[2] + (to[2] - from[2]) * tt + side];
      const cols = [C.accent, C.blue, C.good, C.purple, "#ff9f43"];
      return <Folk key={i} p={p} o={o * clamp01(tt * 8) * clamp01((1 - tt) * 8)} c={cols[i % cols.length]} />;
    })}
  </>
);

/* ---------- overlays shared by all Unit 5 scenes ---------- */

type Entry = {sc: string; i: number; fr: number; yr: string; k: "build" | "note" | "break" | "fix"; txt: string; amt?: string; v?: number};
export const DIARY: Entry[] = [
  {sc: "intro", i: 2, fr: 0.45, yr: "Year 0", k: "build", txt: "Built for gravity loads only", amt: "₹1.2 crore"},
  {sc: "philosophy", i: 0, fr: 0.25, yr: "Year 2", k: "note", txt: "Small tremor"},
  {sc: "philosophy", i: 1, fr: 0.35, yr: "Year 2", k: "break", txt: "Plaster cracks", amt: "₹40,000", v: 40000},
  {sc: "philosophy", i: 2, fr: 0.15, yr: "Year 9", k: "note", txt: "Moderate earthquake"},
  {sc: "philosophy", i: 4, fr: 0.55, yr: "Year 9", k: "break", txt: "Beam and wall cracks", amt: "₹6 lakh", v: 600000},
  {sc: "philosophy", i: 7, fr: 0.5, yr: "Year 9", k: "note", txt: "'Unbreakable' plan dropped"},
  {sc: "stiff", i: 0, fr: 0.7, yr: "Year 10", k: "fix", txt: "Columns jacketed for Vb"},
  {sc: "stiff", i: 2, fr: 0.1, yr: "Year 15", k: "note", txt: "Moderate earthquake"},
  {sc: "stiff", i: 3, fr: 0.6, yr: "Year 15", k: "break", txt: "Walls, glass, lift", amt: "₹8 lakh", v: 800000},
  {sc: "stiff", i: 6, fr: 0.6, yr: "Year 16", k: "fix", txt: "Stiffened: drift ≤ 12 mm"},
  {sc: "stiff", i: 7, fr: 0.15, yr: "Year 22", k: "note", txt: "Moderate earthquake: no damage"},
  {sc: "capacity", i: 0, fr: 0.15, yr: "Year 30", k: "note", txt: "Severe earthquake"},
  {sc: "capacity", i: 3, fr: 0.55, yr: "Year 30", k: "break", txt: "Column failed: condemned", amt: "₹1.2 crore", v: 12000000},
  {sc: "capacity", i: 6, fr: 0.5, yr: "Year 31", k: "fix", txt: "Rebuilt with capacity design"},
  {sc: "ductile", i: 2, fr: 0.12, yr: "Year 38", k: "note", txt: "Moderate earthquake"},
  {sc: "ductile", i: 2, fr: 0.85, yr: "Year 38", k: "break", txt: "90° hooks opened", amt: "₹3 lakh", v: 300000},
  {sc: "ductile", i: 3, fr: 0.3, yr: "Year 38", k: "fix", txt: "135° hooks, close hoops"},
  {sc: "ductile", i: 10, fr: 0.2, yr: "Year 44", k: "note", txt: "Moderate earthquake: paint only"},
  {sc: "vertical", i: 0, fr: 0.3, yr: "Year 50", k: "note", txt: "Ground floor → parking"},
  {sc: "vertical", i: 3, fr: 0.05, yr: "Year 51", k: "break", txt: "Soft storey damage", amt: "₹15 lakh", v: 1500000},
  {sc: "vertical", i: 4, fr: 0.3, yr: "Year 51", k: "fix", txt: "RC walls in the parking"},
  {sc: "vertical", i: 5, fr: 0.55, yr: "Year 53", k: "break", txt: "Heavy roof: top storey cracks"},
  {sc: "vertical", i: 6, fr: 0.4, yr: "Year 53", k: "fix", txt: "Tank on its own tower"},
  {sc: "plan", i: 0, fr: 0.35, yr: "Year 56", k: "note", txt: "New wing: L-shape"},
  {sc: "plan", i: 2, fr: 0.08, yr: "Year 57", k: "break", txt: "Re-entrant corner cracks", amt: "₹5 lakh", v: 500000},
  {sc: "plan", i: 3, fr: 0.45, yr: "Year 57", k: "fix", txt: "Separation gap"},
  {sc: "plan", i: 5, fr: 0.6, yr: "Year 62", k: "break", txt: "Twist: corner columns crack"},
  {sc: "plan", i: 6, fr: 0.75, yr: "Year 62", k: "fix", txt: "Walls spread symmetrically"},
];

const rupees = (v: number) => (v >= 1e7 ? `₹${(v / 1e7).toFixed(2)} crore` : v >= 1e5 ? `₹${(v / 1e5).toFixed(1)} lakh` : `₹${v.toLocaleString("en-IN")}`);

// The site diary: what happened on this plot, with what each break cost. Shows the latest rows.
export const Diary: React.FC<{sc: string; o?: number; x?: number; y?: number; w?: number; rows?: number}> = ({sc, o = 1, x = 1478, y = 200, w = 386, rows = 6}) => {
  const {f, at, p} = useS();
  if (o <= 0.01) return null;
  const si = SC.indexOf(sc);
  const items = DIARY.map((e) => {
    const ei = SC.indexOf(e.sc);
    const t = ei < si ? -999 : ei === si ? at(e.i, e.fr) : 1e9;
    return {...e, t};
  }).filter((e) => f >= e.t - 2);
  if (items.length === 0) return null;
  const shown = items.slice(-rows);
  const rowH = 66, h = 66 + rows * rowH + 56;
  const total = items.reduce((a, e) => a + (e.v ?? 0) * (e.t < 0 ? 1 : p(e.t, 20)), 0);
  const col = {build: C.blue, note: C.dim, break: C.load, fix: C.good};
  const icon = {build: "●", note: "~", break: "✗", fix: "✓"};
  // slide rows up when a new one arrives
  const last = items[items.length - 1];
  const slide = items.length > rows ? 1 - p(last.t, 18) : 0;
  return (
    <g opacity={o}>
      <rect x={x} y={y} width={w} height={h} rx={18} fill={C.panel} fillOpacity={0.9} stroke={C.line} strokeWidth={2} />
      <Tx x={x + 24} y={y + 34} s={18} f="mono" c={C.dim}>SITE DIARY</Tx>
      <clipPath id="dclip">
        <rect x={x} y={y + 56} width={w} height={rows * rowH + 6} />
      </clipPath>
      <g clipPath="url(#dclip)">
        {(items.length > rows ? items.slice(-rows - 1) : shown).map((e, i) => {
          const a = e.t < 0 ? 1 : p(e.t, 14);
          const cy = y + 62 + (i - (items.length > rows ? 1 : 0) + slide) * rowH + rowH / 2;
          const c = col[e.k];
          const latest = e === last;
          return (
            <g key={e.yr + e.txt} opacity={a * (latest ? 1 : 0.7)} transform={`translate(${(1 - a) * 30} 0)`}>
              <circle cx={x + 40} cy={cy} r={17} fill={e.k === "build" ? c : C.panel} stroke={c} strokeWidth={2.5} />
              <Tx x={x + 40} y={cy + 1} s={e.k === "note" ? 20 : 17} f="mono" w={700} a="middle" c={e.k === "build" ? C.bg : c}>{icon[e.k]}</Tx>
              <Tx x={x + 70} y={cy - 13} s={15} f="mono" c={C.faint}>{e.yr.toUpperCase()}</Tx>
              <Tx x={x + 70} y={cy + 13} s={20} w={latest ? 600 : 500} c={latest ? C.ink : C.dim}>{e.txt}</Tx>
              {e.amt ? <Tx x={x + w - 20} y={cy - 13} s={16} f="mono" w={600} a="end" c={e.k === "break" ? C.load : C.blue}>{e.amt}</Tx> : null}
            </g>
          );
        })}
      </g>
      <line x1={x + 20} y1={y + h - 52} x2={x + w - 20} y2={y + h - 52} stroke={C.line} strokeWidth={2} />
      <Tx x={x + 24} y={y + h - 26} s={17} f="mono" c={C.dim}>REPAIR BILLS</Tx>
      <Tx x={x + w - 22} y={y + h - 26} s={21} f="mono" w={600} a="end" c={total > 0 ? C.load : C.dim}>{total > 0 ? rupees(total) : "₹0"}</Tx>
    </g>
  );
};

const VIRT: {n: string; sc: string; i: number; fr: number}[] = [
  {n: "STRENGTH", sc: "stiff", i: 1, fr: 0.1},
  {n: "STIFFNESS", sc: "stiff", i: 8, fr: 0.1},
  {n: "DUCTILITY", sc: "capacity", i: 5, fr: 0.75},
  {n: "CONFIGURATION", sc: "plan", i: 8, fr: 0.2},
];
// The four virtues, earned one at a time and kept on screen afterwards.
export const Virtues: React.FC<{sc: string; o?: number; x?: number; y?: number; hl?: number}> = ({sc, o = 1, x = 98, y = 196, hl = -1}) => {
  const {f, at, p} = useS();
  if (o <= 0.01) return null;
  const si = SC.indexOf(sc);
  let xx = x;
  return (
    <g opacity={o}>
      {VIRT.map((v, i) => {
        const vi = SC.indexOf(v.sc);
        const t = vi < si ? -999 : vi === si ? at(v.i, v.fr) : 1e9;
        const a = t < 0 ? 1 : p(t, 18);
        const w = v.n.length * 15 * 0.62 + 52;
        const x0 = xx;
        xx += w + 12;
        const on = a > 0.01;
        const glow = i === hl ? 1 : 0;
        return (
          <g key={v.n}>
            <rect x={x0} y={y - 17} width={w} height={34} rx={17} fill={on ? C.good : C.panel} fillOpacity={on ? 0.16 + 0.5 * glow : 0.7} stroke={on ? C.good : C.line} strokeWidth={2} strokeDasharray={on ? undefined : "5 5"} />
            <Tx x={x0 + 18} y={y + 1} s={15} f="mono" w={700} c={on ? C.good : C.faint}>{on ? "✓" : String(i + 1)}</Tx>
            <Tx x={x0 + 36} y={y + 1} s={15} f="mono" w={600} c={on ? C.ink : C.faint}>{v.n}</Tx>
            {t > 0 && f >= t && f < t + 40 ? <rect x={x0 - 6 * (1 - p(t, 30))} y={y - 23} width={w + 12 * (1 - p(t, 30))} height={46} rx={23} fill="none" stroke={C.good} strokeOpacity={1 - p(t, 30)} strokeWidth={3} /> : null}
          </g>
        );
      })}
    </g>
  );
};

// A notebook of working: lines are typed out, wrong tries get struck through.
export type NL = {t: number; s: string; c?: string; sz?: number; strike?: number; mono?: boolean; dy?: number; w?: number};
export const Note: React.FC<{x: number; y: number; w: number; h: number; title: string; lines: NL[]; o?: number; gap?: number}> = ({x, y, w, h, title, lines, o = 1, gap = 56}) => {
  const {f, p} = useS();
  if (o <= 0.01) return null;
  let yy = y + 82;
  return (
    <Card x={x} y={y} w={w} h={h} o={o}>
      <Tx x={x + 26} y={y + 36} s={18} f="mono" c={C.dim}>{title}</Tx>
      {lines.map((l, i) => {
        const cy = yy + (l.dy ?? 0);
        yy = cy + gap;
        if (f < l.t) return null;
        const n = Math.ceil(l.s.length * clamp01((f - l.t) / Math.max(8, l.s.length * 0.7)));
        const st = l.strike !== undefined ? p(l.strike, 14) : 0;
        const sz = l.sz ?? 26;
        const tw = l.s.length * sz * (l.mono === false ? 0.52 : 0.6);
        return (
          <g key={i} opacity={1 - 0.45 * st}>
            <text x={x + 28} y={cy} fontSize={sz} fill={st > 0.5 ? C.dim : l.c ?? C.ink} fontWeight={l.w ?? 600} fontFamily={l.mono === false ? '"Inter", sans-serif' : '"JetBrains Mono", monospace'} dominantBaseline="central" style={{whiteSpace: "pre"}}>{l.s.slice(0, n)}</text>
            {st > 0 ? <line x1={x + 22} y1={cy + 2} x2={x + 22 + (tw + 12) * st} y2={cy - 2} stroke={C.load} strokeWidth={4} strokeLinecap="round" /> : null}
          </g>
        );
      })}
    </Card>
  );
};

// Pinned label with a cost, used when something breaks.
export const Bill: React.FC<{x: number; y: number; t: string; amt: string; o?: number}> = ({x, y, t, amt, o = 1}) => {
  if (o <= 0.01) return null;
  const w = Math.max(t.length * 14, amt.length * 18) + 60;
  return (
    <g opacity={o}>
      <rect x={x - w / 2} y={y - 44} width={w} height={88} rx={16} fill={C.bg} fillOpacity={0.9} stroke={C.load} strokeWidth={3} />
      <Tx x={x} y={y - 15} s={22} w={600} a="middle" c={C.ink}>{t}</Tx>
      <Tx x={x} y={y + 18} s={28} f="mono" w={700} a="middle" c={C.load}>{amt}</Tx>
    </g>
  );
};

export {Chip};
