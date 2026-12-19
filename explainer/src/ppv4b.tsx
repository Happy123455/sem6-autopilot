// PPV Unit 4, scenes 6–10: tax (the contractor's mixer: buy or hire), inflation, public projects
// (the access road), the benefit cost ratio (culvert or a wider bridge), recap.
import React from "react";
import {C, lerp, useS, Tx, Chip} from "./kit";
import {World, rig, projector, Tag, Ov, V3, Drops} from "./k3";
import {Ask, Say, Sheet, MixUp} from "./ppvw";
import {Panel} from "./ppv3a";
import {HQ} from "./ppv3w";
import {CANAL, CUL, RD} from "./ppv2w";
import {Bg4, RoofFinish, RT, TL, zY, yearPt, Rail, Flow, L4, Yard4, Mixer, MIX_BUY, MIX_HIRE, YD, Tractor, Bus, roadZ, Field, FIELD, CouncilBoard, BOARD, dust, Bridge, BR} from "./ppv4w";
import {TLCAM, ROOF4, Years, RailLabel} from "./ppv4a";

/* ---------- 6 · Tax: buy or hire the mixer ---------- */

const TAXCAM = {pos: [10.5, 5.2, 9.5] as V3, look: [3.6, 1.0, 21.2] as V3, fov: 40};
const BAR = (v: number) => (v / 250000) * 560;

