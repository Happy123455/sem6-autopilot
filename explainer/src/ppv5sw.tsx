// PPV Unit 5, short version: the same house and plot in daylight, with no panels at all.
// Money is a real pile of notes in the yard; people walk; captions are a few plain words at a time.
import React, {useMemo} from "react";
import * as THREE from "three";
import {AbsoluteFill, interpolate, staticFile, useCurrentFrame} from "remotion";
import {Audio} from "@remotion/media";
import {ThreeCanvas} from "@remotion/three";
import {useThree} from "@react-three/fiber";
import {TransitionSeries, linearTiming} from "@remotion/transitions";
import {fade} from "@remotion/transitions/fade";
import {C, F, SceneCtx, clamp01, lerp, useS} from "./kit";
import {BoxB, Rod, Rev, Mat, V3, Cam, rnd} from "./k3";
import {FontGate, TR, Timing} from "./Video";
import {House, HX, HZ, PH, Neighbour, Hostel, Tree, HC} from "./ppvw";
import {Roof, Porch, Stair, YS, ST, PSLAB} from "./ppv2w";
import {Wall} from "./ppv3w";
import {RoofFinish} from "./ppv4w";
import {mixc} from "./u4";

export const RT = YS + ST; // roof top
export const mixv = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/* ---------- daylight canvas ---------- */

const CamSync: React.FC<{cam: Cam}> = ({cam}) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  camera.position.set(...cam.pos);
  camera.fov = cam.fov;
  camera.near = 0.1;
  camera.far = 1000;
  camera.lookAt(...cam.look);
  camera.updateProjectionMatrix();
  return null;
};

// tone: 0 = midday, 1 = sunset. sunA turns the sun round the plot (time-lapse shadows).
export const sky = (tone: number) => ({
  top: mixc("#6fa6dc", "#3f4f86", tone),
  mid: mixc("#a9cdf0", "#e0927a", tone),
  low: mixc("#e3eef7", "#f6c98d", tone),
});
export const DayWorld: React.FC<{cam: Cam; sunA?: number; tone?: number; rain?: number; children: React.ReactNode}> = ({cam, sunA = 0.65, tone = 0, rain = 0, children}) => {
  const s0 = sky(tone);
  const s = {top: mixc(s0.top, "#6d7682", rain), mid: mixc(s0.mid, "#9aa2ac", rain), low: mixc(s0.low, "#b9bec4", rain)};
  const el = lerp(1.0, 0.32, tone); // sun elevation
  const R = 40;
  const sun: V3 = [R * Math.cos(el) * Math.sin(sunA), R * Math.sin(el), R * Math.cos(el) * Math.cos(sunA)];
  return (
    <AbsoluteFill>
      <div style={{position: "absolute", inset: 0, background: `linear-gradient(180deg, ${s.top} 0%, ${s.mid} 45%, ${s.low} 70%)`}} />
      <ThreeCanvas width={1920} height={1080} shadows gl={{antialias: true, alpha: true}} style={{position: "absolute", inset: 0}} camera={{fov: cam.fov, position: cam.pos, near: 0.1, far: 1000}}>
        <CamSync cam={cam} />
        <fog attach="fog" args={[s.low, 70, 210]} />
        <hemisphereLight args={[mixc("#dfeeff", "#ffd2a8", tone), "#5d6b3a", lerp(1.0, 0.7, tone)]} />
        <directionalLight position={sun} intensity={lerp(2.7, 2.0, tone) * (1 - 0.65 * rain)} color={mixc("#fff4e0", "#ffb36b", tone)} castShadow shadow-mapSize-width={4096} shadow-mapSize-height={4096}
          shadow-bias={-0.0004} shadow-normalBias={0.04} shadow-camera-left={-34} shadow-camera-right={34} shadow-camera-top={34} shadow-camera-bottom={-34} shadow-camera-near={1} shadow-camera-far={120} />
        <directionalLight position={[-sun[0], 10, -sun[2]]} intensity={0.35} color="#bcd4ff" />
        {children}
      </ThreeCanvas>
    </AbsoluteFill>
  );
};

/* ---------- the plot, the street, the neighbourhood ---------- */

export const GRASS = "#86a85a", LAWN = "#93b865", ROAD = "#5d6066", PAVE = "#c9c2b4";
export const RD = {x0: 9.5, x1: 13.5}; // the council road along the side of the plot
export const GATE = {x0: -2.2, x1: 0.8, z: 6.4};
export const BANK = {x0: 3, x1: 9.5, z0: 19.2, z1: 25};
export const SHOP = {x0: -15.5, x1: -9.5, z0: 18.2, z1: 23.2};

const Ground: React.FC = () => (
  <>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
      <planeGeometry args={[600, 600]} />
      <meshStandardMaterial color={GRASS} roughness={1} metalness={0} />
    </mesh>
    {/* our lawn */}
    <BoxB a={[-8, -0.01, -15.1]} b={[8, 0.012, 6.3]} c={LAWN} cast={false} r={1} />
  </>
);

