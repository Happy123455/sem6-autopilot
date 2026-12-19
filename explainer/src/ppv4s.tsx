// PPV Unit 4, short A: the roof. Year eight, the cheap coating leaks again; you learn to compare
// the two roofs properly (time value, cash flow diagram, present and annual worth).
import React, {useLayoutEffect, useRef} from "react";
import {C, clamp01, lerp, useS} from "./kit";
import * as THREE from "three";
import {rig, projector, V3, Cam, ease, BoxB, Arrow3, rnd} from "./k3";
import {DayWorld, Street, Home, Hood, Man, Actor, Notes, Fly, Bank, Lab, Over, stackTop, mixv, LAYER_H} from "./ppv5sw";
import {Leak} from "./ppv4w";

const ME: V3 = [2.4, 0, 7.7];
const YOU = {shirt: "#e07b39", pants: "#3b3f4a"};
const SELLER = {shirt: "#3f8f6b", pants: "#3a3530"};
const up = (p: V3, d: number): V3 => [p[0], p[1] + d, p[2]];
const K = 1.5; // pile scale: one layer = ₹10,000

const PORCHC: Cam = {pos: [3.6, 2.5, 10.8], look: [-1.6, 1.3, 4.2], fov: 40};
const ROOFV: Cam = {pos: [10.5, 9.5, 12.5], look: [1.5, 3.8, 1.0], fov: 40};
const HOME: Cam = {pos: [11.5, 5.2, 16.5], look: [2.6, 1.5, 4.0], fov: 38};
const BANKV: Cam = {pos: [19, 11, 13], look: [3.2, 0.8, 12.5], fov: 48};
const TLC: Cam = {pos: [0.2, 3.5, 19.2], look: [0.2, 3.45, 12], fov: 55};

// Rain as thin falling streaks (one instanced draw).
const N_RAIN = 1400;
const Rain: React.FC<{f: number; o: number}> = ({f, o}) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const t = new THREE.Matrix4();
    for (let i = 0; i < N_RAIN; i++) {
      t.makeTranslation(-16 + 32 * rnd(i * 1.3), 14 - ((f * 0.9 + rnd(i * 3.3) * 14) % 14), -8 + 30 * rnd(i * 1.7));
      m.setMatrixAt(i, t);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  if (o <= 0.01) return null;
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, N_RAIN]} frustumCulled={false}>
      <boxGeometry args={[0.012, 0.42, 0.012]} />
      <meshBasicMaterial color="#e4eef7" transparent opacity={0.55 * o} />
    </instancedMesh>
  );
};

/* ---------- the time line over the road ---------- */
const XN = (n: number) => -5.6 + 0.7 * n;
const RZ = 12, YA = 6.0, YB = 2.8, KM = 0.04; // metres of arrow per ₹1,000
const RED = "#e0533d", BLUE = "#3d7fd6";
const Rail: React.FC<{y: number; k: number; o?: number; c?: string}> = ({y, k, o = 1, c = "#f4f1ea"}) => {
  if (k <= 0.01 || o <= 0.01) return null;
  const L = 16.4 * 0.7 * k;
  return (
    <group>
      <BoxB a={[XN(0) - 0.2, y - 0.05, RZ - 0.05]} b={[XN(0) - 0.2 + L, y + 0.05, RZ + 0.05]} c={c} o={o} cast={false} />
      {Array.from({length: 17}, (_, n) => (XN(n) - XN(0) + 0.2 < L ? <BoxB key={n} a={[XN(n) - 0.025, y - (n % 5 ? 0.12 : 0.22), RZ - 0.03]} b={[XN(n) + 0.025, y + (n % 5 ? 0.12 : 0.22), RZ + 0.03]} c={c} o={o} cast={false} /> : null))}
    </group>
  );
};
const Down: React.FC<{x: number; y: number; amt: number; c: string; o?: number}> = ({x, y, amt, c, o = 1}) => <Arrow3 from={[x, y, RZ]} dir={[0, -1, 0]} len={amt * KM} c={c} w={0.07} o={o} />;
const COATS = [0, 4, 8, 12];
const DISC = [1, 0.735, 0.540, 0.397]; // 1/1.08^n for n = 0, 4, 8, 12

