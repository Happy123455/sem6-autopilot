import React, {useMemo} from "react";
import * as THREE from "three";
import {C, useS, Tx, Chip, Card, Ln, Path, lerp, clamp01} from "./kit";
import {World, Ov, rig, projector, BoxB, Box, Rod, Arrow3, Rev, ringProf, Hoop, Drops, Tag, Log, Stamp, Mat, P, rnd, V3, LogItem, IO, BACK} from "./k3";
import {IntzeModel, win3, R1} from "./u3";
import {Flip} from "./u1";

const steelRust = (t: number) => {
  const a = new THREE.Color(P.steel), b = new THREE.Color(P.rust);
  return "#" + a.lerp(b, clamp01(t)).getHexString();
};

/* ---------- 3 · Permissible stresses ---------- */

// Zig-zag crack on the dry face (z = 0.16) from y0 to y1 at x.
const Crack: React.FC<{x: number; seed: number; w: number; o: number; c?: string}> = ({x, seed, w, o, c = "#1b1f27"}) => {
  if (o <= 0.01 || w <= 0.001) return null;
  const pts: V3[] = [];
  for (let i = 0; i <= 8; i++) pts.push([x + (rnd(seed + i) - 0.5) * 0.35, 0.5 + i * 0.42, 0.165]);
  return (
    <>
      {pts.slice(1).map((b, i) => (
        <Rod key={i} a={pts[i]} b={b} r={w} c={c} e={c} ei={c === "#1b1f27" ? 0 : 0.8} o={o} m={0} />
      ))}
    </>
  );
};

