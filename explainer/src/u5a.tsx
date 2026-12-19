// Unit 5, scenes 1–5: the gravity-only building, the design philosophy, the seismic coefficient
// method worked out step by step, and strength + stiffness. One plot, one building throughout.
import React from "react";
import {C, clamp01, useS, Tx, Card, Path} from "./kit";
import {World, rig, projector, Tag, Stamp, Title, Arrow3, Drops, Ov, V3, rnd} from "./k3";
import {mixc, Dim} from "./u4";
import {Building, Site, Walkers, Diary, Virtues, Note, quake, addQ, Segs, LV, K, Z0, FRAME_SHAPE, XS} from "./u5w";

export const HOME = {pos: [26, 12, 30] as V3, look: [2.6, 5.4, -1.8] as V3, fov: 30};
export const FRONT = {pos: [5, 6.4, 56] as V3, look: [5, 6.4, 0] as V3, fov: 20};

/* ---------- 1 · Intro ---------- */

export const U5Intro: React.FC = () => {
  const {f, at, pi, span} = useS();
  const cam = rig([{t: 0, pos: [36, 17, 40], look: [0, 3.5, 0], fov: 30}, {t: at(1, 0), d: at(2, 0.5) - at(1, 0), ...HOME}], f);
  const pr = projector(cam);
  const build = 4 * clamp01((f - at(1, 0.2)) / (at(2, 0.3) - at(1, 0.2)));
  return (
    <>
      <World cam={cam} sh={22}>
        <Site />
        <Building build={build} />
        <Walkers n={6} from={[9, 0, 13.5]} to={[0, 0, 4.6]} t={span(2, 0.55, 1)} />
      </World>
      <Ov>
        <g opacity={1 - pi(1, 0, 24)}>
          <Title kicker="DRCS · UNIT 5" l1="Earthquake" l2="Resistant Design" chip="IS 1893 · IS 13920" />
        </g>
        <Tag at={pr([0, 0.2, 0])} t="empty plot · seismic zone III" dx={-60} dy={-110} c={C.accent} o={pi(1, 0.05) * (1 - pi(1, 0.4))} />
        <Tag at={pr([6, 9, 4.2])} t="designed for gravity loads only" dx={70} dy={-60} c={C.blue} o={pi(2, 0.4) * (1 - pi(2, 0.95))} />
        <Diary sc="intro" />
      </Ov>
    </>
  );
};

/* ---------- 2 · Design philosophy ---------- */

const Row: React.FC<{x: number; y: number; a: number; dot: string; t1: string; t2: string; ref?: string}> = ({x, y, a, dot, t1, t2, ref}) =>
  a <= 0.01 ? null : (
    <g opacity={a} transform={`translate(${(1 - a) * 24} 0)`}>
      <circle cx={x + 16} cy={y} r={11} fill={dot} />
      <Tx x={x + 42} y={y - 12} s={24} w={600}>{t1}</Tx>
      <Tx x={x + 42} y={y + 18} s={22} c={dot} w={600}>{t2}</Tx>
      {ref ? <Tx x={x + 500} y={y + 3} s={18} f="mono" a="end" c={C.faint}>{ref}</Tx> : null}
    </g>
  );

