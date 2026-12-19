// PPV Unit 4 additions: the roof finishes (cheap coating, membrane), the leak under the porch,
// the access road's centre line as a time line (rails, cash-flow arrows, money stacks), the
// contractor's yard with mixers, traffic and farmland by the road, the ghost bridge, LEDGER4.
import React from "react";
import {C, clamp01, lerp} from "./kit";
import {BoxB, Rod, Rev, V3, rnd, Mat, Drops, Arrow3} from "./k3";
import {Segs} from "./u5w";
import {Entry, Ledger, HX, HZ} from "./ppvw";
import {YS, ST, PSLAB, RD, CANAL, CUL} from "./ppv2w";
import {Bg3, Wall, HeadOffice} from "./ppv3w";
import {mixc} from "./u4";

/* ---------- the world ---------- */

export const Bg4: React.FC<{hq?: number}> = ({hq = 1}) => (
  <>
    <Bg3 extras={false} />
    <Wall kind="new" built={1} coping={1} />
    {hq > 0.01 ? <HeadOffice o={hq} /> : null}
  </>
);

/* ---------- the roof ---------- */

export const RT = YS + ST; // top of the roof slab
export const ROOF = {x0: -HX - 0.3, x1: HX + 0.3, z0: -HZ - 0.3, z1: HZ + 0.3};
const AREAS: [number, number, number, number][] = [
  [ROOF.x0, ROOF.x1, ROOF.z0, ROOF.z1],
  [PSLAB.x0, PSLAB.x1, ROOF.z1, PSLAB.z1],
];
const PATCH = Array.from({length: 54}, (_, i) => {
  const onPorch = i > 45;
  const [x0, x1, z0, z1] = AREAS[onPorch ? 1 : 0];
  return {x: lerp(x0 + 0.4, x1 - 0.4, rnd(i * 3.7)), z: lerp(z0 + 0.3, z1 - 0.3, rnd(i * 5.1)), w: 0.35 + rnd(i * 2.3) * 1.0, d: 0.25 + rnd(i * 7.9) * 0.7};
});
const PONDS: [number, number, number][] = [[-2.6, -0.8, 1.05], [1.5, 0.9, 0.8], [3.7, -1.5, 0.55], [-1.9, 3.9, 0.5]];
const CRACKS: V3[][] = [0, 1, 2, 3, 4, 5].map((k) => {
  const x0 = lerp(ROOF.x0 + 0.8, ROOF.x1 - 1.6, rnd(k * 9.1)), z0 = lerp(ROOF.z0 + 0.4, ROOF.z1 - 0.4, rnd(k * 4.3));
  return Array.from({length: 7}, (_, j) => [x0 + j * 0.22, RT + 0.03, z0 + (rnd(k * 31 + j) - 0.5) * 0.3] as V3);
});

// coat: the cheap coating (wear 0 = fresh, 1 = cracked, patched, stained); mem: the membrane;
// ghost: a blue preview of the membrane; pond: puddles.
export const RoofFinish: React.FC<{coat?: number; wear?: number; pond?: number; mem?: number; ghost?: number}> = ({coat = 0, wear = 0, pond = 0, mem = 0, ghost = 0}) => (
  <group>
    {coat > 0.01
      ? AREAS.map(([x0, x1, z0, z1], i) => <BoxB key={"c" + i} a={[x0, RT, z0]} b={[x1, RT + 0.014, z1]} c={mixc("#d5dbe2", "#a29c8b", wear)} o={coat} cast={false} />)
      : null}
    {coat > 0.01 && wear > 0.05
      ? PATCH.map((p, i) => <BoxB key={"p" + i} a={[p.x - p.w / 2, RT + 0.014, p.z - p.d / 2]} b={[p.x + p.w / 2, RT + 0.02, p.z + p.d / 2]} c={i % 3 ? "#7d7768" : "#c4c8cd"} o={coat * clamp01(wear * 1.4 - (i % 5) * 0.08)} cast={false} />)
      : null}
    {coat > 0.01 && wear > 0.4 ? <Segs s={CRACKS.flatMap((l) => l.slice(1).map((q, j) => [l[j], q] as [V3, V3]))} r={0.018} c={C.load} o={coat * clamp01((wear - 0.4) * 2.5)} ei={0.5} /> : null}
    {pond > 0.01
      ? PONDS.map(([x, z, r], i) => <Rev key={"w" + i} pos={[x, RT + 0.024, z]} prof={[[0, 0], [r * (0.6 + 0.4 * pond), 0], [r * (0.6 + 0.4 * pond), 0.012], [0, 0.012]]} c={C.water} o={0.6 * pond} seg={28} cast={false} />)
      : null}
    {mem > 0.01 ? (
      <>
        {AREAS.map(([x0, x1, z0, z1], i) => <BoxB key={"m" + i} a={[x0, RT, z0]} b={[x1, RT + 0.03, z1]} c="#363b44" o={mem} cast={false} />)}
        {Array.from({length: 10}, (_, i) => ROOF.x0 + 1.06 * (i + 1)).map((x) => <BoxB key={"l" + x} a={[x - 0.03, RT + 0.03, ROOF.z0]} b={[x + 0.03, RT + 0.036, ROOF.z1]} c="#5a6170" o={mem} cast={false} />)}
      </>
    ) : null}
    {ghost > 0.01 ? AREAS.map(([x0, x1, z0, z1], i) => <BoxB key={"g" + i} a={[x0, RT + 0.03, z0]} b={[x1, RT + 0.06, z1]} c={C.blue} e={C.blue} ei={0.6} o={0.4 * ghost} cast={false} />) : null}
  </group>
);

