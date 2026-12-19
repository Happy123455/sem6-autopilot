// 3D toolkit: camera rig, cutaway solids, arrows, droplets, and 2D overlay helpers
// (labels pinned to 3D points, the upgrade log, problem/upgrade stamps).
import React, {useLayoutEffect, useMemo, useRef} from "react";
import * as THREE from "three";
import {ThreeCanvas} from "@remotion/three";
import {useThree} from "@react-three/fiber";
import {C, F, IO, EO, BACK, lerp, clamp01, useS, Tx, Chip, Ln, Defs} from "./kit";

export type V3 = [number, number, number];
export type Cam = {pos: V3; look: V3; fov: number};
export type K = {t: number; d?: number; pos: V3; look: V3; fov?: number};

export const mix3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const rnd = (i: number) => {
  const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
};
export const ease = (x: number) => IO(clamp01(x));

// Camera rig: hold keys[0], then move to each later key over d frames starting at t.
// spin slowly orbits around the look point; shakes are frames where a short shake starts.
export const rig = (keys: K[], f: number, spin = 0, shakes: number[] = []): Cam => {
  let pos = keys[0].pos, look = keys[0].look, fov = keys[0].fov ?? 30;
  for (const k of keys.slice(1)) {
    const p = IO(clamp01((f - k.t) / (k.d ?? 50)));
    if (p <= 0) continue;
    pos = mix3(pos, k.pos, p);
    look = mix3(look, k.look, p);
    fov = lerp(fov, k.fov ?? fov, p);
  }
  if (spin) {
    const a = spin * f, dx = pos[0] - look[0], dz = pos[2] - look[2];
    pos = [look[0] + dx * Math.cos(a) - dz * Math.sin(a), pos[1], look[2] + dx * Math.sin(a) + dz * Math.cos(a)];
  }
  for (const s of shakes) {
    const dt = f - s;
    if (dt >= 0 && dt < 26) {
      const a = 0.18 * (1 - dt / 26);
      pos = [pos[0] + a * Math.sin(dt * 2.3), pos[1] + a * Math.cos(dt * 3.1), pos[2] + a * Math.sin(dt * 1.7)];
    }
  }
  return {pos, look, fov};
};

// Screen projection that matches the 3D camera, for 2D labels.
export const projector = (cam: Cam) => {
  const c = new THREE.PerspectiveCamera(cam.fov, 1920 / 1080, 0.1, 1000);
  c.position.set(...cam.pos);
  c.lookAt(...cam.look);
  c.updateMatrixWorld();
  c.updateProjectionMatrix();
  return (p: V3): [number, number] => {
    const v = new THREE.Vector3(...p).project(c);
    return [(v.x + 1) * 960, (1 - v.y) * 540];
  };
};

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

export const P = {
  conc: "#a9b6c9", concD: "#7f8da3", cut: "#dfe7f2", steel: "#ff9f43", rust: "#8a4a26",
  soil: "#7a5638", soilD: "#5b3f28", water: "#3fa7ff", ground: "#0f1a2c",
};

export const Mat: React.FC<{c?: string; o?: number; r?: number; m?: number; e?: string; ei?: number; ds?: boolean; flat?: boolean; dw?: boolean}> = ({c = P.conc, o = 1, r = 0.82, m = 0.05, e, ei = 0, ds = false, flat = false, dw = false}) => (
  // Keyed on transparency: three.js only picks up a transparent/opaque switch when the material is rebuilt.
  <meshStandardMaterial key={o < 0.999 ? "t" : "o"} color={c} roughness={r} metalness={m} transparent={o < 0.999} opacity={o} emissive={e ?? "#000000"} emissiveIntensity={ei}
    side={ds ? THREE.DoubleSide : THREE.FrontSide} depthWrite={dw || o >= 0.999} flatShading={flat} />
);

const Ground: React.FC<{c?: string; y?: number}> = ({c = P.ground, y = 0}) => (
  <group>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y - 0.002, 0]} receiveShadow>
      <planeGeometry args={[400, 400]} />
      <meshStandardMaterial color={c} roughness={1} metalness={0} />
    </mesh>
    <gridHelper args={[200, 100, "#2b4166", "#1a2a44"]} position={[0, y + 0.004, 0]} />
  </group>
);

