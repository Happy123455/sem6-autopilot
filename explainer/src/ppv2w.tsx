// PPV Unit 2 world: the same house and plot as Unit 1, now with its concrete (footing, porch
// frame, roof slab, staircase, lintels), its steel, and the access road and canal beside the plot.
import React, {useEffect, useMemo} from "react";
import * as THREE from "three";
import {C, clamp01, lerp} from "./kit";
import {BoxB, Box, Rod, Mat, Rev, V3} from "./k3";
import {Entry, HX, HZ, T, PH, HC, Tree} from "./ppvw";

export const H2 = 3.6; // wall height above the plinth (the family's high ceilings, from Unit 1)
export const YS = PH + H2; // underside of the roof slab
export const ST = 0.15; // slab thickness
export const CS = 0.3; // column size
export const BD = 0.3; // beam depth below the slab

/* ---------- small geometry helpers ---------- */

// A polygon profile extruded in a straight line. axis "x": profile in (z, y), extruded along x from u0 to u1.
// axis "z": profile in (x, y), extruded along z from u0 to u1.
export const Prism: React.FC<{pts: [number, number][]; axis: "x" | "z"; u0: number; u1: number; c?: string; o?: number; e?: string; ei?: number; cast?: boolean}> = ({pts, axis, u0, u1, c = "#a9b6c9", o = 1, e, ei = 0, cast = true}) => {
  const key = pts.map((p) => p[0].toFixed(3) + "," + p[1].toFixed(3)).join(";") + axis + (u1 - u0).toFixed(3);
  const geo = useMemo(() => {
    const sh = new THREE.Shape(pts.map(([u, y]) => new THREE.Vector2(axis === "x" ? -u : u, y)));
    return new THREE.ExtrudeGeometry(sh, {depth: Math.max(0.001, u1 - u0), bevelEnabled: false});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => () => geo.dispose(), [geo]);
  if (o <= 0.002) return null;
  return (
    <mesh geometry={geo} position={axis === "x" ? [u0, 0, 0] : [0, 0, u0]} rotation={axis === "x" ? [0, Math.PI / 2, 0] : [0, 0, 0]} castShadow={cast && o > 0.6} receiveShadow>
      <Mat c={c} o={o} e={e} ei={ei} ds />
    </mesh>
  );
};

// Square frustum (the sloped top of a footing): bottom side b, top side t, from y0 to y1.
export const Frustum: React.FC<{p: [number, number]; b: number; t: number; y0: number; y1: number; c?: string; o?: number; e?: string; ei?: number}> = ({p, b, t, y0, y1, c = "#a9b6c9", o = 1, e, ei = 0}) =>
  o <= 0.002 ? null : (
    <mesh position={[p[0], (y0 + y1) / 2, p[1]]} rotation={[0, Math.PI / 4, 0]} castShadow={o > 0.6} receiveShadow>
      <cylinderGeometry args={[(t / 2) * Math.SQRT2, (b / 2) * Math.SQRT2, y1 - y0, 4, 1]} />
      <Mat c={c} o={o} e={e} ei={ei} flat />
    </mesh>
  );

// A solid from 8 corners: bottom 4 then top 4, both in the same order round the outline.
export const Hexa: React.FC<{v: V3[]; c?: string; o?: number; e?: string; ei?: number}> = ({v, c = "#a9b6c9", o = 1, e, ei = 0}) => {
  const key = v.map((p) => p.map((q) => q.toFixed(3)).join(",")).join(";");
  const geo = useMemo(() => {
    const F = [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]];
    const pos: number[] = [];
    F.forEach(([a, b, c2, d]) => [a, b, c2, a, c2, d].forEach((i) => pos.push(...v[i])));
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return g;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => () => geo.dispose(), [geo]);
  if (o <= 0.002) return null;
  return (
    <mesh geometry={geo} castShadow={o > 0.6} receiveShadow>
      <Mat c={c} o={o} e={e} ei={ei} ds flat />
    </mesh>
  );
};

/* ---------- the porch frame ---------- */

export const PCOL: [number, number][] = [[-4.0, 4.8], [0.2, 4.8]];
export const PSLAB = {x0: -4.3, x1: 0.5, z0: HZ + 0.3, z1: 5.1};
export const CONC = "#a9b6c9";

// The house roof slab (cast with the porch).
export const Roof: React.FC<{o?: number; c?: string; lift?: number}> = ({o = 1, c = HC.slab, lift = 0}) => (
  <BoxB a={[-HX - 0.3, YS + lift, -HZ - 0.3]} b={[HX + 0.3, YS + ST + lift, HZ + 0.3]} c={c} o={o} />
);

// Porch: two columns, a beam between them, a slab on top. "own" = 0 draws every member in full
// (the first try: overlaps at the joints), 1 = each piece counted once. ex lifts the members apart.
export const Porch: React.FC<{col?: number; beam?: number; slab?: number; own?: number; ex?: number; tint?: number; o?: number}> = ({col = 1, beam = 1, slab = 1, own = 1, ex = 0, tint = 0, o = 1}) => {
  const cc = (c: string) => (tint > 0.01 ? lerpc(CONC, c, tint) : CONC);
  const top = YS + ST * (1 - own); // column top: slab top (full) or slab underside (owned)
  const bTop = YS + ST * (1 - own);
  const bx0 = PCOL[0][0] + (CS / 2) * own, bx1 = PCOL[1][0] - (CS / 2) * own; // centre to centre, or face to face
  const z = PCOL[0][1];
  return (
    <group>
      {col > 0.01
        ? PCOL.map(([x, zz]) => <BoxB key={x} a={[x - CS / 2, 0, zz - CS / 2]} b={[x + CS / 2, top * col, zz + CS / 2]} c={cc(C.blue)} o={o * (tint > 0.01 && own < 0.5 ? 0.75 : 1)} />)
        : null}
      {beam > 0.01 ? <BoxB a={[bx0, YS - BD + ex * 0.45, z - CS / 2]} b={[bx1, bTop + ex * 0.45, z + CS / 2]} c={cc(C.accent)} o={o * beam * (tint > 0.01 && own < 0.5 ? 0.75 : 1)} /> : null}
      {slab > 0.01 ? <BoxB a={[PSLAB.x0, YS + ex * 1.0, PSLAB.z0]} b={[PSLAB.x1, YS + ST + ex * 1.0, PSLAB.z1]} c={cc(C.good)} o={o * slab * (tint > 0.01 && own < 0.5 ? 0.75 : 1)} /> : null}
    </group>
  );
};
const lerpc = (a: string, b: string, t: number) => "#" + new THREE.Color(a).lerp(new THREE.Color(b), clamp01(t)).getHexString();

/* ---------- the footing under the right porch column ---------- */

export const PIT = {x: PCOL[1][0], z: PCOL[1][1], s: 1.8, d: 1.5};
export const FTG = {pcc: 1.6, pccT: 0.1, b: 1.4, bT: 0.3, top: 0.45, sT: 0.3};

// Cut-away view: the pit is drawn cut through its centre (z = PIT.z); the soil in front is removed.
export const CUTAWAY = {x0: PIT.x - 2.4, x1: PIT.x + 2.4, z1: PIT.z + 2.4};
export const FOUND_HOLES = [[PIT.x - PIT.s / 2, PIT.x + PIT.s / 2, PIT.z - PIT.s / 2, PIT.z], [CUTAWAY.x0, CUTAWAY.x1, PIT.z, CUTAWAY.z1]];
export const Cutaway: React.FC<{o?: number}> = ({o = 1}) => {
  const {x, z, s, d} = PIT;
  const h = s / 2, yb = -1.6, sc = "#6b4c33";
  return (
    <group>
      <BoxB a={[CUTAWAY.x0, yb, z]} b={[x - h, 0, z + 0.02]} c={sc} o={o} cast={false} />
      <BoxB a={[x + h, yb, z]} b={[CUTAWAY.x1, 0, z + 0.02]} c={sc} o={o} cast={false} />
      <BoxB a={[x - h, yb, z]} b={[x + h, -d, z + 0.02]} c={sc} o={o} cast={false} />
      <BoxB a={[CUTAWAY.x0 - 0.02, yb, z]} b={[CUTAWAY.x0, 0, CUTAWAY.z1]} c={sc} o={o} cast={false} />
      <BoxB a={[CUTAWAY.x1, yb, z]} b={[CUTAWAY.x1 + 0.02, 0, CUTAWAY.z1]} c={sc} o={o} cast={false} />
      <BoxB a={[CUTAWAY.x0, yb - 0.02, z]} b={[CUTAWAY.x1, yb, CUTAWAY.z1]} c="#0b1322" o={o} cast={false} />
    </group>
  );
};

// Half solids (back half of the pit, up to the cut at z). k: dig (0…1), bed, block, slope, col, fill.
export const Footing: React.FC<{dig?: number; bed?: number; block?: number; slope?: number; col?: number; fill?: number; fillC?: string; fillO?: number; solidC?: string; solidE?: number; pitGhost?: number}> = ({dig = 1, bed = 0, block = 0, slope = 0, col = 0, fill = 0, fillC = C.soil, fillO = 0.55, solidC = CONC, solidE = 0, pitGhost = 0}) => {
  const {x, z, s, d} = PIT;
  const y0 = -d;
  const yb = y0 + FTG.pccT, yk = yb + FTG.bT;
  const dd = d * dig;
  const h = s / 2;
  const e = solidC === CONC ? undefined : solidC;
  const half = (w: number, a: number, b: number, c = solidC) => <BoxB a={[x - w / 2, a, z - w / 2]} b={[x + w / 2, b, z]} c={c} e={e} ei={solidE} />;
  const st = yk + FTG.sT * slope;
  const tw = lerp(FTG.b, FTG.top, slope);
  return (
    <group>
      {dig > 0.01 ? (
        <>
          <BoxB a={[x - h, -dd, z - h]} b={[x + h, -dd + 0.02, z]} c={C.soil} cast={false} />
          {[[-h, -h + 0.03, -h, 0], [h - 0.03, h, -h, 0], [-h, h, -h, -h + 0.03]].map(([a0, a1, b0, b1], i) => (
            <BoxB key={i} a={[x + a0, -Math.max(dd, 0.02), z + b0]} b={[x + a1, 0, z + b1]} c="#5b4330" cast={false} />
          ))}
        </>
      ) : null}
      {bed > 0.01 ? half(FTG.pcc, y0, y0 + FTG.pccT * bed, "#7d8798") : null}
      {block > 0.01 ? half(FTG.b, yb, yb + FTG.bT * block) : null}
      {slope > 0.01 ? (
        <Hexa
          v={[[x - FTG.b / 2, yk, z - FTG.b / 2], [x + FTG.b / 2, yk, z - FTG.b / 2], [x + FTG.b / 2, yk, z], [x - FTG.b / 2, yk, z], [x - tw / 2, st, z - tw / 2], [x + tw / 2, st, z - tw / 2], [x + tw / 2, st, z], [x - tw / 2, st, z]]}
          c={solidC} e={e} ei={solidE}
        />
      ) : null}
      {col > 0.01 ? half(CS, yk + FTG.sT, yk + FTG.sT + (0 - yk - FTG.sT) * col) : null}
      {fill > 0.01 ? <BoxB a={[x - h + 0.03, y0, z - h + 0.03]} b={[x + h - 0.03, y0 + d * fill - 0.01, z - 0.01]} c={fillC} o={fillO} cast={false} /> : null}
      {pitGhost > 0.01 ? <BoxB a={[x - h, y0, z - h]} b={[x + h, 0, z]} c={C.load} o={0.3 * pitGhost} edge={C.load} cast={false} /> : null}
    </group>
  );
};

/* ---------- staircase to the roof (outside the right wall) ---------- */

export const STR = {n: 12, r: (YS + ST) / 2 / 12, g: 0.25, xa: [HX + 0.3, HX + 1.35] as [number, number], xb: [HX + 1.4, HX + 2.45] as [number, number], z0: 2.0};
// Flight 1 rises toward −z from z0; the mid landing; flight 2 rises toward +z back to z0; top landing meets the roof.
const halfH = (YS + ST) / 2;
const L = STR.n * STR.g; // 3.0 m of going per flight
export const STAIR = {
  zTurn: STR.z0 - L, // −1.0
  land1: {x: [HX + 0.3, HX + 2.45], z: [STR.z0 - L - 1.2, STR.z0 - L], y: halfH},
  land2: {x: [HX + 0.3, HX + 2.45], z: [STR.z0, STR.z0 + 1.2], y: YS + ST},
};
const stepTris = (zStart: number, dir: number, y0: number): [number, number][][] =>
  Array.from({length: STR.n}, (_, k) => {
    const za = zStart + dir * STR.g * k, zb = za + dir * STR.g;
    const ya = y0 + STR.r * k, yb = ya + STR.r;
    return [[za, ya], [zb, yb], [za, yb]];
  });
const waist = (zStart: number, dir: number, y0: number, t = 0.17): [number, number][] => {
  const zEnd = zStart + dir * L, yEnd = y0 + halfH;
  return [[zStart, y0], [zEnd, yEnd], [zEnd, yEnd - t], [zStart, y0 - t]];
};

// parts: waist / steps / landings / posts (0…1 opacity each); ex spreads them apart; hl tints.
export const Stair: React.FC<{waistO?: number; stepO?: number; landO?: number; posts?: number; ex?: number; hlW?: number; hlS?: number; hlL?: number; slopeLine?: number}> = ({waistO = 1, stepO = 1, landO = 1, posts = 1, ex = 0, hlW = 0, hlS = 0, hlL = 0, slopeLine = 0}) => {
  const z0 = STR.z0;
  const f1W = waist(z0, -1, 0).map(([z, y]) => [z, Math.max(y, 0)] as [number, number]);
  const f2W = waist(STAIR.zTurn, 1, halfH);
  const cW = lerpc(CONC, C.blue, hlW), cS = lerpc(CONC, C.accent, hlS), cL = lerpc(CONC, C.good, hlL);
  const sx = ex * 0.9; // steps lift by this much
  return (
    <group>
      <Prism pts={f1W} axis="x" u0={STR.xa[0]} u1={STR.xa[1]} c={cW} o={waistO} e={hlW > 0.01 ? C.blue : undefined} ei={0.25 * hlW} />
      <Prism pts={f2W} axis="x" u0={STR.xb[0]} u1={STR.xb[1]} c={cW} o={waistO} e={hlW > 0.01 ? C.blue : undefined} ei={0.25 * hlW} />
      <group position={[0, sx, 0]}>
        {stepTris(z0, -1, 0).map((tr, k) => <Prism key={"a" + k} pts={tr} axis="x" u0={STR.xa[0]} u1={STR.xa[1]} c={cS} o={stepO} e={hlS > 0.01 ? C.accent : CONC} ei={0.25 * hlS + 0.18 * ex} />)}
        {stepTris(STAIR.zTurn, 1, halfH).map((tr, k) => <Prism key={"b" + k} pts={tr} axis="x" u0={STR.xb[0]} u1={STR.xb[1]} c={cS} o={stepO} e={hlS > 0.01 ? C.accent : CONC} ei={0.25 * hlS + 0.18 * ex} />)}
      </group>
      {[STAIR.land1, STAIR.land2].map((l, i) => (
        <BoxB key={i} a={[l.x[0], l.y - ST - ex * 0.5, l.z[0]]} b={[l.x[1], l.y - ex * 0.5, l.z[1]]} c={cL} o={landO} e={hlL > 0.01 ? C.good : undefined} ei={0.25 * hlL} />
      ))}
      {posts > 0.01 ? (
        <>
          <BoxB a={[HX + 2.15, 0, STAIR.land1.z[0]]} b={[HX + 2.45, halfH - ST, STAIR.land1.z[0] + 0.3]} c={CONC} o={posts} />
          <BoxB a={[HX + 2.15, 0, STAIR.land2.z[1] - 0.3]} b={[HX + 2.45, YS, STAIR.land2.z[1]]} c={CONC} o={posts} />
        </>
      ) : null}
      {slopeLine > 0.01 ? (
        <>
          <Rod a={[STR.xa[1] + 0.02, 0.02, z0]} b={[STR.xa[1] + 0.02, halfH + 0.02, STAIR.zTurn]} r={0.035} c={C.blue} o={slopeLine} />
          <Rod a={[STR.xa[1] + 0.02, 0.02, z0]} b={[STR.xa[1] + 0.02, 0.02, STAIR.zTurn]} r={0.03} c={C.dim} o={slopeLine * 0.8} />
        </>
      ) : null}
    </group>
  );
};

/* ---------- lintels ---------- */

// Front wide door: x −3.6…−1.6, top 2.1 above the plinth. bear = 0 (as long as the opening) … 1 (0.15 m seat each side).
export const DOOR = {a0: -3.6, a1: -1.6, top: PH + 2.1};
export const Lintel: React.FC<{bear?: number; sag?: number; c?: string; o?: number; a0?: number; a1?: number; top?: number; zc?: number}> = ({bear = 1, sag = 0, c = CONC, o = 1, a0 = DOOR.a0, a1 = DOOR.a1, top = DOOR.top, zc = HZ}) => {
  const b = 0.15 * bear;
  return <BoxB a={[a0 - b, top - sag, zc - T / 2 - 0.02]} b={[a1 + b, top + 0.15 - sag, zc + T / 2 + 0.02]} c={c} o={o} />;
};
// Lintels over every opening of the front and back walls (the finished house).
export const ALL_LINTELS: {a0: number; a1: number; top: number; zc: number}[] = [
  {a0: -3.6, a1: -1.6, top: PH + 2.1, zc: HZ},
  {a0: 1.9, a1: 3.1, top: PH + 2.1, zc: HZ},
  {a0: -3.1, a1: -1.9, top: PH + 2.1, zc: -HZ},
  {a0: 1.9, a1: 3.1, top: PH + 2.1, zc: -HZ},
];

/* ---------- access road, hill and canal (right of and behind the plot) ---------- */

export const RD = {x0: 9.5, x1: 13.5, zs: 8.6, ze: -40, FL: 0.3};
export const CANAL = {z0: -27, z1: -25, zc: -26, bankW: 2.3, bankTop: 1.1, bankH: 0.6};
export const BAL = ((CANAL.bankW + CANAL.bankTop) / 2) * CANAL.bankH; // area of both banks = 2 m × depth → this depth
export const CUL = {x0: 9.0, x1: 14.0};

// The low hill the road has to cross.
export const hill = (z: number) => 1.8 * Math.exp(-(((z + 11) / 4.6) ** 2));
const fall = (x: number) => {
  const sm = (a: number, b: number, v: number) => {
    const t = clamp01((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  return sm(8.2, 9.2, x) * (1 - sm(14.6, 20, x));
};
export const groundAt = (x: number, z: number) => hill(z) * fall(x);

// Hill surface; cut = 0…1 lowers it inside the road corridor (with 1:1 side slopes) to the formation level.
export const Hill: React.FC<{cut?: number; c?: string; o?: number}> = ({cut = 0, c = "#3a4d66", o = 1}) => {
  const q = Math.round(cut * 40) / 40;
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(13, 22, 104, 132);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) + 14.5, z = pos.getZ(i) - 11;
      const h0 = groundAt(x, z);
      const out = Math.max(0, RD.x0 - x, x - RD.x1);
      const hc = Math.min(h0, RD.FL - 0.03 + out);
      pos.setXYZ(i, x, lerp(h0, hc, q) + 0.012, z);
    }
    g.computeVertexNormals();
    return g;
  }, [q]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <mesh geometry={geo} receiveShadow castShadow={o > 0.9}>
      <meshStandardMaterial key={o < 0.999 ? "t" : "o"} color={c} roughness={1} metalness={0} transparent={o < 0.999} opacity={o} depthWrite={o >= 0.999} side={THREE.DoubleSide} />
    </mesh>
  );
};

