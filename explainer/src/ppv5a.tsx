// PPV Unit 5, scenes 1–6: cold open (priced at what it cost), value/price/cost, wear and
// obsolescence, the sinking fund for the roof, types of value, land and leasehold.
// Same plot, year 20. The valuer walks round; the SITE LEDGER carries on.
import React from "react";
import {C, clamp01, lerp, useS, Tx, Chip, Arw, Ln} from "./kit";
import {World, rig, projector, Tag, Ov, V3, Arrow3} from "./k3";
import {Ask, MixUp} from "./ppvw";
import {Panel} from "./ppv3a";
import {Segs} from "./u5w";
import {RT} from "./ppv4w";
import {Mixer} from "./ppv4w";
import {YS} from "./ppv2w";
import {Bg5, SaleBoard, BoardText, BOARD5, Valuer, along, L5, ShopPlot, SHOP, SHED_OFF} from "./ppv5w";

/* ---------- cameras ---------- */
export const HOME5 = {pos: [12, 8, 17] as V3, look: [2.6, 1.7, 0] as V3, fov: 36};
export const GATE5 = {pos: [9.5, 2.4, 15.5] as V3, look: [2.2, 1.9, 4.5] as V3, fov: 38};
export const FRONT5 = {pos: [6.5, 3.2, 12.5] as V3, look: [0.4, 2.3, 2.0] as V3, fov: 40};
export const ROOF5 = {pos: [11.5, 10.0, 14.5] as V3, look: [1.2, 3.4, 0.6] as V3, fov: 40};
export const SHEDV = {pos: [6.5, 9.5, 5.5] as V3, look: [0, 2.0, -30] as V3, fov: 44};
export const WIDE5 = {pos: [24, 22, 26] as V3, look: [1.5, 0, -4] as V3, fov: 42};
export const SHOPV = {pos: [-1.5, 6.5, 7.5] as V3, look: [-12.5, 1.6, 20.5] as V3, fov: 40};

// The valuer's walk: in at the gate, round the house.
export const WALK: V3[] = [[3.6, 0, 9.5], [3.0, 0, 6.2], [1.8, 0, 4.0], [6.2, 0, 3.6], [6.6, 0, -4.2], [0, 0, -5.0]];

const rs = (v: number) => "₹" + Math.round(v).toLocaleString("en-IN");

/* ---------- 1 · Intro (cold open) ---------- */

const BILLS: [string, string, string][] = [
  ["Plot", "year 0", "₹3.50 lakh"],
  ["House", "year 1", "₹7.20 lakh"],
  ["Compound wall", "year 6", "₹1.10 lakh"],
  ["Roof (3 coats + membrane)", "years 0–8", "₹1.72 lakh"],
  ["Repairs", "years 1–20", "₹0.48 lakh"],
];