/* ---------- A1 · hook ---------- */
const C1: V3 = [1.9, 0, 4.7], M1: V3 = [4.0, 0, 4.7];
export const A1Hook: React.FC = () => {
  const {f, at, pi} = useS();
  const cam = rig([{t: 0, ...PORCHC}, {t: at(0, 0.45), d: 80, ...ROOFV}, {t: at(1, 0.05), d: 80, ...HOME}], f);
  const pr = projector(cam);
  const ghost = pi(2, 0.7, 20);
  return (
    <>
      <DayWorld cam={cam} rain={1}>
        <Street />
        <Home mem={0} coat={1} wear={1} pond={1} />
        <Hood />
        <Leak o={1} f={f} />
        <Rain f={f} o={1} />
        <Man p={ME} rot={Math.PI} {...YOU} />
        <Notes p={C1} v={2.8 * ease(pi(1, 0.35, 24))} s={K} />
        <Notes p={M1} v={6.5 * ease(pi(2, 0.0, 24))} s={K} o={1 - 0.65 * ghost} />
      </DayWorld>
      <Over>
        <Lab at={pr(up(stackTop(C1, 2.8, K), 0.45))} t="₹28,000 · 4 years" s={36} o={pi(1, 0.45)} />
        <Lab at={pr(up(stackTop(M1, 6.5, K), 0.45))} t="₹65,000 · 15 years" s={36} o={pi(2, 0.12) * (1 - 0.6 * ghost)} />
      </Over>
    </>
  );
};

/* ---------- A2 · add it up ---------- */
const PX = [0.6, 1.6, 2.6, 3.6], CS: V3 = [2.1, 0, 4.7], MS: V3 = [5.6, 0, 4.7];
export const A2Add: React.FC = () => {
  const {f, at, pi} = useS();
  const cam = rig([{t: 0, ...HOME}, {t: at(2, 0.05), d: 80, ...BANKV}], f);
  const pr = projector(cam);
  const m = ease(pi(1, 0.08, 34));
  const sK = at(2, 0.0);
  return (
    <>
      <DayWorld cam={cam} rain={1 - pi(0, 0, 40)}>
        <Street />
        <Home mem={0} coat={1} wear={1} pond={1 - pi(0, 0, 40)} />
        <Hood />
        <Bank />
        <Man p={ME} rot={Math.PI} {...YOU} />
        {PX.map((x, k) => (
          <Notes key={k} p={[lerp(x, CS[0], m), k * 2.8 * LAYER_H * K * m, CS[2]]} v={2.8 * ease(pi(0, 0.35 + k * 0.13, 16))} s={K} />
        ))}
        <Notes p={MS} v={6.5 * ease(pi(0, 0.88, 20))} s={K} glow={pi(1, 0.75) * 0.8} gc={C.good} />
        <Actor f={f} keys={[[sK - 60, [-9, 0, 9.1]], [sK + 10, [-0.7, 0, 9.1]], [sK + 24, [-0.7, 0, 7.6]]]} face={0.35} carry="case" point={pi(2, 0.45, 14)} {...SELLER} o={clamp01((f - sK + 60) / 10)} />
      </DayWorld>
      <Over>
        {["year 0", "4", "8", "12"].map((t, k) => <Lab key={k} at={pr([PX[k], 0, CS[2] + 0.6])} t={t} s={26} o={pi(0, 0.4 + k * 0.13) * (1 - pi(1, 0.05, 10))} dy={20} />)}
        <Lab at={pr(up(stackTop(CS, 11.2, K), 0.45))} t="₹1,12,000" s={40} c="#ff9a8a" o={pi(1, 0.32) * (1 - pi(2, 0.1))} />
        <Lab at={pr(up(stackTop(MS, 6.5, K), 0.45))} t="₹65,000" s={40} c="#8fe0b0" o={pi(1, 0.55) * (1 - pi(2, 0.1))} />
      </Over>
    </>
  );
};