export const P4Tax: React.FC = () => {
  const {f, pi, span, win} = useS();
  const cam = rig([{t: 0, ...ROOF4}, {t: 0, d: 140, ...TAXCAM}], f);
  const pr = projector(cam);
  const arrive = span(0, 0.35, 0.8);
  const hireP: V3 = [lerp(16, MIX_HIRE[0], arrive), 0, lerp(13.0, MIX_HIRE[2], arrive)];
  const hireWin = pi(7, 0.2);
  const before = win(1, 2);
  const after = pi(6, 0, 14);
  const rows = win(3, 6);
  const yrX = (n: number) => 420 + n * 112;
  return (
    <>
      <World cam={cam} sh={26} gy={-1.6} fog={[70, 190]}>
        <Bg4 />
        <Yard4 />
        <Mixer p={MIX_BUY} c={C.accent} rot={0.4} o={1 - 0.5 * hireWin} />
        <Mixer p={hireP} c={C.blue} rot={-0.3} o={pi(0, 0.3)} e={hireWin} />
      </World>
      <Ov>
        <Tag at={pr([MIX_BUY[0], 1.7, MIX_BUY[2]])} t="buy: ₹2,40,000" c={C.accent} dx={80} dy={-60} o={win(0, 1) * pi(0, 0.2)} />
        <Tag at={pr([hireP[0], 1.7, hireP[2]])} t="hire: ₹62,000 a year" c={C.blue} dx={-60} dy={-90} o={win(0, 1) * pi(0, 0.75)} />
        <Panel x={98} y={240} w={1000} h={290} head={after > 0.01 ? "AFTER TAX · 5 YEARS, IN TODAY'S MONEY" : "COUNTED PLAINLY · 5 YEARS, IN TODAY'S MONEY"} o={Math.max(before, after)}>
          {[["Buy", C.accent, 240000, 182500], ["Hire", C.blue, 247500, 173300]].map(([t, c, b, a], i) => {
            const v = lerp(b as number, a as number, span(6, 0.1, 0.6));
            const win6 = after > 0.01 && i === 1;
            return (
              <g key={t as string}>
                <Tx x={128} y={340 + i * 80} s={28} f="head" w={700} c={c as string}>{t as string}</Tx>
                <rect x={260} y={316 + i * 80} width={BAR(v)} height={44} rx={8} fill={c as string} fillOpacity={0.75} />
                <Tx x={276 + BAR(v)} y={340 + i * 80} s={24} f="mono" c={win6 ? C.good : C.ink} w={win6 ? 700 : 500}>{"₹" + (v / 100000).toFixed(2) + " lakh"}</Tx>
              </g>
            );
          })}
          <Chip x={128} y={492} a="start" t={after > 0.01 ? "hiring comes out ahead" : "buying is a little cheaper"} c={after > 0.01 ? C.good : C.accent} s={22} o={after > 0.01 ? pi(6, 0.6) : pi(1, 0.5)} />
        </Panel>
        <Panel x={98} y={240} w={1000} h={300} head="TAX IS PAID ON PROFIT" c={C.load} o={win(2, 3)}>
          <rect x={128} y={320} width={480} height={56} rx={8} fill={C.dim} fillOpacity={0.35} />
          <Tx x={368} y={348} s={24} a="middle">costs</Tx>
          <rect x={612} y={320} width={340} height={56} rx={8} fill={C.good} fillOpacity={0.35} />
          <Tx x={782} y={348} s={24} a="middle">profit</Tx>
          <rect x={850} y={320} width={102} height={56} rx={8} fill={C.load} fillOpacity={0.8} opacity={pi(2, 0.3)} />
          <Tx x={901} y={400} s={20} f="mono" a="middle" c={C.load} o={pi(2, 0.3)}>tax 30%</Tx>
          <Tx x={128} y={470} s={28} f="head" w={700} o={pi(2, 0.6)}>₹100 more cost → ₹30 less tax</Tx>
        </Panel>
        <Panel x={98} y={240} w={1000} h={350} head="WHEN THE TAX SAVING ARRIVES" o={rows}>
          {[0, 1, 2, 3, 4, 5].map((n) => <Tx key={n} x={yrX(n)} y={322} s={18} f="mono" a="middle" c={C.dim}>{n === 0 ? "yr 0" : "yr " + n}</Tx>)}
          <Tx x={128} y={382} s={26} f="head" w={700} c={C.blue}>Hire</Tx>
          {[1, 2, 3, 4, 5].map((n) => (
            <g key={n} opacity={pi(3, 0.15 + n * 0.08)}>
              <Tx x={yrX(n)} y={372} s={20} f="mono" a="middle" c={C.load}>−62k</Tx>
              <Tx x={yrX(n)} y={402} s={20} f="mono" a="middle" c={C.good}>+18.6k ✓</Tx>
            </g>
          ))}
          <Tx x={128} y={476} s={26} f="head" w={700} c={C.accent} o={pi(4, 0.02)}>Buy</Tx>
          <Tx x={yrX(0)} y={468} s={20} f="mono" a="middle" c={C.load} o={pi(4, 0.05)}>−2,40k</Tx>
          {[1, 2, 3, 4, 5].map((n) => (
            <g key={n} opacity={pi(4, 0.35 + n * 0.08)}>
              <Tx x={yrX(n)} y={468} s={20} f="mono" a="middle" c={C.dim}>48k</Tx>
              <Tx x={yrX(n)} y={498} s={20} f="mono" a="middle" c={C.good} o={1 - 0.12 * n * span(5, 0.3, 0.8)}>+14.4k</Tx>
            </g>
          ))}
          <Tx x={128} y={556} s={20} c={C.dim} o={pi(4, 0.6)}>48k a year: depreciation, no cash leaves</Tx>
          <Chip x={885} y={556} t="later saving → worth less today" c={C.load} s={20} o={win(5, 6) * pi(5, 0.4)} />
        </Panel>
        <Say o={pi(7, 0.05)} y={540} w={1000} head="COMPARE AFTER TAX" c={C.good} lines={["Tax can change the winner."]} />
        <L4 sc="tax" />
      </Ov>
    </>
  );
};

/* ---------- 7 · Inflation ---------- */

const ACTUAL: [number, number][] = [[0, 28000], [4, 35000], [8, 44000]];
const GROWN: [number, number][] = [[0, 28000], [4, 35300], [8, 44600], [12, 56300]];