export const U3Stress: React.FC = () => {
  const {f, at, pi, p, span} = useS();
  const cam = rig([
    {t: 0, pos: [2.6, 4.4, 13.5], look: [-1.2, 2.0, 0], fov: 32},
    {t: at(1, 0.1), d: 60, pos: [2.4, 3.4, 10.5], look: [-0.6, 2.0, 0], fov: 32},
    {t: at(2, 0), d: 60, pos: [2.6, 4.4, 13.5], look: [-1.2, 2.0, 0], fov: 32},
    {t: at(5, 0.35), d: 60, pos: [1.4, 6.0, 9.0], look: [-1.0, 3.0, 0], fov: 32},
    {t: at(6, 0), d: 60, pos: [2.6, 4.2, 13.5], look: [-1.2, 1.9, 0.8], fov: 32},
  ], f, 0, [at(1, 0.3)]);
  const pr = projector(cam);
  const crackW = 0.012 + 0.03 * pi(1, 0, 40);
  const crackO = pi(0, 0.45, 30) * (1 - pi(2, 0.05, 40));
  const leak = span(1, 0.15, 1) * (1 - pi(2, 0, 20));
  const rust = pi(1, 0.45, 60) * (1 - pi(2, 0.1, 40));
  const bars2 = pi(3, 0.15, 40);
  const joint = pi(5, 0.35, 40, IO);
  const ws = pi(5, 0.5, 30, BACK);
  const books = (k: number) => pi(6, 0.2 + k * 0.15, 26, BACK);
  // dry face with a window x[0.4, 2.6], y[0.6, 3.2] where the cover is removed to show the bars
  const gx = joint * 0.12;
  const drops: V3[] = [];
  if (leak > 0) {
    [-2.2, -0.9, 0.3, 1.5].forEach((x, k) => {
      for (let i = 0; i < 9; i++) {
        const ph = ((f * 0.03 + i / 9 + rnd(k * 9 + i)) % 1);
        drops.push([x + (rnd(k + i) - 0.5) * 0.2, 3.6 - ph * 3.4, 0.2 + ph * ph * 0.3]);
      }
    });
  }
  const vBars = [0.6, 0.95, 1.3, 1.65, 2.0, 2.35];
  const hBars = [0.9, 1.5, 2.1, 2.7];
  const extraV = [0.775, 1.125, 1.475, 1.825, 2.175];
  const extraH = [1.2, 1.8, 2.4];
  const sc = steelRust(rust);
  const Lg: LogItem[] = [
    {t: at(0, 0), k: "v", n: "V1", s: "Design like a building slab"},
    {t: at(1, 0.3), k: "x", s: "Cracks leak · steel rusts"},
    {t: at(2, 0), k: "up", s: "Limit concrete tension"},
    {t: at(3, 0), k: "up", s: "Work steel at low stress"},
    {t: at(5, 0), k: "up", s: "Crack ≤ 0.2 mm · M30 · water stop"},
  ];
  const tab: [string, string, string][] = [["M20", "1.2", "1.7"], ["M25", "1.3", "1.8"], ["M30", "1.5", "2.0"], ["M35", "1.6", "2.2"]];
  const bar = (y: number, label: string, v: number, c: string, a: number) => (
    <g opacity={a}>
      <Tx x={1360} y={y} s={22} c={C.dim}>{label}</Tx>
      <rect x={1360} y={y + 22} width={(v / 230) * 400 * a} height={30} rx={8} fill={c} opacity={0.85} />
      <Tx x={1372 + (v / 230) * 400 * a} y={y + 37} s={24} f="mono" w={600} c={c}>{v}</Tx>
    </g>
  );
  return (
    <>
      <World cam={cam} sh={10} light={[6, 10, 9]}>
        <BoxB a={[-3.4, -0.2, -3]} b={[3.4, 0.2, 1.4]} c={P.concD} />
        <BoxB a={[-3.0, 0.2, -2.6]} b={[3.0, 3.6, -0.17]} c={P.water} o={0.55} cast={false} />
        <group position={[-gx, 0, 0]}>
          <BoxB a={[-3, 0.2, -0.15]} b={[-0.5 + 0, 4, 0.05]} edge="#e6edf7" />
          <BoxB a={[-3, 0.2, 0.05]} b={[-0.5, 4, 0.15]} edge="#e6edf7" />
        </group>
        <group position={[gx, 0, 0]}>
          <BoxB a={[-0.5, 0.2, -0.15]} b={[3, 4, 0.05]} edge="#e6edf7" />
          <BoxB a={[-0.5, 0.2, 0.05]} b={[0.4, 4, 0.15]} edge="#e6edf7" />
          <BoxB a={[2.6, 0.2, 0.05]} b={[3, 4, 0.15]} edge="#e6edf7" />
          <BoxB a={[0.4, 0.2, 0.05]} b={[2.6, 0.6, 0.15]} edge="#e6edf7" />
          <BoxB a={[0.4, 3.2, 0.05]} b={[2.6, 4, 0.15]} edge="#e6edf7" />
          {vBars.map((x) => <Rod key={x} a={[x, 0.6, 0.08]} b={[x, 3.2, 0.08]} r={0.035 + 0.01 * bars2} c={sc} />)}
          {hBars.map((y) => <Rod key={y} a={[0.4, y, 0.1]} b={[2.6, y, 0.1]} r={0.035 + 0.01 * bars2} c={sc} />)}
          {extraV.map((x) => <Rod key={"e" + x} a={[x, 0.6, 0.08]} b={[x, 3.2, 0.08]} r={0.04} c={C.good} e={C.good} ei={0.3} o={bars2} />)}
          {extraH.map((y) => <Rod key={"h" + y} a={[0.4, y, 0.1]} b={[2.6, y, 0.1]} r={0.04} c={C.good} e={C.good} ei={0.3} o={bars2} />)}
        </group>
        {[-2.2, -0.9, 0.3, 1.5].map((x, k) => (
          <Crack key={x} x={x} seed={k * 13} w={crackW} o={crackO} c={leak > 0.05 ? C.load : "#1b1f27"} />
        ))}
        <Drops pts={drops} r={0.045} o={leak > 0.02 ? 1 : 0} />
        <Box p={[-0.5, 3.75 + 0.35 * ws, 0]} s={[0.7, 1.1, 0.03]} c={C.accent} e={C.accent} ei={0.35} o={ws > 0.01 ? 1 - pi(6, 0, 20) : 0} />
        <Rod a={[-0.85, 3.2, 0]} b={[-0.85, 3.2 + 1.1 * ws + 0.01, 0]} r={0.06} c={C.accent} o={ws > 0.01 ? 1 - pi(6, 0, 20) : 0} />
        <Rod a={[-0.15, 3.2, 0]} b={[-0.15, 3.2 + 1.1 * ws + 0.01, 0]} r={0.06} c={C.accent} o={ws > 0.01 ? 1 - pi(6, 0, 20) : 0} />
        {[0, 1, 2].map((i) => <Arrow3 key={i} from={[3.3, 1.2 + i, 0]} dir={[1, 0, 0]} len={0.9} c={C.good} o={win3(f, at(2, 0.25), at(3, 0))} />)}
        {[0, 1, 2].map((i) => <Arrow3 key={"l" + i} from={[-3.3, 1.2 + i, 0]} dir={[-1, 0, 0]} len={0.9} c={C.good} o={win3(f, at(2, 0.25), at(3, 0))} />)}
        {["#6aa9ff", "#ffd166", "#ff9f43", "#3ddc97"].map((c, k) => (
          <Box key={c} p={[-1.5 + k * 1.05, 0.2 + 0.75 * books(k), 1.0]} s={[0.8, 1.5 * Math.max(0.01, books(k)), 0.28]} c={c} o={books(k) > 0.01 ? 1 : 0} edge="#0b1322" />
        ))}
      </World>
      <Ov>
        <Log items={Lg} x={96} y={210} w={430} />
        <Stamp t={at(1, 0.3)} text="Leaks + rust" x={900} y={300} />
        <Tag at={pr([-0.9, 3.0, 0.16])} t="hairline cracks · OK in a building" dx={60} dy={-90} c={C.dim} o={win3(f, at(0, 0.55), at(1, 0.1))} s={20} />
        <Tag at={pr([1.5, 0.9, 0.16])} t="rusting bars" dx={110} dy={60} c={P.rust === "" ? C.load : "#d98b5b"} o={win3(f, at(1, 0.6), at(2, 0))} />
        <Card x={1300} y={300} w={520} h={330} o={win3(f, at(2, 0.3), at(3, 0))} c={C.good}>
          <Tx x={1330} y={340} s={20} f="mono" c={C.good}>IS 3370 · CONCRETE TENSION (N/mm²)</Tx>
          <Tx x={1330} y={392} s={22} c={C.dim}>Grade</Tx>
          <Tx x={1530} y={392} s={22} c={C.dim} a="middle">Direct</Tx>
          <Tx x={1700} y={392} s={22} c={C.dim} a="middle">Bending</Tx>
          {tab.map(([g, d, b], i) => {
            const hi = g === "M30";
            return (
              <g key={g} opacity={p(at(2, 0.3) + i * 6, 12)}>
                {hi ? <rect x={1316} y={420 + i * 48} width={488} height={42} rx={10} fill={C.good} opacity={0.16} /> : null}
                <Tx x={1330} y={441 + i * 48} s={26} f="mono" w={600} c={hi ? C.good : C.ink}>{g}</Tx>
                <Tx x={1530} y={441 + i * 48} s={26} f="mono" a="middle" c={hi ? C.good : C.ink}>{d}</Tx>
                <Tx x={1700} y={441 + i * 48} s={26} f="mono" a="middle" c={hi ? C.good : C.ink}>{b}</Tx>
              </g>
            );
          })}
        </Card>
        <Card x={1320} y={300} w={520} h={340} o={win3(f, at(3, 0.1), at(5, 0))} c={C.steel}>
          <Tx x={1350} y={340} s={20} f="mono" c={C.steel}>Fe 415 · STEEL STRESS (N/mm²)</Tx>
          {bar(380, "Normal building", 230, C.load, p(at(3, 0.35), 24))}
          {bar(460, "Water tank · IS 3370 : 2009", 130, C.good, p(at(3, 0.5), 24))}
          {bar(540, "Older texts · IS 3370 : 1965", 150, C.dim, p(at(4, 0.1), 24))}
        </Card>
        <Tag at={pr([-0.5, 4.5, 0])} t="water stop (PVC)" dx={140} dy={-40} c={C.accent} o={ws * (1 - pi(6, 0, 14))} />
        <Tag at={pr([-0.5, 2.2, 0.16])} t="movement joint" dx={150} dy={60} c={C.dim} o={pi(5, 0.4) * (1 - pi(6, 0, 14))} />
        <Chip x={96} y={650} a="start" t="crack width ≤ 0.2 mm" c={C.good} s={26} o={win3(f, at(5, 0.05), at(6, 0))} />
        <Chip x={96} y={720} a="start" t="minimum grade M30" c={C.blue} s={26} o={win3(f, at(5, 0.2), at(6, 0))} />
        {["Part 1 · General", "Part 2 · Reinforced", "Part 3 · Prestressed", "Part 4 · Design tables"].map((t, k) => (
          <Tag key={t} at={pr([-1.5 + k * 1.05, 1.6, 1.15])} t={t} dx={k < 2 ? -40 : 40} dy={-150 - (k % 2) * 60} c={["#6aa9ff", "#ffd166", "#ff9f43", "#3ddc97"][k]} o={books(k)} s={21} />
        ))}
        <Tx x={960} y={215} s={26} f="mono" a="middle" c={C.dim} o={pi(6, 0.1)}>IS 3370 · CONCRETE STRUCTURES FOR STORAGE OF LIQUIDS</Tx>
      </Ov>
    </>
  );
};

/* ---------- 4 · Circular tank ---------- */

const RC = 3, HC = 4;
const Staves: React.FC<{burst: number; o: number}> = ({burst, o}) => {
  const n = 32;
  if (o <= 0.01) return null;
  return (
    <>
      {Array.from({length: n}, (_, k) => {
        const th = (k / n) * Math.PI * 2;
        const tilt = burst * (0.28 + 0.2 * rnd(k));
        return (
          <group key={k} position={[RC * Math.sin(th), 0.3, RC * Math.cos(th)]} rotation={[0, th, 0]}>
            <group rotation={[tilt, 0, 0]}>
              <Box p={[0, HC / 2, 0]} s={[(2 * Math.PI * RC) / n + 0.012, HC, 0.3]} o={o} edge="#cdd8e8" />
              <Rod a={[0, 0.1, -0.19]} b={[0, HC - 0.1, -0.19]} r={0.035} o={o} />
            </group>
          </group>
        );
      })}
    </>
  );
};