// Water coming through the porch slab into a bucket.
export const LEAK = {x: -1.8, z: 4.4};
export const Leak: React.FC<{o: number; f: number; drip?: number}> = ({o, f, drip = 1}) => {
  if (o <= 0.01) return null;
  const pts: V3[] = drip > 0.01 ? Array.from({length: 6}, (_, i) => [LEAK.x, YS - ((f * 0.045 + i / 6) % 1) * (YS - 0.3), LEAK.z] as V3) : [];
  return (
    <group>
      <Rev pos={[LEAK.x, 0, LEAK.z]} prof={[[0, 0], [0.17, 0], [0.22, 0.34]]} c="#4f78a8" o={o} seg={24} />
      <Rev pos={[LEAK.x, 0, LEAK.z]} prof={[[0, 0.2], [0.2, 0.2]]} c={C.water} o={0.8 * o} seg={24} cast={false} />
      <Rev pos={[LEAK.x, YS - 0.004, LEAK.z]} prof={[[0, 0], [0.45, 0]]} c="#4a4436" o={0.85 * o} seg={24} cast={false} />
      <Drops pts={pts} r={0.03} c="#9fd0ff" o={o * drip} max={6} />
    </group>
  );
};

/* ---------- the time line along the access road ---------- */

// Year n sits at z = zY(n) on the road's centre line. Rail A (cheap coating) above rail B (membrane).
export const TL = {x: (RD.x0 + RD.x1) / 2, z0: 4.6, dz: 1.4, n: 15, yA: 4.6, yB: 2.3, k: 45000, road: RD.FL + 0.32};
export const zY = (n: number) => TL.z0 - TL.dz * n;
export const yearPt = (n: number, y: number): V3 => [TL.x, y, zY(n)];

export const Rail: React.FC<{y: number; o?: number; k?: number; c?: string; n?: number}> = ({y, o = 1, k = 1, c = "#c9d3e0", n = TL.n}) => {
  if (o <= 0.01 || k <= 0.01) return null;
  const end = lerp(-0.4, n + 0.4, k);
  return (
    <group>
      <Rod a={yearPt(-0.4, y)} b={yearPt(end, y)} r={0.035} c={c} o={o} ei={0.3} />
      {Array.from({length: n + 1}, (_, i) => i)
        .filter((i) => i <= end)
        .map((i) => <Rod key={i} a={yearPt(i, y - 0.12)} b={yearPt(i, y + 0.12)} r={0.022} c={c} o={o} ei={0.3} />)}
    </group>
  );
};

// A cash flow: down (money out, red) or up (money in, green), length ∝ amount.
export const Flow: React.FC<{n: number; y: number; v: number; up?: boolean; c?: string; o?: number; s?: number; x?: number}> = ({n, y, v, up = false, c, o = 1, s = 1, x = TL.x}) => {
  if (o <= 0.01 || v * s <= 100) return null;
  return <Arrow3 from={[x, y, zY(n)]} dir={[0, up ? 1 : -1, 0]} len={(v / TL.k) * s} c={c ?? (up ? C.good : C.load)} w={0.075} o={o} />;
};