export const U5Philosophy: React.FC = () => {
  const {f, at, pi, span, p} = useS();
  const cam = rig([
    {t: 0, ...HOME},
    {t: at(3, 0), d: 60, pos: [18, 8, 20], look: [3, 4.8, 1.6], fov: 30},
    {t: at(5, 0), d: 70, pos: [30, 14, 34], look: [2.4, 5.6, -1.8], fov: 30},
    {t: at(8, 0), d: 60, ...HOME},
    {t: at(10, 0.3), d: at(10, 1) - at(10, 0.3) - 6, ...FRONT},
  ], f, 0, [at(2, 0.3), at(2, 0.6)]);
  const pr = projector(cam);
  const q1 = quake(f, at(0, 0.35), 110, 0.35);
  const q2 = quake(f, at(2, 0.25), at(3, 0.9) - at(2, 0.25), 1.0);
  const d1 = quake(f, at(8, 0.12), 70, 0.35);
  const d2 = quake(f, at(8, 0.6), at(9, 0) - at(8, 0.6), 1.0);
  const q = addQ(q1, q2, d1, d2);
  const plaster = pi(1, 0.05, 40) * (1 - pi(2, 0, 20));
  const fixd = 1 - pi(5, 0, 24);
  const bCrack = span(3, 0.0, 0.55) * fixd + 0.55 * span(8, 0.7, 0.95) * (1 - pi(9, 0.3, 20));
  const wCrack = span(3, 0.2, 0.85) * fixd + 0.5 * span(8, 0.72, 0.98) * (1 - pi(9, 0.3, 20));
  const grow = pi(5, 0.3, 60) * (1 - pi(7, 0.75, 40));
  const est = 1.2 + 0.8 * pi(6, 0.45, 50);
  return (
    <>
      <World cam={cam} sh={22}>
        <Site g={q.g} />
        <Building u={q.u} cx={0.3 + 0.6 * grow} bd={0.45 + 0.5 * grow} bw={0.25 + 0.35 * grow} plaster={plaster} bCrack={bCrack} wCrack={wCrack} />
        <Walkers n={6} from={[0, 0, 4.6]} to={[-7, 0, 13.8]} t={span(4, 0.05, 0.75)} seed={4} o={1 - pi(5, 0.3)} />
      </World>
      <Ov>
        <Tag at={pr([2 + 0.7 + q.u[2], 7.2, 4.2])} t="hairline plaster cracks" dx={70} dy={-80} c={C.accent} o={pi(1, 0.25) * (1 - pi(1, 0.95))} />
        <Tag at={pr([2 - 0.6 + q.u[1], 2.7, 4.15])} t="beam cracked at the column" dx={-60} dy={-140} c={C.load} o={pi(3, 0.25) * (1 - pi(4, 0.2))} />
        <Tag at={pr([6.15 + q.u[2], 4.6, -2.2])} t="diagonal wall crack" dx={90} dy={-70} c={C.load} o={pi(3, 0.5) * (1 - pi(4, 0.2))} />
        <Stamp t={at(3, 0.45)} text="Cracked beams and walls" x={780} y={330} hold={80} />
        <Tag at={pr([-7, 0.2, 13.8])} t="families out: 3 weeks" dx={-40} dy={-90} c={C.accent} o={pi(4, 0.4) * (1 - pi(5, 0.1))} />
        <Tag at={pr([6, 4.5, 4.2])} t={`${Math.round((0.3 + 0.6 * grow) * 1000)} mm columns`} dx={80} dy={-60} c={C.blue} o={pi(6, 0.1) * (1 - pi(7, 0.6))} />
        <Card x={98} y={250} w={520} h={176} o={pi(6, 0.35) * (1 - pi(8, 0))}>
          <Tx x={124} y={286} s={18} f="mono" c={C.dim}>ESTIMATE (ROUGH)</Tx>
          <rect x={124} y={318} width={440 * (1.2 / 2.1)} height={30} rx={6} fill={C.blue} />
          <rect x={124 + 440 * (1.2 / 2.1)} y={318} width={440 * ((est - 1.2) / 2.1)} height={30} rx={6} fill={C.load} />
          <Tx x={124} y={385} s={30} f="mono" w={600} c={est > 1.25 ? C.load : C.ink}>{`₹${est.toFixed(1)} crore`}</Tx>
          <Tx x={564} y={385} s={18} f="mono" a="end" c={C.faint} o={pi(6, 0.6)}>was ₹1.2 crore</Tx>
        </Card>
        <Stamp t={at(7, 0.55)} text="Too expensive" x={720} y={330} hold={70} />
        <Card x={98} y={250} w={560} h={330} o={pi(8, 0) * (1 - pi(10, 0.3))}>
          <Tx x={124} y={288} s={18} f="mono" c={C.dim}>IS 1893 · DESIGN PHILOSOPHY</Tx>
          <Row x={124} y={350} a={pi(8, 0.05)} dot={C.good} t1="Minor shaking" t2="no damage" ref="like year 2" />
          <Row x={124} y={438} a={pi(8, 0.5)} dot={C.accent} t1="Moderate shaking" t2="damage we can repair" ref="like year 9" />
          <Row x={124} y={526} a={pi(9, 0)} dot={C.load} t1="Severe, rare shaking" t2="damage, but no collapse" />
        </Card>
        <Diary sc="philosophy" o={1 - pi(10, 0.3, 30)} />
        {p(at(10, 0.45), 20) > 0 ? (
          <Tx x={1500} y={430} s={34} f="head" w={700} c={C.accent} o={pi(10, 0.45) * 1}>How hard does it push?</Tx>
        ) : null}
      </Ov>
    </>
  );
};