export const P4Inflation: React.FC = () => {
  const {f, pi, span, win} = useS();
  const cam = rig([{t: 0, ...TAXCAM}, {t: 0, d: 130, ...TLCAM}], f);
  const pr = projector(cam);
  const grow = span(3, 0.15, 0.5);
  const disc = span(3, 0.6, 0.95);
  const ledgerGlow = win(0, 1) * pi(0, 0.3);
  return (
    <>
      <World cam={cam} sh={26} gy={-1.6} fog={[70, 190]}>
        <Bg4 />
        <RoofFinish coat={1} wear={1} />
        <Rail y={TL.yA} />
        <Rail y={TL.yB} o={0.35} />
        {ACTUAL.map(([n, v]) => <Flow key={n} n={n} y={TL.yA} v={v} o={win(0, 3)} />)}
        {ACTUAL.slice(1).map(([n]) => <Flow key={"b" + n} n={n + 0.35} y={TL.yA} v={28000} c={C.blue} o={win(1, 2) * pi(1, 0.2)} />)}
        {GROWN.map(([n, v]) => {
          const g = lerp(28000, v, grow);
          const d = lerp(g, g / Math.pow(1.08, n), disc);
          return <Flow key={"g" + n} n={n} y={TL.yA} v={d} c={disc > 0.05 ? "#ff9b8a" : C.load} o={pi(3, 0.05)} />;
        })}
      </World>
      <Ov>
        <Years pr={pr} o={1} />
        <RailLabel pr={pr} y={TL.yA} t="CHEAP COATING" c={C.ink} o={1 - win(2, 3)} />
        <g opacity={ledgerGlow}>
          <rect x={1466} y={188} width={410} height={540} rx={22} fill="none" stroke={C.accent} strokeWidth={4} />
        </g>
        <Say o={win(0, 1)} y={240} w={1000} head="PRICES DON'T STAND STILL" lines={["Each re-coat cost more than the last."]} />
        {ACTUAL.map(([n, v], i) => {
          const [x, y] = pr([TL.x, TL.yA - v / TL.k, zY(n)]);
          return <Tx key={n} x={x - 12} y={y + 30} s={18} f="mono" a="end" c={C.load} o={win(0, 3) * pi(0, 0.2 + i * 0.15)}>{"₹" + v / 1000 + "k"}</Tx>;
        })}
        <Say o={win(1, 2)} y={240} w={1000} head="BUDGETED AT THE FIRST PRICE" c={C.load} lines={["Every re-coat: the money fell short."]} />
        {[[4, "short ₹7,000"], [8, "short ₹16,000"]].map(([n, t]) => (
          <Tag key={t as string} at={pr([TL.x, TL.yA - 0.75, zY((n as number) + 0.2)])} t={t as string} c={C.load} dx={50} dy={110} o={win(1, 2) * pi(1, 0.5)} />
        ))}
        <Panel x={98} y={240} w={1000} h={290} head="WHAT A RUPEE CAN BUY" o={win(2, 3) * (1 - pi(2, 0.55, 12))}>
          {[["Bank interest", 8, C.good], ["Inflation", 6, C.load]].map(([t, v, c], i) => (
            <g key={t as string}>
              <Tx x={128} y={340 + i * 70} s={26} c={C.ink}>{t as string}</Tx>
              <rect x={360} y={318 + i * 70} width={(v as number) * 70} height={40} rx={8} fill={c as string} fillOpacity={0.75} opacity={pi(2, 0.1 + i * 0.12)} />
              <Tx x={372 + (v as number) * 70} y={340 + i * 70} s={24} f="mono" c={c as string} o={pi(2, 0.1 + i * 0.12)}>{v + "%"}</Tx>
            </g>
          ))}
          <rect x={360 + 6 * 70} y={318} width={2 * 70} height={40} rx={8} fill="none" stroke={C.accent} strokeWidth={3} opacity={pi(2, 0.35)} />
          <Tx x={128} y={480} s={28} f="head" w={700} c={C.accent} o={pi(2, 0.4)}>Real gain: only about 2%</Tx>
        </Panel>
        <MixUp o={win(2, 3) * pi(2, 0.6)} y={240} w={1340} pairs={[["Interest rate", "How fast your money grows", "Inflation rate", "How fast prices grow"]]} />
        <Chip x={98} y={420} a="start" t="real gain ≈ interest − inflation" c={C.accent} s={24} o={win(2, 3) * pi(2, 0.75)} />
        <Panel x={98} y={240} w={1000} h={200} head="FUTURE COSTS: TWO STEPS" c={C.accent} o={pi(3, 0, 14)}>
          <Tx x={128} y={320} s={28} f="head" w={700} c={C.load} o={pi(3, 0.1)}>① Grow them by inflation (6%)</Tx>
          <Tx x={128} y={370} s={28} f="head" w={700} c={C.ink} o={pi(3, 0.55)}>② Then discount them (8%)</Tx>
          <Tx x={128} y={416} s={22} c={C.dim} o={pi(4, 0.2)}>Present worth: coating ≈ ₹1,00,400 · membrane ₹65,000</Tx>
        </Panel>
        {GROWN.slice(1).map(([n, v], i) => {
          const [x, y] = pr([TL.x, TL.yA - lerp(28000, v, grow) / TL.k, zY(n)]);
          return <Tx key={n} x={x + 14} y={y + 26} s={18} f="mono" c={C.load} o={pi(3, 0.3 + i * 0.05) * (1 - disc)}>{"₹" + (v / 1000).toFixed(1) + "k"}</Tx>;
        })}
        <Chip x={1110} y={286} a="start" t="membrane's lead: wider" c={C.good} s={22} o={pi(4, 0.5)} />
        <L4 sc="inflation" />
      </Ov>
    </>
  );
};