/* ---------- A3 · a rupee today ---------- */
const T0: V3 = [3.4, 0, 7.9], DS: V3 = [5.6, 0, 18.1];
export const A3Tvm: React.FC = () => {
  const {f, at, pi, span} = useS();
  const cam = rig([{t: 0, ...BANKV}, {t: at(2, 0.0), d: 90, pos: [6, 3.2, 14.6], look: [-8, 1.0, 10], fov: 46}], f);
  const pr = projector(cam);
  const fly = (f - at(1, 0.12)) / 30;
  const grow = ease(pi(1, 0.45, 40));
  const far: V3 = [-26, 0, 11.6], near: V3 = [0.6, 0, 8.4];
  const b = span(2, 0.15, 0.75);
  const bp = mixv(far, near, ease(b));
  const bv = lerp(2.8, 1.11, ease(b));
  return (
    <>
      <DayWorld cam={cam}>
        <Street />
        <Home mem={0} coat={1} wear={1} />
        <Hood />
        <Bank />
        <Man p={ME} rot={0.3} {...YOU} />
        <Actor f={f} keys={[[0, [-0.7, 0, 7.6]]]} face={0.35} carry="case" {...SELLER} />
        <Notes p={T0} v={10} o={1 - clamp01(fly * 3)} />
        <Fly a={stackTop(T0, 5)} b={up(DS, 0.6)} t={fly} s={1.6} h={2.5} />
        <Notes p={DS} v={lerp(10, 10.8, grow)} o={clamp01(fly * 1.2 - 0.2) * (fly > 0 ? 1 : 0)} glow={grow * (1 - pi(2, 0, 20))} gc={C.good} />
        {b > 0 ? <Notes p={bp} v={bv} s={K} /> : null}
      </DayWorld>
      <Over>
        <Lab at={pr(up(stackTop(T0, 10), 0.4))} t="₹1,00,000" s={40} o={pi(0, 0.5) * (1 - clamp01(fly * 4))} />
        <Lab at={pr(up(stackTop(DS, 10.8), 0.4))} t={grow > 0.5 ? "₹1,08,000" : "₹1,00,000"} s={40} c={grow > 0.5 ? "#8fe0b0" : "#ffffff"} o={pi(1, 0.3) * (1 - pi(2, 0.05))} />
        <Lab at={[960, 120]} t="a year later" s={46} o={pi(1, 0.4) * (1 - pi(1, 0.95))} dy={0} />
        <Lab at={pr(up(stackTop(bp, bv, K), 0.45))} t={b < 0.5 ? "₹28,000 in year 12" : "≈ ₹11,000 today"} s={38} c={b < 0.5 ? "#ffffff" : "#ffd166"} o={pi(2, 0.12) * (b > 0 ? 1 : 0)} />
      </Over>
    </>
  );
};

/* ---------- A4 · draw it ---------- */
export const A4Cfd: React.FC = () => {
  const {f, pi, span} = useS();
  const cam = rig([{t: 0, pos: [6, 3.2, 14.6], look: [-8, 1.0, 10], fov: 46}, {t: 0, d: 80, ...TLC}], f);
  const pr = projector(cam);
  const rk = ease(span(0, 0.12, 0.42));
  const inn = pi(1, 0.4, 14) * (1 - pi(1, 0.97, 10));
  return (
    <>
      <DayWorld cam={cam}>
        <Street />
        <Home mem={0} coat={1} wear={1} />
        <Hood />
        <Bank />
        <Man p={ME} rot={0} {...YOU} />
        <Rail y={YA} k={rk} />
        <Rail y={YB} k={rk} />
        {COATS.map((n, k) => <Down key={k} x={XN(n)} y={YA} amt={28 * ease(pi(0, 0.48 + k * 0.1, 14))} c={RED} />)}
        <Down x={XN(0)} y={YB} amt={65 * ease(pi(0, 0.9, 16))} c={BLUE} />
        {inn > 0.01 ? <Arrow3 from={[XN(6), YA, RZ]} dir={[0, 1, 0]} len={0.8} c={C.good} w={0.07} o={0.7 * inn} /> : null}
      </DayWorld>
      <Over>
        <Lab at={pr([XN(0) + 1.4, YA + 0.45, RZ])} t="coating" s={32} c="#ffb0a0" o={pi(0, 0.45)} dy={0} />
        <Lab at={pr([XN(0) + 1.6, YB + 0.45, RZ])} t="membrane" s={32} c="#a9cbff" o={pi(0, 0.85)} dy={0} />
        <Lab at={pr([XN(0), YB + 0.45, RZ])} t="today" s={28} o={pi(0, 0.45) * (1 - pi(0, 0.8))} dy={-40} />
        <Lab at={pr([XN(15), YB + 0.45, RZ])} t="year 15" s={28} o={pi(0, 0.45)} dy={-10} />
      </Over>
    </>
  );
};

