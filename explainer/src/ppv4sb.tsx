// PPV Unit 4, short B: the mixer, lived twice. The screen splits in two: on the left you buy the
// mixer, on the right you hire it. Both of you start with ₹3 lakh in the bank, and you watch five
// years go by side by side: the mixer works, the bank adds 8%, the hire bill goes out. Then the same
// five years again with tax, and again with inflation.
import React from "react";
import {C, clamp01, lerp, useS} from "./kit";
import {rig, projector, V3, Cam, ease, BoxB, Rod} from "./k3";
import {DayWorld, Street, Home, Hood, Man, Notes, Fly, Lab, Over, LAYER_H, Painted} from "./ppv5sw";
import {Mixer} from "./ppv4w";
import {mixc} from "./u4";

const S = 0.8; // pile scale: one layer = ₹10,000
const LH = LAYER_H * S;
const GREEN = "#3fbf6f", RED = "#e0533d";
const YOU = {shirt: "#e07b39", pants: "#3b3f4a"};
const P: V3 = [-14.2, 0, 25.0]; // your money (in the bank case)
const YOU_P: V3 = [-15.3, 0, 25.5];
const MIX: V3 = [-12.0, 0, 22.6];
const HIREB: V3 = [-11.95, 0, 25.8];
const TAXB: V3 = [-16.45, 0, 25.6];
const JOBX = [-18.4, -16.3, -14.2, -12.1, -10.0], JZ = 19.4;
const WCAM: Cam = {pos: [-14.2, 3.8, 32.6], look: [-14.2, 1.5, 22.8], fov: 52};
const PRW = projector(WCAM);
const up = (p: V3, d: number): V3 => [p[0], p[1] + d, p[2]];

// ₹ in the Indian way, rounded to the nearest hundred.
const inr = (x: number) => {
  const r = Math.round(Math.abs(x) / 100) * 100;
  const s = String(r);
  const last3 = s.slice(-3), rest = s.slice(0, -3);
  return "₹" + (rest ? rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + "," + last3 : last3);
};

/* ---------- the money, year by year ---------- */

type Run = 1 | 2 | 3; // 1 = price only, 2 = with tax, 3 = with tax and inflation
const bill = (run: Run, hire: boolean, n: number) => (hire ? (run === 3 ? 80000 * Math.pow(1.06, n) : 80000) : 0);
const back = (run: Run, hire: boolean, n: number) => (run === 1 ? 0 : hire ? 0.3 * bill(run, hire, n) : 18000);
const bals = (run: Run, hire: boolean) => {
  const b = [hire ? 300000 : 0];
  for (let n = 1; n <= 5; n++) b.push((b[n - 1] > 0 ? b[n - 1] * 1.08 : b[n - 1]) - bill(run, hire, n) + back(run, hire, n));
  return b;
};
type St = {bal: number; n: number; u: number; intG: number; billO: number; backO: number; billT: number; backT: number; jobs: number; bill: number; back: number};
const win01 = (u: number, a: number, b: number, d = 0.06) => clamp01((u - a) / d) * (1 - clamp01((u - b) / d));
const state = (run: Run, hire: boolean, y: number): St => {
  const B = bals(run, hire);
  const z = {intG: 0, billO: 0, backO: 0, billT: 0, backT: 0, bill: 0, back: 0};
  if (y <= 0) return {...z, bal: B[0], n: 0, u: 0, jobs: 0};
  if (y >= 5) return {...z, bal: B[5], n: 5, u: 1, jobs: 5};
  const n = Math.floor(y) + 1, u = y - Math.floor(y);
  const S0 = B[n - 1], I = S0 > 0 ? S0 * 1.08 : S0;
  const bl = bill(run, hire, n), bk = back(run, hire, n);
  const ei = ease(clamp01((u - 0.12) / 0.22)), eb = ease(clamp01((u - 0.45) / 0.25)), ek = ease(clamp01((u - 0.74) / 0.2));
  return {
    bal: S0 + (I - S0) * ei - bl * eb + bk * ek, n, u,
    intG: S0 > 0 ? win01(u, 0.1, 0.42) : 0,
    billO: bl > 0 ? win01(u, 0.43, 0.8) : 0, backO: bk > 0 ? win01(u, 0.72, 0.97) : 0,
    billT: clamp01((u - 0.45) / 0.25), backT: clamp01((u - 0.74) / 0.2),
    jobs: n - 1 + clamp01(u / 0.6), bill: bl, back: bk,
  };
};
// Continuous year (0…5) from the frame, given the frames where years 1…5 start and year 5 ends.
const yearOf = (f: number, st: number[]) => {
  if (f <= st[0]) return 0;
  for (let k = 0; k < 5; k++) if (f < st[k + 1]) return k + (f - st[k]) / (st[k + 1] - st[k]);
  return 5;
};
const evenYears = (a: number, b: number) => [0, 1, 2, 3, 4, 5].map((k) => lerp(a, b, k / 5));