/* ---------- 8 · Public projects ---------- */

const PUBCAM = {pos: [25.5, 12.5, 12.5] as V3, look: [8.5, 0.0, -12.0] as V3, fov: 44};

export const P4Public: React.FC = () => {
  const {f, pi, span, win} = useS();
  const cam = rig([{t: 0, ...TLCAM}, {t: 0, d: 130, ...PUBCAM}], f, 0.00005);
  const pr = projector(cam);
  const tz = roadZ(0.05 + 0.35 * span(2, 0.0, 1.0) + 0.3 * span(3, 0.0, 1.0));
  const bz = roadZ(lerp(0.95, 0.62, span(2, 0.0, 1.0)));
  const taken = win(3, 4) * pi(3, 0.3);
  const dustO = win(3, 4) * pi(3, 0.55);
  const costGlow = win(4, 5) * pi(4, 0.1);
  return (
    <>
      <World cam={cam} sh={30} gy={-1.6} fog={[80, 210]}>
        <Bg4 />
        <Field taken={taken} />
        <CouncilBoard glow={win(0, 1)} />
        <Tractor z={tz} o={pi(2, 0.0, 12)} />
        <Bus z={bz} o={pi(2, 0.0, 12) * (1 - pi(3, 0.02, 14))} />
        <Drops pts={dust(f, dustO)} r={0.05} c="#c7b89a" o={0.55 * dustO} max={140} />
        {costGlow > 0.01 ? (
          <mesh position={[(RD.x0 + RD.x1) / 2, TL.road + 0.02, (RD.zs + RD.ze) / 2]}>
            <boxGeometry args={[RD.x1 - RD.x0, 0.02, RD.zs - RD.ze]} />
            <meshStandardMaterial color={C.blue} emissive={C.blue} emissiveIntensity={0.6} transparent opacity={0.45 * costGlow} />
          </mesh>
        ) : null}
      </World>
      <Ov>
        <Tag at={pr([BOARD[0], 2.4, BOARD[2]])} t="council road: no tolls, no rent" c={C.blue} dx={-60} dy={-100} o={win(0, 2)} />
        <Say o={win(1, 2) * pi(1, 0.1)} y={240} w={880} head="JUDGED LIKE A BUSINESS: NEVER BUILT" lines={["So ask: does the public get", "more out of it than it costs?"]} />
        <Panel x={98} y={240} w={640} h={460} head="THE PUBLIC'S LEDGER" o={pi(2, 0.02)}>
          <Tx x={128} y={318} s={22} f="mono" c={C.good}>BENEFITS</Tx>
          {["Farmers reach the market faster", "Vehicles wear out less", "Crossing open in the monsoon"].map((t, i) => <Tx key={t} x={128} y={356 + i * 36} s={24} o={pi(2, 0.15 + i * 0.25)}>{t}</Tx>)}
          <Tx x={128} y={488} s={22} f="mono" c={C.load} o={pi(3, 0.05)}>DISBENEFITS</Tx>
          {["Farmland taken for the road", "Dust and noise for the houses"].map((t, i) => <Tx key={t} x={128} y={526 + i * 36} s={24} o={pi(3, 0.25 + i * 0.3)}>{t}</Tx>)}
          <Tx x={128} y={622} s={22} f="mono" c={C.blue} o={pi(4, 0.05)}>COSTS</Tx>
          <Tx x={128} y={660} s={24} o={pi(4, 0.2)}>Building it, then decades of upkeep</Tx>
        </Panel>
        <Tag at={pr([TL.x - 0.9, 2.2, tz])} t="farmer to market" c={C.good} dx={60} dy={-80} o={pi(2, 0.2) * (1 - pi(2, 0.62, 12))} />
        <Tag at={pr([(CUL.x0 + CUL.x1) / 2, 0.5, CANAL.zc])} t="open in the monsoon" c={C.good} dx={-60} dy={-80} o={win(2, 3) * pi(2, 0.7)} />
        <Tag at={pr([(FIELD.x1 + RD.x0) / 2, 0.1, (FIELD.z0 + FIELD.z1) / 2])} t="farmland taken" c={C.load} dx={-130} dy={-90} o={taken} />
        <Tag at={pr([8.0, 1.5, 4.0])} t="dust and noise" c={C.load} dx={60} dy={90} o={dustO} />
        <Chip x={780} y={760} a="start" t="judged over a long life: 30 years and more" c={C.accent} s={24} o={pi(5, 0.15)} />
        <L4 sc="public" />
      </Ov>
    </>
  );
};