/* ---------- shared bits for the two seismic-coefficient scenes ---------- */

// Four lumped masses on a stick, drawn just in front of the building's front face.
const Stick: React.FC<{u: number[]; o?: number}> = ({u, o = 1}) => {
  if (o <= 0.01) return null;
  const P = u.map((v, i): V3 => [v, LV[i], 5.4]);
  return (
    <>
      <Segs s={P.slice(1).map((pt, i) => [P[i], pt] as [V3, V3])} r={0.055} c="#e9eef6" o={o} ei={0.4} />
      <Drops pts={P.slice(1)} r={0.42} c={C.accent} o={o} />
      <Drops pts={[[u[0], 0.05, 5.4]]} r={0.18} c="#e9eef6" o={o} />
    </>
  );
};

// Lateral forces drawn as pushes from the left, ending at the building's left face.
const Push: React.FC<{y: number; len: number; u?: number; c?: string; o?: number}> = ({y, len, u = 0, c = C.load, o = 1}) =>
  <Arrow3 from={[-6.55 - len + u, y, 5.4]} dir={[1, 0, 0]} len={len} c={c} w={0.09} o={o} />;

/* ---------- 3 · Base shear, worked out ---------- */

export const U5Coeff: React.FC = () => {
  const {f, at, pi} = useS();
  const cam = rig([{t: 0, ...FRONT}], f);
  const pr = projector(cam);
  const ghost = 1 - 0.78 * pi(0, 0.1, 40);
  // the ground jerks left; the masses lag behind, then follow
  const tau = f - at(1, 0.15);
  let u = [...Z0];
  let g = 0;
  if (tau >= 0) {
    const gx = -1.0 * (clamp01(tau / 16) ** 2 * (3 - 2 * clamp01(tau / 16))) * (1 - clamp01((tau - 110) / 40));
    const lag = tau < 16 ? gx : -1.0 * Math.exp(-(tau - 16) / 28) * Math.cos((2 * Math.PI * (tau - 16)) / 30) * (1 - clamp01((tau - 110) / 40));
    g = gx;
    u = FRAME_SHAPE.map((ph) => gx - ph * lag);
  }
  const q = quake(f, at(4, 0.15), at(5, 0.9) - at(4, 0.15), 1.3);
  if (q.env > 0) {
    u = q.u;
    g = q.g;
  }
  const c = 0.16 * pi(3, 0.3, 30) + 0.24 * pi(5, 0.1, 40) - 0.32 * pi(6, 0.6, 40) - 0.04 * pi(7, 0.65, 40);
  const jerk = clamp01(tau / 4) * (1 - clamp01((tau - 60) / 16));
  const L = 10 * c;
  const nx = 1190, ny = 236;
  return (
    <>
      <World cam={cam} sh={22}>
        <Site g={g} />
        <Building u={u} o={ghost} />
        <Stick u={u} o={pi(0, 0.4, 30)} />
        <Arrow3 from={[3 + g, 0.5, 5.4]} dir={[-1, 0, 0]} len={2.6} c={C.good} w={0.09} o={jerk} />
        {[1, 2, 3, 4].map((i) => <Arrow3 key={i} from={[u[i] - 0.5 - 1.6, LV[i], 5.4]} dir={[1, 0, 0]} len={1.5} c={C.load} w={0.08} o={jerk} />)}
        <Push y={0.55} len={L} u={g} o={clamp01(c * 30)} />
      </World>
      <Ov>
        <Tag at={pr([u[4], 12, 5.4])} t="lump the weight at each floor" dx={80} dy={-70} c={C.accent} o={pi(0, 0.55) * (1 - pi(1, 0.1))} />
        <Tag at={pr([1.6 + g, 0.5, 5.4])} t="ground jerks" dx={90} dy={-70} c={C.good} o={jerk} />
        <Tag at={pr([u[3] - 2.1, 9, 5.4])} t="inertia: masses stay behind" dx={-40} dy={-90} c={C.load} o={jerk} />
        <Tag at={pr([-6.55 - L + g, 0.55, 5.4])} t={`V = ${Math.round(c * 100)}% of W`} dx={20} dy={-80} c={C.load} o={clamp01(c * 30)} />
        <Tag at={pr([-9.5, 0.1, 6])} t="zone III: Z = 0.16" dx={10} dy={-150} c={C.accent} o={pi(2, 0.6) * (1 - pi(4, 0))} />
        <Tag at={pr([u[4], 12, 5.4])} t="the top swings more than the ground" dx={140} dy={60} c={C.accent} o={pi(4, 0.45) * (1 - pi(5, 0.6))} />
        <Stamp t={at(5, 0.72)} text="Unbreakable again: too costly" x={560} y={330} hold={70} />
        <Tag at={pr([3.5, 6, 4.2])} t="R = 5: special moment resisting frame" dx={40} dy={-80} c={C.good} o={pi(6, 0.5) * (1 - pi(7, 0.3))} />
        <Note x={nx} y={ny} w={672} h={660} title="WORKING IT OUT · BASE SHEAR" o={pi(1, 0.45)} gap={58} lines={[
          {t: at(1, 0.55), s: "F = m · a"},
          {t: at(2, 0.55), s: "a = Z · g       (zone III: Z = 0.16)"},
          {t: at(3, 0.05), s: "V = (W/g) · Z·g = Z·W = 0.16 W"},
          {t: at(4, 0.6), s: "× Sa/g     sway amplifies, up to 2.5"},
          {t: at(5, 0.0), s: "V = 0.16 × 2.5 W = 0.40 W", c: C.load, strike: at(5, 0.78)},
          {t: at(6, 0.45), s: "÷ R    (5 SMRF · 3 OMRF)  →  0.08 W", c: C.good},
          {t: at(7, 0.55), s: "Z → Z/2   (DBE = ½ MCE)  →  0.04 W", c: C.good},
          {t: at(8, 0.3), s: "× I    (1.5 · 1.2 · 1.0)", c: C.good},
        ]} />
        <g opacity={pi(9, 0.05)}>
          <rect x={nx + 22} y={ny + 540} width={628} height={102} rx={14} fill={C.accent} fillOpacity={0.1} stroke={C.accent} strokeWidth={2.5} />
          <Tx x={nx + 336} y={ny + 573} s={30} f="mono" w={700} a="middle" c={C.accent}>Ah = (Z/2)·(I/R)·(Sa/g)</Tx>
          <Tx x={nx + 336} y={ny + 615} s={30} f="mono" w={700} a="middle" c={C.accent}>Vb = Ah · W</Tx>
        </g>
      </Ov>
    </>
  );
};