export const Street: React.FC<{gateGlow?: number}> = () => (
  <group>
    <Ground />
    {/* footpaths and the road in front */}
    <BoxB a={[-60, 0, 8.6]} b={[60, 0.09, 9.7]} c={PAVE} cast={false} r={1} />
    <BoxB a={[-60, 0, 16.3]} b={[60, 0.09, 17.4]} c={PAVE} cast={false} r={1} />
    <BoxB a={[-60, 0, 9.7]} b={[60, 0.03, 16.3]} c={ROAD} cast={false} r={1} />
    {Array.from({length: 24}, (_, i) => <BoxB key={i} a={[-58 + i * 5, 0.03, 12.9]} b={[-56 + i * 5, 0.04, 13.1]} c="#efeee6" cast={false} r={1} />)}
    {/* the council road along the side */}
    <BoxB a={[RD.x0, 0, -70]} b={[RD.x1, 0.03, 9.7]} c={ROAD} cast={false} r={1} />
    {Array.from({length: 14}, (_, i) => <BoxB key={"s" + i} a={[11.4, 0.03, 6 - i * 5]} b={[11.6, 0.04, 4 - i * 5]} c="#efeee6" cast={false} r={1} />)}
    {/* gate path to the porch */}
    <BoxB a={[GATE.x0 + 0.3, 0, PSLAB.z1]} b={[GATE.x1 - 0.3, 0.03, 8.6]} c={PAVE} cast={false} r={1} />
    {/* low front wall with a gate gap, hedges on the sides */}
    {[[-8.1, GATE.x0], [GATE.x1, 8.1]].map(([a, b], i) => <BoxB key={"fw" + i} a={[a, 0, 6.25]} b={[b, 0.5, 6.55]} c="#c7b190" />)}
    {[GATE.x0 - 0.2, GATE.x1].map((x) => <BoxB key={"gp" + x} a={[x, 0, 6.2]} b={[x + 0.2, 0.8, 6.6]} c="#b59c7a" />)}
    {[-8.1, 8.1].map((x) => <BoxB key={"h" + x} a={[x - 0.25, 0, -15]} b={[x + 0.25, 0.9, 6.2]} c="#4f7a3c" r={1} />)}
    <Wall kind="new" built={1} coping={1} />
    <Tree p={[-12.5, 0, 3.5]} s={0.9} />
    <Tree p={[12.5 + 3, 0, 3]} s={0.85} />
    <Tree p={[-26, 0, 5]} />
    <Tree p={[24, 0, 7]} s={0.9} />
    <Tree p={[-21.5, 0, -8]} s={0.9} />
    <Tree p={[-5, 0, 20]} s={0.8} />
    <Tree p={[16, 0, 21]} s={0.95} />
    <Tree p={[-30, 0, -20]} s={1.1} />
    <Tree p={[30, 0, -18]} s={1.1} />
  </group>
);

// The house as it stands in year 20 (roof membrane from Unit 4). lift raises the roof away.
export const Home: React.FC<{lift?: number; roofO?: number; floor?: number; cracks?: number; fade?: number; rust?: number; hl?: number; mem?: number; coat?: number; wear?: number; pond?: number}> = ({lift = 0, roofO = 1, floor = 0, cracks = 0, fade = 0, rust = 0, hl = 0, mem = 1, coat = 0, wear = 0, pond = 0}) => (
  <group>
    <House H={3.6} wallC={mixc(mixc("#e2c9a2", "#c9bba5", fade), "#ffd27a", hl * 0.5)} />
    <Porch />
    <Stair />
    {roofO > 0.01 ? (
      <group position={[0, lift, 0]}>
        <Roof o={roofO} />
        {roofO > 0.98 ? <RoofFinish mem={mem} coat={coat} wear={wear} pond={pond} /> : null}
      </group>
    ) : null}
    {floor > 0.01 ? <Rooms o={floor} /> : null}
    {cracks > 0.01 ? <WallCracks k={cracks} /> : null}
    {rust > 0.01 ? <Grille rust={rust} /> : null}
  </group>
);

// Inside: a tiled floor, a bed and a table, so the two rooms read as rooms.
const Rooms: React.FC<{o: number}> = ({o}) => (
  <group>
    <BoxB a={[-HX + 0.15, PH - 0.02, -HZ + 0.15]} b={[HX - 0.15, PH + 0.01, HZ - 0.15]} c="#d9cfbd" o={o} cast={false} />
    <BoxB a={[-4.6, PH, -2.2]} b={[-2.7, PH + 0.5, -0.3]} c="#7c8fb0" o={o} />
    <BoxB a={[-4.6, PH + 0.5, -2.2]} b={[-4.3, PH + 1.0, -0.3]} c="#6b4a35" o={o} />
    <BoxB a={[1.4, PH, -1.6]} b={[3.0, PH + 0.75, -0.6]} c="#8a6a45" o={o} />
    <BoxB a={[3.6, PH, -2.2]} b={[4.6, PH + 1.8, -1.7]} c="#9a7b58" o={o} />
  </group>
);

const CRACKS: V3[][] = [
  [[3.6, PH + 3.3, HZ + 0.16], [3.75, PH + 2.9, HZ + 0.16], [3.65, PH + 2.5, HZ + 0.16], [3.85, PH + 2.1, HZ + 0.16]],
  [[-0.6, PH + 0.4, HZ + 0.16], [-0.4, PH + 0.9, HZ + 0.16], [-0.55, PH + 1.3, HZ + 0.16]],
  [[HX + 0.16, PH + 3.2, 1.4], [HX + 0.16, PH + 2.7, 1.2], [HX + 0.16, PH + 2.3, 1.45]],
];
const WallCracks: React.FC<{k: number}> = ({k}) => (
  <>
    {CRACKS.map((l, j) =>
      l.slice(1).map((q, i) => <Rod key={j + "_" + i} a={l[i]} b={mixv(l[i], q, clamp01(k * l.length - i))} r={0.025} c="#3a2a22" e={C.load} ei={0.25 * k} m={0} />),
    )}
  </>
);

// The front window's grille (rusts).
const Grille: React.FC<{rust: number}> = ({rust}) => {
  const c = mixc("#5a6470", "#9a4a22", rust);
  return (
    <>
      {[2.1, 2.5, 2.9].map((x) => <Rod key={x} a={[x, PH + 0.9, HZ + 0.2]} b={[x, PH + 2.1, HZ + 0.2]} r={0.025} c={c} ei={0} m={0.3} />)}
      <Rod a={[1.9, PH + 1.5, HZ + 0.2]} b={[3.1, PH + 1.5, HZ + 0.2]} r={0.025} c={c} ei={0} m={0.3} />
    </>
  );
};