export const P5Intro: React.FC = () => {
  const {f, at, pi, span, win} = useS();
  const cam = rig([{t: 0, ...GATE5}, {t: at(1, 0.6), d: 120, ...HOME5}], f);
  const pr = projector(cam);
  const boardTop = pr([BOARD5[0], 2.35, BOARD5[2]]);
  const fade = span(2, 0.1, 0.9);
  const months = Math.min(6, Math.floor(span(2, 0, 0.7) * 6) + 1);
  return (
    <>
      <World cam={cam} sh={22} gy={-1.6} fog={[60, 170]}>
        <Bg5 />
        <SaleBoard fade={fade} />
      </World>
      <Ov>
        <g opacity={win(0, 1)}>
          <rect x={0} y={0} width={900} height={1080} fill="url(#lscrim)" />
          <Tx x={140} y={300} s={30} f="mono" c={C.accent} o={pi(0, 0)}>YEAR 20</Tx>
          <Tx x={140} y={370} s={44} f="head" w={700} o={pi(0, 0.2)}>A college seat in the city.</Tx>
          <Tx x={140} y={430} s={44} f="head" w={700} c={C.load} o={pi(0, 0.55)}>So: sell the house.</Tx>
        </g>
        <Panel x={98} y={250} w={760} h={400} head="EVERY BILL SINCE THE PLOT WAS BOUGHT" o={win(1, 2)}>
          {BILLS.map(([t, y, a], i) => (
            <g key={t} opacity={pi(1, 0.05 + i * 0.09)} transform={`translate(${(1 - pi(1, 0.05 + i * 0.09)) * -40} 0)`}>
              <Tx x={128} y={320 + i * 52} s={25}>{t}</Tx>
              <Tx x={560} y={320 + i * 52} s={19} f="mono" c={C.faint}>{y}</Tx>
              <Tx x={830} y={320 + i * 52} s={23} f="mono" a="end" c={C.dim}>{a}</Tx>
            </g>
          ))}
          <line x1={128} y1={576} x2={830} y2={576} stroke={C.line} strokeWidth={2} opacity={pi(1, 0.55)} />
          <Tx x={128} y={612} s={28} f="head" w={700} o={pi(1, 0.55)}>Total cost</Tx>
          <Tx x={830} y={612} s={30} f="mono" w={700} a="end" c={C.accent} o={pi(1, 0.55)}>₹14 lakh</Tx>
        </Panel>
        <BoardText at={boardTop} t="FOR SALE" sub="₹14 lakh" c={C.load} o={pi(1, 0.7) * (1 - 0.55 * fade) * (1 - pi(4, 0.1))} />
        <g opacity={win(2, 4)}>
          <rect x={98} y={250} width={300} height={190} rx={18} fill={C.panel} fillOpacity={0.94} stroke={C.line} strokeWidth={2} />
          <Tx x={128} y={290} s={20} f="mono" c={C.dim}>UNSOLD</Tx>
          <Tx x={248} y={370} s={84} f="head" w={700} a="middle" c={C.load}>{months}</Tx>
          <Tx x={330} y={380} s={26} c={C.dim} a="middle">months</Tx>
          <Chip x={420} y={300} a="start" t="fees on a 14% loan" c={C.load} s={22} o={pi(2, 0.5)} />
        </g>
        <g opacity={win(3, 4)}>
          <rect x={98} y={480} width={620} height={150} rx={18} fill={C.panel} fillOpacity={0.95} stroke={C.load} strokeWidth={3} />
          <Tx x={128} y={520} s={20} f="mono" c={C.load}>THE ONLY OFFER</Tx>
          <Tx x={128} y={580} s={40} f="head" w={700}>₹9 lakh, take it or leave it</Tx>
        </g>
        <g opacity={pi(4, 0.25, 24)}>
          <rect x={0} y={0} width={1000} height={1080} fill="url(#lscrim)" />
          <Tx x={140} y={320} s={30} f="mono" c={C.blue}>PPV · UNIT 5</Tx>
          <Tx x={140} y={430} s={110} f="head" w={700}>Valuation</Tx>
          <Chip x={140} y={540} a="start" t="cost ₹14 lakh · offer ₹9 lakh · worth = ?" c={C.accent} />
          <Chip x={140} y={650} a="start" t="① What is it worth today?" c={C.blue} s={24} o={pi(4, 0.5)} />
          <Chip x={140} y={720} a="start" t="② What is it worth to keep and let?" c={C.good} s={24} o={pi(4, 0.7)} />
        </g>
        <L5 sc="intro" />
      </Ov>
    </>
  );
};

/* ---------- 2 · Value, price, cost ---------- */

