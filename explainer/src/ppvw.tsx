// PPV shared world: one family's two-room house on one plot, the street around it, and the
// SITE LEDGER panel (what each mistake cost). Used by every PPV Unit 1 scene.
import React from "react";
import {C, clamp01, useS, Tx} from "./kit";
import {Box, BoxB, Rod, Mat, V3, rnd} from "./k3";
import {mixc} from "./u4";

/* ---------- the house (all sizes in metres) ---------- */
// Centre lines: long walls at z = ±2.5 running x = −5…5, short walls at x = −5, 0, 5.
export const HX = 5, HZ = 2.5, T = 0.3, PT = 0.4, FT = 0.9, PH = 0.45;
export const HC = {wall: "#cdb89a", plinth: "#8b8275", found: "#9aa5b5", slab: "#b9c3d2", glass: "#3a5f8c", door: "#6b4a35", ghost: C.blue};

type Op = {a0: number; a1: number; y0: number; y1: number; k: "door" | "win" | "vent"};
type WallDef = {id: string; axis: "x" | "z"; c: number; ops: Op[]};
// Openings: y is measured up from the plinth top.
export const OPS = {
  wide: {a0: -3.6, a1: -1.6, y0: 0, y1: 2.1, k: "door"} as Op,
  win: {a0: 1.9, a1: 3.1, y0: 0.9, y1: 2.1, k: "win"} as Op,
  vent: {a0: -0.2, a1: 0.2, y0: 2.35, y1: 2.75, k: "vent"} as Op,
};
export const WALLS: WallDef[] = [
  {id: "f", axis: "x", c: HZ, ops: [OPS.wide, OPS.win]},
  {id: "b", axis: "x", c: -HZ, ops: [{a0: -3.1, a1: -1.9, y0: 0.9, y1: 2.1, k: "win"}, {a0: 1.9, a1: 3.1, y0: 0.9, y1: 2.1, k: "win"}]},
  {id: "l", axis: "z", c: -HX, ops: []},
  {id: "m", axis: "z", c: 0, ops: [{a0: -0.5, a1: 0.5, y0: 0, y1: 2.1, k: "door"}]},
  {id: "r", axis: "z", c: HX, ops: [OPS.vent]},
];
// Long walls run out to out, short walls in to in (each piece of wall drawn exactly once).
const span = (w: WallDef, t: number): [number, number] => (w.axis === "x" ? [-HX - t / 2, HX + t / 2] : [-HZ + t / 2, HZ - t / 2]);

// Corner points of a box along a wall: u along the wall, y up, thickness t across it.
export const wallBox = (w: {axis: "x" | "z"; c: number}, u0: number, u1: number, y0: number, y1: number, t: number): [V3, V3] =>
  w.axis === "x" ? [[u0, y0, w.c - t / 2], [u1, y1, w.c + t / 2]] : [[w.c - t / 2, y0, u0], [w.c + t / 2, y1, u1]];

// Solid pieces of one wall up to height h, leaving the openings empty.
const pieces = (w: WallDef, H: number, h: number): [number, number, number, number][] => {
  const [a, b] = span(w, T);
  const out: [number, number, number, number][] = [];
  const ops = [...w.ops].sort((p, q) => p.a0 - q.a0);
  let u = a;
  for (const o of ops) {
    if (o.a0 > u) out.push([u, o.a0, 0, h]);
    if (o.y0 > 0) out.push([o.a0, o.a1, 0, Math.min(o.y0, h)]);
    if (h > o.y1) out.push([o.a0, o.a1, o.y1, h]);
    u = o.a1;
  }
  if (u < b) out.push([u, b, 0, h]);
  return out.filter((p) => p[3] - p[2] > 0.005 && p[1] - p[0] > 0.005);
};

