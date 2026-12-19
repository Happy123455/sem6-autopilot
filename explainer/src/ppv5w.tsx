// PPV Unit 5 additions (year 20 on the same plot): the FOR SALE / TO LET board at the gate, the
// valuer walking the plot, the neighbour's worn path across the back yard, the leasehold shop plot
// across the street, the factory behind the canal (with its night shift), the tenant family, LEDGER5.
import React from "react";
import {C, clamp01, lerp, Tx} from "./kit";
import {BoxB, Rod, V3, Hoop, Mat} from "./k3";
import {Entry, Ledger, Neighbour, NEIGH, Hostel, Shed, Tree} from "./ppvw";
import {Folk} from "./u5w";
import {Bg4, RoofFinish, Field} from "./ppv4w";

/* ---------- the world in year 20 ---------- */

export const HOSTEL_OFF: V3 = [0, 0, 3]; // hostel moved clear of the hill
export const SHED_OFF: V3 = [0, 0, -9]; // factory behind the canal
export const Bg5: React.FC<{hq?: number; shedGlow?: number; f?: number; path?: number; gate?: number}> = ({hq = 0, shedGlow = 0, f = 0, path = 0, gate = 1}) => (
  <>
    <Bg4 hq={hq} />
    <RoofFinish mem={1} />
    <Field />
    <Neighbour />
    <group position={HOSTEL_OFF}>
      <Hostel />
    </group>
    <group position={SHED_OFF}>
      <Shed n={4} />
      {shedGlow > 0.01 ? <ShedLights o={shedGlow} f={f} /> : null}
    </group>
    <Tree p={[-21.5, 0, -8]} s={0.9} />
    {gate > 0.01 ? <BackGate o={gate} /> : null}
    {path > 0.01 ? <WornPath o={path} /> : null}
  </>
);

// Lamps under the shed roof and noise rings spreading out (shed's own coordinates).
const ShedLights: React.FC<{o: number; f: number}> = ({o, f}) => (
  <>
    {[0, 1, 2, 3].map((i) => (
      <BoxB key={i} a={[-9 + i * 4.5 + 1.2, 4.2, -2.5]} b={[-9 + i * 4.5 + 3.3, 4.35, 2.5]} c={C.accent} e={C.accent} ei={1.6} o={o} cast={false} />
    ))}
    {[0, 1, 2].map((k) => {
      const ph = (f / 70 + k / 3) % 1;
      return (
        <group key={k} position={[0, 0, -25]}>
          <Hoop r={4 + ph * 16} y={0.25} t={0.06} c={C.load} o={o * (1 - ph) * 0.8} />
        </group>
      );
    })}
  </>
);

/* ---------- the board at the gate ---------- */

export const BOARD5: V3 = [6.6, 0, 7.3];
export const SaleBoard: React.FC<{o?: number; c?: string; fade?: number}> = ({o = 1, c = C.load, fade = 0}) =>
  o <= 0.01 ? null : (
    <group position={BOARD5}>
      <Rod a={[-0.7, 0, 0]} b={[-0.7, 2.0, 0]} r={0.05} c="#6c7b91" o={o} ei={0} />
      <Rod a={[0.7, 0, 0]} b={[0.7, 2.0, 0]} r={0.05} c="#6c7b91" o={o} ei={0} />
      <BoxB a={[-0.95, 1.1, -0.04]} b={[0.95, 2.1, 0.04]} c={c} e={c} ei={0.45 * (1 - 0.7 * fade)} o={o} />
    </group>
  );