// A stack of notes standing on the road (1 lakh = 1 m); top = the part that is interest.
export const Stack: React.FC<{n: number; v: number; top?: number; c?: string; o?: number; x?: number}> = ({n, v, top = 0, c = "#4f9e72", o = 1, x = TL.x}) => {
  if (o <= 0.01 || v <= 100) return null;
  const z = zY(n), h = v / 100000, ht = top / 100000, y0 = TL.road;
  const bands = Math.floor((h - ht) / 0.2);
  return (
    <group>
      <BoxB a={[x - 0.35, y0, z - 0.45]} b={[x + 0.35, y0 + h - ht, z + 0.45]} c={c} o={o} />
      {Array.from({length: bands}, (_, i) => <BoxB key={i} a={[x - 0.36, y0 + (i + 1) * 0.2 - 0.012, z - 0.46]} b={[x + 0.36, y0 + (i + 1) * 0.2, z + 0.46]} c="#2f6b4a" o={o} cast={false} />)}
      {ht > 0.004 ? <BoxB a={[x - 0.35, y0 + h - ht, z - 0.45]} b={[x + 0.35, y0 + h, z + 0.45]} c={C.accent} e={C.accent} ei={0.35} o={o} /> : null}
    </group>
  );
};

/* ---------- the contractor's yard (next to the head office) ---------- */

export const YD = {x0: 0.4, x1: 8.0, z0: 18.4, z1: 24.2};
export const MIX_BUY: V3 = [2.8, 0, 21.6];
export const MIX_HIRE: V3 = [5.6, 0, 21.0];
export const Yard4: React.FC<{o?: number}> = ({o = 1}) => (
  <>
    <BoxB a={[YD.x0, 0, YD.z0]} b={[YD.x1, 0.02, YD.z1]} c="#334055" o={o} cast={false} />
    {[YD.x0, YD.x1].map((x) => <BoxB key={x} a={[x - 0.03, 0, YD.z0]} b={[x + 0.03, 1.2, YD.z1]} c="#6c7b91" o={o * 0.8} />)}
    <BoxB a={[YD.x0, 0, YD.z1 - 0.03]} b={[YD.x1, 1.2, YD.z1 + 0.03]} c="#6c7b91" o={o * 0.8} />
  </>
);

// A small concrete mixer: drum on a stand, two wheels, a tow bar.
export const Mixer: React.FC<{p: V3; c?: string; o?: number; rot?: number; spin?: number; e?: number}> = ({p, c = C.accent, o = 1, rot = 0, spin = 0, e = 0}) =>
  o <= 0.01 ? null : (
    <group position={p} rotation={[0, rot, 0]}>
      <BoxB a={[-0.55, 0.45, -0.12]} b={[0.55, 0.55, 0.12]} c="#4a5568" o={o} />
      <Rod a={[-0.4, 0.5, 0]} b={[-0.4, 1.0, 0]} r={0.05} c="#4a5568" o={o} ei={0} />
      <Rod a={[0.4, 0.5, 0]} b={[0.4, 1.0, 0]} r={0.05} c="#4a5568" o={o} ei={0} />
      <Rod a={[0.55, 0.5, 0]} b={[1.5, 0.35, 0]} r={0.04} c="#4a5568" o={o} ei={0} />
      {[-1, 1].map((s) => (
        <mesh key={s} position={[0, 0.32, s * 0.42]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.32, 0.32, 0.14, 18]} />
          <Mat c="#1d2230" o={o} />
        </mesh>
      ))}
      <group position={[0, 1.15, 0]} rotation={[0, spin, -0.55]}>
        <Rev prof={[[0, -0.5], [0.34, -0.5], [0.5, -0.15], [0.5, 0.12], [0.26, 0.48], [0.18, 0.48]]} c={c} o={o} seg={28} e={c} ei={0.15 + 0.5 * e} />
      </group>
    </group>
  );

/* ---------- traffic, farmland, the council board ---------- */