export type HouseP = {
  h?: number; // built wall height (0…H)
  H?: number; // full wall height above the plinth (3.0, then 3.6 once the family asks for high ceilings)
  ghost?: number; // 0 = built, 1 = blueprint
  o?: number;
  roof?: number; // 0…1, slab drops in
  lift?: number; // raise walls (exploded layer view)
  plinth?: number;
  fills?: number; // door leaves and glass
  hl?: (id: string) => string | undefined;
  wallC?: string;
};
export const House: React.FC<HouseP> = ({h, H = 3.0, ghost = 0, o = 1, roof = 0, lift = 0, plinth = 1, fills = 1, hl, wallC = HC.wall}) => {
  if (o <= 0.01) return null;
  const hh = Math.min(h ?? H, H);
  const go = o * (1 - 0.72 * ghost);
  const edge = ghost > 0.25 ? C.blue : undefined;
  const col = (c: string) => mixc(c, HC.ghost, ghost * 0.85);
  const y0 = PH + lift;
  return (
    <group>
      {plinth > 0.01
        ? WALLS.map((w) => {
            const [a, b] = span(w, PT);
            const [p, q] = wallBox(w, a, b, 0, PH, PT);
            return <BoxB key={"p" + w.id} a={p} b={q} c={col(HC.plinth)} o={go * plinth} edge={edge} />;
          })
        : null}
      {hh > 0.01
        ? WALLS.flatMap((w) =>
            pieces(w, H, hh).map(([u0, u1, v0, v1], i) => {
              const [p, q] = wallBox(w, u0, u1, y0 + v0, y0 + v1, T);
              return <BoxB key={w.id + i} a={p} b={q} c={hl?.(w.id) ?? col(wallC)} o={go} edge={edge} />;
            }),
          )
        : null}
      {fills > 0.01 && hh > 2.2
        ? WALLS.flatMap((w) =>
            w.ops.map((op, i) => {
              const [p, q] = wallBox(w, op.a0, op.a1, y0 + op.y0, y0 + op.y1, op.k === "door" ? 0.06 : 0.04);
              return <BoxB key={"o" + w.id + i} a={p} b={q} c={col(op.k === "door" ? HC.door : HC.glass)} o={go * fills * (op.k === "vent" ? 0.6 : 0.95)} cast={false} />;
            }),
          )
        : null}
      {roof > 0.01 ? (
        <BoxB a={[-HX - 0.3, y0 + H + (1 - roof) * 2.5, -HZ - 0.3]} b={[HX + 0.3, y0 + H + 0.15 + (1 - roof) * 2.5, HZ + 0.3]} c={col(HC.slab)} o={go * clamp01(roof * 2)} edge={edge} />
      ) : null}
    </group>
  );
};

// One layer (foundation, plinth or wall) drawn as plain strips of a given width, for the layer view.
export const Layer: React.FC<{w: number; y0: number; y1: number; c: string; o?: number}> = ({w, y0, y1, c, o = 1}) => (
  <>
    {WALLS.map((wd) => {
      const [a, b] = span(wd, w);
      const [p, q] = wallBox(wd, a, b, y0, y1, w);
      return <BoxB key={wd.id} a={p} b={q} c={c} o={o} />;
    })}
  </>
);

/* ---------- the street ---------- */

export const Tree: React.FC<{p: V3; s?: number}> = ({p, s = 1}) => (
  <group position={p} scale={s}>
    <Rod a={[0, 0, 0]} b={[0, 2.3, 0]} r={0.16} c="#6b5140" ei={0} m={0} />
    <mesh position={[0, 3.3, 0]} castShadow>
      <sphereGeometry args={[1.45, 18, 14]} />
      <Mat c="#2f5c4b" r={0.9} />
    </mesh>
  </group>
);