/* ---------- A5 · same day ---------- */
const coatStack = (m: number[]) => {
  // each coat slides to year 0 (m: 0…1) and shrinks to its value today, stacking under the one before
  let y = YA;
  return COATS.map((n, k) => {
    const amt = 28 * lerp(1, DISC[k], m[k]);
    const x = lerp(XN(n), XN(0), m[k]);
    const top = lerp(YA, y, m[k]);
    if (m[k] > 0) y -= amt * KM;
    else y -= 0;
    return {x, top, amt};
  });
};
export const A5Pw: React.FC = () => {
  const {f, at, pi} = useS();
  const cam = rig([{t: 0, ...TLC}, {t: at(0, 0.1), d: 90, pos: [-2.6, 4.0, 17.6], look: [-4.2, 3.6, 12], fov: 44}, {t: at(2, 0.2), d: 90, ...TLC}], f);
  const pr = projector(cam);
  const m = COATS.map((_, k) => (k === 0 ? 1 : ease(pi(0, 0.25 + k * 0.2, 30))));
  const st = coatStack(m);
  const total = st.reduce((a, s) => a + s.amt, 0);
  return (
    <>
      <DayWorld cam={cam}>
        <Street />
        <Home mem={0} coat={1} wear={1} />
        <Hood />
        <Bank />
        <Man p={ME} rot={0} {...YOU} />
        <Rail y={YA} k={1} />
        <Rail y={YB} k={1} />
        {st.map((s, k) => <Arrow3 key={k} from={[s.x, s.top, RZ]} dir={[0, -1, 0]} len={s.amt * KM} c={RED} w={0.07} />)}
        <Down x={XN(0)} y={YB} amt={65} c={BLUE} />
        {pi(1, 0.75) > 0.01 ? <BoxB a={[XN(0) - 0.3, YB - 65 * KM, RZ - 0.3]} b={[XN(0) + 0.3, YB, RZ + 0.3]} c={C.good} e={C.good} ei={0.8} o={0.25 * pi(1, 0.75)} cast={false} /> : null}
      </DayWorld>
      <Over>
        <Lab at={pr([XN(0) + 0.5, YA - total * KM / 2, RZ])} t={`≈ ₹${Math.round(total)},000`} s={40} c="#ffb0a0" o={pi(1, 0.25)} dy={0} />
        <Lab at={pr([XN(0) + 0.5, YB - 65 * KM / 2, RZ])} t="₹65,000" s={40} c="#8fe0b0" o={pi(1, 0.6)} dy={0} />
      </Over>
    </>
  );
};

/* ---------- A6 · different lives ---------- */
const Strip: React.FC<{a: number; b: number; y: number; c: string; o?: number; ei?: number}> = ({a, b, y, c, o = 1, ei = 0.3}) =>
  o <= 0.01 ? null : <BoxB a={[XN(a) + 0.03, y + 0.1, RZ - 0.1]} b={[XN(b) - 0.03, y + 0.24, RZ + 0.1]} c={c} e={c} ei={ei} o={o} cast={false} />;