/* ---------- 9 · Benefit cost ratio ---------- */

const BCCAM = {pos: [24.5, 8.0, -14.0] as V3, look: [10.0, 0.4, -26.5] as V3, fov: 42};

export const P4Bc: React.FC = () => {
  const {f, pi, win} = useS();
  const cam = rig([{t: 0, ...PUBCAM}, {t: 0, d: 130, ...BCCAM}], f);
  const pr = projector(cam);
  const ghost = pi(2, 0.1) * (1 - pi(7, 0.45));
  const built = pi(7, 0.5);
  const tableO = pi(3, 0.05);
  const extra = pi(5, 0.2);
  return (
    <>
      <World cam={cam} sh={26} gy={-1.6} fog={[70, 190]}>
        <Bg4 hq={0} />
        <Field />
        <Bridge o={ghost} truck={pi(2, 0.4)} />
        {built > 0.01 ? (
          <mesh position={[(CUL.x0 + CUL.x1) / 2, 0.16, CANAL.zc]}>
            <boxGeometry args={[CUL.x1 - CUL.x0 + 0.1, 0.34, CANAL.z1 - CANAL.z0 + 0.7]} />
            <meshStandardMaterial color={C.good} emissive={C.good} emissiveIntensity={0.7} transparent opacity={0.35 * built} />
          </mesh>
        ) : null}
      </World>
      <Ov>
        <Panel x={98} y={240} w={1000} h={250} head="BENEFIT COST RATIO" c={C.accent} o={win(0, 2)}>
          <Tx x={600} y={340} s={36} f="head" w={700} a="middle">PW (benefits − disbenefits)</Tx>
          <line x1={330} y1={362} x2={870} y2={362} stroke={C.ink} strokeWidth={3} />
          <Tx x={600} y={404} s={36} f="head" w={700} a="middle">PW (costs)</Tx>
          <Tx x={600} y={460} s={22} c={C.dim} a="middle">all brought to the same moment</Tx>
        </Panel>
        <g opacity={win(1, 2) * pi(1, 0.1)}>
          <rect x={98} y={520} width={1000} height={120} rx={18} fill={C.panel} fillOpacity={0.94} stroke={C.line} strokeWidth={2} />
          <line x1={150} y1={590} x2={1050} y2={590} stroke={C.dim} strokeWidth={3} />
          <rect x={150} y={572} width={450} height={36} fill={C.load} fillOpacity={0.25} />
          <rect x={600} y={572} width={450} height={36} fill={C.good} fillOpacity={0.25} />
          <line x1={600} y1={556} x2={600} y2={624} stroke={C.accent} strokeWidth={4} />
          <Tx x={600} y={546} s={22} f="mono" a="middle" c={C.accent}>1.0</Tx>
          <Tx x={375} y={596} s={24} a="middle" c={C.load} w={700}>below 1: don't</Tx>
          <Tx x={825} y={596} s={24} a="middle" c={C.good} w={700}>above 1: build</Tx>
        </g>
        <Tag at={pr([CUL.x1, 0.4, CANAL.z1])} t="our culvert" c={C.ink} dx={60} dy={80} o={win(2, 3) * pi(2, 0.1)} />
        <Tag at={pr([BR.x0 + 0.5, BR.y1 + 0.9, BR.z1])} t="wider bridge: trucks too" c={C.blue} dx={-40} dy={-120} o={win(2, 3) * pi(2, 0.45)} />
        <Sheet x={98} y={240} w={1000} title="PRESENT WORTH, ₹ LAKH" o={tableO * (1 - pi(7, 0.36, 14))} hlCol={pi(6, 0.3) > 0.5 ? 3 : -1} hlc={C.load}
          cols={[{t: "PLAN", w: 330}, {t: "COST", w: 180, a: "end"}, {t: "BENEFIT", w: 200, a: "end"}, {t: "B / C", w: 220, a: "end"}]}
          rows={[
            {cells: ["Culvert", "10", "18", "1.8"], o: pi(3, 0.1)},
            {cells: ["Wider bridge", "25", "30", "1.2"], o: pi(3, 0.25)},
            {cells: ["Extra for the bridge", "15", "12", "0.8"], o: extra, hl: pi(6, 0.3) > 0.5 ? [3] : [1, 2]},
          ]} />
        <Ask q="Both above 1. Which would you build?" o={win(3, 5) * pi(3, 0.5)} y={540} w={1000} />
        <Say o={win(5, 6) * pi(5, 0.5)} y={540} w={1000} head="LOOK AT THE EXTRA" lines={["Does ₹15 lakh more buy at least ₹15 lakh more benefit?"]} />
        <Panel x={98} y={540} w={1000} h={170} head="INCREMENTAL B/C" c={C.load} o={pi(6, 0.1) * (1 - pi(7, 0.36, 14))}>
          <Tx x={128} y={630} s={40} f="mono" w={700}>ΔB / ΔC = 12 / 15 = 0.8</Tx>
          <Tx x={128} y={680} s={24} c={C.load} o={pi(6, 0.6)}>below 1: the extra isn't worth it</Tx>
        </Panel>
        <Tag at={pr([(CUL.x0 + CUL.x1) / 2, 0.4, CANAL.zc])} t="culvert built" c={C.good} dx={80} dy={-110} o={pi(7, 0.55)} />
        <L4 sc="bc" />
      </Ov>
    </>
  );
};