// Road body: the embankment (fill) along the corridor, with 1:1 side slopes. Split at the culvert.
const EMB: [number, number][] = [[RD.x0 - RD.FL, 0], [RD.x1 + RD.FL, 0], [RD.x1, RD.FL], [RD.x0, RD.FL]];
export const Embank: React.FC<{o?: number; k?: number; c?: string}> = ({o = 1, k = 1, c = C.soil}) => {
  if (o <= 0.01 || k <= 0.01) return null;
  const zEnd = lerp(RD.zs, RD.ze, k);
  const parts: [number, number][] = [[Math.max(zEnd, CANAL.z1 + 0.3), RD.zs]];
  if (zEnd < CANAL.z0 - 0.3) parts.push([zEnd, CANAL.z0 - 0.3]);
  return (
    <>
      {parts.map(([a, b]) => (b - a > 0.05 ? <Prism key={a} pts={EMB} axis="z" u0={a} u1={b} c={c} o={o} /> : null))}
    </>
  );
};

// Road pavement layers on top of the formation: soil, two stone layers, asphalt.
export const LAYERS = [
  {k: "rolled soil", t: 0.0, c: C.soil},
  {k: "stone (sub-base)", t: 0.15, c: "#8c8f96"},
  {k: "stone (base)", t: 0.12, c: "#b4b7bd"},
  {k: "asphalt", t: 0.05, c: "#22252b"},
];
export const Pavement: React.FC<{k?: number[]; ex?: number; win?: [number, number]; winO?: number; o?: number}> = ({k = [1, 1, 1], ex = 0, win, winO = 1, o = 1}) => {
  // k: build progress (0…1 along the road) of sub-base, base and asphalt. win: z-range lifted by ex.
  let y = RD.FL;
  const out: React.ReactNode[] = [];
  LAYERS.slice(1).forEach((L, i) => {
    const y0 = y, y1 = y + L.t;
    y = y1;
    const kk = k[i] ?? 0;
    if (kk <= 0.01) return;
    const zEnd = lerp(RD.zs, RD.ze, kk);
    const segs: [number, number][] = win ? [[win[1], RD.zs], [win[0], win[1]], [zEnd, win[0]]] : [[zEnd, RD.zs]];
    segs.forEach(([a, b], j) => {
      const lo = Math.max(a, zEnd);
      if (b - lo < 0.02) return;
      const lift = win && j === 1 ? ex * (i + 1) * 0.55 : 0;
      out.push(<BoxB key={i + "_" + j} a={[RD.x0, y0 + lift, lo]} b={[RD.x1, y1 + lift, b]} c={L.c} o={o * (win && j === 1 ? winO : 1)} />);
    });
  });
  return <>{out}</>;
};