/* ---------- the yard ---------- */

const Ground: React.FC = () => (
  <>
    <BoxB a={[-24.5, 0, 18.0]} b={[-5.6, 0.02, 28.5]} c="#c9b391" cast={false} r={1} />
    {Array.from({length: 19}, (_, i) => <BoxB key={i} a={[-24.5 + i * 1.05, 0, 17.95]} b={[-24.42 + i * 1.05, 1.0, 18.05]} c="#8a7a62" />)}
    <BoxB a={[-24.5, 0.72, 17.97]} b={[-5.6, 0.82, 18.03]} c="#8a7a62" />
    {[0, 1, 2].map((i) => <BoxB key={"bag" + i} a={[-8.4 + i * 0.62, 0, 22.0]} b={[-7.85 + i * 0.62, 0.3, 22.8]} c="#dcd6c9" />)}
  </>
);
const Board: React.FC<{p: V3; t: string; o?: number; fg?: string; glow?: number; gc?: string}> = ({p, t, o = 1, fg = "#1f2a36", glow = 0, gc = GREEN}) =>
  o <= 0.01 ? null : (
    <group position={p}>
      <Rod a={[-0.5, 0, -0.05]} b={[-0.5, 1.5, -0.05]} r={0.04} c="#6b5140" ei={0} m={0} o={o} />
      <Rod a={[0.5, 0, -0.05]} b={[0.5, 1.5, -0.05]} r={0.04} c="#6b5140" ei={0} m={0} o={o} />
      <BoxB a={[-0.68, 0.92, -0.08]} b={[0.68, 1.5, -0.02]} c={mixc("#e9e4d8", gc, glow)} e={glow > 0.01 ? gc : undefined} ei={0.9 * glow} o={o} />
      <Painted text={t} w={1.24} h={0.46} p={[0, 1.21, 0]} fg={fg} o={o} size={0.5} />
    </group>
  );
// A small concrete frame on site: the work the mixer does. p = 0…1 (columns, then the slab).
const Job: React.FC<{x: number; p: number}> = ({x, p}) => {
  if (p <= 0.01) return null;
  const h = 2.0 * ease(clamp01(p / 0.6));
  const sl = clamp01((p - 0.6) / 0.3);
  return (
    <group>
      {[[-0.7, -0.5], [0.7, -0.5], [-0.7, 0.5], [0.7, 0.5]].map(([dx, dz], i) => (
        <BoxB key={i} a={[x + dx - 0.08, 0, JZ + dz - 0.08]} b={[x + dx + 0.08, h, JZ + dz + 0.08]} c="#b8bfc8" />
      ))}
      {sl > 0 ? <BoxB a={[x - 0.85, 2.0, JZ - 0.65]} b={[x + 0.85, 2.0 + 0.16 * sl, JZ + 0.65]} c="#aeb6c1" /> : null}
    </group>
  );
};
// The glass bank case round your money, tall enough for the pile.
const Case: React.FC<{h: number; o?: number; glow?: number}> = ({h, o = 1, glow = 0}) => (
  <group position={P}>
    <BoxB a={[-0.42, 0, -0.42]} b={[0.42, h, 0.42]} c={mixc("#d6ecff", "#ffd84a", glow)} o={(0.2 + 0.25 * glow) * o} edge="#ffffff" cast={false} />
    <Painted text="BANK 8%" w={0.84} h={0.27} p={[0, h + 0.18, 0]} bg="#1f4e79" fg="#ffffff" o={o} />
  </group>
);