// The 3D layer of a scene. Children are R3F elements.
export const World: React.FC<{cam: Cam; children: React.ReactNode; ground?: boolean; gy?: number; fog?: [number, number]; sh?: number; light?: V3; exposure?: number}> = ({cam, children, ground = true, gy = 0, fog = [60, 160], sh = 18, light = [12, 22, 10], exposure = 1}) => (
  <ThreeCanvas width={1920} height={1080} shadows gl={{antialias: true, alpha: true, toneMappingExposure: exposure}} style={{position: "absolute", inset: 0}} camera={{fov: cam.fov, position: cam.pos, near: 0.1, far: 1000}}>
    <CamSync cam={cam} />
    <fog attach="fog" args={[C.bg, fog[0], fog[1]]} />
    <hemisphereLight args={["#d6e4ff", "#1c140c", 1.1]} />
    <directionalLight position={light} intensity={2.4} castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048} shadow-bias={-0.0004} shadow-normalBias={0.05}
      shadow-camera-left={-sh} shadow-camera-right={sh} shadow-camera-top={sh} shadow-camera-bottom={-sh} shadow-camera-near={1} shadow-camera-far={120} />
    <directionalLight position={[-10, 8, -12]} intensity={0.9} color="#7fb2ff" />
    {ground ? <Ground y={gy} /> : null}
    {children}
  </ThreeCanvas>
);

// Box between two corners.
export const BoxB: React.FC<{a: V3; b: V3; c?: string; o?: number; e?: string; ei?: number; edge?: string; cast?: boolean; r?: number; m?: number}> = ({a, b, c = P.conc, o = 1, e, ei = 0, edge, cast = true, r, m}) => {
  if (o <= 0.002) return null;
  const s: V3 = [Math.abs(b[0] - a[0]) || 0.001, Math.abs(b[1] - a[1]) || 0.001, Math.abs(b[2] - a[2]) || 0.001];
  const p: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  return <Box p={p} s={s} c={c} o={o} e={e} ei={ei} edge={edge} cast={cast} r={r} m={m} />;
};

export const Box: React.FC<{p?: V3; s: V3; rot?: V3; c?: string; o?: number; e?: string; ei?: number; edge?: string; cast?: boolean; r?: number; m?: number}> = ({p = [0, 0, 0], s, rot, c = P.conc, o = 1, e, ei = 0, edge, cast = true, r, m}) => {
  const eg = useMemo(() => (edge ? new THREE.EdgesGeometry(new THREE.BoxGeometry(...s)) : null), [edge, s[0], s[1], s[2]]);
  if (o <= 0.002) return null;
  return (
    <group position={p} rotation={rot}>
      <mesh castShadow={cast && o > 0.6} receiveShadow>
        <boxGeometry args={s} />
        <Mat c={c} o={o} e={e} ei={ei} r={r} m={m} />
      </mesh>
      {eg ? (
        <lineSegments geometry={eg}>
          <lineBasicMaterial color={edge} transparent opacity={0.55 * o} />
        </lineSegments>
      ) : null}
    </group>
  );
};

// Rod between two points (rebar, columns, braces).
export const Rod: React.FC<{a: V3; b: V3; r?: number; c?: string; o?: number; e?: string; ei?: number; seg?: number; m?: number}> = ({a, b, r = 0.04, c = P.steel, o = 1, e, ei = 0.15, seg = 10, m = 0.5}) => {
  if (o <= 0.002) return null;
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
  const L = va.distanceTo(vb);
  if (L < 1e-4) return null;
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize());
  const mid = va.clone().add(vb).multiplyScalar(0.5);
  return (
    <mesh position={mid} quaternion={q} castShadow={o > 0.6}>
      <cylinderGeometry args={[r, r, L, seg]} />
      <Mat c={c} o={o} e={e ?? c} ei={ei} r={0.4} m={m} />
    </mesh>
  );
};