// Ground as boxes around rectangular holes [x0, x1, z0, z1] (a dug pit, a canal trench).
const groundRects = (holes: number[][], X = 34, Z0 = -34, Z1 = 22): number[][] => {
  const zs = [...new Set([Z0, Z1, ...holes.flatMap((h) => [h[2], h[3]])])].sort((a, b) => a - b);
  const out: number[][] = [];
  for (let k = 0; k < zs.length - 1; k++) {
    const z0 = zs[k], z1 = zs[k + 1], zm = (z0 + z1) / 2;
    const xs = holes.filter((h) => h[2] < zm && zm < h[3]).map((h) => [h[0], h[1]]).sort((a, b) => a[0] - b[0]);
    let x = -X;
    for (const [a, b] of xs) {
      if (a > x) out.push([x, a, z0, z1]);
      x = Math.max(x, b);
    }
    if (x < X) out.push([x, X, z0, z1]);
  }
  return out;
};

export const Street: React.FC<{holes?: number[][]; u2?: boolean; noFront?: boolean}> = ({holes = [], u2 = false, noFront = false}) => (
  <group>
    {u2
      ? groundRects(holes, 70, -80, 50).map(([x0, x1, z0, z1], i) => <BoxB key={"g" + i} a={[x0, -1.8, z0]} b={[x1, 0, z1]} c="#111d31" cast={false} />)
      : groundRects(holes).map(([x0, x1, z0, z1], i) => <BoxB key={"g" + i} a={[x0, -0.4, z0]} b={[x1, -0.005, z1]} c="#16233a" cast={false} />)}
    {/* the road in front */}
    <BoxB a={[-34, -0.005, 8.6]} b={[34, 0.1, 9.6]} c="#2b3b56" cast={false} />
    <BoxB a={[-34, -0.005, 9.6]} b={[34, 0.02, 16.4]} c="#212b3b" cast={false} />
    {Array.from({length: 17}, (_, i) => <BoxB key={i} a={[-33 + i * 4, 0.02, 12.9]} b={[-31.2 + i * 4, 0.03, 13.1]} c="#7d889b" cast={false} />)}
    {/* our plot, marked out */}
    {[[-8, 8, -15.2, -15], ...(noFront ? [[-8, -2.2, 6.3, 6.5], [2.6, 8, 6.3, 6.5]] : [[-8, 8, 6.3, 6.5]]), [-8.2, -8, -15.2, 6.5], [8, 8.2, -15.2, 6.5]].map(([x0, x1, z0, z1], i) => (
      <BoxB key={"pl" + i} a={[x0, 0, z0]} b={[x1, 0.05, z1]} c="#3a4d6b" cast={false} />
    ))}
    <Tree p={[-12.5, 0, 3.5]} s={0.9} />
    {u2 ? null : <Tree p={[12.5, 0, -3]} />}
    {u2 ? null : <Tree p={[10.5, 0, -7.6]} s={1.1} />}
    <Tree p={[-26, 0, 5]} />
    <Tree p={[25, 0, 6]} s={0.9} />
  </group>
);

// The neighbour's finished house (left of our plot).
export const NEIGH = {x: -17, z: -1};
export const Neighbour: React.FC<{o?: number; glow?: number}> = ({o = 1, glow = 0}) => {
  const {x, z} = NEIGH;
  return (
    <group position={[x, 0, z]}>
      <BoxB a={[-4, 0, -3]} b={[4, 0.45, 3]} c={HC.plinth} o={o} />
      <BoxB a={[-3.85, 0.45, -2.85]} b={[3.85, 3.45, 2.85]} c="#c4b39c" o={o} e={C.accent} ei={0.25 * glow} />
      <BoxB a={[-4.1, 3.45, -3.1]} b={[4.1, 3.6, 3.1]} c={HC.slab} o={o} />
      <BoxB a={[-1.5, 0.45, 2.86]} b={[-0.5, 2.55, 2.9]} c={HC.door} o={o} cast={false} />
      <BoxB a={[1, 1.35, 2.86]} b={[2.2, 2.55, 2.9]} c={HC.glass} o={o} cast={false} />
    </group>
  );
};

