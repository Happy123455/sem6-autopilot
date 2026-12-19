// PPV Unit 3 additions: the compound wall at the back of the plot, laid brick by brick (the
// failed stack-bonded wall and its English-bond rebuild), the materials yard, the test bench,
// the site office, the contractor's office across the street, and LEDGER3.
import React, {useLayoutEffect, useRef} from "react";
import * as THREE from "three";
import {C, clamp01, lerp} from "./kit";
import {BoxB, Rod, Rev, V3, rnd, Mat, Drops} from "./k3";
import {mixc} from "./u4";
import {Segs} from "./u5w";
import {Entry, Ledger} from "./ppvw";
import {Bg2} from "./ppv2a";
import {Embank, Pavement, Canal, Culvert, BAL, CANAL_HOLE} from "./ppv2w";

/* ---------- the compound wall ---------- */
// One brick thick (190 mm), 1.8 m high, along the back boundary of the plot.
export const CW = {x0: -7.9, x1: 7.9, z: -15.1, H: 1.8, n: 18, ch: 0.1, t: 0.19};
const ZF = CW.z + CW.t / 2; // front face (towards the house)
export const BRICK = {good: ["#a9472f", "#ae4c33", "#a34430", "#b25036"], bad: ["#c98f62", "#cf966a", "#c48a5d", "#d29b6f"], wet: "#5c2d22"};
export const MORTAR = {good: "#8e959d", powder: "#ddd5c4"};

export type Br = {a: number; b: number; y0: number; y1: number; z0: number; z1: number; k: number; id: number; col?: string; s?: number; dy?: number; rx?: number; rz?: number; hide?: boolean};

// Brick layout. "stack": every vertical joint above the one below (the failed wall).
// "english": stretcher and header courses with a queen closer, so joints never line up.
export const layout = (bond: "stack" | "english", x0 = CW.x0, x1 = CW.x1, n = CW.n): Br[] => {
  const out: Br[] = [];
  let id = 0;
  const z = CW.z;
  for (let k = 0; k < n; k++) {
    const y0 = k * CW.ch + 0.005, y1 = y0 + 0.09;
    const push = (a: number, b: number, z0: number, z1: number) => {
      const bb = Math.min(b, x1);
      if (bb - a > 0.02) out.push({a, b: bb, y0, y1, z0, z1, k, id: id++});
    };
    if (bond === "stack" || k % 2 === 0) {
      for (let a = x0; a < x1 - 0.02; a += 0.2) {
        push(a, a + 0.19, z - 0.095, z - 0.005);
        push(a, a + 0.19, z + 0.005, z + 0.095);
      }
    } else {
      push(x0, x0 + 0.045, z - 0.095, z + 0.095);
      for (let a = x0 + 0.055; a < x1 - 0.02; a += 0.1) push(a, a + 0.09, z - 0.095, z + 0.095);
    }
  }
  return out;
};
export const OLD = layout("stack");
export const NEW = layout("english");

// Many bricks in one draw call, each with its own colour, scale and drop.
export const Bricks: React.FC<{list: Br[]; o?: number; max?: number; e?: string; ei?: number}> = ({list, o = 1, max = 3200, e, ei = 0}) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    if (!m.instanceColor) {
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
      (m.material as THREE.Material).needsUpdate = true;
    }
    const t = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
    let n = 0;
    for (const br of list) {
      if (br.hide || n >= max) continue;
      eu.set(br.rx ?? 0, 0, br.rz ?? 0);
      q.setFromEuler(eu);
      const sc = br.s ?? 1;
      p.set((br.a + br.b) / 2, (br.y0 + br.y1) / 2 + (br.dy ?? 0), (br.z0 + br.z1) / 2);
      s.set((br.b - br.a) * sc, (br.y1 - br.y0) * sc, (br.z1 - br.z0) * sc);
      t.compose(p, q, s);
      m.setMatrixAt(n, t);
      c.set(br.col ?? BRICK.good[0]);
      m.setColorAt(n, c);
      n++;
    }
    m.count = n;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });
  if (o <= 0.01) return null;
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, max]} castShadow receiveShadow frustumCulled={false}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial key={o < 0.999 ? "t" : "o"} color="#ffffff" roughness={0.92} metalness={0} transparent={o < 0.999} opacity={o} depthWrite={o >= 0.999} emissive={e ?? "#000000"} emissiveIntensity={ei} />
    </instancedMesh>
  );
};