// The canal: a trench (depth d) with earth banks on both sides. built = 0…1 of each bank's length,
// spare = earth left over (a heap), water = 0…1.
export const CANAL_HOLE = [-70, 70, CANAL.z0, CANAL.z1];
const BANK_PROF = (zIn: number, side: number): [number, number][] => {
  const a = zIn, b = zIn + side * CANAL.bankW;
  const inset = (CANAL.bankW - CANAL.bankTop) / 2;
  return [[a, 0], [b, 0], [b - side * inset, CANAL.bankH], [a + side * inset, CANAL.bankH]];
};
export const Canal: React.FC<{d: number; built?: number; ghost?: number; water?: number; o?: number; x0?: number; x1?: number}> = ({d, built = 1, ghost = 0, water = 0, o = 1, x0 = -40, x1 = 40}) => {
  const segs: [number, number][] = [[x0, CUL.x0 - 1.4], [CUL.x1 + 1.4, x1]];
  return (
    <group>
      {/* trench */}
      <BoxB a={[-70, -d - 0.05, CANAL.z0 - 0.05]} b={[70, -d, CANAL.z1 + 0.05]} c="#4a3626" cast={false} o={o} />
      <BoxB a={[-70, -d, CANAL.z0 - 0.06]} b={[70, 0, CANAL.z0]} c="#5b4330" cast={false} o={o} />
      <BoxB a={[-70, -d, CANAL.z1]} b={[70, 0, CANAL.z1 + 0.06]} c="#5b4330" cast={false} o={o} />
      {water > 0.01 ? <BoxB a={[-70, -d, CANAL.z0]} b={[70, -d + Math.max(0.05, (d - 0.25) * water), CANAL.z1]} c={C.water} o={0.55 * water} cast={false} /> : null}
      {/* banks */}
      {segs.flatMap(([a, b], j) => {
        const mid = lerp(a, b, built);
        return [
          <Prism key={"n" + j} pts={BANK_PROF(CANAL.z1 + 0.25, 1)} axis="x" u0={a} u1={mid} c={C.soil} o={o * (built > 0.005 ? 1 : 0)} />,
          <Prism key={"s" + j} pts={BANK_PROF(CANAL.z0 - 0.25, -1)} axis="x" u0={a} u1={mid} c={C.soil} o={o * (built > 0.005 ? 1 : 0)} />,
          ghost > 0.01 && b - mid > 0.05 ? <Prism key={"gn" + j} pts={BANK_PROF(CANAL.z1 + 0.25, 1)} axis="x" u0={mid} u1={b} c={C.load} o={0.3 * ghost} cast={false} /> : null,
          ghost > 0.01 && b - mid > 0.05 ? <Prism key={"gs" + j} pts={BANK_PROF(CANAL.z0 - 0.25, -1)} axis="x" u0={mid} u1={b} c={C.load} o={0.3 * ghost} cast={false} /> : null,
        ];
      })}
    </group>
  );
};