// Arrow from a point along a direction.
export const Arrow3: React.FC<{from: V3; dir: V3; len: number; c?: string; w?: number; o?: number}> = ({from, dir, len, c = C.load, w = 0.07, o = 1}) => {
  if (len <= 0.02 || o <= 0.01) return null;
  const d = new THREE.Vector3(...dir).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
  const head = Math.min(len * 0.45, w * 5.5);
  const shaft = Math.max(0.001, len - head);
  return (
    <group position={from} quaternion={q}>
      <mesh position={[0, shaft / 2, 0]}>
        <cylinderGeometry args={[w, w, shaft, 10]} />
        <Mat c={c} o={o} e={c} ei={0.55} />
      </mesh>
      <mesh position={[0, shaft + head / 2, 0]}>
        <coneGeometry args={[w * 2.6, head, 16]} />
        <Mat c={c} o={o} e={c} ei={0.55} />
      </mesh>
    </group>
  );
};

// Solid of revolution from a closed (r, y) profile, optionally cut open (phiLen < 2π) with section caps.
export const Rev: React.FC<{prof: [number, number][]; phi0?: number; phiLen?: number; c?: string; cap?: string; o?: number; seg?: number; e?: string; ei?: number; pos?: V3; cast?: boolean; dw?: boolean; side?: "double" | "front" | "back"}> = ({prof, phi0 = 0, phiLen = Math.PI * 2, c = P.conc, cap = P.cut, o = 1, seg = 72, e, ei = 0, pos = [0, 0, 0], cast = true, dw = false, side = "double"}) => {
  const key = prof.map((p) => p[0].toFixed(3) + "," + p[1].toFixed(3)).join(";") + phi0.toFixed(3) + phiLen.toFixed(3);
  const {geo, shape} = useMemo(() => {
    const pts = [...prof, prof[0]].map(([r, y]) => new THREE.Vector2(Math.max(0, r), y));
    const g = new THREE.LatheGeometry(pts, seg, phi0, phiLen);
    const sh = new THREE.ShapeGeometry(new THREE.Shape(prof.map(([r, y]) => new THREE.Vector2(r, y))));
    return {geo: g, shape: sh};
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, seg]);
  if (o <= 0.002) return null;
  const cut = phiLen < Math.PI * 2 - 1e-3;
  return (
    <group position={pos}>
      <mesh geometry={geo} castShadow={cast && o > 0.6} receiveShadow>
        {side === "double" ? <Mat c={c} o={o} e={e} ei={ei} ds dw={dw} /> : <meshStandardMaterial key={o < 0.999 ? "t" : "o"} color={c} roughness={0.2} metalness={0.05} transparent={o < 0.999} opacity={o} emissive={e ?? c} emissiveIntensity={e ? ei : 0.2} side={side === "front" ? THREE.FrontSide : THREE.BackSide} depthWrite={dw} />}
      </mesh>
      {cut ? (
        <>
          <mesh geometry={shape} rotation={[0, phi0 - Math.PI / 2, 0]}>
            <Mat c={cap} o={o} e={cap} ei={0.12} ds dw={dw} />
          </mesh>
          <mesh geometry={shape} rotation={[0, phi0 + phiLen - Math.PI / 2, 0]}>
            <Mat c={cap} o={o} e={cap} ei={0.12} ds dw={dw} />
          </mesh>
        </>
      ) : null}
    </group>
  );
};

// Ring of rectangular section (ring beams, hoops drawn as thin rings).
export const ringProf = (r0: number, r1: number, y0: number, y1: number): [number, number][] => [[r0, y0], [r1, y0], [r1, y1], [r0, y1]];

// Torus hoop (steel ring).
export const Hoop: React.FC<{r: number; y: number; t?: number; c?: string; o?: number; arc?: number; e?: string; ei?: number}> = ({r, y, t = 0.04, c = P.steel, o = 1, arc = Math.PI * 2, e, ei = 0.2}) =>
  o <= 0.002 ? null : (
    <mesh position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
      <torusGeometry args={[r, t, 8, 96, arc]} />
      <Mat c={c} o={o} e={e ?? c} ei={ei} r={0.4} m={0.5} />
    </mesh>
  );