// A hostel planned down the road (right of our plot).
export const HOSTEL = {x: 18, z: -2};
export const Hostel: React.FC<{k?: number; o?: number}> = ({k = 1, o = 1}) => {
  if (k <= 0.01) return null;
  const H = 9.9 * k;
  return (
    <group position={[HOSTEL.x, 0, HOSTEL.z]}>
      <BoxB a={[-4, 0, -3.5]} b={[4, H, 3.5]} c="#b8a58c" o={o} />
      {k > 0.98
        ? [0, 1, 2].flatMap((s) =>
            [-2.8, -1, 0.8, 2.6].map((wx) => <BoxB key={s + "_" + wx} a={[wx - 0.5, 1.1 + s * 3.3, 3.5]} b={[wx + 0.5, 2.3 + s * 3.3, 3.55]} c={HC.glass} o={o} cast={false} />),
          )
        : null}
    </group>
  );
};

// A factory shed behind: one bay repeated.
export const SHED = {x0: -9, z: -25, bay: 4.5};
export const Shed: React.FC<{n?: number; hlBay?: number; o?: number}> = ({n = 4, hlBay = -1, o = 1}) => {
  const {x0, z, bay} = SHED;
  const full = Math.floor(n), part = n - full;
  return (
    <group position={[x0, 0, z]}>
      {Array.from({length: Math.ceil(n)}, (_, i) => {
        const k = i < full ? 1 : part;
        if (k <= 0.01) return null;
        const c = i === hlBay ? C.accent : "#9fb0c8";
        const xa = i * bay;
        return (
          <group key={i} position={[0, (1 - k) * 3, 0]}>
            {[0, bay].map((dx) => (
              <group key={dx}>
                <BoxB a={[xa + dx - 0.15, 0, -4]} b={[xa + dx + 0.15, 5, -3.7]} c={c} o={o * k} />
                <BoxB a={[xa + dx - 0.15, 0, 3.7]} b={[xa + dx + 0.15, 5, 4]} c={c} o={o * k} />
              </group>
            ))}
            <Box p={[xa + bay / 2, 5.9, -2]} s={[bay, 0.08, 4.5]} rot={[-0.42, 0, 0]} c={i === hlBay ? C.accent : "#7c8ba3"} o={o * k} />
            <Box p={[xa + bay / 2, 5.9, 2]} s={[bay, 0.08, 4.5]} rot={[0.42, 0, 0]} c={i === hlBay ? C.accent : "#7c8ba3"} o={o * k} />
          </group>
        );
      })}
    </group>
  );
};

// Raised bank at the far corner of the plot, where dug earth goes.
export const BANK = {x: -5.6, z: -12.6};
export const Bank: React.FC<{k?: number}> = ({k = 1}) =>
  k <= 0.01 ? null : (
    <group position={[BANK.x, 0, BANK.z]}>
      <Box p={[0, 0.8 * k, 0]} s={[3.6, 1.6 * k, 2.6]} c={C.soil} />
      <Box p={[2.6, 0.4 * k, 0]} s={[2.2, 0.06, 2.4]} rot={[0, 0, 0.62]} c={C.soilL} />
    </group>
  );

// Rain over the plot.
export const rain = (f: number, n = 360, o = 1): V3[] =>
  o <= 0.01
    ? []
    : Array.from({length: n}, (_, i) => {
        const x = -11 + rnd(i) * 22, z = -7 + rnd(i + 900) * 16;
        const y = 12 - ((f * 0.42 + rnd(i + 400) * 12) % 12);
        return [x, y, z] as V3;
      });

/* ---------- SITE LEDGER ---------- */