// Along the access road, t = 0 at the street, 1 at the far end.
export const roadZ = (t: number) => lerp(RD.zs - 0.5, RD.ze + 2, t);
export const Tractor: React.FC<{z: number; x?: number; o?: number}> = ({z, x = TL.x - 0.9, o = 1}) =>
  o <= 0.01 ? null : (
    <group position={[x, TL.road, z]}>
      <BoxB a={[-0.45, 0.45, -1.0]} b={[0.45, 1.05, 0.9]} c="#3f8f5a" o={o} />
      <BoxB a={[-0.5, 1.05, 0.0]} b={[0.5, 2.0, 0.9]} c="#2f6b46" o={o} />
      {[-1, 1].map((s) => (
        <mesh key={"r" + s} position={[s * 0.62, 0.62, 0.55]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.62, 0.62, 0.32, 20]} />
          <Mat c="#1d2230" o={o} />
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <mesh key={"f" + s} position={[s * 0.5, 0.36, -0.75]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.36, 0.36, 0.22, 18]} />
          <Mat c="#1d2230" o={o} />
        </mesh>
      ))}
      <BoxB a={[-0.9, 0.5, 1.4]} b={[0.9, 1.25, 3.6]} c="#8a6a45" o={o} />
    </group>
  );
export const Bus: React.FC<{z: number; x?: number; o?: number}> = ({z, x = TL.x + 0.95, o = 1}) =>
  o <= 0.01 ? null : (
    <group position={[x, TL.road, z]}>
      <BoxB a={[-1.15, 0.45, -4.6]} b={[1.15, 3.0, 4.6]} c="#d9a43a" o={o} />
      <BoxB a={[-1.17, 1.7, -4.3]} b={[1.17, 2.6, 4.0]} c={"#3a5f8c"} o={o} cast={false} />
      {[-3.2, 3.0].flatMap((zz) =>
        [-1, 1].map((s) => (
          <mesh key={zz + "_" + s} position={[s * 1.0, 0.45, zz]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.45, 0.45, 0.3, 18]} />
            <Mat c="#1d2230" o={o} />
          </mesh>
        )),
      )}
    </group>
  );

// Farmland behind the compound wall, up to the road; the strip taken for the road can glow red.
export const FIELD = {x0: -8, x1: 8.5, z0: -22.4, z1: -16.2};
export const Field: React.FC<{taken?: number; o?: number}> = ({taken = 0, o = 1}) => (
  <group>
    <BoxB a={[FIELD.x0, 0, FIELD.z0]} b={[FIELD.x1, 0.03, FIELD.z1]} c="#4a3a2a" o={o} cast={false} />
    {Array.from({length: 12}, (_, i) => FIELD.z0 + 0.3 + i * 0.5).map((z) => <BoxB key={z} a={[FIELD.x0 + 0.2, 0.03, z - 0.12]} b={[FIELD.x1 - 0.2, 0.16, z + 0.12]} c="#4f7d45" o={o} />)}
    {taken > 0.01 ? <BoxB a={[FIELD.x1, 0.0, FIELD.z0]} b={[RD.x0 - 0.3, 0.06, FIELD.z1]} c={C.load} e={C.load} ei={0.6} o={0.75 * taken} cast={false} /> : null}
  </group>
);

export const BOARD: V3 = [15.2, 0, -3.0];
export const CouncilBoard: React.FC<{o?: number; glow?: number}> = ({o = 1, glow = 0}) =>
  o <= 0.01 ? null : (
    <group position={BOARD} rotation={[0, -0.6, 0]}>
      <Rod a={[-0.8, 0, 0]} b={[-0.8, 2.2, 0]} r={0.06} c="#6c7b91" o={o} ei={0} />
      <Rod a={[0.8, 0, 0]} b={[0.8, 2.2, 0]} r={0.06} c="#6c7b91" o={o} ei={0} />
      <BoxB a={[-1.1, 1.3, -0.05]} b={[1.1, 2.4, 0.05]} c="#2f6fb0" e={C.blue} ei={0.3 + 0.6 * glow} o={o} />
    </group>
  );

// Dust drifting off the road over the plot.
export const dust = (f: number, o: number): V3[] =>
  o <= 0.01
    ? []
    : Array.from({length: 140}, (_, i) => {
        const ph = (f * 0.006 + rnd(i * 2.3)) % 1;
        return [RD.x0 - ph * 6.5, 0.3 + rnd(i * 5.1) * 1.6 + ph * 0.6, lerp(-12, 6, rnd(i * 7.7))] as V3;
      });

/* ---------- the wider bridge (a plan, shown as a blue ghost) ---------- */