export const P5Vpc: React.FC = () => {
  const {f, at, pi, win} = useS();
  const cam = rig([{t: 0, ...HOME5}, {t: at(5, 0), d: 90, ...GATE5}], f, 0.00006);
  const pr = projector(cam);
  const walk = clamp01((f - at(5, 0)) / 150);
  const cardsO = 1 - pi(5, 0.05);
  const card = (x: number, i: number, head: string, c: string, big: string, small: string, child?: React.ReactNode) => (
    <g opacity={pi(i, 0.02) * cardsO} transform={`translate(0 ${(1 - pi(i, 0.02)) * 20})`}>
      <rect x={x} y={250} width={420} height={300} rx={18} fill={C.panel} fillOpacity={0.95} stroke={c} strokeWidth={3} />
      <Tx x={x + 28} y={290} s={20} f="mono" c={c}>{head}</Tx>
      <Tx x={x + 28} y={350} s={40} f="head" w={700}>{big}</Tx>
      <Tx x={x + 28} y={400} s={23} c={C.dim}>{small}</Tx>
      {child}
    </g>
  );
  return (
    <>
      <World cam={cam} sh={22} gy={-1.6} fog={[60, 170]}>
        <Bg5 />
        <SaleBoard fade={1} />
        <Valuer p={along(WALK.slice(0, 2), walk)} o={pi(5, 0)} />
      </World>
      <Ov>
        {card(98, 0, "COST", C.dim, "History", "what was spent, back then",
          <g opacity={pi(0, 0.5)}>
            {["plot · yr 0", "house · yr 1", "roof · yr 8"].map((t, k) => (
              <g key={t} transform={`rotate(${-4 + k * 4} ${200 + k * 40} 480)`}>
                <rect x={128 + k * 90} y={450} width={150} height={60} rx={6} fill="#e9e2cf" fillOpacity={0.9} />
                <Tx x={203 + k * 90} y={480} s={17} f="mono" a="middle" c={C.bg}>{t}</Tx>
              </g>
            ))}
          </g>)}
        {card(548, 2, "PRICE", C.blue, "Paid", "what a buyer hands over",
          <Chip x={576} y={480} a="start" t="₹ ⇄ keys, on the day" c={C.blue} s={22} o={pi(2, 0.4)} />)}
        {card(998, 3, "VALUE", C.accent, "Worth today", "to people who might buy or use it",
          <g opacity={pi(3, 0.4)}>
            <path d="M1138,505 A70,70 0 0 1 1278,505" fill="none" stroke={C.line} strokeWidth={10} />
            <path d="M1138,505 A70,70 0 0 1 1255,456" fill="none" stroke={C.accent} strokeWidth={10} />
            <Ln x1={1208} y1={505} x2={1208 + 50 * Math.cos(-0.9 - 0.3 * pi(3, 0.5, 40))} y2={505 + 50 * Math.sin(-0.9 - 0.3 * pi(3, 0.5, 40))} c={C.ink} w={5} />
          </g>)}
        <g opacity={win(1, 2)}>
          <rect x={98} y={590} width={760} height={150} rx={18} fill={C.panel} fillOpacity={0.95} stroke={C.line} strokeWidth={2} />
          <Tx x={128} y={630} s={20} f="mono" c={C.dim}>A PHONE</Tx>
          <Tx x={128} y={690} s={30} f="head" w={700}>Bought ₹60,000 · 3 years ago</Tx>
          <Tx x={630} y={690} s={30} f="head" w={700} c={C.load} o={pi(1, 0.5)}>→ sells ₹22,000</Tx>
        </g>
        <g opacity={win(4, 5)}>
          <rect x={98} y={590} width={1320} height={200} rx={18} fill={C.panel} fillOpacity={0.95} stroke={C.line} strokeWidth={2} />
          <Tx x={128} y={630} s={20} f="mono" c={C.dim}>PRICE CAN LAND EITHER SIDE OF VALUE</Tx>
          <Ln x1={200} y1={710} x2={1320} y2={710} c={C.line} w={4} />
          <circle cx={760} cy={710} r={14} fill={C.accent} />
          <Tx x={760} y={750} s={22} a="middle" c={C.accent}>value</Tx>
          <Arw x1={760} y1={680} x2={760 - 380 * pi(4, 0.55, 30)} y2={680} c={C.load} />
          <Tx x={360} y={650} s={22} a="middle" c={C.load} o={pi(4, 0.6)}>seller in a hurry gets less</Tx>
          <Arw x1={760} y1={680} x2={760 + 380 * pi(4, 0.25, 30)} y2={680} c={C.good} />
          <Tx x={1160} y={650} s={22} a="middle" c={C.good} o={pi(4, 0.3)}>buyer in a hurry pays more</Tx>
        </g>
        <g opacity={pi(5, 0.45)}>
          <rect x={98} y={250} width={760} height={170} rx={18} fill={C.panel} fillOpacity={0.95} stroke={C.accent} strokeWidth={3} />
          <Tx x={128} y={292} s={20} f="mono" c={C.accent}>VALUATION REPORT</Tx>
          <Tx x={128} y={350} s={30} f="head" w={700}>House and plot, year 20</Tx>
          <Chip x={128} y={392} a="start" t="dated: value moves, cost doesn't" c={C.accent} s={20} o={pi(5, 0.7)} />
        </g>
        <Tag at={pr([along(WALK.slice(0, 2), walk)[0], 1.9, along(WALK.slice(0, 2), walk)[2]])} t="the valuer" c={C.purple} dx={60} dy={-70} o={pi(5, 0.2) * (1 - pi(5, 0.9))} />
        <L5 sc="vpc" />
      </Ov>
    </>
  );
};

/* ---------- 3 · Wear and obsolescence ---------- */