export const SCP = ["intro", "units", "approx", "sheets", "terms", "walls", "is1200", "recap"];
export type Entry = {sc: string; i: number; fr: number; lab: string; k: "build" | "note" | "break" | "fix"; txt: string; amt?: string; v?: number};
export const LEDGER: Entry[] = [
  {sc: "intro", i: 5, fr: 0.5, lab: "Day 1", k: "build", txt: "Two-room house planned"},
  {sc: "units", i: 1, fr: 0.4, lab: "Day 2", k: "break", txt: "Painter quotes: can't compare"},
  {sc: "units", i: 8, fr: 0.3, lab: "Day 2", k: "fix", txt: "One unit for every item"},
  {sc: "approx", i: 3, fr: 0.55, lab: "Week 1", k: "break", txt: "High ceilings: estimate short", amt: "₹2.4 lakh", v: 240000},
  {sc: "approx", i: 4, fr: 0.4, lab: "Week 1", k: "fix", txt: "Priced by volume instead"},
  {sc: "approx", i: 10, fr: 0.45, lab: "Week 2", k: "fix", txt: "Bank approves the loan"},
  {sc: "sheets", i: 2, fr: 0.45, lab: "Month 2", k: "break", txt: "Brick rate changed: redo it all", amt: "4 days lost"},
  {sc: "sheets", i: 6, fr: 0.4, lab: "Month 2", k: "fix", txt: "Measurement + abstract sheets"},
  {sc: "terms", i: 1, fr: 0.6, lab: "Month 3", k: "break", txt: "Old soak pit found", amt: "₹18,000", v: 18000},
  {sc: "terms", i: 2, fr: 0.4, lab: "Month 3", k: "fix", txt: "Contingencies kept"},
  {sc: "terms", i: 5, fr: 0.6, lab: "Month 3", k: "fix", txt: "PC item and provisional sum"},
  {sc: "terms", i: 7, fr: 0.5, lab: "Month 3", k: "note", txt: "Extra lead and lift paid"},
  {sc: "walls", i: 2, fr: 0.5, lab: "Month 3", k: "break", txt: "Corners counted twice", amt: "₹14,000", v: 14000},
  {sc: "walls", i: 6, fr: 0.3, lab: "Month 3", k: "fix", txt: "Long wall–short wall"},
  {sc: "walls", i: 10, fr: 0.4, lab: "Month 3", k: "fix", txt: "Centre line, − ½ width per T"},
  {sc: "is1200", i: 3, fr: 0.65, lab: "Month 3", k: "break", txt: "Every tiny hole measured", amt: "3 days lost"},
  {sc: "is1200", i: 10, fr: 0.6, lab: "Month 3", k: "fix", txt: "IS 1200 deduction rules"},
  {sc: "recap", i: 0, fr: 0.45, lab: "Month 9", k: "build", txt: "Roof on, within budget"},
];

const rupees = (v: number) => (v >= 1e5 ? `₹${(v / 1e5).toFixed(2)} lakh` : `₹${Math.round(v).toLocaleString("en-IN")}`);