// Which bricks fall out of the crumbling corner, and when (0…1 of the crumble progress).
const FALLS = OLD.filter((b) => b.a > 6.5 && b.k >= 1 && b.k <= 6 && b.z0 > CW.z - 0.01 && rnd(b.id * 3.7) < 0.35).map((b, i) => ({id: b.id, t0: rnd(b.id) * 0.6, side: rnd(b.id + 5) - 0.5, i}));
const FALL_ID = new Map(FALLS.map((f) => [f.id, f]));
// The crack in the old wall runs down this vertical joint.
export const CRACK_X = CW.x0 + 64 * 0.2 + 0.195; // = 5.095
// The sample panel relaid in English bond (Works scene): old bricks 56…63, so its edges are old joints.
export const PANEL = {a: CW.x0 + 56 * 0.2, b: CW.x0 + 63 * 0.2 + 0.19};
const PANEL_BR = layout("english", PANEL.a, PANEL.b).map((b) => ({...b, id: b.id + 9000}));

export type WallP = {
  kind?: "old" | "new";
  built?: number; // 0…1 of the courses, laid left to right within a course
  down?: number; // 0…1 demolished from the top
  damp?: number;
  crumble?: number;
  powder?: number;
  crack?: number;
  panelOut?: number; // 0…1: old bricks in the sample panel taken out, top down
  panel?: number; // 0…1: the sample panel relaid course by course (old wall only)
  panelWet?: number;
  hlJoint?: number; // glow the vertical joint line the crack follows
  coping?: number;
  o?: number;
  f?: number; // frame, for dust
};

const colOf = (b: Br, pal: string[]) => pal[Math.floor(rnd(b.id * 1.31) * pal.length)];