const CRK: [V3, V3][] = [
  [[3.9, 3.3, 2.67], [4.1, 2.9, 2.67]], [[4.1, 2.9, 2.67], [4.0, 2.5, 2.67]], [[4.0, 2.5, 2.67], [4.25, 2.1, 2.67]],
  [[-4.6, 1.2, 2.67], [-4.4, 0.95, 2.67]], [[-4.4, 0.95, 2.67], [-4.5, 0.7, 2.67]],
];

// A small value-against-years chart.
const Curve: React.FC<{x: number; y: number; w: number; h: number; k: (t: number) => number; p: number; c: string}> = ({x, y, w, h, k, p, c}) => {
  const n = 40, m = Math.max(1, Math.round(n * p));
  const d = Array.from({length: m + 1}, (_, i) => {
    const t = i / n;
    return (i ? "L" : "M") + (x + t * w).toFixed(1) + "," + (y + h - k(t) * h).toFixed(1);
  }).join(" ");
  return p <= 0.01 ? null : <path d={d} fill="none" stroke={c} strokeWidth={5} strokeLinecap="round" />;
};

export const P5Wear: React.FC = () => {
  const {f, at, pi, span, win} = useS();
  const cam = rig([{t: 0, ...GATE5}, {t: 0, d: 90, ...FRONT5}, {t: at(4, 0.0), d: 90, ...HOME5}, {t: at(5, 0.25), d: 110, ...SHEDV}], f);
  const pr = projector(cam);
  const walk = span(0, 0, 1) * 0.5 + span(1, 0, 1) * 0.5;
  const vp = along([[3.0, 0, 6.2], [0.6, 0, 6.0], [-3.2, 0, 6.4]], walk);
  const dep = pi(1, 0.6, 30), obs = pi(5, 0.3, 30);
  const val = 1 - 0.32 * dep - 0.16 * obs;
  const tagO = (k: number) => pi(1, 0.15 + k * 0.12) * (1 - pi(2, 0));
  const chartO = win(2, 4);
  const sl = (t: number) => 1 - 0.85 * t;
  return (
    <>
      <World cam={cam} sh={26} gy={-1.6} fog={[70, 190]}>
        <Bg5 shedGlow={pi(5, 0.4)} f={f} />
        <Segs s={CRK} r={0.025} c={C.load} o={pi(1, 0.15)} ei={0.6} />
        <Valuer p={vp} o={1 - pi(4, 0)} />
      </World>
      <Ov>
        <g opacity={pi(0, 0.1) * (1 - pi(5, 0.9))}>
          <rect x={98} y={250} width={420} height={120} rx={18} fill={C.panel} fillOpacity={0.94} stroke={C.line} strokeWidth={2} />
          <Tx x={124} y={284} s={18} f="mono" c={C.dim}>BUILDING VALUE</Tx>
          <rect x={124} y={312} width={370} height={30} rx={8} fill={C.bg} stroke={C.line} />
          <rect x={124} y={312} width={370 * val} height={30} rx={8} fill={C.good} fillOpacity={0.75} />
          <rect x={124 + 370 * val} y={312} width={370 * 0.32 * dep} height={30} fill={C.load} fillOpacity={0.6} />
          <rect x={124 + 370 * (val + 0.32 * dep)} y={312} width={370 * 0.16 * obs} height={30} fill={C.purple} fillOpacity={0.7} />
          <Tx x={124} y={354} s={15} f="mono" c={C.load} o={dep}>− wear</Tx>
          <Tx x={230} y={354} s={15} f="mono" c={C.purple} o={obs}>− out of date</Tx>
        </g>
        <Tag at={pr([4.05, 2.7, 2.67])} t="hairline cracks" c={C.load} dx={80} dy={-60} o={tagO(0)} />
        <Tag at={pr([-1.0, 3.4, 2.67])} t="faded paint" c={C.load} dx={40} dy={-70} o={tagO(1)} />
        <Tag at={pr([2.5, 1.9, 2.67])} t="rusted grille" c={C.load} dx={100} dy={40} o={tagO(2)} />
        <Tag at={pr([-1.8, YS - 0.05, 4.4])} t="old leak stain" c={C.load} dx={-60} dy={110} o={tagO(3)} />
        <Chip x={98} y={890} a="start" t="value lost to age and wear = depreciation" c={C.load} s={22} o={pi(1, 0.7) * (1 - pi(2, 0))} />
        <g opacity={chartO}>
          <rect x={98} y={400} width={900} height={420} rx={18} fill={C.panel} fillOpacity={0.95} stroke={C.line} strokeWidth={2} />
          <Tx x={128} y={440} s={20} f="mono" c={C.dim}>VALUE ↓ AS YEARS GO BY →</Tx>
          <Ln x1={160} y1={770} x2={940} y2={770} c={C.line} w={3} />
          <Ln x1={160} y1={480} x2={160} y2={770} c={C.line} w={3} />
          <Ln x1={160} y1={731} x2={940} y2={731} c={C.faint} w={2} dash="8 8" />
          <Tx x={176} y={751} s={18} f="mono" c={C.faint}>scrap value</Tx>
          <Curve x={160} y={480} w={760} h={290} k={sl} p={pi(2, 0.2, 60)} c={C.blue} />
          <Tx x={560} y={560} s={24} c={C.blue} o={pi(2, 0.6)}>straight line: same amount a year</Tx>
          <Curve x={160} y={480} w={760} h={290} k={(t) => 0.15 + 0.85 * Math.pow(0.04, t)} p={pi(3, 0.2, 60)} c={C.accent} />
          <Tx x={300} y={690} s={24} c={C.accent} o={pi(3, 0.5)}>constant %: same share a year</Tx>
          <Chip x={700} y={480} a="start" t="like a new car" c={C.accent} s={20} o={pi(3, 0.7)} />
        </g>
        <g opacity={win(4, 5) + pi(5, 0) * (1 - pi(5, 0.55))}>
          <rect x={98} y={400} width={760} height={420} rx={18} fill={C.panel} fillOpacity={0.95} stroke={C.purple} strokeWidth={2.5} />
          <Tx x={128} y={440} s={20} f="mono" c={C.purple}>THE PLAN, FROM ABOVE</Tx>
          <rect x={150} y={480} width={300} height={220} fill="none" stroke={C.ink} strokeWidth={5} />
          <rect x={450} y={480} width={300} height={220} fill="none" stroke={C.ink} strokeWidth={5} />
          <Tx x={300} y={590} s={24} a="middle" c={C.dim}>room</Tx>
          <Tx x={600} y={570} s={24} a="middle" c={C.dim}>room</Tx>
          <rect x={650} y={620} width={90} height={70} fill={C.load} fillOpacity={0.15} stroke={C.load} strokeWidth={2} />
          <Tx x={695} y={655} s={16} a="middle" c={C.load}>kitchen</Tx>
          <Tx x={150} y={740} s={23} c={C.load} o={pi(4, 0.45)}>✗ no attached bathroom</Tx>
          <Tx x={470} y={740} s={23} c={C.load} o={pi(4, 0.6)}>✗ no separate kitchen</Tx>
          <Tx x={150} y={785} s={21} c={C.dim} o={pi(4, 0.75)}>Nothing worn. Just out of date.</Tx>
        </g>
        <Tag at={pr([SHED_OFF[0], 5.5, SHED_OFF[2] - 25])} t="factory: now a night shift" c={C.purple} dx={60} dy={-80} o={pi(5, 0.5) * (1 - pi(5, 0.95))} />
        <MixUp o={pi(5, 0.65)} y={600} w={1300} pairs={[["DEPRECIATION", "value lost to wear and age", "OBSOLESCENCE", "value lost to being out of date"]]} />
        <L5 sc="wear" />
      </Ov>
    </>
  );
};