export const U3Circular: React.FC = () => {
  const {f, at, pi, p} = useS();
  const cam = rig([
    {t: 0, pos: [10.5, 12, 17], look: [2.4, 1.3, 0], fov: 32},
    {t: at(4, 0), d: 60, pos: [10.5, 7.5, 16], look: [2.6, 1.9, 0], fov: 32},
    {t: at(6, 0), d: 50, pos: [8.5, 6.5, 13.5], look: [2.2, 2.0, 0.4], fov: 32},
  ], f, 0, [at(0, 0.62)]);
  const pr = projector(cam);
  const burst = pi(0, 0.6, 26, BACK) * (1 - pi(1, 0, 30, IO));
  const level = lerp(0, 3.6, pi(0, 0.2, 50)) * (1 - 0.85 * pi(0, 0.62, 40)) + 3.1 * pi(1, 0, 40) * (1 - 0) ;
  const lev = Math.min(3.6, level);
  const cutA = pi(4, 0, 30);
  const staveO = 1 - cutA;
  // spray
  const spray: V3[] = [];
  const st = f - at(0, 0.62);
  if (st > 0 && st < 140 && burst > 0.05) {
    for (let i = 0; i < 260; i++) {
      const th = rnd(i) * Math.PI * 2, y0 = 0.5 + rnd(i + 5) * 2.6;
      const t = ((st * 0.04 + rnd(i + 9)) % 1) * 1.6;
      const r = RC + 0.2 + t * (1.2 + rnd(i + 2) * 1.6);
      spray.push([r * Math.sin(th), Math.max(0.05, y0 - 2.2 * t * t), r * Math.cos(th)]);
    }
  }
  // hoops: uniform → graded
  const g = pi(3, 0.05, 50, IO);
  const nh = 11;
  const hy = (i: number) => 0.45 + 3.7 * lerp(i / (nh - 1), Math.pow(i / (nh - 1), 1.75), g);
  const hoopsO = (i: number) => p(at(2, 0.05) + i * 5, 12);
  // cutaway deflection
  const flex = pi(4, 0.1, 40, IO) * (1 - pi(5, 0, 30, IO));
  const fix = pi(5, 0.08, 40, IO);
  const A = 0.38;
  const d = (y: number) => {
    const u = clamp01((y - 0.3) / HC);
    return A * (flex * (1 - u) + fix * (1 - u) * (1 - Math.exp(-5 * u)) * 1.25);
  };
  const w = Math.PI * 0.5, phi0 = Math.PI / 4 + w / 2, phiLen = Math.PI * 2 - w;
  const wall: [number, number][] = [];
  const N = 16;
  for (let i = 0; i <= N; i++) {
    const y = 0.3 + (HC * i) / N;
    wall.push([RC + 0.15 + d(y), y]);
  }
  for (let i = N; i >= 0; i--) {
    const y = 0.3 + (HC * i) / N;
    wall.push([RC - 0.15 + d(y), y]);
  }
  const onCut = (r: number, y: number, phi: number): V3 => [r * Math.sin(phi), y, r * Math.cos(phi)];
  const dots: V3[] = [];
  if (cutA > 0.5) {
    for (let i = 0; i < nh; i++) {
      const y = hy(i);
      dots.push(onCut(RC + 0.08 + d(y), y, phi0 + 0.012), onCut(RC + 0.08 + d(y), y, phi0 + phiLen - 0.012));
    }
  }
  const vbar = pi(5, 0.45, 30);
  const pArrows = win3(f, at(1, 0.1), at(2, 0.2));
  const ring = win3(f, at(1, 0.5), at(2, 0.3));
  const Lg: LogItem[] = [
    {t: at(0, 0), k: "v", n: "V1", s: "Vertical bars only"},
    {t: at(0, 0.62), k: "x", s: "Wall bursts open"},
    {t: at(2, 0), k: "up", s: "Add hoop (ring) steel"},
    {t: at(3, 0), k: "up", s: "Closer hoops near the base"},
    {t: at(4, 0), k: "i", s: "Flexible base: pure hoop tension"},
    {t: at(5, 0), k: "i", s: "Fixed base: + bending near base"},
  ];
  // hoop tension vs height chart
  const chartO = win3(f, at(4, 0.3), at(6, 0.1));
  const cx0 = 1500, cy0 = 860, ch = 140, cw = 300;
  const flexPath = `M${cx0},${cy0 - ch} L${cx0 + cw},${cy0}`;
  let fixPath = "";
  for (let i = 0; i <= 30; i++) {
    const u = i / 30;
    const T = (1 - u) * (1 - Math.exp(-5 * u)) * 1.25;
    fixPath += (i ? "L" : "M") + (cx0 + T * cw).toFixed(1) + "," + (cy0 - u * ch).toFixed(1);
  }
  return (
    <>
      <World cam={cam} sh={9} light={[7, 12, 8]}>
        <Rev prof={ringProf(0.001, RC + 0.7, 0, 0.3)} phi0={cutA > 0.5 ? phi0 : 0} phiLen={cutA > 0.5 ? phiLen : Math.PI * 2} c={P.concD} />
        <Staves burst={burst} o={staveO} />
        {staveO > 0.01 && lev > 0.05 ? <Rev prof={ringProf(0.001, RC - 0.16 + burst * 0.3, 0.3, 0.3 + lev * (1 - burst * 0.5))} c={P.water} cap={P.water} o={0.55 * staveO} cast={false} /> : null}
        <Drops pts={spray} r={0.06} />
        {staveO > 0.01
          ? Array.from({length: nh}, (_, i) => <Hoop key={i} r={RC + 0.17} y={hy(i)} t={0.045} o={hoopsO(i) * staveO} />)
          : null}
        {pArrows > 0.01
          ? [0.8, 1.6, 2.4, 3.2].flatMap((y) =>
              Array.from({length: 12}, (_, k) => {
                const th = (k / 12) * Math.PI * 2 + 0.2;
                const L = 0.25 + (3.6 - y) * 0.32;
                return <Arrow3 key={y + "-" + k} from={[(RC + 0.25) * Math.sin(th), y, (RC + 0.25) * Math.cos(th)]} dir={[Math.sin(th), 0, Math.cos(th)]} len={L} c={C.water} w={0.06} o={pArrows} />;
              }),
            )
          : null}
        <Hoop r={RC + 0.2} y={2.0} t={0.09} c={C.load} o={ring} ei={0.8} />
        {ring > 0.01
          ? [0.6, 2.2, 3.8, 5.4].map((th, k) => {
              const tx = Math.cos(th), tz = -Math.sin(th);
              const P0: V3 = [(RC + 0.35) * Math.sin(th), 2.0, (RC + 0.35) * Math.cos(th)];
              return (
                <group key={k}>
                  <Arrow3 from={P0} dir={[tx, 0, tz]} len={0.8} c={C.load} w={0.05} o={ring} />
                  <Arrow3 from={P0} dir={[-tx, 0, -tz]} len={0.8} c={C.load} w={0.05} o={ring} />
                </group>
              );
            })
          : null}
        {cutA > 0.01 ? <Rev prof={wall} phi0={phi0} phiLen={phiLen} o={cutA} e={fix > 0.3 ? undefined : undefined} /> : null}
        {cutA > 0.01 ? <Rev prof={ringProf(0.001, RC - 0.16, 0.3, 3.7)} phi0={phi0} phiLen={phiLen} c={P.water} cap="#7cc4ff" o={0.45 * cutA} cast={false} /> : null}
        <Drops pts={dots} r={0.055} c={P.steel} />
        {vbar > 0.01
          ? [phi0 + 0.012, phi0 + phiLen - 0.012].map((ph, k) => (
              <Rod key={k} a={onCut(RC - 0.09 + d(0.35), 0.35, ph)} b={onCut(RC - 0.09 + d(1.7), 1.7, ph)} r={0.05} c={C.load} e={C.load} ei={0.6} o={vbar} />
            ))
          : null}
        {flex > 0.05 ? <Rev prof={ringProf(RC - 0.2 + d(0.31), RC + 0.2 + d(0.31), 0.3, 0.36)} phi0={phi0} phiLen={phiLen} c="#26303f" /> : null}
      </World>
      <Ov>
        <Log items={Lg} />
        <Stamp t={at(0, 0.62)} text="Bursts like a barrel" x={760} y={250} />
        <Tag at={pr([(RC + 0.2) * Math.sin(1.4), 2.0, (RC + 0.2) * Math.cos(1.4)])} t="hoop tension" dx={-60} dy={-130} c={C.load} o={ring} s={24} />
        <Tag at={pr([(RC + 1.4) * Math.sin(1.25), 0.8, (RC + 1.4) * Math.cos(1.25)])} t="pressure ∝ depth" dx={60} dy={90} c={C.water} o={pArrows * (1 - ring)} s={22} />
        <Card x={1452} y={590} w={400} h={290} o={win3(f, at(2, 0.35), at(4, 0))} c={C.steel}>
          <Tx x={1480} y={630} s={20} f="mono" c={C.steel}>HOOP TENSION AT THE BASE</Tx>
          <Tx x={1652} y={690} s={40} f="mono" w={600} a="middle" c={C.accent}>T = γ·H·D / 2</Tx>
          <Tx x={1652} y={740} s={21} a="middle" c={C.dim}>per metre height · γ = 10 kN/m³</Tx>
          <Tx x={1480} y={800} s={20} f="mono" c={C.dim} o={pi(3, 0.5)}>check concrete:</Tx>
          <Tx x={1480} y={838} s={20} f="mono" c={C.ink} o={pi(3, 0.5)}>T / (1000t + (m−1)As) ≤ σct</Tx>
        </Card>
        <Card x={1452} y={646} w={400} h={304} o={chartO} c={C.blue}>
          <Tx x={1480} y={682} s={20} f="mono" c={C.blue}>HOOP TENSION vs HEIGHT</Tx>
          <Ln x1={cx0} y1={cy0} x2={cx0} y2={cy0 - ch - 10} c={C.faint} w={2} />
          <Ln x1={cx0} y1={cy0} x2={cx0 + cw + 20} y2={cy0} c={C.faint} w={2} />
          <Path d={flexPath} c={C.blue} w={4} o={pi(4, 0.4)} />
          <Path d={fixPath} c={C.load} w={4} p={pi(5, 0.2, 40)} />
          <Tx x={cx0 + cw - 10} y={cy0 - 80} s={19} c={C.blue} a="end" o={pi(4, 0.4)}>flexible</Tx>
          <Tx x={cx0 + 40} y={cy0 - 26} s={19} c={C.load} o={pi(5, 0.3)}>fixed: drops at base</Tx>
          <Tx x={cx0 - 10} y={cy0 - ch} s={18} c={C.dim} a="end">top</Tx>
          <Tx x={cx0 - 10} y={cy0} s={18} c={C.dim} a="end">base</Tx>
          <Tx x={1480} y={cy0 + 56} s={20} f="mono" c={C.accent} o={pi(5, 0.6)}>IS 3370 Part 4 → H² / D·t</Tx>
        </Card>
        <Tag at={pr(onCut(RC - 0.1 + d(1.0), 1.0, phi0 + 0.01))} t="vertical steel · water face" dx={70} dy={110} c={C.load} o={vbar * (1 - pi(6, 0, 14))} s={21} />
        <Tag at={pr(onCut(RC + 0.15 + d(0.32), 0.32, phi0 + 0.01))} t="slides on a flexible joint" dx={70} dy={100} c={C.blue} o={win3(f, at(4, 0.3), at(5, 0))} s={21} />
        <Tag at={pr(onCut(RC, 3.2, phi0 + 0.01))} t="t ≈ 30H + 50 mm → H = 4 m: t = 170 mm" dx={-330} dy={-70} c={C.accent} o={pi(6, 0.2)} s={22} />
      </Ov>
    </>
  );
};