/* ---------- 10 · Recap ---------- */

const RC: {i: number; title: string; lines: string[]}[] = [
  {i: 1, title: "TIME VALUE OF MONEY", lines: ["Money now is worth more than money later", "F = P (1 + i)ⁿ  ·  P = F / (1 + i)ⁿ"]},
  {i: 2, title: "CASH FLOW DIAGRAM", lines: ["A time line: year 0 = now", "↓ money out  ·  ↑ money in  ·  end-of-year payments"]},
  {i: 3, title: "EQUIVALENT WORTH", lines: ["Present, annual or future worth: same winner", "A = P · i(1 + i)ⁿ / [(1 + i)ⁿ − 1]", "Different lives → annual worth"]},
  {i: 4, title: "TAX AND INFLATION", lines: ["Compare after-tax cash flows", "tax = rate × (income − depreciation − interest)", "(1 + i) = (1 + i′)(1 + f) → real rate i′ ≈ i − f"]},
  {i: 5, title: "PUBLIC PROJECTS", lines: ["B/C = PW(benefits − disbenefits) / PW(costs)", "B/C ≥ 1 → accept", "Two plans: ΔB / ΔC ≥ 1 → choose the costlier"]},
];

export const P4Recap: React.FC = () => {
  const {f, pi} = useS();
  const cam = rig([{t: 0, ...BCCAM}, {t: 0, d: 140, ...ROOF4}], f, -0.0001);
  const pr = projector(cam);
  const q1 = pi(6, 0) * (1 - pi(9, 0));
  const q2 = pi(9, 0);
  return (
    <>
      <World cam={cam} sh={22} gy={-1.6} fog={[60, 170]}>
        <Bg4 hq={0} />
        <RoofFinish mem={1} />
      </World>
      <Ov>
        <Tag at={pr([-0.5, RT + 0.04, 0.6])} t="chosen by its whole life" c={C.good} dx={60} dy={-120} o={pi(0, 0.3) * (1 - pi(1, 0, 12))} />
        {RC.map((c, k) => {
          const o = pi(c.i, 0, 16) * (1 - pi(k === RC.length - 1 ? 6 : c.i + 1, 0, 12));
          if (o <= 0.01) return null;
          return (
            <g key={c.title} opacity={o}>
              <rect x={98} y={250} width={1100} height={110 + c.lines.length * 60} rx={18} fill={C.panel} fillOpacity={0.94} stroke={C.line} strokeWidth={2} />
              <Tx x={128} y={294} s={20} f="mono" c={C.blue}>{c.title}</Tx>
              {c.lines.map((l, j) => <Tx key={l} x={128} y={350 + j * 60} s={j === 0 ? 30 : 26} f={j === 0 ? "head" : "mono"} w={600} c={j === 0 ? C.ink : C.accent} o={pi(c.i, 0.1 + j * 0.15)}>{l}</Tx>)}
            </g>
          );
        })}
        {q1 > 0.01 ? (
          <g opacity={q1}>
            <Ask q="Two roofs, different lives: which worth is fair?" o={1} w={1000} />
            <Say o={pi(8, 0.02)} y={440} w={1000} head="ANSWER" lines={["Annual worth: each over its own life."]} c={C.good} />
          </g>
        ) : null}
        {q2 > 0.01 ? (
          <g opacity={q2}>
            <Ask q="B/C = 0.9. Build it?" o={1} w={1000} />
            <Say o={pi(11, 0.02)} y={440} w={1000} head="ANSWER" lines={["No: the public pays more than it gets."]} c={C.good} />
          </g>
        ) : null}
        <Chip x={1600} y={900} t="Next → Unit 5: valuation" c={C.good} s={22} o={pi(11, 0.55)} />
        <L4 sc="recap" />
      </Ov>
    </>
  );
};

export {HQ, YD, yearPt};