type WinP = {hire: boolean; f: number; run: Run; y: number; payV?: number; taxO?: number; ghostV?: number; ghostO?: number; mixGlow?: number; hireGlow?: number; caseGlow?: number};
const pileOf = (p: WinP) => {
  const st = state(p.run, p.hire, p.y);
  const bal = p.payV !== undefined ? p.payV * 1e4 : st.bal;
  const v = Math.max(0, bal) / 1e4;
  return {st, bal, v, caseH: Math.max(1.0, v * LH + 0.2, (p.ghostO ?? 0) > 0.01 ? (p.ghostV ?? 0) * LH + 0.2 : 0)};
};

// One window's 3D world: the yard, your mixer, your bank pile, the work, the money moving.
const WinWorld: React.FC<WinP> = (p) => {
  const {st, bal, v, caseH} = pileOf(p);
  const top: V3 = [P[0], v * LH, P[2]];
  const running = p.y > 0 && p.y < 5;
  const wear = p.hire ? 0 : (st.jobs / 5) * 0.65;
  return (
    <DayWorld cam={WCAM} sunA={0.65 + (running ? 0.55 * Math.sin(2 * Math.PI * p.y) : 0)}>
      <Street />
      <Home />
      <Ground />
      {JOBX.map((x, k) => <Job key={k} x={x} p={clamp01(st.jobs - k)} />)}
      <Mixer p={MIX} c={p.hire ? "#3d7fd6" : mixc(C.accent, "#7d7458", wear)} rot={-0.6} spin={running ? p.f * 0.15 : 0} e={p.mixGlow ?? 0} />
      {p.hire ? <Board p={HIREB} t="MIXER HIRE" glow={p.hireGlow ?? 0} gc={RED} /> : null}
      <Board p={TAXB} t="TAX OFFICE" o={p.taxO ?? 0} />
      <Man p={YOU_P} rot={0.4} {...YOU} />
      <Case h={caseH} glow={p.caseGlow ?? 0} />
      <Notes p={P} v={v} s={S} glow={st.intG} gc={GREEN} />
      {bal < 0 ? <Notes p={P} v={-bal / 1e4} s={S} o={0.4} glow={1} gc={RED} c={mixc("#a7ae93", RED, 0.6)} /> : null}
      {(p.ghostO ?? 0) > 0.01 ? <Notes p={P} v={p.ghostV ?? 0} s={S} o={0.45 * (p.ghostO ?? 0)} glow={1} gc="#ffd84a" /> : null}
      {st.bill > 0 ? [0, 1, 2].map((j) => <Fly key={"b" + j} a={top} b={up(HIREB, 1.25)} t={clamp01(st.billT * 1.3 - j * 0.15)} s={S} c={mixc("#a7ae93", RED, 0.55)} h={0.8} />) : null}
      {st.back > 0 ? [0, 1].map((j) => <Fly key={"k" + j} a={up(TAXB, 1.25)} b={top} t={clamp01(st.backT * 1.25 - j * 0.2)} s={S} c={GREEN} h={0.8} />) : null}
    </DayWorld>
  );
};
const WinLabels: React.FC<WinP & {lab?: string; labC?: string}> = (p) => {
  const {st, bal, caseH} = pileOf(p);
  const short = bal < -1;
  return (
    <Over>
      <Lab at={PRW([P[0], caseH + 0.62, P[2]])} t={short ? `${inr(bal)} short` : inr(bal)} s={44} c={short ? "#ff9a8a" : "#ffffff"} o={1 - (p.ghostO ?? 0)} />
      <Lab at={PRW([P[0] + 0.95, Math.max(0.5, (bal / 1e4) * LH * 0.8), P[2]])} t="+8%" s={40} c="#8fe0b0" o={st.intG} />
      <Lab at={PRW(up(HIREB, 2.05))} t={`−${inr(st.bill)}`} s={40} c="#ff9a8a" o={st.billO} />
      <Lab at={PRW(up(TAXB, 2.05))} t={`+${inr(st.back)}`} s={40} c="#8fe0b0" o={st.backO} />
      {p.lab ? <Lab at={PRW([P[0], caseH + 1.25, P[2]])} t={p.lab} s={36} c={p.labC ?? "#ffd84a"} /> : null}
    </Over>
  );
};