/* ---------- 5 · Rectangular tank ---------- */

// Thick wall that bulges outward (local +z). mode 0: edges move too (corners open), 1: edges held.
const DWall: React.FC<{L: number; H: number; t: number; amp: number; mode: number; pos: V3; ry: number; c?: string}> = ({L, H, t, amp, mode, pos, ry, c = P.conc}) => {
  const geo = useMemo(() => {
    const g = new THREE.BoxGeometry(L, H, t, 24, 12, 1);
    const pa = g.attributes.position;
    for (let i = 0; i < pa.count; i++) {
      const u = pa.getX(i) / L + 0.5, v = pa.getY(i) / H + 0.5;
      const su = lerp(0.6 + 0.4 * Math.sin(Math.PI * u), Math.sin(Math.PI * u), mode);
      pa.setZ(i, pa.getZ(i) + amp * su * Math.pow(Math.max(0, v), 1.3));
    }
    g.computeVertexNormals();
    return g;
  }, [L, H, t, amp, mode]);
  return (
    <mesh geometry={geo} position={pos} rotation={[0, ry, 0]} castShadow receiveShadow>
      <Mat c={c} />
    </mesh>
  );
};

const Haunch: React.FC<{cx: number; cz: number; a: number; h: number; o: number}> = ({cx, cz, a, h, o}) => {
  const shape = useMemo(() => {
    const sx = Math.sign(cx), sz = Math.sign(cz);
    return new THREE.Shape([new THREE.Vector2(cx, -cz), new THREE.Vector2(cx - sx * a, -cz), new THREE.Vector2(cx, -(cz - sz * a))]);
  }, [cx, cz, a]);
  if (o <= 0.01) return null;
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.3, 0]} castShadow>
      <extrudeGeometry args={[shape, {depth: h, bevelEnabled: false}]} />
      <Mat c={C.accent} e={C.accent} ei={0.25} o={o} />
    </mesh>
  );
};