/* ---------- 4 · Sinking fund for the roof ---------- */

const A_SF = 5737; // yearly saving at 8% for 15 years to reach ₹1.56 lakh
const bal = (m: number) => (A_SF * (Math.pow(1.08, m) - 1)) / 0.08;

export const P5Sink: React.FC = () => {
  const {f, pi, span, win} = useS();
  const cam = rig([{t: 0, ...SHEDV}, {t: 0, d: 110, ...ROOF5}], f, 0.00005);
  const pr = projector(cam);
  const fill = span(2, 0.3, 1);
  const shown = fill * 15;
  const X0 = 160, W = 42, H0 = 760, SC = 300 / 160000;
  return (
    <>
      <World cam={cam} sh={22} gy={-1.6} fog={[60, 170]}>
        <Bg5 />
      </World>
      <Ov>
        <Tag at={pr([-0.5, RT + 0.04, 0.6])} t="membrane: laid year 8 · lasts 15 years → due year 23" c={C.accent} dx={-60} dy={-150} o={pi(0, 0.2) * (1 - pi(2, 0))} />
        <g opacity={win(1, 2)}>
          <rect x={98} y={250} width={820} height={170} rx={18} fill={C.panel} fillOpacity={0.95} stroke={C.load} strokeWidth={2.5} />
          <Tx x={128} y={290} s={20} f="mono" c={C.load}>RE-ROOF IN YEAR 23</Tx>
          <Tx x={128} y={350} s={30} f="head" w={700}>₹65,000 in year 8 → ≈ ₹1.56 lakh</Tx>
          <Tx x={128} y={395} s={22} c={C.dim}>prices up 6% a year · saved so far: ₹0</Tx>
        </g>
        <g opacity={pi(2, 0.1) * (1 - pi(6, 0.5))}>
          <rect x={98} y={250} width={800} height={600} rx={18} fill={C.panel} fillOpacity={0.95} stroke={C.line} strokeWidth={2} />
          <Tx x={128} y={290} s={20} f="mono" c={C.dim}>SINKING FUND · SAME AMOUNT A YEAR + INTEREST</Tx>
          <Ln x1={X0 - 20} y1={H0} x2={X0 + 16 * W} y2={H0} c={C.line} w={3} />
          <Ln x1={X0 - 20} y1={H0 - 155776 * SC} x2={X0 + 16 * W} y2={H0 - 155776 * SC} c={C.accent} w={3} dash="10 8" />
          <Tx x={X0 + 16 * W} y={H0 - 155776 * SC - 22} s={20} f="mono" a="end" c={C.accent}>₹1.56 lakh needed</Tx>
          {Array.from({length: 15}, (_, i) => {
            const m = i + 1;
            const k = clamp01(shown - i);
            if (k <= 0.01) return null;
            const b = bal(m), dep = A_SF * m;
            return (
              <g key={m} opacity={k}>
                <rect x={X0 + i * W + W * 0.5} y={H0 - dep * SC} width={W * 0.7} height={dep * SC} fill={C.good} fillOpacity={0.8} />
                <rect x={X0 + i * W + W * 0.5} y={H0 - b * SC} width={W * 0.7} height={(b - dep) * SC} fill={C.accent} fillOpacity={0.85} />
              </g>
            );
          })}
          {Array.from({length: 16}, (_, i) => <Tx key={i} x={X0 + i * W + W * 0.15} y={H0 + 26} s={15} f="mono" a="middle" c={i === 0 || i === 15 ? C.ink : C.faint}>{String(8 + i)}</Tx>)}
          <Chip x={X0 + 40} y={330} a="start" t="saved" c={C.good} s={18} o={pi(2, 0.5)} />
          <Chip x={X0 + 150} y={330} a="start" t="interest" c={C.accent} s={18} o={pi(2, 0.5)} />
        </g>
        <Ask q="How much a year?" o={win(3, 5)} x={920} y={430} w={530} />
        <g opacity={pi(5, 0)}>
          <rect x={920} y={430} width={530} height={250} rx={18} fill={C.panel} fillOpacity={0.96} stroke={C.good} strokeWidth={3} />
          <Tx x={950} y={470} s={18} f="mono" c={C.dim}>A YEAR, FROM YEAR 8</Tx>
          <Tx x={950} y={530} s={28} f="mono" w={600} c={C.load}>₹1.56 lakh ÷ 15 ≈ ₹10,400</Tx>
          <Ln x1={945} y1={530} x2={950 + 430 * pi(5, 0.35, 20)} y2={530} c={C.load} w={4} />
          <Tx x={950} y={590} s={28} f="mono" w={700} c={C.good} o={pi(5, 0.6)}>with 8% interest: ≈ ₹5,700</Tx>
          <Tx x={950} y={640} s={20} c={C.dim} o={pi(5, 0.6)}>the interest does part of the saving</Tx>
        </g>
        <Chip x={128} y={900} a="start" t="a recurring deposit with one job" c={C.accent} s={24} o={pi(6, 0.1) * (1 - pi(6, 0.9))} />
        <Chip x={640} y={900} a="start" t="whole building too: none stands for ever" c={C.blue} s={24} o={pi(6, 0.5) * (1 - pi(6, 0.95))} />
        <L5 sc="sink" />
      </Ov>
    </>
  );
};