export const NEIGH = {x: -17, z: -1};
export const Hood: React.FC<{neighGlow?: number; hostelGlow?: number; fieldGlow?: number}> = ({neighGlow = 0, hostelGlow = 0, fieldGlow = 0}) => (
  <group>
    <Neighbour glow={neighGlow} />
    <group position={[0, 0, 3]}>
      <Hostel />
      {hostelGlow > 0.01 ? <BoxB a={[13.85, 0, -5.65]} b={[22.15, 10.05, 1.65]} c={C.accent} e={C.accent} ei={0.8} o={0.3 * hostelGlow} cast={false} /> : null}
    </group>
    <Farm glow={fieldGlow} />
  </group>
);

export const FIELD = {x0: -8, x1: 8.5, z0: -24, z1: -16.2};
const Farm: React.FC<{glow: number}> = ({glow}) => (
  <group>
    <BoxB a={[FIELD.x0 - 20, 0, FIELD.z0 - 10]} b={[FIELD.x1, 0.02, FIELD.z1]} c="#7a6243" cast={false} r={1} />
    {Array.from({length: 26}, (_, i) => FIELD.z0 - 9.5 + i * 0.6).map((z) => (
      <BoxB key={z} a={[FIELD.x0 - 19.6, 0.02, z - 0.14]} b={[FIELD.x1 - 0.3, 0.32, z + 0.14]} c={mixc("#6f9a3e", "#ffd166", glow * 0.7)} e={glow > 0.01 ? C.accent : undefined} ei={0.3 * glow} r={1} />
    ))}
  </group>
);

/* ---------- people ---------- */