export const U3Rect: React.FC = () => {
  const {f, at, pi} = useS();
  const L = lerp(6, 10, pi(5, 0.05, 60, IO)), B = 4, H = 3, t = 0.25;
  const cam = rig([
    {t: 0, pos: [11.5, 12, 16.5], look: [2.2, 0.7, 0], fov: 32},
    {t: at(3, 0), d: 50, pos: [9.5, 7.5, 15], look: [2.2, 1.2, 0.8], fov: 32},
    {t: at(4, 0), d: 50, pos: [11.5, 12, 16.5], look: [2.2, 0.7, 0], fov: 32},
    {t: at(5, 0), d: 70, pos: [15, 13, 21], look: [1.2, 0.5, 0], fov: 32},
  ], f, 0, [at(1, 0.55)]);
  const pr = projector(cam);
  const build = (k: number) => pi(0, 0.1 + k * 0.12, 24, BACK);
  const fill = pi(1, 0, 40);
  const bulge = pi(1, 0.25, 40) * (1 - pi(2, 0, 40, IO));
  const fixed = pi(2, 0.05, 40, IO);
  const amp = 0.45 * bulge + 0.18 * fixed;
  const mode = fixed;
  const hn = pi(2, 0.05, 30, BACK);
  const crack = bulge * (1 - fixed);
  const corners: [number, number][] = [[L / 2 - t, B / 2 - t], [-(L / 2 - t), B / 2 - t], [L / 2 - t, -(B / 2 - t)], [-(L / 2 - t), -(B / 2 - t)]];
  const forces = win3(f, at(3, 0.05), at(4, 0));
  const plate = win3(f, at(4, 0.1), at(5, 0));
  const strips = pi(5, 0.35, 30);
  const band = Math.max(H / 4, 1);
  const Lg: LogItem[] = [
    {t: at(0, 0), k: "v", n: "V1", s: "A simple box"},
    {t: at(1, 0.55), k: "x", s: "Corners crack open"},
    {t: at(2, 0), k: "up", s: "Haunches + corner bars"},
    {t: at(3, 0), k: "i", s: "Walls: bending + direct tension"},
    {t: at(4, 0), k: "i", s: "L/B < 2: plates (IS 3370-4)"},
    {t: at(5, 0), k: "i", s: "L/B ≥ 2: cantilever + spanning"},
  ];
  const lw = (z: number) => [z > 0 ? 0 : Math.PI] as const;
  return (
    <>
      <World cam={cam} sh={12} light={[8, 14, 9]}>
        <BoxB a={[-L / 2 - 0.3, 0, -B / 2 - 0.3]} b={[L / 2 + 0.3, 0.3, B / 2 + 0.3]} c={P.concD} o={build(0) > 0 ? 1 : 0} />
        {build(1) > 0.01 ? <DWall L={L} H={H} t={t} amp={amp} mode={mode} pos={[0, 0.3 + H / 2 - (1 - build(1)) * H, B / 2 - t / 2]} ry={lw(1)[0]} /> : null}
        {build(2) > 0.01 ? <DWall L={L} H={H} t={t} amp={amp} mode={mode} pos={[0, 0.3 + H / 2 - (1 - build(2)) * H, -B / 2 + t / 2]} ry={lw(-1)[0]} /> : null}
        {build(3) > 0.01 ? <DWall L={B - 2 * t} H={H} t={t} amp={amp * 0.7} mode={mode} pos={[L / 2 - t / 2, 0.3 + H / 2 - (1 - build(3)) * H, 0]} ry={Math.PI / 2} /> : null}
        {build(3) > 0.01 ? <DWall L={B - 2 * t} H={H} t={t} amp={amp * 0.7} mode={mode} pos={[-L / 2 + t / 2, 0.3 + H / 2 - (1 - build(3)) * H, 0]} ry={-Math.PI / 2} /> : null}
        {fill > 0.01 ? <BoxB a={[-L / 2 + t, 0.3, -B / 2 + t]} b={[L / 2 - t, 0.3 + 2.4 * fill, B / 2 - t]} c={P.water} o={0.5} cast={false} /> : null}
        {crack > 0.02
          ? [[L / 2, B / 2], [-L / 2, B / 2], [L / 2, -B / 2], [-L / 2, -B / 2]].map(([x, z], i) => (
              <Rod key={i} a={[x + Math.sign(x) * amp * 0.6, 0.35, z + Math.sign(z) * amp * 0.6]} b={[x + Math.sign(x) * amp * 0.6, 0.3 + H, z + Math.sign(z) * amp * 0.6]} r={0.06} c={C.load} e={C.load} ei={0.9} o={crack} />
            ))
          : null}
        {corners.map(([cx, cz], i) => <Haunch key={i} cx={cx} cz={cz} a={0.4} h={H} o={hn} />)}
        {hn > 0.01
          ? corners.flatMap(([cx, cz], i) =>
              [0.8, 1.6, 2.4].map((y) => (
                <group key={i + "-" + y}>
                  <Rod a={[cx + Math.sign(cx) * 0.12, y, cz + Math.sign(cz) * 0.12]} b={[cx - Math.sign(cx) * 0.9, y, cz + Math.sign(cz) * 0.12]} r={0.035} o={hn} />
                  <Rod a={[cx + Math.sign(cx) * 0.12, y, cz + Math.sign(cz) * 0.12]} b={[cx + Math.sign(cx) * 0.12, y, cz - Math.sign(cz) * 0.9]} r={0.035} o={hn} />
                </group>
              )),
            )
          : null}
        {forces > 0.01
          ? [0.9, 1.7, 2.5].flatMap((y) =>
              [-2, -0.7, 0.7, 2].map((x) => <Arrow3 key={y + "-" + x} from={[x, y, B / 2 + 0.25]} dir={[0, 0, 1]} len={0.3 + (3.3 - y) * 0.3} c={C.water} w={0.045} o={forces} />),
            )
          : null}
        <Arrow3 from={[L / 2 + 0.2, 1.6, B / 2 - 0.1]} dir={[1, 0, 0]} len={1.3} c={C.load} o={forces} w={0.08} />
        <Arrow3 from={[-L / 2 - 0.2, 1.6, B / 2 - 0.1]} dir={[-1, 0, 0]} len={1.3} c={C.load} o={forces} w={0.08} />
        {plate > 0.01 ? (
          <>
            <Rod a={[-L / 2, 0.35, B / 2 + 0.2]} b={[L / 2, 0.35, B / 2 + 0.2]} r={0.07} c={C.good} e={C.good} ei={0.8} o={plate} />
            <Rod a={[-L / 2, 0.35, B / 2 + 0.2]} b={[-L / 2, 3.3, B / 2 + 0.2]} r={0.07} c={C.good} e={C.good} ei={0.8} o={plate} />
            <Rod a={[L / 2, 0.35, B / 2 + 0.2]} b={[L / 2, 3.3, B / 2 + 0.2]} r={0.07} c={C.good} e={C.good} ei={0.8} o={plate} />
          </>
        ) : null}
        {strips > 0.01
          ? [-0.36, -0.12, 0.12, 0.36].map((u) => <BoxB key={u} a={[u * L - 0.3, 0.32, B / 2 + 0.17]} b={[u * L + 0.3, 3.28, B / 2 + 0.22]} c={C.blue} o={0.75 * strips} e={C.blue} ei={0.5} cast={false} />)
          : null}
        {strips > 0.01
          ? [1.7, 2.3, 2.9].map((y) => <BoxB key={y} a={[L / 2 + 0.17, y - 0.18, -B / 2 + 0.3]} b={[L / 2 + 0.22, y + 0.18, B / 2 - 0.3]} c={C.purple} o={0.75 * strips} e={C.purple} ei={0.5} cast={false} />)
          : null}
        {strips > 0.01 ? <BoxB a={[L / 2 + 0.17, 0.32, -B / 2 + 0.3]} b={[L / 2 + 0.23, 0.3 + band, B / 2 - 0.3]} c={C.accent} o={0.8 * pi(5, 0.6, 24)} e={C.accent} ei={0.5} cast={false} /> : null}
      </World>
      <Ov>
        <Log items={Lg} o={1 - pi(5, 0.2, 20)} />
        <Stamp t={at(1, 0.55)} text="Corners crack open" x={760} y={250} />
        <Tag at={pr([L / 2 - 0.2, 2.2, B / 2 - 0.2])} t="haunch (fillet)" dx={120} dy={-110} c={C.accent} o={win3(f, at(2, 0.2), at(3, 0))} />
        <Tag at={pr([L / 2 - 0.9, 1.6, B / 2 - 0.1])} t="corner bars" dx={140} dy={60} c={C.steel} o={win3(f, at(2, 0.45), at(3, 0))} />
        <Tag at={pr([L / 2 + 1.5, 1.6, B / 2 - 0.1])} t="direct tension" dx={40} dy={-100} c={C.load} o={forces} />
        <Tag at={pr([0, 2.6, B / 2 + 0.3])} t="bending from water" dx={-90} dy={-150} c={C.water} o={forces} />
        <Tag at={pr([0, 0.35, B / 2 + 0.2])} t="fixed on 3 edges · top free" dx={-60} dy={110} c={C.good} o={plate} />
        <Chip x={760} y={250} t={`L / B = ${(L / B).toFixed(1)}  ${L / B < 2 ? "< 2" : "≥ 2"}`} s={30} c={L / B < 2 ? C.good : C.accent} fill={L / B < 2 ? C.good : C.accent} o={pi(4, 0.05)} />
        <Tag at={pr([-0.12 * L, 3.28, B / 2 + 0.2])} t="long wall: cantilever from base" dx={-120} dy={130} c={C.blue} o={strips} s={22} />
        <Tag at={pr([L / 2 + 0.2, 2.6, -B / 2 + 0.5])} t="short wall: spans horizontally" dx={90} dy={-90} c={C.purple} o={strips} s={22} />
        <Tag at={pr([L / 2 + 0.2, 0.7, B / 2 - 0.5])} t="bottom H/4 or 1 m: cantilever" dx={70} dy={110} c={C.accent} o={pi(5, 0.6)} s={22} />
      </Ov>
    </>
  );
};