// Spare earth heap beside the canal.
export const Heap: React.FC<{k: number; p?: V3}> = ({k, p = [-4, 0, -21]}) =>
  k <= 0.01 ? null : <Rev pos={p} prof={[[0, 0], [2.2 * Math.sqrt(k), 0], [0, 1.3 * Math.sqrt(k)]]} c={C.soil} seg={28} />;

// Culvert where the road crosses the canal: two side walls, a slab, four wing walls.
export const Culvert: React.FC<{d: number; walls?: number; slab?: number; wings?: number; c?: string}> = ({d, walls = 1, slab = 1, wings = 1, c = CONC}) => {
  const {x0, x1} = CUL;
  const zA = CANAL.z0, zB = CANAL.z1;
  return (
    <group>
      {walls > 0.01 ? (
        <>
          <BoxB a={[x0, -d, zA]} b={[x1, 0, zA + 0.3]} c={c} o={walls} />
          <BoxB a={[x0, -d, zB - 0.3]} b={[x1, 0, zB]} c={c} o={walls} />
        </>
      ) : null}
      {slab > 0.01 ? <BoxB a={[x0, 0, zA - 0.3]} b={[x1, RD.FL, zB + 0.3]} c={c} o={slab} /> : null}
      {wings > 0.01
        ? [[x0, zA + 0.15, -1, -1], [x0, zB - 0.15, -1, 1], [x1, zA + 0.15, 1, -1], [x1, zB - 0.15, 1, 1]].map(([x, z, sx, sz], i) => (
            <Box key={i} p={[x + sx * 0.55, (RD.FL + 0.2 - d) / 2, z + sz * 0.55]} s={[1.6, RD.FL + 0.2 + d, 0.25]} rot={[0, (sx * sz > 0 ? -1 : 1) * Math.PI / 4, 0]} c={c} o={wings} />
          ))
        : null}
    </group>
  );
};