export const Wall: React.FC<WallP> = ({kind = "old", built = 1, down = 0, damp = 0, crumble = 0, powder = 0, crack = 0, panelOut = 0, panel = 0, panelWet = 0, hlJoint = 0, coping = 0, o = 1, f = 0}) => {
  if (o <= 0.01) return null;
  const src = kind === "old" ? OLD : NEW;
  const pal = kind === "old" ? BRICK.bad : BRICK.good;
  const L = CW.x1 - CW.x0;
  const kk = built * CW.n; // courses laid (fractional)
  const top = Math.floor(CW.n * (1 - down) + 1e-6); // courses still standing
  const hTop = Math.min(kk, top) * CW.ch;
  const inPanel = (b: Br) => (a => a > PANEL.a && a < PANEL.b)((b.a + b.b) / 2);
  const list: Br[] = [];
  for (const b of src) {
    if (b.k >= top) continue;
    if (b.k > kk || (b.k === Math.floor(kk) && (b.a - CW.x0) / L > kk - Math.floor(kk))) continue;
    if (kind === "old" && inPanel(b) && (panel > 0.001 || b.k >= CW.n * (1 - panelOut))) continue;
    let col = colOf(b, pal);
    const yr = (b.y0 + b.y1) / 2 / CW.H;
    const thr = 0.12 + yr * 0.8 + 0.1 * Math.sin(b.a * 0.9 + 1.3) + 0.06 * (rnd(b.id * 2.17) - 0.5);
    if (damp > 0) col = mixc(col, BRICK.wet, 0.6 * clamp01((damp - thr) * 5));
    const out: Br = {...b, col};
    const fl = FALL_ID.get(b.id);
    if (fl && crumble > 0) {
      const t = clamp01((crumble - fl.t0) / 0.4);
      if (t > 0) {
        const g = t * t;
        out.dy = -g * (b.y0 - 0.004);
        out.rz = fl.side * 1.2 * t;
        out.rx = -0.8 * t;
        out.z0 += 0.35 * t * (1 + fl.side);
        out.z1 += 0.35 * t * (1 + fl.side);
        out.a += fl.side * 0.3 * t;
        out.b += fl.side * 0.3 * t;
        out.s = 1 - 0.25 * t;
        out.col = mixc(col, "#8a6a52", 0.4 * t);
        if (t > 0.25) list.push({...b, z0: CW.z + 0.002, z1: CW.z + 0.0905, id: b.id + 50000, col: "#2a1a14"});
      }
    } else if (kind === "old" && crumble > 0 && b.a > 6.2 && b.k < 9 && rnd(b.id * 5.3) < 0.3) {
      // eaten away: the brick shrinks but keeps its face in line; the dark, empty joint shows round it
      const sc = 1 - 0.18 * clamp01(crumble * 2), dz = ((1 - sc) * (b.z1 - b.z0)) / 2;
      out.s = sc;
      out.z0 += dz;
      out.z1 += dz;
      if (b.z1 > CW.z + 0.05) list.push({...b, z0: CW.z + 0.002, z1: CW.z + 0.092, id: b.id + 60000, col: "#3a2218"});
    }
    list.push(out);
  }
  // the relaid sample panel (English bond, good bricks, soaked)
  if (kind === "old" && panel > 0.001) {
    const pk = panel * CW.n;
    for (const b of PANEL_BR) {
      const a = (b.a + b.b) / 2;
      if (b.k >= top) continue;
      if (b.k > pk || (b.k === Math.floor(pk) && (a - PANEL.a) / (PANEL.b - PANEL.a) > pk - Math.floor(pk))) continue;
      const col = mixc(colOf(b, BRICK.good), "#6e2c20", 0.35 * panelWet);
      list.push({...b, col});
    }
  }
  const mortar = kind === "old" ? mixc(MORTAR.good, MORTAR.powder, clamp01(powder * 1.4)) : MORTAR.good;
  const crackLen = clamp01(crack);
  const yTopOld = Math.min(top, CW.n) * CW.ch;
  const cpts: V3[] = [];
  if (kind === "old" && crackLen > 0) {
    const yA = yTopOld - 0.02, yB = 0.25;
    const yEnd = yA + (yB - yA) * crackLen;
    for (let i = 0; i <= 24; i++) {
      const y = yA + (yEnd - yA) * (i / 24);
      cpts.push([CRACK_X + (rnd(i * 3.3) - 0.5) * 0.012, y, ZF + 0.004]);
    }
  }
  const dust: V3[] = [];
  if (kind === "old" && powder > 0.05) {
    for (let i = 0; i < 90; i++) {
      const x = CW.x0 + 1 + rnd(i * 1.7) * 13;
      const yS = 0.2 + rnd(i * 2.9) * 1.5;
      const ph = ((f * 0.012 + rnd(i * 4.1)) % 1);
      dust.push([x, Math.max(0.01, yS - ph * yS), ZF + 0.02 + ph * 0.25]);
    }
  }
  const mo = o;
  const hPan = kind === "old" ? (panel > 0.001 ? Math.min(panel * CW.n, top) * CW.ch : Math.min(CW.n * (1 - panelOut), top) * CW.ch) : hTop;
  const core = (a: number, b: number, h: number, k: string) => (h > 0.005 ? <BoxB key={k} a={[a, 0, CW.z - 0.089]} b={[b, h, CW.z + 0.089]} c={mortar} o={mo} /> : null);
  return (
    <group>
      {kind === "old" ? [core(CW.x0 + 0.003, PANEL.a - 0.005, hTop, "l"), core(PANEL.a - 0.005, PANEL.b + 0.005, hPan, "m"), core(PANEL.b + 0.005, CW.x1 - 0.003, hTop, "r")] : core(CW.x0 + 0.003, CW.x1 - 0.003, hTop, "a")}
      <Bricks list={list} o={o} />
      {kind === "old" && panelOut > 0.01 && panel < 0.999 && hTop - hPan > 0.01 ? <BoxB a={[PANEL.a, hPan, CW.z - 0.094]} b={[PANEL.b, hTop, CW.z - 0.088]} c="#3d2b22" o={o} /> : null}
      {coping > 0.01 ? <BoxB a={[CW.x0 - 0.03, CW.H, CW.z - 0.13]} b={[CW.x1 + 0.03, CW.H + 0.075, CW.z + 0.13]} c="#a9b2bf" o={o * coping} /> : null}
      {cpts.length > 1 ? <Segs s={cpts.slice(1).map((p, i) => [cpts[i], p] as [V3, V3])} r={0.016} c={C.load} o={o} ei={0.6} /> : null}
      {hlJoint > 0.01 ? <BoxB a={[CRACK_X - 0.006, 0, ZF]} b={[CRACK_X + 0.006, yTopOld, ZF + 0.006]} c={C.accent} e={C.accent} ei={0.8} o={hlJoint} cast={false} /> : null}
      {dust.length ? <Drops pts={dust} r={0.008} c={MORTAR.powder} o={clamp01(powder * 2) * o} max={90} /> : null}
    </group>
  );
};