/* ---------- 6 · Underground tank ---------- */

export const U3Underground: React.FC = () => {
  const {f, at, pi, span} = useS();
  const cam = rig([
    {t: 0, pos: [12, 9, 27], look: [3.8, -2.6, -2.5], fov: 32},
    {t: at(1, 0.4), d: 60, pos: [13, 10.5, 29], look: [3.8, -1.6, -2.5], fov: 32},
    {t: at(2, 0), d: 60, pos: [12, 9, 27], look: [3.8, -2.6, -2.5], fov: 32},
  ], f, 0, [at(1, 0.62)]);
  const pr = projector(cam);
  const full1 = pi(0, 0.1, 50);
  const empty = pi(1, 0.08, 40);
  const wtY = f < at(3, 0) ? lerp(-7, -1.2, pi(1, 0.3, 70, IO)) : f < at(4, 0) ? lerp(-1.2, -7, pi(3, 0, 30)) : lerp(-7, -1.6, pi(4, 0.05, 50, IO));
  const float = pi(1, 0.62, 40, BACK) * (1 - pi(2, 0, 40, IO));
  const ty = float * 2.3;
  const tilt = float * 0.06;
  const proj = pi(2, 0.2, 40, IO);
  const xo = lerp(3, 4.3, proj);
  const case1 = pi(3, 0.05, 30) * (1 - pi(4, 0, 30));
  const soilO = 1 - 0.85 * case1;
  const water = f < at(1, 0) ? full1 : f < at(3, 0) ? 1 - empty : f < at(4, 0) ? pi(3, 0.1, 40) : 1 - pi(4, 0, 40);
  const both = pi(4, 0.5, 30);
  const roof = pi(5, 0.05, 30);
  const rain: V3[] = [];
  const rs = span(1, 0.15, 0.7);
  if (rs > 0 && rs < 1) {
    for (let i = 0; i < 160; i++) {
      const ph = (f * 0.035 + rnd(i)) % 1;
      rain.push([(rnd(i + 3) - 0.5) * 18, 8 - ph * 8, -rnd(i + 5) * 9]);
    }
  }
  const S = (a: V3, b: V3, k: string) => <BoxB key={k} a={a} b={b} c={P.soil} o={soilO} edge="#b08658" />;
  const Lg: LogItem[] = [
    {t: at(0, 0), k: "v", n: "V1", s: "Bury it and fill it"},
    {t: at(1, 0.62), k: "x", s: "Empty in monsoon → floats"},
    {t: at(2, 0), k: "up", s: "Extend the base slab"},
    {t: at(3, 0), k: "up", s: "Case 1: full, no soil outside"},
    {t: at(4, 0), k: "up", s: "Case 2: empty, wet soil outside"},
    {t: at(5, 0), k: "i", s: "Roof: soil · Base: uplift"},
  ];
  return (
    <>
      <World cam={cam} ground={false} sh={16} light={[8, 16, 12]}>
        {S([-10, -8, -10], [-xo, 0, 0], "l")}
        {S([xo, -8, -10], [10, 0, 0], "r")}
        {S([-xo, -8, -10], [xo, 0, -5], "b")}
        {S([-xo, -8, -5], [xo, -4, 0], "d")}
        {xo > 3.01 ? S([-xo, -3.6, -5], [-3, 0, 0], "pl") : null}
        {xo > 3.01 ? S([3, -3.6, -5], [xo, 0, 0], "pr") : null}
        {xo > 3.01 ? <BoxB a={[-xo, -3.6, -5]} b={[-3, -0.8, 0.03]} c={C.accent} o={0.3 * pi(2, 0.45, 30) * (1 - pi(3, 0, 20))} e={C.accent} ei={0.4} cast={false} /> : null}
        {xo > 3.01 ? <BoxB a={[3, -3.6, -5]} b={[xo, -0.8, 0.03]} c={C.accent} o={0.3 * pi(2, 0.45, 30) * (1 - pi(3, 0, 20))} e={C.accent} ei={0.4} cast={false} /> : null}
        <BoxB a={[-10, -0.15, -10]} b={[-xo, 0.02, 0]} c="#3f5236" o={soilO} cast={false} />
        <BoxB a={[xo, -0.15, -10]} b={[10, 0.02, 0]} c="#3f5236" o={soilO} cast={false} />
        {wtY > -6.9 ? (
          <>
            <BoxB a={[-10, -8, -10]} b={[-xo - 0.01, wtY, 0.05]} c={P.water} o={0.38} cast={false} />
            <BoxB a={[xo + 0.01, -8, -10]} b={[10, wtY, 0.05]} c={P.water} o={0.38} cast={false} />
            <BoxB a={[-xo, -8, -4.99]} b={[xo, -4.01, 0.05]} c={P.water} o={0.38} cast={false} />
          </>
        ) : null}
        <group position={[0, ty, 0]} rotation={[0, 0, tilt]}>
          <BoxB a={[-xo, -4, -5]} b={[xo, -3.6, 0.02]} edge="#e6edf7" />
          <BoxB a={[-3, -3.6, -5]} b={[-2.7, -0.8, 0.02]} edge="#e6edf7" />
          <BoxB a={[2.7, -3.6, -5]} b={[3, -0.8, 0.02]} edge="#e6edf7" />
          <BoxB a={[-2.7, -3.6, -5]} b={[2.7, -0.8, -4.7]} edge="#e6edf7" />
          <BoxB a={[-3, -1.05, -5]} b={[3, -0.8, 0.02]} edge="#e6edf7" />
          <BoxB a={[-3, -0.8, -5]} b={[3, 0, 0.01]} c={P.soilD} o={soilO} />
          {water > 0.01 ? <BoxB a={[-2.7, -3.6, -4.7]} b={[2.7, -3.6 + 2.4 * water, 0]} c={P.water} o={0.55} cast={false} /> : null}
          {both > 0.01
            ? [-2.94, -2.76, 2.76, 2.94].flatMap((x) => [-3.3, -2.8, -2.3, -1.8, -1.3].map((y) => <Rod key={x + "-" + y} a={[x, y, -0.02]} b={[x, y, 0.08]} r={0.045} o={both} />))
            : null}
        </group>
        <Drops pts={rain} r={0.05} />
        {float > 0.1 ? [-2, -0.7, 0.7, 2].map((x) => <Arrow3 key={x} from={[x, -5.6 + ty, -2]} dir={[0, 1, 0]} len={1.4 * float} c={C.water} o={float} />) : null}
        {proj > 0.3 && f < at(3, 0)
          ? [-3.7, 3.7].map((x) => <Arrow3 key={x} from={[x, -0.4, 0.3]} dir={[0, -1, 0]} len={2.6} c={C.accent} o={pi(2, 0.45, 20) * (1 - pi(3, 0, 20))} />)
          : null}
        {proj > 0.3 && f < at(3, 0)
          ? [-1.5, 0, 1.5].map((x) => <Arrow3 key={x} from={[x, -6.2, 0.3]} dir={[0, 1, 0]} len={1.8} c={C.water} o={pi(2, 0.45, 20) * (1 - pi(3, 0, 20))} />)
          : null}
        {case1 > 0.01 ? [-3.2, -2.4, -1.6].flatMap((y) => [-1, 1].map((s) => <Arrow3 key={y + "" + s} from={[s * 3.1, y, 0.3]} dir={[s, 0, 0]} len={0.5 + (-0.8 - y) * 0.3} c={C.water} o={case1} />)) : null}
        {both > 0.01 || pi(4, 0.1) > 0
          ? [-3.2, -2.4, -1.6].flatMap((y) => [-1, 1].map((s) => <Arrow3 key={"i" + y + s} from={[s * (3.3 + 0.5 + (-0.8 - y) * 0.3), y, 0.3]} dir={[-s, 0, 0]} len={0.5 + (-0.8 - y) * 0.3} c={C.soilL} o={pi(4, 0.1, 20) * (1 - pi(5, 0, 20))} />))
          : null}
        {roof > 0.01 ? [-2, -0.7, 0.7, 2].map((x) => <Arrow3 key={"r" + x} from={[x, 1.2, 0.3]} dir={[0, -1, 0]} len={1.1} c={C.soilL} o={roof} />) : null}
        {roof > 0.01 ? [-2, -0.7, 0.7, 2].map((x) => <Arrow3 key={"u" + x} from={[x, -5.5, 0.3]} dir={[0, 1, 0]} len={1.3} c={C.water} o={pi(5, 0.4, 20)} />) : null}
      </World>
      <Ov>
        <Log items={Lg} />
        <Stamp t={at(1, 0.62)} text="The empty tank floats!" x={720} y={260} />
        <Tag at={pr([-4.6, wtY, 0.05])} t="water table rising" dx={-60} dy={-90} c={C.water} o={win3(f, at(1, 0.35), at(2, 0))} />
        <Tag at={pr([3.65, -1.6, 0.05])} t="soil on the projection holds it down" dx={60} dy={-170} c={C.accent} o={win3(f, at(2, 0.45), at(3, 0))} s={22} />
        <Chip x={720} y={260} t="weight + soil  >  uplift  ✓" c={C.good} s={28} o={win3(f, at(2, 0.7), at(3, 0))} />
        <Chip x={720} y={260} t="CASE 1 · full, no backfill → water pushes out" c={C.water} s={26} o={win3(f, at(3, 0.15), at(4, 0))} />
        <Chip x={720} y={260} t="CASE 2 · empty, wet soil → earth pushes in" c={C.soilL} s={26} o={win3(f, at(4, 0.1), at(5, 0))} />
        <Tag at={pr([2.85, -2.0, 0.05])} t="steel on both faces" dx={110} dy={-100} c={C.steel} o={both * (1 - pi(5, 0, 14))} />
        <Tag at={pr([1.2, 0.4, 0.3])} t="soil load on roof" dx={90} dy={-80} c={C.soilL} o={roof} />
        <Tag at={pr([1.6, -4.4, 0.3])} t="uplift on base" dx={140} dy={60} c={C.water} o={pi(5, 0.4)} />
      </Ov>
    </>
  );
};