/* ---------- 5 · Types of value ---------- */

const TYPES: {i: number; t: string; d: string; c: string}[] = [
  {i: 1, t: "MARKET", d: "open sale, willing buyer and seller", c: C.good},
  {i: 2, t: "BOOK", d: "cost minus depreciation so far", c: C.blue},
  {i: 3, t: "REPLACEMENT", d: "cost to build it again today", c: C.blue},
  {i: 4, t: "DISTRESS", d: "the ₹9 lakh offer: a seller in a hurry", c: C.load},
  {i: 5, t: "SENTIMENTAL", d: "the family's memories: no buyer pays", c: C.purple},
];

export const P5Types: React.FC = () => {
  const {f, at, pi} = useS();
  const cam = rig([{t: 0, ...ROOF5}, {t: 0, d: 100, ...HOME5}, {t: at(6, 0), d: 90, pos: [12.5, 4.2, 18.5], look: [5.2, 1.0, 9.0], fov: 38}], f);
  const pr = projector(cam);
  const allO = 1 - pi(6, 0);
  return (
    <>
      <World cam={cam} sh={22} gy={-1.6} fog={[60, 170]}>
        <Bg5 />
        <SaleBoard fade={1} />
        <Mixer p={[6.8, 0, 9.0]} rot={0.5} c="#b98a3a" o={pi(6, 0)} />
      </World>
      <Ov>
        <g opacity={pi(0, 0.1) * allO}>
          <rect x={98} y={250} width={1040} height={110} rx={18} fill={C.panel} fillOpacity={0.95} stroke={C.accent} strokeWidth={2.5} />
          <Tx x={128} y={286} s={18} f="mono" c={C.accent}>VALUATION REPORT · PURPOSE</Tx>
          {["sale", "mortgage", "insurance", "tax", "rent"].map((t, k) => <Chip key={t} x={128 + k * 190} y={330} a="start" t={t} c={k === 0 ? C.accent : C.blue} s={20} o={pi(0, 0.3 + k * 0.08)} />)}
        </g>
        <g opacity={pi(1, 0.02) * allO}>
          <rect x={98} y={390} width={1040} height={420} rx={18} fill={C.panel} fillOpacity={0.95} stroke={C.line} strokeWidth={2} />
          <Tx x={128} y={428} s={18} f="mono" c={C.dim}>ONE HOUSE, SEVERAL VALUES</Tx>
          {TYPES.map((ty, k) => (
            <g key={ty.t} opacity={pi(ty.i, 0.1)} transform={`translate(${(1 - pi(ty.i, 0.1)) * -30} 0)`}>
              <Tx x={128} y={480 + k * 56} s={26} f="head" w={700} c={ty.c}>{ty.t}</Tx>
              <Tx x={420} y={480 + k * 56} s={24} c={C.ink}>{ty.d}</Tx>
            </g>
          ))}
          <g transform={`translate(1000 648) rotate(-8) scale(${1.3 - 0.3 * pi(4, 0.3, 10)})`} opacity={pi(4, 0.3, 10)}>
            <rect x={-80} y={-24} width={160} height={48} rx={8} fill="none" stroke={C.load} strokeWidth={4} />
            <Tx x={0} y={2} s={22} f="head" w={700} a="middle" c={C.load}>₹9 LAKH</Tx>
          </g>
          <g opacity={pi(5, 0.6)}>
            <Tx x={128} y={770} s={17} f="mono" c={C.faint}>ALSO:</Tx>
            {["monopoly", "speculative", "potential", "investment", "accommodation"].map((t, k) => <Chip key={t} x={200 + k * 180} y={770} a="start" t={t} c={C.dim} s={17} />)}
          </g>
        </g>
        <Tag at={pr([6.8, 1.6, 9.0])} t="the contractor's old mixer" c={C.accent} dx={-60} dy={-140} o={pi(6, 0.1)} />
        <MixUp o={pi(6, 0.3)} y={560} w={1300} pairs={[["SCRAP VALUE", "sold by weight, for its materials", "SALVAGE VALUE", "sold working, to be used again"]]} />
        <L5 sc="types" />
      </Ov>
    </>
  );
};