/* ---------- ready-mix truck ---------- */

export const Truck: React.FC<{p: V3; rot?: number; spin?: number; o?: number}> = ({p, rot = 0, spin = 0, o = 1}) => (
  <group position={p} rotation={[0, rot, 0]}>
    <BoxB a={[-3.2, 0.55, -1.05]} b={[3.0, 0.85, 1.05]} c="#3c4658" o={o} />
    <BoxB a={[2.0, 0.85, -1.1]} b={[3.4, 2.75, 1.1]} c="#e8ecf2" o={o} />
    <BoxB a={[3.38, 1.75, -0.95]} b={[3.42, 2.55, 0.95]} c={HC.glass} o={o} cast={false} />
    <group position={[-0.6, 1.95, 0]} rotation={[0, 0, Math.PI / 2 + 0.22 + 0 * spin]}>
      <Rev prof={[[0, -2.4], [0.55, -2.4], [1.05, -1.4], [1.05, 0.6], [0.45, 2.0], [0, 2.0]]} c={C.accent} seg={36} o={o} />
    </group>
    {[-2.4, -1.2, 2.6].flatMap((x) =>
      [-1, 1].map((s) => (
        <mesh key={x + "_" + s} position={[x, 0.48, s * 1.0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.48, 0.48, 0.32, 20]} />
          <Mat c="#1d2230" o={o} />
        </mesh>
      )),
    )}
  </group>
);