/* ---------- 4 · Period, seismic weight and floor forces ---------- */

const H2 = [0, 9, 36, 81, 144];
const SH = H2.map((h) => h / 270);

export const U5Dist: React.FC = () => {
  const {f, at, pi} = useS();
  const cam = rig([{t: 0, ...FRONT}], f);
  const pr = projector(cam);
  // free sway to show the period, later a first-mode sway
  const t0 = f - at(0, 0.25);
  const free = t0 > 0 && f < at(1, 0) ? 0.55 * Math.sin((2 * Math.PI * t0) / 40) * clamp01(t0 / 10) * (1 - clamp01((f - at(1, 0) + 20) / 20)) : 0;
  const q = quake(f, at(6, 0.0), at(6, 1) - at(6, 0), 1.0, FRAME_SHAPE, 1.2);
  const u = q.env > 0 ? q.u : FRAME_SHAPE.map((ph) => ph * free);
  const page2 = pi(5, 0, 20);
  const mix = pi(7, 0.3, 50);
  const share = (i: number) => 0.25 + (SH[i] - 0.25) * mix;
  const arrowsO = pi(5, 0.1) ;
  const nx = 1190, ny = 236;
  // chart: T 0..2 s, Sa/g 0..3
  const cx0 = nx + 70, cy0 = ny + 270, sx = 270, sy = 62;
  const curve = [[0, 2.5], [0.55, 2.5], ...Array.from({length: 30}, (_, i) => {
    const T = 0.55 + ((2 - 0.55) * (i + 1)) / 30;
    return [T, 1.36 / T];
  })].map(([T, s], i) => (i ? "L" : "M") + (cx0 + T * sx).toFixed(1) + "," + (cy0 - s * sy).toFixed(1)).join(" ");
  const mk = pi(2, 0.55);
  return (
    <>
      <World cam={cam} sh={22}>
        <Site g={q.g} />
        <Building u={u} o={0.22} />
        <Stick u={u} />
        <Push y={0.55} len={0.48} o={1 - page2} />
        <Dim a={[-8.2, 0, 5.4]} b={[-8.2, 12, 5.4]} tick={[0.2, 0, 0]} o={pi(1, 0.3) * (1 - pi(3, 0))} />
        <Dim a={[-6, 0.35, 6.2]} b={[6, 0.35, 6.2]} o={pi(1, 0.75) * (1 - pi(3, 0))} />
        {[1, 2, 3, 4].map((i) => <Push key={i} y={LV[i] - 0.3} len={5.5 * share(i)} u={u[i]} o={arrowsO} />)}
      </World>
      <Ov>
        <Tag at={pr([u[4], 12, 5.4])} t="T = time for one full sway" dx={60} dy={-70} c={C.accent} o={pi(0, 0.3) * (1 - pi(1, 0))} />
        <Tag at={pr([-8.2, 6, 5.4])} t="h = 12 m" dx={-30} dy={-60} c={C.accent} o={pi(1, 0.35) * (1 - pi(3, 0))} />
        <Tag at={pr([2, 0.35, 6.2])} t="d = 12 m (along the shaking)" dx={60} dy={-90} c={C.accent} o={pi(1, 0.8) * (1 - pi(3, 0))} />
        <Tag at={pr([-7, 0.55, 5.4])} t="Vb = 4% of W" dx={-20} dy={-90} c={C.load} o={pi(3, 0.3) * (1 - page2)} />
        <Tag at={pr([u[4], 12, 5.4])} t="roof: dead load only" dx={70} dy={-50} c={C.accent} o={pi(4, 0.6) * (1 - page2)} />
        <Tag at={pr([u[2], 6, 5.4])} t="dead + 25% live" dx={80} dy={-50} c={C.accent} o={pi(4, 0.3) * (1 - page2)} />
        <Tag at={pr([u[4], 12, 5.4])} t="the top moves most" dx={60} dy={-60} c={C.accent} o={pi(6, 0.2) * (1 - pi(7, 0))} />
        {[1, 2, 3, 4].map((i) => {
          const tail = pr([-6.55 - 5.5 * share(i) + u[i], LV[i] - 0.3, 5.4]);
          const lab = mix < 0.5 ? "25%" : `${Math.round(SH[i] * 100)}%`;
          const o = (pi(5, 0.15) * (1 - pi(6, 0.6)) + pi(8, 0)) * arrowsO;
          return <Tx key={i} x={tail[0] - 18} y={tail[1]} s={26} f="mono" w={700} a="end" c={C.load} o={Math.min(1, o)}>{lab}</Tx>;
        })}
        {/* page 1: spectrum, period, weight */}
        <g opacity={1 - page2}>
          <Note x={nx} y={ny} w={672} h={668} title="WORKING IT OUT · PERIOD AND WEIGHT" o={pi(0, 0.1)} gap={52} lines={[
            {t: at(1, 0.25), s: "bare RC frame:  Ta = 0.075 h^0.75", sz: 24, dy: 300},
            {t: at(1, 0.68), s: "with infill:    Ta = 0.09 h / √d", sz: 24},
            {t: at(2, 0.4), s: "h = d = 12 m  →  Ta ≈ 0.31 s", sz: 24, c: C.accent},
            {t: at(3, 0.1), s: "Ah = 0.08 × 1/5 × 2.5 = 0.04", sz: 24, c: C.good},
            {t: at(4, 0.2), s: "W = DL + 25% LL  (LL ≤ 3 kN/m²)", sz: 24},
            {t: at(4, 0.55), s: "      + 50% LL (> 3) · roof LL = 0", sz: 24},
          ]} />
          <g opacity={pi(0, 0.35)}>
            <line x1={cx0} y1={cy0} x2={cx0 + 2 * sx + 10} y2={cy0} stroke={C.dim} strokeWidth={2} />
            <line x1={cx0} y1={cy0} x2={cx0} y2={cy0 - 3 * sy} stroke={C.dim} strokeWidth={2} />
            <rect x={cx0} y={cy0 - 2.5 * sy} width={0.55 * sx} height={2.5 * sy} fill={C.good} fillOpacity={0.12 * pi(0, 0.65)} />
            <Path d={curve} p={pi(0, 0.4, 50)} c={C.accent} w={4} />
            <Tx x={cx0 - 12} y={cy0 - 2.5 * sy} s={18} f="mono" a="end" c={C.dim}>2.5</Tx>
            <Tx x={cx0 + 0.55 * sx} y={cy0 + 22} s={18} f="mono" a="middle" c={C.dim}>0.55</Tx>
            <Tx x={cx0 + 2 * sx} y={cy0 + 22} s={18} f="mono" a="end" c={C.dim}>T (s)</Tx>
            <Tx x={cx0 + 14} y={cy0 - 3 * sy - 18} s={18} f="mono" c={C.dim}>Sa/g · medium soil (type II)</Tx>
            <Tx x={cx0 + 0.3 * sx} y={cy0 - 0.8 * sy} s={18} a="middle" c={C.good} o={pi(0, 0.65)}>short, stiff</Tx>
            <g opacity={mk}>
              <circle cx={cx0 + 0.31 * sx} cy={cy0 - 2.5 * sy} r={10} fill={C.load} />
              <Tx x={cx0 + 0.31 * sx + 18} y={cy0 - 2.5 * sy + 30} s={20} f="mono" w={600} c={C.load}>0.31 s → 2.5</Tx>
            </g>
          </g>
        </g>
        {/* page 2: sharing Vb between floors */}
        <Note x={nx} y={ny} w={672} h={668} title="WORKING IT OUT · FLOOR FORCES" o={page2} gap={54} lines={[
          {t: at(5, 0.3), s: "try:  Qi = Vb / 4 each", strike: at(6, 0.65)},
          {t: at(7, 0.15), s: "Qi = Vb · Wi·hi² / Σ Wj·hj²", c: C.accent, dy: 10},
          {t: at(7, 0.65), s: "floor   h    h²   share", c: C.dim, sz: 24, dy: 14},
          {t: at(8, 0.0), s: "roof   12   144    53%", sz: 24},
          {t: at(8, 0.1), s: "  3     9    81    30%", sz: 24},
          {t: at(8, 0.2), s: "  2     6    36    13%", sz: 24},
          {t: at(8, 0.3), s: "  1     3     9     3%", sz: 24},
          {t: at(8, 0.4), s: "Σ h² = 270  (equal Wi)", sz: 24, c: C.dim},
        ]} />
      </Ov>
    </>
  );
};