// The board's text, drawn flat on screen at its projected point.
export const BoardText: React.FC<{at: [number, number]; t: string; sub?: string; c?: string; o?: number}> = ({at, t, sub, c = C.load, o = 1}) => {
  if (o <= 0.01) return null;
  const [x, y] = at;
  const w = Math.max(t.length * 30 * 0.62, (sub ?? "").length * 20 * 0.6) + 44;
  return (
    <g opacity={o}>
      <rect x={x - w / 2} y={y - 44} width={w} height={sub ? 92 : 62} rx={10} fill={C.bg} fillOpacity={0.9} stroke={c} strokeWidth={3} />
      <Tx x={x} y={y - 14} s={30} f="head" w={700} a="middle" c={c}>{t}</Tx>
      {sub ? <Tx x={x} y={y + 24} s={20} f="mono" w={600} a="middle" c={C.ink}>{sub}</Tx> : null}
    </g>
  );
};

/* ---------- the valuer ---------- */

// Walks a polyline; t = 0…1 along it.
export const along = (pts: V3[], t: number): V3 => {
  const L = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[2] - pts[i][2]));
  const tot = L.reduce((a, b) => a + b, 0);
  let d = clamp01(t) * tot;
  for (let i = 0; i < L.length; i++) {
    if (d <= L[i] || i === L.length - 1) {
      const k = L[i] ? Math.min(1, d / L[i]) : 0;
      return [lerp(pts[i][0], pts[i + 1][0], k), 0, lerp(pts[i][2], pts[i + 1][2], k)];
    }
    d -= L[i];
  }
  return pts[pts.length - 1];
};

export const Valuer: React.FC<{p: V3; o?: number}> = ({p, o = 1}) =>
  o <= 0.01 ? null : (
    <group>
      <Folk p={p} o={o} c={C.purple} />
      <BoxB a={[p[0] + 0.15, 0.95, p[2] + 0.15]} b={[p[0] + 0.45, 1.3, p[2] + 0.2]} c="#e9eef6" o={o} cast={false} />
    </group>
  );

/* ---------- the neighbour's path across the back yard ---------- */

export const GATE_Z = -8.6;
export const PATH: V3[] = [[-8.1, 0, GATE_Z], [-4.5, 0, -9.4], [0.5, 0, -10.2], [5.0, 0, -9.6], [8.1, 0, -9.0], [9.6, 0, -8.8]];
export const BackGate: React.FC<{o?: number}> = ({o = 1}) => (
  <>
    {[GATE_Z - 0.6, GATE_Z + 0.6].map((z) => <BoxB key={z} a={[-8.25, 0, z - 0.1]} b={[-8.05, 1.5, z + 0.1]} c="#6c7b91" o={o} />)}
    <BoxB a={[-8.2, 0.3, GATE_Z - 0.5]} b={[-8.15, 1.3, GATE_Z + 0.5]} c="#8a6a45" o={o} />
  </>
);
export const WornPath: React.FC<{o?: number; k?: number; glow?: number}> = ({o = 1, k = 1, glow = 0}) => (
  <>
    {PATH.slice(1).map((b, i) => {
      const a = PATH[i];
      const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz);
      const show = clamp01(k * (PATH.length - 1) - i);
      if (show <= 0.01) return null;
      return (
        <mesh key={i} position={[a[0] + (dx * show) / 2, 0.03, a[2] + (dz * show) / 2]} rotation={[0, -Math.atan2(dz, dx), 0]} receiveShadow>
          <boxGeometry args={[L * show + 0.5, 0.03, 0.85]} />
          <Mat c={glow > 0.01 ? "#b07a45" : "#8a6440"} e={C.accent} ei={0.5 * glow} o={o} />
        </mesh>
      );
    })}
  </>
);

/* ---------- the shop plot across the street (leasehold) ---------- */