/* ---------- 7 · Intze tank ---------- */

export const U3Intze: React.FC = () => {
  const {f, at, pi} = useS();
  const cam = rig([
    {t: 0, pos: [37.4, 17.9, 40.9], look: [3.8, 8.6, -3.8], fov: 32},
    {t: at(1, 0.1), d: 60, pos: [31.9, 15.2, 34.8], look: [3.2, 9.8, -3.2], fov: 32},
    {t: at(4, 0), d: 60, pos: [34.7, 17.4, 37.8], look: [3.4, 9.6, -3.4], fov: 32},
    {t: at(6, 0), d: 80, pos: [50, 22, 50], look: [7.5, 13.2, -7.5], fov: 32},
  ], f, 0, [at(1, 0.55), at(3, 0.5)]);
  const pr = projector(cam);
  const m1 = pi(2, 0.05, 60, IO);
  const m2 = pi(4, 0.15, 80, IO);
  const sag = pi(1, 0.1, 50, IO) * 0.9 * (1 - m1);
  const ts = lerp(0.45, 1.1, pi(1, 0.35, 50, IO));
  const ex = pi(6, 0.05, 60, IO);
  const thrustOut = win3(f, at(3, 0.05), at(5, 0.5)) * (1 - pi(5, 0.1, 50));
  const thrustIn = pi(4, 0.55, 30) * (1 - pi(5, 0.1, 50)) * (1 - pi(6, 0, 20));
  const ringHot = win3(f, at(3, 0.3), at(4, 0.4));
  const ringCool = win3(f, at(5, 0.4), at(6, 0));
  const RR = lerp(R1, 3.0, m2);
  const angs = [0.2, 1.2, 2.6, 3.6, 4.6, 5.6];
  const down = win3(f, at(1, 0.05), at(2, 0.2));
  const comp = win3(f, at(2, 0.4), at(3, 0.1));
  const parts: [string, V3, number][] = [
    ["top dome", [1.6, 17.0, 0], 8], ["top ring beam", [4.6, 16.0, 0], 7], ["cylindrical wall", [4.4, 13.4, 0], 6], ["middle ring beam", [4.6, 10.9, 0], 5],
    ["conical slab", [3.8, 10.1, 0], 4], ["bottom dome", [1.4, 9.95, 0], 3], ["bottom ring girder", [3.2, 8.7, 0], 2], ["braced columns", [3.0, 4.2, 0], 0], ["foundation", [3.9, 0.2, 0], -1],
  ];
  const eo = (k: number) => (k < 0 ? -ex * 1.25 : ex * k * 1.25);
  const Lg: LogItem[] = [
    {t: at(0, 0), k: "v", n: "V1", s: "Flat-bottom cylinder"},
    {t: at(1, 0.55), k: "x", s: "Bottom slab sags · huge"},
    {t: at(2, 0), k: "up", s: "Curve the bottom into a dome"},
    {t: at(3, 0.5), k: "x", s: "Dome thrust stretches ring"},
    {t: at(4, 0), k: "up", s: "Add a cone: thrusts cancel"},
    {t: at(6, 0), k: "v", n: "Intze", s: "The Intze tank"},
  ];
  return (
    <>
      <World cam={cam} sh={22} light={[16, 30, 12]}>
        <IntzeModel m1={m1} m2={m2} cols={pi(0, 0.05, 50, IO)} body={pi(0, 0.25, 70, IO)} water={pi(0, 0.6, 60) * (1 - ex)} cut={1} sag={sag} ts={ts} ex={ex} ringHot={ringHot} ringCool={ringCool} />
        {down > 0.01 ? [-2.5, -1, 0.5, 2].map((x) => <Arrow3 key={x} from={[x * 0.7, 11.2, x * 0.7 + 0.4]} dir={[0, -1, 0]} len={1.4} c={C.water} o={down} />) : null}
        {comp > 0.01
          ? angs.map((a, k) => {
              const r = 2.2;
              return <Arrow3 key={k} from={[r * Math.sin(a), 10.0, r * Math.cos(a)]} dir={[Math.sin(a), -0.6, Math.cos(a)]} len={1.4} c={C.blue} o={comp} w={0.07} />;
            })
          : null}
        {thrustOut > 0.01
          ? angs.map((a, k) => <Arrow3 key={"o" + k} from={[(RR + 0.3) * Math.sin(a), 8.75, (RR + 0.3) * Math.cos(a)]} dir={[Math.sin(a), 0, Math.cos(a)]} len={1.6 * thrustOut} c={C.load} o={thrustOut > 0.02 ? 1 : 0} w={0.09} />)
          : null}
        {thrustIn > 0.01
          ? angs.map((a, k) => <Arrow3 key={"i" + k} from={[(RR + 2.2) * Math.sin(a + 0.25), 8.75, (RR + 2.2) * Math.cos(a + 0.25)]} dir={[-Math.sin(a + 0.25), 0, -Math.cos(a + 0.25)]} len={1.6 * thrustIn} c={C.good} o={1} w={0.09} />)
          : null}
        {ringCool > 0.01 ? angs.slice(0, 4).map((a, k) => <Arrow3 key={"d" + k} from={[3.0 * Math.sin(a), 8.3, 3.0 * Math.cos(a)]} dir={[0, -1, 0]} len={1.6} c={C.accent} o={ringCool} />) : null}
      </World>
      <Ov>
        <Log items={Lg} o={1 - pi(6, 0, 20)} />
        <Stamp t={at(1, 0.55)} text="Huge, heavy slab" x={1190} y={420} />
        <Stamp t={at(3, 0.5)} text="Ring beam stretched" x={1190} y={420} />
        <Tag at={pr([3.1, 9.6 - sag * 0.6, 0])} t={`flat slab · ${(ts * 1000).toFixed(0)} mm thick`} dx={-80} dy={150} c={C.load} o={win3(f, at(1, 0.3), at(2, 0.1))} />
        <Tag at={pr([1.2, 10.3, 0])} t="dome: compression → thin" dx={-60} dy={190} c={C.blue} o={comp} />
        <Tag at={pr([(RR + 1.2) * Math.sin(1.2), 8.75, (RR + 1.2) * Math.cos(1.2)])} t="dome pushes OUT" dx={60} dy={90} c={C.load} o={thrustOut} />
        <Tag at={pr([(RR + 2.2) * Math.sin(2.85), 8.75, (RR + 2.2) * Math.cos(2.85)])} t="cone pushes IN" dx={-200} dy={110} c={C.good} o={thrustIn} />
        <Chip x={1652} y={680} t="Σ horizontal thrust ≈ 0  ✓" s={28} c={C.good} o={win3(f, at(5, 0.35), at(6, 0))} />
        {parts.map(([t, p0, k], i) => {
          const o = ex > 0.5 ? clamp01((f - at(6, 0.12 + i * 0.09)) / 12) : 0;
          const pt: V3 = [p0[0], p0[1] + eo(k), p0[2]];
          return <Tag key={t} at={pr(pt)} t={t} dx={130} dy={-20} c={[C.accent, C.steel, C.blue, C.steel, C.purple, C.blue, C.steel, C.dim, C.dim][i]} o={o} s={22} />;
        })}
      </Ov>
    </>
  );
};