const SKIN = "#c58c63";
export type Look = {shirt?: string; pants?: string; hair?: string};
export const Man: React.FC<{p: V3; rot?: number; ph?: number; walk?: number; o?: number; s?: number; carry?: "clip" | "case" | "trowel" | "letter"; point?: number} & Look> = ({p, rot = 0, ph = 0, walk = 0, o = 1, s = 1, shirt = "#3f6fb5", pants = "#2e3340", hair = "#1f1a17", carry, point = 0}) => {
  if (o <= 0.01) return null;
  const sw = Math.sin(ph) * 0.55 * walk;
  return (
    <group position={p} rotation={[0, rot, 0]} scale={s}>
      {[-1, 1].map((k) => (
        <group key={k} position={[k * 0.11, 0.86, 0]} rotation={[k * sw, 0, 0]}>
          <BoxB a={[-0.075, -0.86, -0.08]} b={[0.075, 0, 0.08]} c={pants} o={o} />
          <BoxB a={[-0.08, -0.86, -0.06]} b={[0.08, -0.78, 0.14]} c="#2a2320" o={o} />
        </group>
      ))}
      <BoxB a={[-0.22, 0.84, -0.12]} b={[0.22, 1.46, 0.12]} c={shirt} o={o} />
      {[-1, 1].map((k) => (
        <group key={"a" + k} position={[k * 0.28, 1.42, 0]} rotation={[-k * sw * 0.9 + (carry && k > 0 ? -0.6 : 0) + (k < 0 ? -2.6 * point : 0), 0, 0]}>
          <BoxB a={[-0.06, -0.58, -0.06]} b={[0.06, 0, 0.06]} c={shirt} o={o} />
          <BoxB a={[-0.05, -0.68, -0.05]} b={[0.05, -0.58, 0.05]} c={SKIN} o={o} />
          {carry && k > 0 ? <Carry k={carry} o={o} /> : null}
        </group>
      ))}
      <BoxB a={[-0.05, 1.46, -0.05]} b={[0.05, 1.52, 0.05]} c={SKIN} o={o} />
      <mesh position={[0, 1.64, 0]} castShadow>
        <sphereGeometry args={[0.13, 18, 14]} />
        <Mat c={SKIN} o={o} />
      </mesh>
      <mesh position={[0, 1.69, -0.01]} scale={[1.05, 0.75, 1.05]}>
        <sphereGeometry args={[0.13, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <Mat c={hair} o={o} />
      </mesh>
    </group>
  );
};
const Carry: React.FC<{k: "clip" | "case" | "trowel" | "letter"; o: number}> = ({k, o}) =>
  k === "clip" ? <BoxB a={[-0.03, -0.75, 0.0]} b={[0.03, -0.45, 0.24]} c="#f1ece0" o={o} />
  : k === "case" ? <BoxB a={[-0.07, -0.95, -0.2]} b={[0.07, -0.65, 0.2]} c="#3b2a20" o={o} />
  : k === "letter" ? <BoxB a={[-0.02, -0.78, 0.0]} b={[0.02, -0.6, 0.26]} c="#ffffff" o={o} />
  : <BoxB a={[-0.03, -0.8, 0.0]} b={[0.03, -0.66, 0.22]} c="#8a8f99" o={o} />;

// Position, heading and walking phase along a polyline (t = 0…1).
export const walkAt = (pts: V3[], t: number) => {
  const L = pts.slice(1).map((q, i) => Math.hypot(q[0] - pts[i][0], q[2] - pts[i][2]));
  const tot = L.reduce((a, b) => a + b, 0);
  let d = clamp01(t) * tot;
  const dist = d;
  for (let i = 0; i < L.length; i++) {
    if (d <= L[i] || i === L.length - 1) {
      const k = L[i] ? Math.min(1, d / L[i]) : 0;
      const a = pts[i], b = pts[i + 1];
      return {p: [lerp(a[0], b[0], k), 0, lerp(a[2], b[2], k)] as V3, rot: Math.atan2(b[0] - a[0], b[2] - a[2]), ph: dist * 3.2};
    }
    d -= L[i];
  }
  return {p: pts[pts.length - 1], rot: 0, ph: 0};
};
// A person moving through keyframes [frame, point]: walks between them, stands still otherwise.
export const Actor: React.FC<{f: number; keys: [number, V3][]; face?: number; o?: number; carry?: "clip" | "case" | "trowel" | "letter"; s?: number; point?: number} & Look> = ({f, keys, face, o = 1, carry, s, point, ...look}) => {
  let dist = 0, p = keys[0][1], head: number | undefined, moving = false;
  for (let i = 0; i < keys.length - 1; i++) {
    const [fa, a] = keys[i], [fb, b] = keys[i + 1];
    if (f <= fa) break;
    const L = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const k = fb > fa ? clamp01((f - fa) / (fb - fa)) : 1;
    p = mixv(a, b, k);
    dist += L * k;
    if (L > 1e-3) head = Math.atan2(b[0] - a[0], b[2] - a[2]);
    if (k < 1) {
      moving = L > 1e-3;
      break;
    }
  }
  const rot = moving ? head! : face ?? head ?? 0;
  return <Man p={p} rot={rot} ph={dist * 3.2} walk={moving ? 1 : 0} o={o} carry={carry} s={s} point={point} {...look} />;
};

// A person walking along pts from frame f0 for d frames.
export const Walker: React.FC<{pts: V3[]; f: number; f0: number; d: number; o?: number; face?: number; carry?: "clip" | "case" | "trowel" | "letter"} & Look> = ({pts, f, f0, d, o = 1, face, carry, ...look}) => {
  const t = clamp01((f - f0) / d);
  const w = walkAt(pts, t);
  const moving = t > 0 && t < 1;
  return <Man p={w.p} rot={!moving && face !== undefined ? face : w.rot} ph={w.ph} walk={moving ? 1 : 0} o={o} carry={carry} {...look} />;
};

/* ---------- money ---------- */

export const NOTE = "#a7ae93", BAND = "#efe5c8";
// A pile of note bundles: one layer (two bundles) per lakh. v can be fractional; ghost draws it see-through.
export const LAYER_H = 0.11;
export const Notes: React.FC<{p: V3; v: number; base?: number; o?: number; c?: string; glow?: number; gc?: string; w?: number; rot?: number; s?: number}> = ({p, v, base = 0, o = 1, c = NOTE, glow = 0, gc = C.accent, w = 1, rot = 0, s = 1}) => {
  if (o <= 0.01 || v - base <= 0.01) return null;
  const i0 = Math.floor(base + 1e-6), n = Math.ceil(v - 1e-6);
  const col = mixc(c, gc, glow * 0.45);
  return (
    <group position={p} rotation={[0, rot, 0]} scale={s}>
      {Array.from({length: n - i0}, (_, j) => {
        const i = i0 + j;
        const lo = Math.max(i, base), hi = Math.min(i + 1, v);
        const y0 = lo * LAYER_H, h = (hi - lo) * LAYER_H;
        if (h <= 0.002) return null;
        return [-1, 1].map((k) => (
          <group key={i + "_" + k}>
            <BoxB a={[-0.36 * w, y0, k > 0 ? 0.01 : -0.34]} b={[0.36 * w, y0 + h - 0.008, k > 0 ? 0.34 : -0.01]} c={col} e={glow > 0.01 ? gc : undefined} ei={0.35 * glow} o={o} />
            {h > 0.04 && o > 0.6 ? <BoxB a={[-0.05 * w, y0 - 0.002, k > 0 ? 0.0 : -0.35]} b={[0.05 * w, y0 + h - 0.004, k > 0 ? 0.35 : 0.0]} c={BAND} o={o} cast={false} /> : null}
          </group>
        ));
      })}
    </group>
  );
};
export const stackTop = (p: V3, v: number, s = 1): V3 => [p[0], p[1] + v * LAYER_H * s, p[2]];

// One bundle in flight from a to b (t = 0…1) on an arc.
export const Fly: React.FC<{a: V3; b: V3; t: number; o?: number; h?: number; s?: number; c?: string; spin?: number}> = ({a, b, t, o = 1, h = 1.2, s = 1, c = NOTE, spin = 1}) => {
  if (t <= 0 || t >= 1 || o <= 0.01) return null;
  const q = mixv(a, b, t);
  q[1] += Math.sin(Math.PI * t) * h;
  return (
    <group position={q} rotation={[0.3 * spin * Math.sin(t * 6), t * 3 * spin, 0.2 * spin]} scale={s}>
      <BoxB a={[-0.36, -0.05, -0.17]} b={[0.36, 0.05, 0.17]} c={c} o={o} />
      <BoxB a={[-0.05, -0.052, -0.172]} b={[0.05, 0.052, 0.172]} c={BAND} o={o} cast={false} />
    </group>
  );
};

// A loose note (thin), for streams of rent.
export const Leaf: React.FC<{a: V3; b: V3; t: number; o?: number; h?: number; c?: string}> = ({a, b, t, o = 1, h = 1.0, c = NOTE}) => {
  if (t <= 0 || t >= 1 || o <= 0.01) return null;
  const q = mixv(a, b, t);
  q[1] += Math.sin(Math.PI * t) * h;
  return (
    <mesh position={q} rotation={[0.6 + Math.sin(t * 9) * 0.6, t * 5, 0.3]} castShadow>
      <boxGeometry args={[0.32, 0.01, 0.15]} />
      <Mat c={c} o={o} ds />
    </mesh>
  );
};
// A steady stream of notes from a to b between frames f0 and f1 (n in flight).
export const Stream: React.FC<{a: V3; b: V3; f: number; f0: number; f1: number; n?: number; per?: number; o?: number; h?: number; c?: string}> = ({a, b, f, f0, f1, n = 6, per = 40, o = 1, h, c}) => (
  <>
    {Array.from({length: n}, (_, i) => {
      const start = f0 + (i * per) / n;
      const k = ((f - start) % per + per) % per;
      const born = f - k;
      if (f < start || born > f1) return null;
      return <Leaf key={i} a={a} b={b} t={k / per} o={o} h={h} c={c} />;
    })}
  </>
);

// Old bills fluttering down onto a pile (k = 0…1 of the pile built).
export const Bills: React.FC<{p: V3; k: number; f: number; grey?: number; o?: number}> = ({p, k, f, grey = 0, o = 1}) => {
  if (o <= 0.01) return null;
  const n = 34;
  const col = (i: number) => mixc(i % 3 ? "#f4f0e4" : "#f0e2b8", "#8c8c8c", grey);
  return (
    <group position={p}>
      {Array.from({length: n}, (_, i) => {
        const land = (i / n) * 0.8; // when this bill lands, as a share of k
        const fall = clamp01((k - land) * 6); // 0 = still high, 1 = landed
        if (fall <= 0) return null;
        const rx = (rnd(i * 3.1) - 0.5) * 0.7, rz = (rnd(i * 7.7) - 0.5) * 0.5;
        const y = 0.012 * i + (1 - fall) * 3.2;
        const wob = (1 - fall) * Math.sin(f * 0.25 + i) * 0.5;
        return (
          <mesh key={i} position={[rx + wob * 0.4, y, rz]} rotation={[-Math.PI / 2 + wob, 0, rnd(i * 5.3) * 3]} castShadow>
            <planeGeometry args={[0.3, 0.42]} />
            <Mat c={col(i)} o={o} ds />
          </mesh>
        );
      })}
    </group>
  );
};

/* ---------- props ---------- */

// Text painted on a board (canvas texture), facing +z.
export const Painted: React.FC<{text: string; w: number; h: number; p: V3; rot?: number; bg?: string; fg?: string; o?: number; size?: number}> = ({text, w, h, p, rot = 0, bg = "#ffffff", fg = "#c0392b", o = 1, size = 0.62}) => {
  const tex = useMemo(() => {
    const cv = document.createElement("canvas");
    cv.width = 1024;
    cv.height = Math.round((1024 * h) / w);
    const g = cv.getContext("2d")!;
    g.fillStyle = bg;
    g.fillRect(0, 0, cv.width, cv.height);
    g.fillStyle = fg;
    g.font = `800 ${Math.round(cv.height * size)}px Helvetica, Arial, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(text, cv.width / 2, cv.height / 2 + cv.height * 0.03, cv.width * 0.92);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, [text, w, h, bg, fg, size]);
  if (o <= 0.01) return null;
  return (
    <mesh position={p} rotation={[0, rot, 0]}>
      <planeGeometry args={[w, h]} />
      <meshStandardMaterial key={o < 0.999 ? "t" : "o"} map={tex} transparent={o < 0.999} opacity={o} roughness={0.7} side={THREE.DoubleSide} />
    </mesh>
  );
};

// The sale board at the gate. flip = 0…1 turns it round; the text swaps half way.
export const BOARD: V3 = [-4.6, 0, 7.3];
export const Board: React.FC<{a: string; b?: string; flip?: number; o?: number; fg?: string; fgB?: string}> = ({a, b, flip = 0, o = 1, fg = "#c0392b", fgB = "#1e7a4c"}) => {
  if (o <= 0.01) return null;
  const turn = Math.PI * flip;
  const txt = flip < 0.5 || !b ? a : b;
  return (
    <group position={BOARD}>
      <Rod a={[-0.6, 0, 0]} b={[-0.6, 1.9, 0]} r={0.045} c="#6b5140" ei={0} m={0} o={o} />
      <Rod a={[0.6, 0, 0]} b={[0.6, 1.9, 0]} r={0.045} c="#6b5140" ei={0} m={0} o={o} />
      <group position={[0, 1.45, 0]} rotation={[0, flip < 0.5 ? turn : turn - Math.PI, 0]}>
        <BoxB a={[-0.8, -0.4, -0.03]} b={[0.8, 0.4, 0.0]} c="#f4f1ea" o={o} />
        <Painted text={txt} w={1.52} h={0.72} p={[0, 0, 0.004]} fg={flip < 0.5 || !b ? fg : fgB} o={o} />
      </group>
    </group>
  );
};

// A glass jar of coins: fill (0…1), with the top share gold (interest).
export const Jar: React.FC<{p: V3; fill?: number; gold?: number; o?: number; s?: number}> = ({p, fill = 0, gold = 0, o = 1, s = 1}) => {
  if (o <= 0.01) return null;
  const H = 0.62, R = 0.24;
  const hf = H * 0.92 * clamp01(fill), hs = hf * (1 - gold);
  return (
    <group position={p} scale={s}>
      {hs > 0.005 ? <Rev prof={[[0, 0.02], [R - 0.03, 0.02], [R - 0.03, 0.02 + hs], [0, 0.02 + hs]]} c="#b9c0c8" o={o} seg={32} /> : null}
      {hf - hs > 0.005 ? <Rev prof={[[0, 0.02 + hs], [R - 0.03, 0.02 + hs], [R - 0.03, 0.02 + hf], [0, 0.02 + hf]]} c="#e6b53c" e="#e6b53c" ei={0.25} o={o} seg={32} /> : null}
      <Rev prof={[[0, 0], [R, 0], [R, H], [R - 0.03, H], [R - 0.03, 0.02], [0, 0.02]]} c="#cfe6f2" o={0.35 * o} seg={40} cast={false} />
      <Rev prof={[[0, H], [R * 0.85, H], [R * 0.85, H + 0.06], [0, H + 0.06]]} c="#8a6a45" o={o} seg={32} />
    </group>
  );
};
// A coin dropping into the jar (t = 0…1).
export const Coin: React.FC<{p: V3; t: number; gold?: boolean}> = ({p, t, gold = false}) =>
  t <= 0 || t >= 1 ? null : (
    <mesh position={[p[0], p[1] + 0.9 * (1 - t * t), p[2]]} rotation={[Math.PI / 2 + t * 6, 0, 0]}>
      <cylinderGeometry args={[0.07, 0.07, 0.02, 20]} />
      <Mat c={gold ? "#e6b53c" : "#c9ced6"} m={0.6} r={0.35} e={gold ? "#e6b53c" : undefined} ei={gold ? 0.3 : 0} />
    </mesh>
  );

// The old pump in the corner. crush = 0…1 squashes it into a bale; it can ride on a cart.
export const Pump: React.FC<{p: V3; crush?: number; o?: number; rust?: number}> = ({p, crush = 0, o = 1, rust = 0.6}) => {
  if (o <= 0.01) return null;
  const sy = 1 - 0.72 * crush, sx = 1 + 0.15 * crush;
  const c = mixc("#3d6e9e", "#8a4a26", rust);
  return (
    <group position={p} scale={[sx, sy, sx]}>
      <BoxB a={[-0.4, 0, -0.25]} b={[0.4, 0.12, 0.25]} c="#4a4f57" o={o} />
      <mesh position={[0, 0.36, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.22, 0.22, 0.6, 20]} />
        <Mat c={c} m={0.4} r={0.6} o={o} />
      </mesh>
      <mesh position={[0.38, 0.36, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.14, 0.14, 0.16, 16]} />
        <Mat c={c} m={0.4} r={0.6} o={o} />
      </mesh>
      <Rod a={[0.46, 0.36, 0]} b={[0.46, 0.95, 0]} r={0.05} c="#5a5f66" ei={0} o={o} />
      <Rod a={[0.46, 0.95, 0]} b={[0.46, 0.95, -0.5]} r={0.05} c="#5a5f66" ei={0} o={o} />
    </group>
  );
};
export const Cart: React.FC<{p: V3; o?: number; rot?: number; spin?: number}> = ({p, o = 1, rot = 0, spin = 0}) =>
  o <= 0.01 ? null : (
    <group position={p} rotation={[0, rot, 0]}>
      <BoxB a={[-0.6, 0.35, -0.45]} b={[0.6, 0.45, 0.45]} c="#8a6a45" o={o} />
      <Rod a={[0.6, 0.45, -0.3]} b={[1.3, 0.75, -0.3]} r={0.03} c="#6b5140" ei={0} o={o} />
      <Rod a={[0.6, 0.45, 0.3]} b={[1.3, 0.75, 0.3]} r={0.03} c="#6b5140" ei={0} o={o} />
      {[-1, 1].map((k) => (
        <mesh key={k} position={[0, 0.3, k * 0.5]} rotation={[Math.PI / 2, spin, 0]} castShadow>
          <cylinderGeometry args={[0.3, 0.3, 0.06, 18]} />
          <Mat c="#2d2620" o={o} />
        </mesh>
      ))}
    </group>
  );

// The leasehold shop plot across the street, with an hourglass for the years left on its lease.
export const ShopPlot: React.FC<{o?: number; sand?: number; fence?: number; glow?: number}> = ({o = 1, sand = 1, fence = 0, glow = 0}) => {
  const {x0, x1, z0, z1} = SHOP;
  return (
    <group>
      <BoxB a={[x0, 0, z0]} b={[x1, 0.03, z1]} c={mixc("#b9a37e", "#ffd166", glow * 0.5)} e={glow > 0.01 ? C.accent : undefined} ei={0.3 * glow} o={o} cast={false} r={1} />
      <BoxB a={[x0 + 1.2, 0, z0 + 1.6]} b={[x1 - 1.2, 3.0, z1 - 0.8]} c="#d8c3a3" o={o} />
      <BoxB a={[x0 + 2.0, 0.05, z0 + 1.56]} b={[x1 - 2.0, 2.4, z0 + 1.6]} c="#6d7580" o={o} cast={false} />
      <BoxB a={[x0 + 1.0, 3.0, z0 + 1.4]} b={[x1 - 1.0, 3.15, z1 - 0.6]} c="#a99a86" o={o} />
      <Hourglass p={[x1 - 0.8, 0, z0 + 0.6]} sand={sand} o={o} />
      {fence > 0.01
        ? [[x0, x1, z0, z0 + 0.06], [x0, x0 + 0.06, z0, z1], [x1 - 0.06, x1, z0, z1]].map(([a, b, c2, d], i) => (
            <BoxB key={i} a={[a, 0, c2]} b={[b, 1.3 * fence, d]} c="#7c8794" m={0.5} r={0.5} />
          ))
        : null}
    </group>
  );
};
export const Hourglass: React.FC<{p: V3; sand: number; o?: number}> = ({p, sand, o = 1}) => {
  const top = clamp01(sand), bot = 1 - top;
  return (
    <group position={p} scale={1.25}>
      <BoxB a={[-0.3, 0, -0.3]} b={[0.3, 0.08, 0.3]} c="#6b4a35" o={o} />
      <BoxB a={[-0.3, 1.32, -0.3]} b={[0.3, 1.4, 0.3]} c="#6b4a35" o={o} />
      <Rev prof={[[0.04, 0.7], [0.24, 0.95], [0.24, 1.32], [0, 1.32], [0, 0.7]]} c="#d6ecf5" o={0.3 * o} seg={28} cast={false} />
      <Rev prof={[[0, 0.08], [0.24, 0.08], [0.24, 0.45], [0.04, 0.7], [0, 0.7]]} c="#d6ecf5" o={0.3 * o} seg={28} cast={false} />
      {top > 0.02 ? <Rev prof={[[0, 0.72], [0.05, 0.72], [0.05 + 0.18 * top, 0.72 + 0.25 * top], [0.05 + 0.18 * top, 0.95 + 0.3 * top], [0, 0.95 + 0.3 * top]]} c="#e0b96a" o={o} seg={24} /> : null}
      {bot > 0.02 ? <Rev prof={[[0, 0.09], [0.22, 0.09], [0.22, 0.09 + 0.3 * bot], [0, 0.09 + 0.45 * bot]]} c="#e0b96a" o={o} seg={24} /> : null}
      {top > 0.02 && bot > 0.02 ? <Rod a={[0, 0.72, 0]} b={[0, 0.1 + 0.45 * bot, 0]} r={0.012} c="#e0b96a" ei={0} m={0} o={o} /> : null}
    </group>
  );
};

// A bank across the street.
export const Bank: React.FC<{o?: number; rise?: number}> = ({o = 1, rise = 1}) => {
  if (o <= 0.01 || rise <= 0.01) return null;
  const {x0, x1, z0, z1} = BANK;
  const H = 5.2 * rise;
  return (
    <group>
      <BoxB a={[x0, 0, z0 + 0.8]} b={[x1, H, z1]} c="#e6e0d2" o={o} />
      <BoxB a={[x0 - 0.2, H, z0 + 0.6]} b={[x1 + 0.2, H + 0.35 * rise, z1 + 0.2]} c="#cfc6b3" o={o} />
      {rise > 0.98 ? (
        <>
          <BoxB a={[x0 - 0.2, 0, z0 - 0.4]} b={[x1 + 0.2, 0.3, z0 + 0.8]} c="#d5cdbb" o={o} />
          {[0, 1, 2, 3].map((i) => {
            const x = lerp(x0 + 0.6, x1 - 0.6, i / 3);
            return <Rod key={i} a={[x, 0.3, z0 + 0.2]} b={[x, H, z0 + 0.2]} r={0.2} c="#f2eee4" ei={0} m={0} o={o} />;
          })}
          <BoxB a={[(x0 + x1) / 2 - 0.8, 0.3, z0 + 0.78]} b={[(x0 + x1) / 2 + 0.8, 2.6, z0 + 0.82]} c="#4b5b70" o={o} cast={false} />
          <Painted text="BANK" w={4.2} h={0.8} p={[(x0 + x1) / 2, H - 0.7, z0 - 0.06]} rot={Math.PI} bg="#1f4e79" fg="#ffffff" o={o} />
        </>
      ) : null}
    </group>
  );
};

// A thick book of tables lying open on a stand; shut = 0…1 closes the cover.
export const Book: React.FC<{p: V3; shut?: number; o?: number; rot?: number}> = ({p, shut = 0, o = 1, rot = 0}) =>
  o <= 0.01 ? null : (
    <group position={p} rotation={[0, rot, 0]}>
      <BoxB a={[-0.45, 0, -0.32]} b={[0.45, 0.03, 0.32]} c="#7a2e2e" o={o} />
      <BoxB a={[-0.43, 0.03, -0.3]} b={[0.43, 0.2, 0.3]} c="#f3efe3" o={o} />
      <group position={[-0.45, 0.2, 0]} rotation={[0, 0, -Math.PI * (1 - shut)]}>
        <BoxB a={[0, 0, -0.32]} b={[0.9, 0.03, 0.32]} c="#7a2e2e" o={o} />
      </group>
    </group>
  );

// A level plank across the tops of the method stacks.
export const Plank: React.FC<{a: V3; b: V3; o?: number}> = ({a, b, o = 1}) =>
  o <= 0.01 ? null : <BoxB a={[a[0] - 0.5, a[1], a[2] - 0.08]} b={[b[0] + 0.5, a[1] + 0.06, b[2] + 0.08]} c={C.good} e={C.good} ei={0.5} o={o} />;

/* ---------- overlay text (floating amounts) ---------- */

export const Lab: React.FC<{at: [number, number]; t: string; s?: number; c?: string; o?: number; dy?: number}> = ({at, t, s = 40, c = "#ffffff", o = 1, dy = -30}) =>
  o <= 0.01 ? null : (
    <text x={at[0]} y={at[1] + dy} fontSize={s} fill={c} fontWeight={800} textAnchor="middle" opacity={o} fontFamily={F.head}
      stroke="#141414" strokeWidth={s * 0.16} paintOrder="stroke" strokeLinejoin="round" dominantBaseline="central">{t}</text>
  );
export const Over: React.FC<{children: React.ReactNode}> = ({children}) => (
  <svg viewBox="0 0 1920 1080" width={1920} height={1080} style={{position: "absolute", inset: 0}}>
    {children}
  </svg>
);

/* ---------- captions: a few plain words at a time ---------- */

const TERMS: Record<string, string[]> = {
  vpc: ["cost", "price", "value"],
  wear: ["depreciation", "obsolescence"],
  roof: ["sinking fund"],
  types: ["market value", "book value", "replacement value", "Distress value", "scrap value", "salvage value"],
  land: ["leasehold", "freehold"],
  path: ["easement"],
  rent: ["rent control", "standard rent"],
  keep: ["gross income", "outgoings", "net income"],
  worth: ["capitalized value", "years' purchase", "valuation tables"],
  methods: ["Comparison", "Land and building", "rental"],
  // PPV Unit 4 short A
  tvm: ["time value of money", "discounting"],
  cfd: ["cash flow diagram"],
  pw: ["present worth", "equivalence", "future worth"],
  aw: ["annual worth"],
  decide: ["economic decision making"],
  // PPV Unit 4 short B
  live: ["present worth", "benefit", "disbenefits"], // B and C share the scene id
  tax: ["depreciation"],
  inflation: ["inflation"],
  rule: ["real interest rate"],
  // PPV Unit 4 short C
  business: ["Public projects"],
  ratio: ["benefit cost ratio"],
  plans: ["incremental benefit cost ratio"],
};
type Tok = {t: string; key: boolean};
const tokens = (s: string, terms: string[]): Tok[] => {
  const out: Tok[] = [];
  let rest = s;
  const used = new Set<string>();
  while (rest.length) {
    let best = -1, term = "";
    for (const tm of terms) {
      if (used.has(tm)) continue;
      const m = new RegExp(`\\b${tm.replace(/[.*+?^${}()|[\]\\']/g, (c) => "\\" + c)}\\b`).exec(rest);
      if (m && (best < 0 || m.index < best)) {
        best = m.index;
        term = tm;
      }
    }
    if (best < 0) {
      out.push(...rest.split(/\s+/).filter(Boolean).map((t) => ({t, key: false})));
      break;
    }
    out.push(...rest.slice(0, best).split(/\s+/).filter(Boolean).map((t) => ({t, key: false})));
    // keep trailing punctuation with the term
    const after = rest.slice(best + term.length);
    const punct = /^[.,:;!?]*/.exec(after)![0];
    out.push({t: term + punct, key: true});
    used.add(term);
    rest = after.slice(punct.length);
  }
  return out;
};
// Group tokens into short chunks: up to ~20 characters, breaking after punctuation.
const group = (toks: Tok[]): Tok[][] => {
  const out: Tok[][] = [];
  let cur: Tok[] = [];
  let len = 0;
  for (const tk of toks) {
    if (cur.length && len + tk.t.length > 20) {
      out.push(cur);
      cur = [];
      len = 0;
    }
    cur.push(tk);
    len += tk.t.length + 1;
    if (/[.,:;!?]$/.test(tk.t) && len > 8) {
      out.push(cur);
      cur = [];
      len = 0;
    }
  }
  if (cur.length) out.push(cur);
  return out;
};

const Captions: React.FC<{caps: string[]; scene: string}> = ({caps, scene}) => {
  const {f, b, e} = useS();
  let i = -1;
  for (let k = 0; k < b.length; k++) if (f >= b[k] - 2 && caps[k] && caps[k].trim()) i = k;
  if (i < 0 || f > e[i] + 10) return null;
  const chunks = group(tokens(caps[i], TERMS[scene] ?? []));
  const lens = chunks.map((c) => c.reduce((a, t) => a + t.t.length + 1, 0));
  const total = lens.reduce((a, c) => a + c, 0);
  let acc = 0, idx = 0, start = b[i];
  for (let k = 0; k < chunks.length; k++) {
    const s0 = b[i] + ((e[i] - b[i]) * acc) / total;
    if (f >= s0 - 2) {
      idx = k;
      start = s0;
    }
    acc += lens[k];
  }
  const pop = interpolate(f, [start - 2, start + 4], [0.86, 1], {extrapolateLeft: "clamp", extrapolateRight: "clamp"});
  const o = interpolate(f, [start - 2, start + 2], [0.3, 1], {extrapolateLeft: "clamp", extrapolateRight: "clamp"}) * interpolate(f, [e[i] + 2, e[i] + 10], [1, 0], {extrapolateLeft: "clamp", extrapolateRight: "clamp"});
  return (
    <div style={{position: "absolute", left: 0, right: 0, top: 800, display: "flex", justifyContent: "center", opacity: o}}>
      <div style={{fontFamily: F.head, fontWeight: 700, fontSize: 64, color: "#ffffff", letterSpacing: "-0.01em", transform: `scale(${pop})`,
        WebkitTextStroke: "10px #111", paintOrder: "stroke fill", textShadow: "0 6px 18px rgba(0,0,0,0.45)", textAlign: "center", maxWidth: 1500}}>
        {chunks[idx].map((t, k) => (
          <span key={k} style={{color: t.key ? "#ffd84a" : "#ffffff"}}>{(k ? " " : "") + t.t}</span>
        ))}
      </div>
    </div>
  );
};

export const ShortStage: React.FC<{audio: string; caps: string[]; scene: string; children: React.ReactNode}> = ({audio, caps, scene, children}) => (
  <AbsoluteFill style={{background: "#a9cdf0"}}>
    <AbsoluteFill>{children}</AbsoluteFill>
    <svg width={1920} height={1080} style={{position: "absolute", inset: 0}}>
      <defs>
        <radialGradient id="vigs" cx="50%" cy="48%" r="72%">
          <stop offset="0.6" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.28" />
        </radialGradient>
      </defs>
      <rect width="1920" height="1080" fill="url(#vigs)" />
    </svg>
    <Captions caps={caps} scene={scene} />
    <Audio src={staticFile(audio)} />
  </AbsoluteFill>
);

export const ShortExplainer: React.FC<{timing: Timing; scenes: Record<string, React.FC>}> = ({timing, scenes}) => (
  <AbsoluteFill style={{background: "#a9cdf0"}}>
    <FontGate />
    <TransitionSeries>
      {timing.scenes.flatMap((s, i) => {
        const Comp = scenes[s.id];
        const seq = (
          <TransitionSeries.Sequence key={s.id} name={s.id} durationInFrames={s.dur}>
            <SceneCtx.Provider value={{beats: s.beats, ends: s.ends, dur: s.dur}}>
              <ShortStage audio={`audio/${timing.video}/${s.id}.wav`} caps={s.caps} scene={s.id}>
                <Comp />
              </ShortStage>
            </SceneCtx.Provider>
          </TransitionSeries.Sequence>
        );
        if (i === 0) return [seq];
        return [<TransitionSeries.Transition key={s.id + "-tr"} presentation={fade() as never} timing={linearTiming({durationInFrames: TR})} />, seq];
      })}
    </TransitionSeries>
  </AbsoluteFill>
);

export const useF = () => useCurrentFrame();
export {HC};