// Many small spheres in one draw call (droplets, particles).
export const Drops: React.FC<{pts: V3[]; r?: number; c?: string; o?: number; max?: number}> = ({pts, r = 0.06, c = C.water, o = 1, max = 600}) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const t = new THREE.Matrix4();
    const n = Math.min(max, pts.length);
    for (let i = 0; i < n; i++) {
      t.makeTranslation(pts[i][0], pts[i][1], pts[i][2]);
      m.setMatrixAt(i, t);
    }
    m.count = n;
    m.instanceMatrix.needsUpdate = true;
  });
  if (o <= 0.002 || pts.length === 0) return null;
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, max]} frustumCulled={false}>
      <sphereGeometry args={[r, 8, 6]} />
      <Mat c={c} o={o} e={c} ei={0.45} />
    </instancedMesh>
  );
};

// A thin flat panel for water surfaces etc.
export const Disc: React.FC<{r: number; y: number; c?: string; o?: number; phi0?: number; phiLen?: number}> = ({r, y, c = C.water, o = 0.6, phi0 = 0, phiLen = Math.PI * 2}) =>
  o <= 0.002 ? null : (
    <mesh position={[0, y, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <circleGeometry args={[r, 72, phi0 - Math.PI / 2, phiLen]} />
      <Mat c={c} o={o} e={c} ei={0.25} ds r={0.1} />
    </mesh>
  );

/* ---------- 2D overlay helpers ---------- */

export const Ov: React.FC<{children: React.ReactNode}> = ({children}) => (
  <svg viewBox="0 0 1920 1080" width={1920} height={1080} style={{position: "absolute", inset: 0}}>
    <Defs />
    <defs>
      <linearGradient id="lscrim" x1="0" x2="1" y1="0" y2="0">
        <stop offset="0" stopColor={C.bg} stopOpacity={0.92} />
        <stop offset="0.65" stopColor={C.bg} stopOpacity={0.55} />
        <stop offset="1" stopColor={C.bg} stopOpacity={0} />
      </linearGradient>
    </defs>
    {children}
  </svg>
);

// Label pinned to a projected point: dot, leader line and a dark pill so it reads over any surface.
export const Tag: React.FC<{at: [number, number]; t: string; dx?: number; dy?: number; c?: string; o?: number; s?: number; fill?: string}> = ({at, t, dx = 60, dy = -60, c = C.ink, o = 1, s = 22, fill}) => {
  if (o <= 0.002) return null;
  const [x, y] = at;
  const w = t.length * s * 0.56 + s * 1.4;
  const lx = x + dx, ly = y + dy;
  const x0 = dx >= 0 ? lx : lx - w / 2;
  return (
    <g opacity={o}>
      <circle cx={x} cy={y} r={6} fill={c} />
      <circle cx={x} cy={y} r={12} fill="none" stroke={c} strokeOpacity={0.5} strokeWidth={2} />
      <Ln x1={x} y1={y} x2={lx} y2={ly} c={c} w={2} />
      <rect x={x0} y={ly - s * 0.95} width={w} height={s * 1.9} rx={s * 0.95} fill={fill ?? C.bg} fillOpacity={fill ? 1 : 0.88} stroke={c} strokeWidth={2} />
      <Tx x={x0 + w / 2} y={ly + 1} s={s} c={fill ? C.bg : c} w={600} a="middle">{t}</Tx>
    </g>
  );
};

export type LogItem = {t: number; k: "v" | "x" | "up" | "i"; s: string; n?: string};
// The upgrade log: version → problem → upgrade, building up as the story goes.
export const Log: React.FC<{items: LogItem[]; x?: number; y?: number; w?: number; o?: number; title?: string}> = ({items, x = 1452, y = 190, w = 400, o = 1, title = "UPGRADE LOG"}) => {
  const {f, p} = useS();
  const shown = items.filter((it) => f >= it.t - 2);
  if (o <= 0.002 || shown.length === 0) return null;
  const rowH = 62;
  const h = 70 + shown.length * rowH;
  const col = {v: C.blue, x: C.load, up: C.good, i: C.dim};
  return (
    <g opacity={o * p(items[0].t, 16)}>
      <rect x={x} y={y} width={w} height={h} rx={18} fill={C.panel} fillOpacity={0.9} stroke={C.line} strokeWidth={2} />
      <Tx x={x + 24} y={y + 34} s={18} f="mono" c={C.dim}>{title}</Tx>
      <line x1={x + 44} y1={y + 70} x2={x + 44} y2={y + 70 + (shown.length - 0.5) * rowH} stroke={C.line} strokeWidth={2} />
      {shown.map((it, i) => {
        const a = p(it.t, 14);
        const latest = i === shown.length - 1;
        const cy = y + 70 + i * rowH + rowH / 2 - 6;
        const cc = col[it.k];
        const badge = it.k === "v" ? it.n ?? "V" : it.k === "x" ? "✗" : it.k === "up" ? "↑" : "•";
        return (
          <g key={i} opacity={a * (latest ? 1 : 0.62)} transform={`translate(${(1 - a) * 30} 0)`}>
            <circle cx={x + 44} cy={cy} r={18} fill={it.k === "v" ? cc : C.panel} stroke={cc} strokeWidth={2.5} />
            <Tx x={x + 44} y={cy + 1} s={it.k === "v" ? 16 : 20} f="mono" w={700} a="middle" c={it.k === "v" ? C.bg : cc}>{badge}</Tx>
            <Tx x={x + 78} y={cy} s={23} w={latest ? 600 : 500} c={it.k === "i" ? C.dim : latest ? C.ink : C.dim}>{it.s}</Tx>
          </g>
        );
      })}
    </g>
  );
};

// Big stamp for a failure or an upgrade.
export const Stamp: React.FC<{t: number; text: string; k?: "x" | "up"; x?: number; y?: number; hold?: number}> = ({t, text, k = "x", x = 960, y = 250, hold = 75}) => {
  const {f} = useS();
  const dt = f - t;
  if (dt < 0 || dt > hold + 14) return null;
  const a = clamp01(dt / 8) * (1 - clamp01((dt - hold) / 14));
  const s = 1.25 - 0.25 * BACK(clamp01(dt / 12));
  const c = k === "x" ? C.load : C.good;
  const label = (k === "x" ? "✗  " : "↑  ") + text;
  const w = label.length * 34 * 0.6 + 70;
  return (
    <g opacity={a} transform={`translate(${x} ${y}) scale(${s}) rotate(${k === "x" ? -3 : 0})`}>
      <rect x={-w / 2} y={-38} width={w} height={76} rx={14} fill={C.bg} fillOpacity={0.85} stroke={c} strokeWidth={4} />
      <Tx x={0} y={2} s={34} f="head" w={700} a="middle" c={c}>{label}</Tx>
    </g>
  );
};

// Title block used by both 3D intros.
export const Title: React.FC<{kicker: string; l1: string; l2: string; chip: string}> = ({kicker, l1, l2, chip}) => {
  const {pi} = useS();
  return (
    <>
      <rect x={0} y={0} width={1000} height={1080} fill="url(#lscrim)" />
      <Tx x={140} y={320} s={30} f="mono" c={C.blue} o={pi(0)}>{kicker}</Tx>
      <Tx x={140} y={410} s={92} f="head" w={700} o={pi(0, 0.05, 24)}>{l1}</Tx>
      <Tx x={140} y={510} s={92} f="head" w={700} o={pi(0, 0.12, 24)}>{l2}</Tx>
      <Chip x={140} y={610} a="start" t={chip} c={C.accent} o={pi(0, 0.3)} />
    </>
  );
};

// TRY → FAIL → UPGRADE pills that explain the storytelling style.
export const Method: React.FC<{t: number; x?: number; y?: number}> = ({t, x = 140, y = 720}) => {
  const {p} = useS();
  const steps: [string, string][] = [["TRY", C.blue], ["FAIL", C.load], ["UPGRADE", C.good]];
  let xx = x;
  return (
    <>
      {steps.map(([s, c], i) => {
        const a = p(t + i * 40, 18);
        const w = s.length * 26 * 0.56 + 26 * 1.4;
        const x0 = xx;
        xx += w + 70;
        return (
          <g key={s} opacity={a} transform={`translate(${(1 - a) * -20} 0)`}>
            <Chip x={x0} y={y} t={s} s={26} c={c} a="start" />
            {i < 2 ? <Tx x={x0 + w + 35} y={y} s={34} c={C.dim} a="middle" o={p(t + i * 40 + 20, 14)}>→</Tx> : null}
          </g>
        );
      })}
    </>
  );
};

export {EO, IO, BACK};
export {F};