export const Ledger: React.FC<{sc: string; o?: number; x?: number; y?: number; w?: number; rows?: number; entries?: Entry[]; scp?: string[]; title?: string; totalLab?: string}> = ({sc, o = 1, x = 1478, y = 200, w = 386, rows = 6, entries = LEDGER, scp = SCP, title = "SITE LEDGER", totalLab = "MONEY LOST"}) => {
  const {f, at, p} = useS();
  if (o <= 0.01) return null;
  const si = scp.indexOf(sc);
  const items = entries.map((e) => {
    const ei = scp.indexOf(e.sc);
    return {...e, t: ei < si ? -999 : ei === si ? at(e.i, e.fr) : 1e9};
  }).filter((e) => f >= e.t - 2);
  if (items.length === 0) return null;
  const rowH = 66, h = 66 + rows * rowH + 56;
  const total = items.reduce((a, e) => a + (e.v ?? 0) * (e.t < 0 ? 1 : p(e.t, 20)), 0);
  const col = {build: C.blue, note: C.dim, break: C.load, fix: C.good};
  const icon = {build: "●", note: "~", break: "✗", fix: "✓"};
  const last = items[items.length - 1];
  const slide = items.length > rows ? 1 - p(last.t, 18) : 0;
  const list = items.length > rows ? items.slice(-rows - 1) : items;
  return (
    <g opacity={o}>
      <rect x={x} y={y} width={w} height={h} rx={18} fill={C.panel} fillOpacity={0.9} stroke={C.line} strokeWidth={2} />
      <Tx x={x + 24} y={y + 34} s={18} f="mono" c={C.dim}>{title}</Tx>
      <clipPath id="lclip">
        <rect x={x} y={y + 56} width={w} height={rows * rowH + 6} />
      </clipPath>
      <g clipPath="url(#lclip)">
        {list.map((e, i) => {
          const a = e.t < 0 ? 1 : p(e.t, 14);
          const cy = y + 62 + (i - (items.length > rows ? 1 : 0) + slide) * rowH + rowH / 2;
          const c = col[e.k];
          const latest = e === last;
          return (
            <g key={e.lab + e.txt} opacity={a * (latest ? 1 : 0.7)} transform={`translate(${(1 - a) * 30} 0)`}>
              <circle cx={x + 40} cy={cy} r={17} fill={e.k === "build" ? c : C.panel} stroke={c} strokeWidth={2.5} />
              <Tx x={x + 40} y={cy + 1} s={e.k === "note" ? 20 : 17} f="mono" w={700} a="middle" c={e.k === "build" ? C.bg : c}>{icon[e.k]}</Tx>
              <Tx x={x + 70} y={cy - 13} s={15} f="mono" c={C.faint}>{e.lab.toUpperCase()}</Tx>
              <Tx x={x + 70} y={cy + 13} s={20} w={latest ? 600 : 500} c={latest ? C.ink : C.dim}>{e.txt}</Tx>
              {e.amt ? <Tx x={x + w - 20} y={cy - 13} s={16} f="mono" w={600} a="end" c={C.load}>{e.amt}</Tx> : null}
            </g>
          );
        })}
      </g>
      <line x1={x + 20} y1={y + h - 52} x2={x + w - 20} y2={y + h - 52} stroke={C.line} strokeWidth={2} />
      <Tx x={x + 24} y={y + h - 26} s={17} f="mono" c={C.dim}>{totalLab}</Tx>
      <Tx x={x + w - 22} y={y + h - 26} s={21} f="mono" w={600} a="end" c={total > 0 ? C.load : C.dim}>{total > 0 ? rupees(total) : "₹0"}</Tx>
    </g>
  );
};

/* ---------- 2D pieces ---------- */

// A question held on screen during a "pause and guess" beat.
export const Ask: React.FC<{q: string; o: number; x?: number; y?: number; w?: number}> = ({q, o, x = 98, y = 270, w = 820}) =>
  o <= 0.01 ? null : (
    <g opacity={o}>
      <rect x={x} y={y} width={w} height={150} rx={18} fill={C.panel} fillOpacity={0.94} stroke={C.accent} strokeWidth={3} />
      <Tx x={x + 30} y={y + 42} s={20} f="mono" c={C.accent}>PAUSE AND THINK</Tx>
      <Tx x={x + 30} y={y + 100} s={34} f="head" w={700}>{q}</Tx>
    </g>
  );

// "Don't mix these up": two terms side by side.
export const MixUp: React.FC<{o: number; pairs: [string, string, string, string][]; x?: number; y?: number; w?: number}> = ({o, pairs, x = 98, y = 260, w = 1340}) => {
  if (o <= 0.01) return null;
  const h = 90 + pairs.length * 150;
  return (
    <g opacity={o}>
      <rect x={x} y={y} width={w} height={h} rx={18} fill={C.panel} fillOpacity={0.95} stroke={C.purple} strokeWidth={3} />
      <Tx x={x + 30} y={y + 44} s={20} f="mono" c={C.purple}>DON'T MIX THESE UP</Tx>
      {pairs.map(([a, as, b, bs], i) => {
        const yy = y + 110 + i * 150;
        return (
          <g key={a}>
            <Tx x={x + 30} y={yy} s={32} f="head" w={700} c={C.accent}>{a}</Tx>
            <Tx x={x + 30} y={yy + 44} s={25} c={C.ink}>{as}</Tx>
            <Tx x={x + w / 2 + 20} y={yy} s={32} f="head" w={700} c={C.blue}>{b}</Tx>
            <Tx x={x + w / 2 + 20} y={yy + 44} s={25} c={C.ink}>{bs}</Tx>
            <line x1={x + w / 2} y1={yy - 30} x2={x + w / 2} y2={yy + 64} stroke={C.line} strokeWidth={2} />
          </g>
        );
      })}
    </g>
  );
};