// A crack that has to turn: down one head joint of the panel, along the bed joint to the next one,
// and so on, stopping after a few courses. g = 0…1 grows it.
const jointsOf = (k: number) => {
  const row = PANEL_BR.filter((b) => b.k === k && b.z1 > CW.z).sort((p, q) => p.a - q.a);
  return row.slice(1).map((b, i) => (row[i].b + b.a) / 2);
};
export const TURN: V3[] = (() => {
  const z = ZF + 0.004;
  let x = jointsOf(CW.n - 1).reduce((a, j) => (Math.abs(j - 4.0) < Math.abs(a - 4.0) ? j : a), 99);
  let y = CW.H - 0.005;
  const pts: V3[] = [[x, y, z]];
  for (let s = 0; s < 4; s++) {
    const k = CW.n - 1 - s;
    y = k * CW.ch;
    pts.push([x, y, z]);
    if (s === 3) break;
    const nx = jointsOf(k - 1).reduce((a, j) => (Math.abs(j - x) > 0.01 && Math.abs(j - x) < Math.abs(a - x) ? j : a), 99);
    pts.push([nx, y, z]);
    x = nx;
  }
  pts.push([x + 0.06, y, z]);
  return pts;
})();
export const turnCrack = (g: number): V3[] => TURN.slice(0, Math.max(2, Math.ceil(TURN.length * clamp01(g))));

/* ---------- the yard ---------- */

export const YARD = {
  stack: {x0: -6.6, x1: -5.0, z0: -12.8, z1: -11.95},
  sand: [-3.6, -12.3] as [number, number],
  cement: [-2.1, -12.4] as [number, number],
  drum: [-0.9, -12.25] as [number, number],
  tub: {x0: 0.3, x1: 1.5, z0: -13.7, z1: -13.0},
  board: [0.2, -11.6] as [number, number],
  bench: {x0: -4.7, x1: -3.1, z0: -10.35, z1: -9.75, y: 0.8},
  office: {x0: -7.8, x1: -5.4, z0: -9.6, z1: -7.6, h: 2.3},
};

const STACK: Br[] = (() => {
  const out: Br[] = [];
  const {x0, z0} = YARD.stack;
  let id = 5000;
  for (let k = 0; k < 7; k++)
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 4; j++) {
        const a = x0 + i * 0.2, z = z0 + j * 0.21;
        out.push({a, b: a + 0.19, y0: k * 0.095, y1: k * 0.095 + 0.09, z0: z, z1: z + 0.09 + 0.1, k, id: id++});
      }
  return out;
})();