export const SHOP = {x0: -15.5, x1: -9.5, z0: 18.2, z1: 23.2};
export const ShopPlot: React.FC<{o?: number; glow?: number}> = ({o = 1, glow = 0}) =>
  o <= 0.01 ? null : (
    <group>
      <BoxB a={[SHOP.x0, 0, SHOP.z0]} b={[SHOP.x1, 0.04, SHOP.z1]} c="#4b4a3a" e={C.accent} ei={0.4 * glow} o={o} cast={false} />
      <BoxB a={[SHOP.x0 + 1.2, 0, SHOP.z0 + 1.5]} b={[SHOP.x1 - 1.2, 3.0, SHOP.z1 - 0.8]} c="#a7957d" o={o} />
      <BoxB a={[SHOP.x0 + 2.2, 0.05, SHOP.z0 + 1.46]} b={[SHOP.x1 - 2.2, 2.3, SHOP.z0 + 1.5]} c="#55606f" o={o} cast={false} />
      <Rod a={[SHOP.x1 - 0.6, 0, SHOP.z0 + 0.4]} b={[SHOP.x1 - 0.6, 2.0, SHOP.z0 + 0.4]} r={0.05} c="#6c7b91" o={o} ei={0} />
      <BoxB a={[SHOP.x1 - 1.4, 1.3, SHOP.z0 + 0.36]} b={[SHOP.x1 + 0.2, 2.1, SHOP.z0 + 0.44]} c={C.accent} e={C.accent} ei={0.5} o={o} />
    </group>
  );

/* ---------- people ---------- */

export const Family: React.FC<{p: V3; o?: number; cols?: string[]}> = ({p, o = 1, cols = [C.accent, C.blue, C.good]}) => (
  <>
    {cols.map((c, i) => <Folk key={i} p={[p[0] + i * 0.7, 0, p[2] + (i % 2) * 0.4]} o={o} c={c} />)}
  </>
);

/* ---------- SITE LEDGER, Unit 5 ---------- */

export const SCP5 = ["intro", "vpc", "wear", "sink", "types", "land", "ease", "rent", "income", "cap", "methods", "recap"];
export const LEDGER5: Entry[] = [
  {sc: "intro", i: 1, fr: 0.7, lab: "Year 20", k: "build", txt: "For sale at ₹14 lakh (all bills)"},
  {sc: "intro", i: 2, fr: 0.3, lab: "Year 20", k: "break", txt: "6 months unsold: loan fees", amt: "₹14,000", v: 14000},
  {sc: "intro", i: 3, fr: 0.5, lab: "Year 20", k: "note", txt: "Only offer: ₹9 lakh"},
  {sc: "vpc", i: 5, fr: 0.3, lab: "Year 20", k: "fix", txt: "A valuer is called in"},
  {sc: "wear", i: 5, fr: 0.4, lab: "Year 20", k: "break", txt: "Building marked down twice"},
  {sc: "sink", i: 1, fr: 0.6, lab: "Year 23", k: "break", txt: "Re-roof due: nothing saved", amt: "₹1.56 lakh"},
  {sc: "sink", i: 5, fr: 0.6, lab: "From now", k: "fix", txt: "Sinking fund for the roof"},
  {sc: "land", i: 0, fr: 0.6, lab: "Year 20", k: "fix", txt: "Land doubled: the council road"},
  {sc: "ease", i: 4, fr: 0.3, lab: "Year 20", k: "break", txt: "Right of way across the yard", amt: "₹30,000", v: 30000},
  {sc: "rent", i: 5, fr: 0.5, lab: "Year 21", k: "break", txt: "Rent above standard: refund", amt: "₹36,000", v: 36000},
  {sc: "income", i: 0, fr: 0.6, lab: "Year 21", k: "break", txt: "Fees planned on gross rent", amt: "₹28,000", v: 28000},
  {sc: "cap", i: 3, fr: 0.5, lab: "Year 21", k: "fix", txt: "Worth ₹10 lakh to keep"},
  {sc: "methods", i: 4, fr: 0.3, lab: "Year 21", k: "fix", txt: "Valued at ₹10–11 lakh"},
  {sc: "recap", i: 0, fr: 0.4, lab: "Year 21", k: "build", txt: "Kept and let: fees paid"},
];
export const L5: React.FC<{sc: string; o?: number}> = ({sc, o = 1}) => <Ledger sc={sc} entries={LEDGER5} scp={SCP5} o={o} totalLab="COST OF NOT KNOWING" />;

export {NEIGH};