// A simple table card (measurement sheet, abstract sheet).
export const Sheet: React.FC<{x: number; y: number; w: number; title: string; c?: string; cols: {t: string; w: number; a?: "start" | "end"}[]; rows: {cells: string[]; o: number; hl?: number[]}[]; o?: number; hlCol?: number; hlc?: string}> = ({x, y, w, title, c = C.line, cols, rows, o = 1, hlCol = -1, hlc = C.accent}) => {
  if (o <= 0.01) return null;
  const rowH = 52, h = 120 + rows.length * rowH + 20;
  let cx = x + 24;
  const xs = cols.map((cl) => {
    const s = cx;
    cx += cl.w;
    return s;
  });
  return (
    <g opacity={o}>
      <rect x={x} y={y} width={w} height={h} rx={18} fill={C.panel} fillOpacity={0.95} stroke={c} strokeWidth={2.5} />
      <Tx x={x + 24} y={y + 38} s={20} f="mono" c={c === C.line ? C.dim : c}>{title}</Tx>
      {hlCol >= 0 ? <rect x={xs[hlCol] - 8} y={y + 62} width={cols[hlCol].w} height={h - 76} rx={8} fill={hlc} fillOpacity={0.14} stroke={hlc} strokeWidth={2} /> : null}
      {cols.map((cl, i) => <Tx key={cl.t} x={cl.a === "end" ? xs[i] + cl.w - 18 : xs[i]} y={y + 88} s={18} f="mono" w={600} a={cl.a ?? "start"} c={C.blue}>{cl.t}</Tx>)}
      <line x1={x + 18} y1={y + 108} x2={x + w - 18} y2={y + 108} stroke={C.line} strokeWidth={2} />
      {rows.map((r, j) =>
        r.o <= 0.01 ? null : (
          <g key={j} opacity={r.o}>
            {r.cells.map((t, i) => (
              <Tx key={i} x={cols[i].a === "end" ? xs[i] + cols[i].w - 18 : xs[i]} y={y + 140 + j * rowH} s={i === 0 ? 21 : 20} f={i === 0 ? "body" : "mono"} a={cols[i].a ?? "start"} c={r.hl?.includes(i) ? hlc : i === 0 ? C.ink : C.dim} w={r.hl?.includes(i) ? 700 : 500}>{t}</Tx>
            ))}
          </g>
        ),
      )}
    </g>
  );
};

// A plain card with a heading and lines (definitions, takeaways).
export const Say: React.FC<{o: number; head: string; lines: string[]; x?: number; y?: number; w?: number; c?: string}> = ({o, head, lines, x = 98, y = 270, w = 820, c = C.accent}) =>
  o <= 0.01 ? null : (
    <g opacity={o}>
      <rect x={x} y={y} width={w} height={86 + lines.length * 54} rx={18} fill={C.panel} fillOpacity={0.94} stroke={c} strokeWidth={2.5} />
      <Tx x={x + 28} y={y + 42} s={20} f="mono" c={c}>{head}</Tx>
      {lines.map((l, i) => <Tx key={l} x={x + 28} y={y + 98 + i * 54} s={i === 0 ? 32 : 26} f={i === 0 ? "head" : "body"} w={i === 0 ? 700 : 500}>{l}</Tx>)}
    </g>
  );