/* ---------- 8 · Recap ---------- */

export const U3Recap: React.FC = () => {
  const {f, pi} = useS();
  const cam = rig([{t: 0, pos: [34, 15, 34], look: [-9.5, 8.5, 9.5], fov: 30}], f);
  const dim = 1 - 0.5 * pi(5);
  return (
    <>
      <World cam={cam} sh={22}>
        <group rotation={[0, f * 0.004, 0]}>
          <IntzeModel water={0.8} />
        </group>
      </World>
      <Ov>
        <Flip x={110} y={220} w={540} h={300} p={pi(1, 0, 22)} o={dim}>
          <Tx x={380} y={280} s={22} f="mono" a="middle" c={C.dim}>BY POSITION</Tx>
          <Tx x={380} y={340} s={34} f="head" w={700} a="middle" c={C.blue}>Underground</Tx>
          <Tx x={380} y={385} s={34} f="head" w={700} a="middle" c={C.blue}>On ground · Elevated</Tx>
          <Tx x={380} y={460} s={28} f="mono" a="middle" c={C.accent}>IS 3370 · Parts 1–4</Tx>
        </Flip>
        <Flip x={680} y={220} w={540} h={300} p={pi(2, 0, 22)} o={dim}>
          <Tx x={950} y={280} s={22} f="mono" a="middle" c={C.dim}>M30 · CONCRETE TENSION</Tx>
          <Tx x={950} y={350} s={52} f="head" w={700} a="middle" c={C.good}>1.5 · 2.0</Tx>
          <Tx x={950} y={400} s={22} a="middle" c={C.dim}>direct · bending (N/mm²)</Tx>
          <Tx x={950} y={460} s={28} f="mono" a="middle" c={C.accent}>crack ≤ 0.2 mm</Tx>
        </Flip>
        <Flip x={110} y={550} w={540} h={300} p={pi(3, 0, 22)} o={dim}>
          <Tx x={380} y={610} s={22} f="mono" a="middle" c={C.dim}>CIRCULAR TANK</Tx>
          <Tx x={380} y={690} s={56} f="mono" w={600} a="middle" c={C.steel}>T = γHD/2</Tx>
          <Tx x={380} y={760} s={24} a="middle" c={C.dim}>hoop tension · largest at the base</Tx>
        </Flip>
        <Flip x={680} y={550} w={540} h={300} p={pi(4, 0, 22)} o={dim}>
          <Tx x={950} y={610} s={22} f="mono" a="middle" c={C.dim}>UNDERGROUND · INTZE</Tx>
          <Tx x={950} y={670} s={30} f="head" w={700} a="middle" c={C.water}>full · empty · uplift</Tx>
          <Ln x1={760} y1={712} x2={1140} y2={712} c={C.line} w={2} />
          <Tx x={950} y={760} s={30} f="head" w={700} a="middle" c={C.good}>cone thrust ⇄ dome thrust</Tx>
        </Flip>
        <Chip x={665} y={905} t="Next → Unit 4: Flat slabs" s={30} c={C.blue} o={pi(5, 0.1)} />
      </Ov>
    </>
  );
};