// Half the screen: renders the full 1920 frame and shows its middle 960 pixels.
const Half: React.FC<{left: boolean; children: React.ReactNode}> = ({left, children}) => (
  <div style={{position: "absolute", top: 0, left: left ? 0 : 960, width: 960, height: 1080, overflow: "hidden"}}>
    <div style={{position: "absolute", top: 0, left: -480, width: 1920, height: 1080}}>{children}</div>
  </div>
);
const RUN_NAME = ["", "PRICE ONLY", "WITH TAX", "TAX + INFLATION"];
// The two windows with their titles, the year, and a green frame round whoever is winning.
const Split: React.FC<{f: number; run: Run; y: number; buy?: Partial<WinP>; hire?: Partial<WinP>; buyWin?: number; hireWin?: number; buyLab?: string; hireLab?: string; hireLabC?: string; buyLabC?: string; reveal?: number; year?: boolean}> = ({f, run, y, buy = {}, hire = {}, buyWin = 0, hireWin = 0, buyLab, hireLab, buyLabC, hireLabC, reveal = 1, year = true}) => {
  if (reveal <= 0.001) return null;
  const B: WinP = {hire: false, f, run, y, ...buy};
  const H: WinP = {hire: true, f, run, y, ...hire};
  const yr = y <= 0 ? "TODAY" : `YEAR ${Math.min(5, Math.ceil(y - 1e-6))}`;
  const ins = 50 * (1 - reveal);
  return (
    <div style={{position: "absolute", inset: 0, clipPath: `inset(0 ${ins}% 0 ${ins}%)`}}>
      <Half left>
        <WinWorld {...B} />
        <WinLabels {...B} lab={buyLab} labC={buyLabC} />
      </Half>
      <Half left={false}>
        <WinWorld {...H} />
        <WinLabels {...H} lab={hireLab} labC={hireLabC} />
      </Half>
      <svg viewBox="0 0 1920 1080" width={1920} height={1080} style={{position: "absolute", inset: 0}}>
        <rect x={955} y={0} width={10} height={1080} fill="#ffffff" />
        <rect x={7} y={7} width={943} height={1066} fill="none" stroke={GREEN} strokeWidth={12} opacity={buyWin} />
        <rect x={970} y={7} width={943} height={1066} fill="none" stroke={GREEN} strokeWidth={12} opacity={hireWin} />
        <Lab at={[480, 78]} t={buyWin > 0.5 ? "YOU BUY ✓" : "YOU BUY"} s={54} c={buyWin > 0.5 ? "#8fe0b0" : "#ffffff"} dy={0} />
        <Lab at={[1440, 78]} t={hireWin > 0.5 ? "YOU HIRE ✓" : "YOU HIRE"} s={54} c={hireWin > 0.5 ? "#8fe0b0" : "#ffffff"} dy={0} />
        {year ? (
          <g>
            <rect x={960 - 150} y={40} width={300} height={76} rx={38} fill="#141414" opacity={0.82} />
            <text x={960} y={80} fontSize={42} fontWeight={800} fill="#ffd84a" textAnchor="middle" dominantBaseline="central" fontFamily="Space Grotesk, Helvetica, sans-serif">{yr}</text>
            <rect x={960 - 140} y={124} width={280} height={42} rx={21} fill="#141414" opacity={0.6} />
            <text x={960} y={146} fontSize={24} fontWeight={700} fill="#ffffff" textAnchor="middle" dominantBaseline="central" fontFamily="Space Grotesk, Helvetica, sans-serif">{RUN_NAME[run]}</text>
          </g>
        ) : null}
      </svg>
    </div>
  );
};