/* ---------- the U2 street: Unit 1's street plus the hill, the trees moved off the road line ---------- */

export const Extras: React.FC = () => (
  <>
    <Tree p={[19.5, groundAt(19.5, -17), -17]} s={0.9} />
  </>
);

/* ---------- SITE LEDGER, Unit 2 ---------- */

export const SCP2 = ["intro", "foundation", "frame", "stair", "steel", "bbs", "earth", "road", "recap"];
export const LEDGER2: Entry[] = [
  {sc: "intro", i: 1, fr: 0.55, lab: "Month 4", k: "break", txt: "Column cast in two halves", amt: "₹22,000", v: 22000},
  {sc: "intro", i: 4, fr: 0.4, lab: "Month 4", k: "fix", txt: "Volume of every element first"},
  {sc: "foundation", i: 6, fr: 0.55, lab: "Month 4", k: "break", txt: "Backfill billed for whole pit", amt: "₹6,000", v: 6000},
  {sc: "foundation", i: 7, fr: 0.4, lab: "Month 4", k: "fix", txt: "Backfill = dug − buried"},
  {sc: "frame", i: 2, fr: 0.6, lab: "Month 5", k: "break", txt: "Joints paid for three times", amt: "₹11,000", v: 11000},
  {sc: "frame", i: 8, fr: 0.5, lab: "Month 5", k: "fix", txt: "Each piece counted once"},
  {sc: "stair", i: 5, fr: 0.6, lab: "Month 5", k: "break", txt: "Short lintel: wall cracked", amt: "₹7,500", v: 7500},
  {sc: "stair", i: 6, fr: 0.5, lab: "Month 5", k: "fix", txt: "Lintel with a bearing each end"},
  {sc: "steel", i: 5, fr: 0.3, lab: "Month 5", k: "note", txt: "Steel weight ∝ diameter²"},
  {sc: "bbs", i: 1, fr: 0.55, lab: "Month 5", k: "break", txt: "Bars cut too long: scrap", amt: "₹16,000", v: 16000},
  {sc: "bbs", i: 6, fr: 0.4, lab: "Month 5", k: "fix", txt: "Bar bending schedule"},
  {sc: "earth", i: 3, fr: 0.6, lab: "Month 6", k: "break", txt: "One section: estimate short", amt: "₹48,000", v: 48000},
  {sc: "earth", i: 4, fr: 0.5, lab: "Month 6", k: "fix", txt: "Average end area"},
  {sc: "earth", i: 8, fr: 0.5, lab: "Month 6", k: "fix", txt: "Canal at balancing depth"},
  {sc: "road", i: 1, fr: 0.5, lab: "Month 7", k: "fix", txt: "Road layers: area × thickness"},
  {sc: "recap", i: 0, fr: 0.45, lab: "Month 8", k: "build", txt: "Porch, stairs, road: done"},
];