export const A6Aw: React.FC = () => {
  const {f, pi, span} = useS();
  const cam = rig([{t: 0, ...TLC}], f);
  const pr = projector(cam);
  const lives = pi(0, 0.12, 20);
  const past = pi(0, 0.45, 16) * (0.6 + 0.4 * Math.sin(f / 5));
  const old = 1 - pi(1, 0.05, 20);
  const sweep = span(1, 0.45, 0.85);
  const m = COATS.map(() => 1);
  const st = coatStack(m);
  return (
    <>
      <DayWorld cam={cam}>
        <Street />
        <Home mem={0} coat={1} wear={1} />
        <Hood />
        <Bank />
        <Man p={ME} rot={0} {...YOU} />
        <Rail y={YA} k={1} />
        <Rail y={YB} k={1} />
        {COATS.map((n, k) => <Strip key={k} a={n} b={n + 4} y={YA} c={k % 2 ? "#c0402c" : "#e8735e"} o={lives} />)}
        <Strip a={0} b={15} y={YB} c={BLUE} o={lives} />
        {past > 0.01 ? <BoxB a={[XN(15) - 0.04, YB - 0.3, RZ - 0.04]} b={[XN(15) + 0.04, YA + 0.8, RZ + 0.04]} c={C.accent} e={C.accent} ei={1} o={pi(0, 0.45)} cast={false} /> : null}
        {past > 0.01 ? <BoxB a={[XN(15), YA + 0.08, RZ - 0.14]} b={[XN(16), YA + 0.26, RZ + 0.14]} c={C.accent} e={C.accent} ei={1.2 * past} o={0.8} cast={false} /> : null}
        {st.map((s, k) => <Arrow3 key={k} from={[s.x, s.top, RZ]} dir={[0, -1, 0]} len={s.amt * KM} c={RED} w={0.07} o={old} />)}
        <Down x={XN(0)} y={YB} amt={65} c={BLUE} o={old} />
        {Array.from({length: 15}, (_, i) => {
          const g = ease(clamp01(sweep * 15 - i));
          return (
            <group key={i}>
              <Down x={XN(i + 1)} y={YA} amt={8.45 * g} c={RED} />
              <Down x={XN(i + 1)} y={YB} amt={7.59 * g} c={pi(2, 0.6) > 0.5 ? C.good : BLUE} />
            </group>
          );
        })}
      </DayWorld>
      <Over>
        <Lab at={pr([XN(15), YA + 0.9, RZ])} t="year 15" s={30} c="#ffd166" o={pi(0, 0.45) * (1 - pi(1, 0.1))} />
        <Lab at={pr([XN(8), YA - 0.6, RZ])} t="≈ ₹8,500 a year" s={38} c="#ffb0a0" o={pi(2, 0.12)} dy={10} />
        <Lab at={pr([XN(8), YB - 0.6, RZ])} t="≈ ₹7,600 a year" s={38} c="#8fe0b0" o={pi(2, 0.45)} dy={10} />
      </Over>
    </>
  );
};

/* ---------- A7 · what you just did ---------- */
export const A7Decide: React.FC = () => {
  const {f, at, pi} = useS();
  const cam = rig([{t: 0, ...TLC}, {t: 0, d: 110, ...ROOFV}, {t: at(1, 0.0), d: 80, pos: [-6.5, 2.8, 10.5], look: [-1.6, 0.9, 4.4], fov: 40}, {t: at(2, 0.0), d: 100, ...HOME}], f);
  const railO = 1 - pi(0, 0, 30);
  const mem = ease(pi(0, 0.2, 120));
  return (
    <>
      <DayWorld cam={cam}>
        <Street />
        <Home mem={mem} coat={1} wear={1} />
        <Hood />
        <Bank />
        <Leak o={1 - pi(1, 0.6, 20)} f={f} drip={0} />
        <Actor f={f} keys={[[0, ME], [at(1, 0.0), ME], [at(1, 0.0) + 50, [0.4, 0, 6.9]], [at(1, 0.0) + 80, [-1.2, 0, 4.9]], [at(2, 0.0), [-1.2, 0, 4.9]], [at(2, 0.0) + 60, [0.4, 0, 6.9]], [at(2, 0.0) + 100, ME]]} face={Math.PI} {...YOU} />
        <Rail y={YA} k={1} o={railO} />
        <Rail y={YB} k={1} o={railO} />
        {pi(0, 0.2) > 0 && mem < 1 ? <Man p={[lerp(-4.5, 4.5, mem), 4.2, 0.6]} rot={Math.PI / 2} walk={1} ph={f * 0.3} shirt="#5a7fb0" /> : null}
      </DayWorld>
      <Over>{null}</Over>
    </>
  );
};

export const P4A: Record<string, React.FC> = {hook: A1Hook, add: A2Add, tvm: A3Tvm, cfd: A4Cfd, pw: A5Pw, aw: A6Aw, decide: A7Decide};