/* ---------- B1 · the choice ---------- */
const HOOKC: Cam = {pos: [-14.2, 3.0, 31.2], look: [-14.2, 1.3, 23.2], fov: 50};
const MIX_B: V3 = [-16.8, 0, 22.8], MIX_H: V3 = [-11.6, 0, 22.8];
export const B1Mixer: React.FC = () => {
  const {f, at, pi} = useS();
  const cam = rig([{t: 0, pos: [-14.2, 2.2, 28.6], look: [-14.2, 1.0, 23.4], fov: 46}, {t: at(0, 0.3), d: 90, ...HOOKC}], f);
  const pr = projector(cam);
  const reveal = ease(pi(2, 0.72, 22));
  return (
    <>
      <DayWorld cam={cam}>
        <Street />
        <Home />
        <Hood />
        <Ground />
        <Mixer p={MIX_B} c={C.accent} rot={0.6} e={pi(1, 0.02) * (1 - pi(1, 0.3))} />
        <Mixer p={MIX_H} c="#3d7fd6" rot={-0.6} e={pi(1, 0.3) * (1 - pi(1, 0.6))} />
        <Man p={[-9.6, 0, 24.6]} rot={-0.7} {...YOU} />
        <Case h={2.64 + 0.2} o={pi(0, 0.55, 14)} />
        <Notes p={P} v={30 * ease(pi(0, 0.6, 24))} s={S} />
      </DayWorld>
      <Over>
        <Lab at={pr([P[0], 3.3, P[2]])} t="₹3,00,000 in the bank" s={42} o={pi(0, 0.7)} />
        <Lab at={pr(up(MIX_B, 2.1))} t="buy: ₹3 lakh" s={42} o={pi(1, 0.05)} />
        <Lab at={pr(up(MIX_H, 2.1))} t={pi(1, 0.6) > 0.5 ? "5 years: ₹4 lakh" : "hire: ₹80,000 a year"} s={42} c={pi(1, 0.6) > 0.5 ? "#ff9a8a" : "#ffffff"} o={pi(1, 0.3)} />
      </Over>
      <Split f={f} run={1} y={0} reveal={reveal} />
    </>
  );
};

/* ---------- B2 · live it: price only ---------- */
export const B2Live: React.FC = () => {
  const {f, at, pi} = useS();
  const pay = 30 * (1 - ease(pi(0, 0.3, 30)));
  const st = [at(2, 0), at(2, 0.244), at(2, 0.489), at(2, 0.652), at(3, 0), at(3, 0.82)];
  const y = yearOf(f, st);
  const ghost = pi(4, 0.08, 20);
  return (
    <Split f={f} run={1} y={y}
      buy={{payV: pay, mixGlow: pi(0, 0.75) * (1 - pi(1, 0.1)), ghostV: 30, ghostO: pi(4, 0.76, 16)}}
      hire={{caseGlow: pi(1, 0.1) * (1 - pi(1, 0.6)), hireGlow: pi(1, 0.7) * (1 - pi(2, 0.0)), ghostV: 31.94, ghostO: ghost}}
      buyLab={pi(4, 0.76) > 0.01 ? "₹3 lakh today" : undefined}
      hireLab={ghost > 0.01 ? (pi(4, 0.6) > 0.5 ? "present worth ≈ ₹3.2 lakh" : "≈ ₹3.2 lakh today") : undefined}
      buyWin={pi(4, 0.92, 12)} />
  );
};

/* ---------- B3 · live it again, with tax ---------- */
export const B3Tax: React.FC = () => {
  const {f, at, pi} = useS();
  const reset = f >= at(0, 0.3);
  const live = f >= at(3, 0);
  const y = live ? yearOf(f, evenYears(at(3, 0.06), at(4, 0.04))) : reset ? 0 : 5;
  const run: Run = reset ? 2 : 1;
  const prev = 1 - pi(0, 0.0, 14);
  return (
    <Split f={f} run={run} y={y}
      buy={{taxO: pi(0, 0.3, 16), mixGlow: pi(2, 0.3) * (1 - pi(2, 0.7)), ghostV: 30, ghostO: prev}}
      hire={{taxO: pi(0, 0.3, 16), ghostV: 31.94, ghostO: prev}}
      hireLab={!live && pi(1, 0.25) > 0.01 ? "+₹24,000 back a year" : undefined} hireLabC="#8fe0b0"
      buyLab={!live ? (pi(2, 0.72) > 0.01 ? "+₹18,000 back a year" : pi(2, 0.25) > 0.01 ? "claim ₹60,000 a year" : undefined) : undefined}
      buyLabC={!live && pi(2, 0.72) > 0.01 ? "#8fe0b0" : "#ffd84a"}
      buyWin={prev} hireWin={pi(4, 0.85, 12)} />
  );
};