/* ---------- 5 · Strength and stiffness ---------- */

const winPts = (): V3[] => {
  const out: V3[] = [];
  for (let s = 1; s <= 4; s++) {
    for (let i = 0; i < 3; i++) out.push([(XS[i] + XS[i + 1]) / 2, LV[s - 1] + 1.5, 4.2]);
    for (const z of [-2, 2]) out.push([6.2, LV[s - 1] + 1.5, z]);
  }
  return out;
};
const WINS = winPts();

export const U5Stiff: React.FC = () => {
  const {f, at, pi, span} = useS();
  const cam = rig([
    {t: 0, ...FRONT},
    {t: at(0, 0), d: 70, ...HOME},
    {t: at(4, 0), d: 60, pos: [4.1, 6.4, 44], look: [4.1, 6.2, 0], fov: 22},
    {t: at(7, 0), d: 60, ...HOME},
  ], f, 0, [at(2, 0.2), at(7, 0.1)]);
  const pr = projector(cam);
  const solid = pi(0, 0.0, 40);
  const jacket = pi(0, 0.35, 50);
  const stiffen = pi(6, 0.1, 60);
  const cx = 0.3 + 0.15 * jacket + 0.25 * stiffen, cz = 0.3 + 0.15 * jacket, bd = 0.45 + 0.15 * stiffen;
  const q1 = quake(f, at(2, 0.15), at(3, 0.95) - at(2, 0.15), 1.0, FRAME_SHAPE, 1.3);
  const q2 = quake(f, at(7, 0.05), at(7, 0.95) - at(7, 0.05), 1.0, FRAME_SHAPE, 0.42);
  // frozen sway pose used to explain drift
  const hold = pi(4, 0.0, 30) * (1 - pi(7, 0, 30));
  const pose = [0, 0.6, 1.2, 1.7, 2.0].map((v) => v * (1 - 0.7 * stiffen));
  const q = addQ(q1, q2);
  const u = q.u.map((v, i) => v + pose[i] * hold);
  const fixd = 1 - pi(6, 0, 24);
  const wCrack = span(3, 0.05, 0.6) * fixd;
  const glass = span(3, 0.15, 0.5) * fixd;
  const drift = (u[2] - u[1]) * 50;
  // falling glass
  const tg = f - at(3, 0.2);
  const shards: V3[] = tg > 0 && tg < 70 ? WINS.flatMap((w, k) => Array.from({length: 5}, (_, j): V3 => {
    const sd = k * 11 + j;
    const t = Math.max(0, tg - rnd(sd) * 12);
    return [w[0] + (rnd(sd + 1) - 0.5) * 1.2 + (w[0] > 6 ? t * 0.03 : 0), Math.max(0.05, w[1] + (rnd(sd + 2) - 0.5) * 0.8 - 0.0035 * t * t), w[2] + (w[0] > 6 ? 0 : t * 0.03)];
  })) : [];
  const jcol = mixc(K.col, K.colJ, jacket);
  return (
    <>
      <World cam={cam} sh={22}>
        <Site g={q.g} />
        <Building u={u} o={0.22 + 0.78 * solid} cx={cx} cz={cz} bd={bd} colC={() => jcol} wCrack={wCrack} glass={glass} />
        <Drops pts={shards} r={0.05} c="#9fd0ff" o={shards.length ? 1 : 0} max={160} />
        <Segs s={[[[6.4 + u[1], 3, 4.5], [6.4 + u[1], 6.4, 4.5]]]} r={0.03} c={C.accent} o={pi(4, 0.3) * (1 - pi(7, 0))} ei={0.6} />
        <Dim a={[6.4 + u[1], 6.4, 4.5]} b={[6.4 + u[2], 6.4, 4.5]} o={pi(4, 0.4) * (1 - pi(7, 0))} />
      </World>
      <Ov>
        <Tag at={pr([2 + u[1] * 0.5, 1.6, 4 + cz / 2])} t="jacket: new steel + concrete" dx={80} dy={-90} c={C.good} o={pi(0, 0.5) * (1 - pi(1, 0.9))} />
        <Tag at={pr([-2 + u[1], 2.7, 4.2])} t="beams and columns: no cracks" dx={-40} dy={-120} c={C.good} o={pi(2, 0.55) * (1 - pi(3, 0.05))} />
        <Stamp t={at(3, 0.42)} text="Walls and glass broken" x={760} y={330} hold={80} />
        <Tag at={pr([6.4 + (u[1] + u[2]) / 2, 6.4, 4.5])} t={`storey drift Δ ≈ ${Math.round(Math.abs(drift))} mm`} dx={-40} dy={110} c={stiffen > 0.5 ? C.good : C.load} o={pi(4, 0.5) * (1 - pi(7, 0))} />
        <Tx x={1250} y={950} s={18} f="mono" c={C.faint} o={pi(4, 0.3) * (1 - pi(7, 0))}>sway drawn exaggerated</Tx>
        <Card x={1250} y={300} w={610} h={260} o={pi(4, 0.6) * (1 - pi(7, 0.2))}>
          <Tx x={1276} y={338} s={18} f="mono" c={C.dim}>IS 1893 · STOREY DRIFT</Tx>
          <Tx x={1276} y={386} s={26} f="mono" w={600} c={C.ink}>Δ = u₂ − u₁</Tx>
          <Tx x={1276} y={434} s={28} f="mono" w={600} c={C.accent} o={pi(5, 0)}>Δ ≤ 0.004 h</Tx>
          <Tx x={1276} y={480} s={26} f="mono" c={C.ink} o={pi(5, 0.45)}>= 0.004 × 3000 = 12 mm</Tx>
          <Tx x={1276} y={526} s={24} f="mono" w={600} c={stiffen > 0.5 ? C.good : C.load} o={pi(5, 0.75)}>{stiffen > 0.5 ? "after stiffening: ≈ 9 mm ✓" : "ours: ≈ 30 mm ✗"}</Tx>
        </Card>
        <Tag at={pr([2 + u[1] * 0.5, 1.5, 4.3])} t="columns wider in the shaking direction" dx={60} dy={110} c={C.good} o={pi(6, 0.3) * (1 - pi(7, 0))} />
        <Tag at={pr([0 + u[2], 5.4, 4.2])} t="drift under 12 mm: walls and glass fine" dx={60} dy={-150} c={C.good} o={pi(7, 0.45) * (1 - pi(8, 0.6))} />
        <Diary sc="stiff" o={pi(0, 0.4) * (1 - pi(4, 0, 20) + pi(7, 0.1, 20))} />
        <Virtues sc="stiff" o={pi(0, 0.3)} />
      </Ov>
    </>
  );
};