export const Yard: React.FC<{o?: number; stackCol?: "good" | "bad"; tub?: number; tubBricks?: number; sand?: number; bags?: number; drum?: number; board?: number; hl?: string; hlO?: number}> = ({o = 1, stackCol = "good", tub = 1, tubBricks = 0, sand = 1, bags = 1, drum = 1, board = 1}) => {
  if (o <= 0.01) return null;
  const pal = stackCol === "good" ? BRICK.good : BRICK.bad;
  const st = STACK.map((b) => ({...b, z1: b.z0 + 0.19, col: colOf(b, pal)}));
  const [sx, sz] = YARD.sand, [cx, cz] = YARD.cement, [dx, dz] = YARD.drum, [bx, bz] = YARD.board;
  const T = YARD.tub;
  return (
    <group>
      <Bricks list={st} o={o} max={240} />
      {sand > 0.01 ? <Rev prof={[[0, 0], [0.9, 0], [0.06, 0.55], [0, 0.56]]} pos={[sx, 0, sz]} c="#c9a26b" o={o * sand} seg={32} /> : null}
      {bags > 0.01
        ? Array.from({length: 6}, (_, i) => {
            const r = Math.floor(i / 3), c = i % 3;
            return <BoxB key={i} a={[cx - 0.45 + c * 0.32, r * 0.13, cz - 0.22 + (r ? 0.04 : 0)]} b={[cx - 0.15 + c * 0.32, r * 0.13 + 0.12, cz + 0.22 + (r ? 0.04 : 0)]} c="#d7dbe2" o={o * bags} />;
          })
        : null}
      {drum > 0.01 ? <Rev prof={[[0, 0], [0.3, 0], [0.3, 0.88], [0, 0.88]]} pos={[dx, 0, dz]} c="#3f6fb8" o={o * drum} seg={28} /> : null}
      {tub > 0.01 ? (
        <group>
          <BoxB a={[T.x0, 0, T.z0]} b={[T.x1, 0.42, T.z0 + 0.04]} c="#6d7b8f" o={o * tub} />
          <BoxB a={[T.x0, 0, T.z1 - 0.04]} b={[T.x1, 0.42, T.z1]} c="#6d7b8f" o={o * tub} />
          <BoxB a={[T.x0, 0, T.z0]} b={[T.x0 + 0.04, 0.42, T.z1]} c="#6d7b8f" o={o * tub} />
          <BoxB a={[T.x1 - 0.04, 0, T.z0]} b={[T.x1, 0.42, T.z1]} c="#6d7b8f" o={o * tub} />
          <BoxB a={[T.x0 + 0.04, 0.33, T.z0 + 0.04]} b={[T.x1 - 0.04, 0.35, T.z1 - 0.04]} c={C.water} e={C.water} ei={0.3} o={0.75 * o * tub} cast={false} />
          {tubBricks > 0.01
            ? Array.from({length: 8}, (_, i) => {
                const a = T.x0 + 0.08 + (i % 4) * 0.27, z = T.z0 + 0.1 + Math.floor(i / 4) * 0.28;
                const y = lerp(0.9, 0.08, clamp01(tubBricks * 1.6 - (i % 4) * 0.12));
                return <BoxB key={i} a={[a, y, z]} b={[a + 0.19, y + 0.09, z + 0.09]} c={BRICK.good[i % 4]} o={o} />;
              })
            : null}
        </group>
      ) : null}
      {board > 0.01 ? (
        <group>
          <BoxB a={[bx - 0.6, 0, bz - 0.45]} b={[bx + 0.6, 0.04, bz + 0.45]} c="#7a6a58" o={o * board} />
          <Rev prof={[[0, 0], [0.48, 0], [0.3, 0.09], [0, 0.11]]} pos={[bx, 0.04, bz]} c={MORTAR.good} o={o * board} seg={24} />
        </group>
      ) : null}
    </group>
  );
};

// Test bench beside the brick stack, with a good and a bad brick.
export const Bench: React.FC<{o?: number}> = ({o = 1}) => {
  if (o <= 0.01) return null;
  const B = YARD.bench;
  return (
    <group>
      <BoxB a={[B.x0, B.y - 0.05, B.z0]} b={[B.x1, B.y, B.z1]} c="#8b6f52" o={o} />
      {[B.x0 + 0.06, B.x1 - 0.1].flatMap((x) => [B.z0 + 0.05, B.z1 - 0.09].map((z) => <BoxB key={x + "," + z} a={[x, 0, z]} b={[x + 0.05, B.y - 0.05, z + 0.05]} c="#6f5640" o={o} />))}
    </group>
  );
};

// The site office (a tin hut), with its own light for the overheads scene.
export const Office: React.FC<{o?: number; glow?: number}> = ({o = 1, glow = 0}) => {
  if (o <= 0.01) return null;
  const F = YARD.office;
  return (
    <group>
      <BoxB a={[F.x0, 0, F.z0]} b={[F.x1, F.h, F.z1]} c="#7d8ba0" o={o} e={C.accent} ei={0.35 * glow} />
      <BoxB a={[F.x0 - 0.15, F.h, F.z0 - 0.15]} b={[F.x1 + 0.15, F.h + 0.08, F.z1 + 0.15]} c="#5d6b80" o={o} />
      <BoxB a={[F.x0 + 0.4, 0, F.z1]} b={[F.x0 + 1.2, 2.0, F.z1 + 0.04]} c="#4a3a2c" o={o} cast={false} />
      <BoxB a={[F.x0 + 1.6, 1.0, F.z1]} b={[F.x1 - 0.3, 1.7, F.z1 + 0.04]} c={glow > 0.05 ? C.accent : "#3a5f8c"} e={C.accent} ei={0.9 * glow} o={o} cast={false} />
    </group>
  );
};