/* ---------- B4 · live it again, with inflation ---------- */
export const B4Inflation: React.FC = () => {
  const {f, at, pi} = useS();
  const reset = f >= at(0, 0.2);
  const live = f >= at(2, 0);
  const y = live ? yearOf(f, evenYears(at(2, 0.05), at(3, 0.02))) : reset ? 0 : 5;
  const run: Run = reset ? 3 : 2;
  return (
    <Split f={f} run={run} y={y}
      buy={{taxO: 1, mixGlow: pi(1, 0.1) * (1 - pi(2, 0.0))}}
      hire={{taxO: 1, hireGlow: pi(0, 0.55) * (1 - pi(1, 0.2))}}
      hireLab={!live && pi(0, 0.55) > 0.01 ? "rate +6% a year" : undefined} hireLabC="#ff9a8a"
      buyLab={!live && pi(1, 0.1) > 0.01 ? "paid once" : undefined}
      hireWin={1 - pi(0, 0.0, 14)} buyWin={pi(3, 0.83, 12)} />
  );
};

/* ---------- B5 · the rule, and one question ---------- */
const QP: V3 = [-14.2, 0, 24.6], QS = 1.2, QH = LAYER_H * QS;
export const B5Rule: React.FC = () => {
  const {f, pi} = useS();
  const fl = (a: number, b: number) => pi(0, a, 8) * (1 - pi(0, b, 8));
  const quiz = ease(pi(2, 0.0, 22));
  const cam: Cam = {pos: [-12.6, 2.1, 27.6], look: [-14.2, 1.1, 24.6], fov: 34};
  const pr = projector(cam);
  const grow = ease(pi(2, 0.3, 20));
  const red = pi(2, 0.6, 14);
  const melt = ease(pi(4, 0.03, 30));
  const redTop = 10 + 0.6 * (1 - melt);
  return (
    <>
      {quiz > 0.001 ? (
        <>
          <DayWorld cam={cam}>
            <Street />
            <Home />
            <Ground />
            <Mixer p={MIX} c="#8f8660" rot={-0.6} spin={f * 0.15} />
            <Notes p={QP} v={10} s={QS} />
            {red > 0 ? <Notes p={QP} base={10} v={redTop} s={QS} glow={1} gc={RED} c={mixc("#a7ae93", RED, 0.5 * red)} /> : null}
            <Notes p={red > 0 ? [QP[0], (redTop - 10.6) * QH, QP[2]] : QP} base={red > 0 ? 10.6 : 10} v={red > 0 ? 10.8 : 10 + 0.8 * grow} s={QS} glow={grow} gc={GREEN} c={mixc("#a7ae93", GREEN, 0.5 * grow)} />
          </DayWorld>
          <Over>
            <Lab at={pr(up([QP[0], 10 * QH, QP[2]], 0.25))} t="₹1 lakh" s={42} o={1 - pi(2, 0.3, 10)} />
            <Lab at={pr([QP[0] + 0.85, 10.4 * QH, QP[2]])} t="+8% bank" s={40} c="#8fe0b0" o={pi(2, 0.32) * (1 - pi(2, 0.6, 10))} />
            <Lab at={pr([QP[0] + 0.85, 10.3 * QH, QP[2]])} t="−6% prices" s={40} c="#ff9a8a" o={pi(2, 0.62) * (1 - pi(4, 0.03, 10))} />
            <Lab at={pr([QP[0] + 0.85, 10.1 * QH, QP[2]])} t="+2% real" s={44} c="#8fe0b0" o={pi(4, 0.15)} />
          </Over>
        </>
      ) : null}
      <div style={{position: "absolute", inset: 0, opacity: 1 - quiz}}>
        {quiz < 0.999 ? <Split f={f} run={3} y={5} buy={{taxO: 1}} hire={{taxO: 1}} buyWin={Math.min(1, 1 - pi(0, 0.0, 8) + fl(0.1, 0.3) + pi(0, 0.59, 8))} hireWin={fl(0.3, 0.59)} /> : null}
      </div>
    </>
  );
};

export const P4B: Record<string, React.FC> = {mixer: B1Mixer, live: B2Live, tax: B3Tax, inflation: B4Inflation, rule: B5Rule};