/* ---------- 6 · Land, leasehold and freehold ---------- */

export const P5Land: React.FC = () => {
  const {f, at, pi, span, win} = useS();
  const cam = rig([{t: 0, ...HOME5}, {t: 0, d: 120, ...WIDE5}, {t: at(4, 0), d: 110, ...SHOPV}, {t: at(7, 0), d: 110, ...WIDE5}], f);
  const pr = projector(cam);
  const up = pi(1, 0.1, 30) * (1 - pi(4, 0));
  const lease = span(6, 0.2, 0.9);
  return (
    <>
      <World cam={cam} sh={30} gy={-1.6} fog={[80, 210]}>
        <Bg5 />
        <SaleBoard fade={1} />
        <ShopPlot glow={win(4, 7)} />
        {up > 0.01 ? (
          <>
            <Arrow3 from={[11.5, 0.6, 2]} dir={[0, 1, 0]} len={3 * up} c={C.good} />
            <Arrow3 from={[6.0, 0.2, 11.5]} dir={[0, 1, 0]} len={2.4 * up} c={C.good} />
            <Arrow3 from={[-4.0, 0.2, 11.5]} dir={[0, 1, 0]} len={2.4 * up} c={C.good} />
            <Arrow3 from={[0, 6, -34]} dir={[0, -1, 0]} len={3 * up} c={C.load} />
          </>
        ) : null}
      </World>
      <Ov>
        <g opacity={pi(0, 0.3) * (1 - pi(4, 0))}>
          <rect x={98} y={250} width={520} height={150} rx={18} fill={C.panel} fillOpacity={0.95} stroke={C.good} strokeWidth={2.5} />
          <Tx x={128} y={290} s={18} f="mono" c={C.good}>LAND VALUE · THIS PLOT</Tx>
          <Tx x={128} y={350} s={36} f="head" w={700}>₹3.5 lakh → ₹7 lakh</Tx>
          <Tx x={128} y={385} s={20} c={C.dim}>since the council road came past</Tx>
        </g>
        <Tag at={pr([11.5, 3.6, 2])} t="council road" c={C.good} dx={60} dy={-50} o={up} />
        <Tag at={pr([6.0, 2.6, 11.5])} t="school bus stop" c={C.good} dx={60} dy={40} o={up} />
        <Tag at={pr([-4.0, 2.6, 11.5])} t="water line" c={C.good} dx={-60} dy={60} o={up} />
        <Tag at={pr([0, 3, -34])} t="factory nuisance" c={C.load} dx={60} dy={-50} o={up} />
        <g opacity={win(2, 4)}>
          <rect x={98} y={430} width={520} height={330} rx={18} fill={C.panel} fillOpacity={0.95} stroke={C.line} strokeWidth={2} />
          <Tx x={128} y={470} s={18} f="mono" c={C.dim}>ALSO COUNTS</Tx>
          {["size and shape", "frontage on the road", "clear legal title", "supply and demand", "interest rates"].map((t, k) => <Tx key={t} x={128} y={520 + k * 48} s={25} o={pi(2, 0.1 + k * 0.08)}>{"· " + t}</Tx>)}
        </g>
        <Chip x={680} y={300} a="start" t="who owns the land, and for how long?" c={C.accent} s={26} o={win(3, 4)} />
        <BoardText at={pr([SHOP.x1 - 0.6, 2.4, SHOP.z0 + 0.4])} t={pi(6, 0) > 0.5 ? "LEASEHOLD" : "SHOP PLOT"} sub={pi(6, 0) > 0.5 ? "9 years left" : "₹3 lakh"} c={pi(6, 0) > 0.5 ? C.load : C.accent} o={pi(4, 0.3) * (1 - pi(7, 0.1))} />
        <Ask q="Less than half price. A bargain?" o={pi(4, 0.5) * (1 - pi(6, 0))} x={98} y={270} w={760} />
        <g opacity={pi(6, 0.1) * (1 - pi(7, 0.2))}>
          <rect x={98} y={250} width={1000} height={210} rx={18} fill={C.panel} fillOpacity={0.95} stroke={C.load} strokeWidth={2.5} />
          <Tx x={128} y={290} s={18} f="mono" c={C.load}>A 99-YEAR LEASE</Tx>
          <rect x={128} y={330} width={900} height={40} rx={8} fill={C.bg} stroke={C.line} />
          <rect x={128} y={330} width={900 * 0.909} height={40} rx={8} fill={C.faint} fillOpacity={0.6} />
          <rect x={128 + 900 * 0.909} y={330} width={900 * 0.091 * (1 - lease)} height={40} fill={C.accent} />
          <Tx x={300} y={350} s={20} f="mono" c={C.ink}>90 years used</Tx>
          <Tx x={1028} y={400} s={20} f="mono" a="end" c={C.accent}>9 left</Tx>
          <Tx x={128} y={430} s={24} c={C.ink} o={pi(6, 0.6)}>Then the plot goes back to its owner.</Tx>
        </g>
        <MixUp o={pi(7, 0.1)} y={560} w={1300} pairs={[["FREEHOLD", "yours outright, no end date", "LEASEHOLD", "the right to use it, for a term"]]} />
        <L5 sc="land" />
      </Ov>
    </>
  );
};

export {rs, lerp};