// The contractor's head office, across the street from the plot.
export const HQ = {x0: -6.5, x1: -0.5, z0: 19, z1: 24, h: 6.4};
export const HeadOffice: React.FC<{o?: number; glow?: number}> = ({o = 1, glow = 0}) => {
  if (o <= 0.01) return null;
  const {x0, x1, z0, z1, h} = HQ;
  return (
    <group>
      <BoxB a={[x0, 0, z0]} b={[x1, h, z1]} c="#8f9fb6" o={o} e={C.accent} ei={0.25 * glow} />
      <BoxB a={[x0 - 0.2, h, z0 - 0.2]} b={[x1 + 0.2, h + 0.15, z1 + 0.2]} c="#6c7b91" o={o} />
      {[1.0, 4.0].flatMap((y) =>
        [0, 1, 2, 3].map((i) => <BoxB key={y + "-" + i} a={[x0 + 0.6 + i * 1.4, y, z0 - 0.03]} b={[x0 + 1.5 + i * 1.4, y + 1.2, z0]} c={glow > 0.05 ? C.accent : "#3a5f8c"} e={C.accent} ei={0.9 * glow} o={o} cast={false} />),
      )}
    </group>
  );
};

/* ---------- the U3 world ---------- */

export const Bg3: React.FC<{family?: number; extras?: boolean}> = ({family = 0, extras = true}) => (
  <>
    <Bg2 holes={[CANAL_HOLE]} hillCut={1} family={family} extras={extras} />
    <Embank c={C.soil} />
    <Pavement />
    <Canal d={BAL} water={1} />
    <Culvert d={BAL} />
  </>
);

/* ---------- SITE LEDGER, Unit 3 ---------- */

export const SCP3 = ["intro", "spec", "types", "materials", "works", "sor", "rate", "quantities", "overheads", "recap"];
export const LEDGER3: Entry[] = [
  {sc: "intro", i: 2, fr: 0.1, lab: "Year 2", k: "build", txt: "Wall built from a one-line contract"},
  {sc: "intro", i: 4, fr: 0.3, lab: "Year 2", k: "break", txt: "Wall pulled down, rebuilt", amt: "₹38,000", v: 38000},
  {sc: "spec", i: 0, fr: 0.6, lab: "Year 2", k: "fix", txt: "Specification written first"},
  {sc: "types", i: 4, fr: 0.5, lab: "Year 2", k: "fix", txt: "Detailed spec in the contract"},
  {sc: "materials", i: 6, fr: 0.4, lab: "Year 2", k: "fix", txt: "Bricks checked on site"},
  {sc: "works", i: 6, fr: 0.6, lab: "Year 2", k: "fix", txt: "Soak · cure · stagger"},
  {sc: "sor", i: 3, fr: 0.55, lab: "Year 2", k: "break", txt: "Budget from old SOR: short", amt: "₹6,500", v: 6500},
  {sc: "sor", i: 6, fr: 0.3, lab: "Year 2", k: "fix", txt: "Rate analysed at market prices"},
  {sc: "rate", i: 2, fr: 0.5, lab: "Year 2", k: "note", txt: "A rate is a recipe for one unit"},
  {sc: "quantities", i: 8, fr: 0.5, lab: "Year 2", k: "note", txt: "Labour from the data book"},
  {sc: "overheads", i: 6, fr: 0.4, lab: "Year 2", k: "fix", txt: "+ Overheads and profit"},
  {sc: "recap", i: 0, fr: 0.4, lab: "Year 2", k: "build", txt: "Wall rebuilt, as written"},
];
export const L3: React.FC<{sc: string; o?: number}> = ({sc, o = 1}) => <Ledger sc={sc} entries={LEDGER3} scp={SCP3} o={o} />;

export {Rod, Mat};