export const BR = {x0: CUL.x0 - 2.0, x1: CUL.x1 + 2.0, z0: CANAL.z0 - 2.6, z1: CANAL.z1 + 2.6, y0: 0.7, y1: 1.15};
export const Bridge: React.FC<{o: number; truck?: number}> = ({o, truck = 0}) =>
  o <= 0.01 ? null : (
    <group>
      <BoxB a={[BR.x0, BR.y0, BR.z0]} b={[BR.x1, BR.y1, BR.z1]} c={C.blue} e={C.blue} ei={0.55} o={0.45 * o} cast={false} />
      {[BR.z0, BR.z1 - 0.6].map((z) => <BoxB key={z} a={[BR.x0, -0.6, z]} b={[BR.x1, BR.y0, z + 0.6]} c={C.blue} e={C.blue} ei={0.55} o={0.35 * o} cast={false} />)}
      {[BR.x0 + 0.1, BR.x1 - 0.1].map((x) => <Rod key={x} a={[x, BR.y1 + 0.9, BR.z0]} b={[x, BR.y1 + 0.9, BR.z1]} r={0.04} c={C.blue} o={0.6 * o} ei={0.6} />)}
      {truck > 0.01 ? (
        <group position={[TL.x, BR.y1, (BR.z0 + BR.z1) / 2]}>
          <BoxB a={[-1.1, 0.5, -3.2]} b={[1.1, 2.9, 1.5]} c={C.blue} e={C.blue} ei={0.5} o={0.42 * o * truck} cast={false} />
          <BoxB a={[-1.1, 0.5, 1.7]} b={[1.1, 2.4, 3.2]} c={C.blue} e={C.blue} ei={0.5} o={0.42 * o * truck} cast={false} />
          {[-2.4, 0.4, 2.5].flatMap((zz) => [-1, 1].map((sx) => (
            <mesh key={zz + "_" + sx} position={[sx * 0.98, 0.45, zz]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.45, 0.45, 0.3, 16]} />
              <meshStandardMaterial color={C.blue} emissive={C.blue} emissiveIntensity={0.5} transparent opacity={0.5 * o * truck} />
            </mesh>
          )))}
        </group>
      ) : null}
    </group>
  );

/* ---------- SITE LEDGER, Unit 4 ---------- */

export const SCP4 = ["intro", "decide", "tvm", "cfd", "equiv", "tax", "inflation", "public", "bc", "recap"];
export const LEDGER4: Entry[] = [
  {sc: "intro", i: 0, fr: 0.15, lab: "Year 0", k: "break", txt: "Cheap coating", amt: "₹28,000", v: 28000},
  {sc: "intro", i: 0, fr: 0.35, lab: "Year 4", k: "break", txt: "Leaking: re-coat", amt: "₹35,000", v: 35000},
  {sc: "intro", i: 0, fr: 0.55, lab: "Year 8", k: "break", txt: "Leaking again: re-coat", amt: "₹44,000", v: 44000},
  {sc: "decide", i: 5, fr: 0.3, lab: "Year 8", k: "note", txt: "Compared price tags only"},
  {sc: "cfd", i: 4, fr: 0.3, lab: "Year 8", k: "note", txt: "Both roofs on one time line"},
  {sc: "equiv", i: 9, fr: 0.3, lab: "Year 8", k: "fix", txt: "Membrane: lower annual worth"},
  {sc: "tax", i: 7, fr: 0.2, lab: "Contractor", k: "fix", txt: "Hire the mixer (after tax)"},
  {sc: "inflation", i: 1, fr: 0.5, lab: "Years 4, 8", k: "break", txt: "Re-coat budgets fell short"},
  {sc: "inflation", i: 3, fr: 0.5, lab: "Year 8", k: "fix", txt: "Costs grown, then discounted"},
  {sc: "public", i: 1, fr: 0.6, lab: "Council", k: "note", txt: "Road judged by public gain"},
  {sc: "bc", i: 7, fr: 0.4, lab: "Council", k: "fix", txt: "Culvert built: extra B/C 0.8"},
  {sc: "recap", i: 0, fr: 0.4, lab: "Year 8", k: "build", txt: "Membrane laid: 15 years"},
];
export const L4: React.FC<{sc: string; o?: number}> = ({sc, o = 1}) => <Ledger sc={sc} entries={LEDGER4} scp={SCP4} o={o} totalLab="SPENT ON THE ROOF" />;
