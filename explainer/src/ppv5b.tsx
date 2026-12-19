// PPV Unit 5, scenes 7–12: the easement (the neighbour's path), rent and standard rent, gross and
// net income, capitalized value and years' purchase, methods of valuation, recap.
import React from "react";
import {C, clamp01, useS, Tx, Chip, Ln, Arw} from "./kit";
import {World, rig, projector, Tag, Ov, V3, Arrow3} from "./k3";
import {Ask, Say, NEIGH} from "./ppvw";
import {FIELD} from "./ppv4w";
import {Bg5, SaleBoard, BoardText, BOARD5, Valuer, along, L5, PATH, GATE_Z, Family, HOSTEL_OFF} from "./ppv5w";
import {HOME5, GATE5, WIDE5} from "./ppv5a";
import {Folk} from "./u5w";

/* ---------- 7 · Easement ---------- */

const EASECAM = {pos: [-3.5, 27, 3.5] as V3, look: [-4.5, 0, -8.0] as V3, fov: 46};
const NPATH: V3[] = [[NEIGH.x + 1.5, 0, NEIGH.z - 3.4], [-8.1, 0, GATE_Z], ...PATH.slice(1)];

export const P5Ease: React.FC = () => {
  const {f, at, pi, span, win} = useS();
  const cam = rig([{t: 0, ...WIDE5}, {t: 0, d: 110, ...EASECAM}], f, 0.00004);
  const pr = projector(cam);
  const grow = span(1, 0.1, 0.95);
  const year = Math.max(1, Math.min(20, Math.ceil(grow * 20)));
  const walkT = ((f - at(1, 0)) / 140) % 1;
  const walkO = f >= at(1, 0) ? 1 : 0;
  const np = along(NPATH, walkT);
  const arrows = pi(4, 0.05, 30);
  return (
    <>
      <World cam={cam} sh={26} gy={-1.6} fog={[70, 190]}>
        <Bg5 path={1} />
        <group>
          {/* the path wears in as the years go by: drawn over the plain one, darker with use */}
        </group>
        <Folk p={np} o={walkO * clamp01(Math.min(walkT, 1 - walkT) * 12)} c={C.good} />
        {arrows > 0.01 ? (
          <>
            <Arrow3 from={[NEIGH.x, 4.0, NEIGH.z]} dir={[0, 1, 0]} len={2.2 * arrows} c={C.good} />
            <Arrow3 from={[0, 3.0, -10]} dir={[0, -1, 0]} len={2.2 * arrows} c={C.load} />
          </>
        ) : null}
      </World>
      <Ov>
        <Tag at={pr([0.5, 0.05, -10.2])} t="a corner of the yard" c={C.accent} dx={60} dy={-90} o={win(0, 1)} />
        <g opacity={pi(1, 0.05) * (1 - pi(3, 0))}>
          <rect x={98} y={250} width={300} height={170} rx={18} fill={C.panel} fillOpacity={0.94} stroke={C.line} strokeWidth={2} />
          <Tx x={128} y={290} s={18} f="mono" c={C.dim}>YEAR</Tx>
          <Tx x={248} y={370} s={80} f="head" w={700} a="middle" c={year >= 20 ? C.load : C.ink}>{String(year)}</Tx>
          <Chip x={430} y={300} a="start" t="nobody objected" c={C.dim} s={22} o={pi(1, 0.6)} />
        </g>
        <Tag at={pr([-4.5, 0.05, -9.4])} t="neighbour's right of way" c={C.load} dx={-60} dy={-110} o={pi(2, 0.15) * (1 - pi(5, 0))} />
        <Chip x={430} y={370} a="start" t="20 years of open use → a legal right" c={C.load} s={22} o={pi(2, 0.4) * (1 - pi(3, 0))} />
        <Tag at={pr([NEIGH.x, 3.6, NEIGH.z])} t="DOMINANT: enjoys the right" c={C.good} dx={-60} dy={-140} o={pi(3, 0.55)} />
        <Tag at={pr([2.5, 0.05, -12])} t="SERVIENT: carries it" c={C.load} dx={-160} dy={90} o={pi(3, 0.8)} />
        <g opacity={win(3, 5)}>
          <rect x={98} y={250} width={900} height={110} rx={18} fill={C.panel} fillOpacity={0.95} stroke={C.accent} strokeWidth={2.5} />
          <Tx x={128} y={286} s={18} f="mono" c={C.accent}>EASEMENT</Tx>
          <Tx x={128} y={330} s={28} f="head" w={700}>A right over someone else's land</Tx>
        </g>
        <Chip x={98} y={420} a="start" t="written permission → stays a favour, not a right" c={C.good} s={22} o={pi(4, 0.6) * (1 - pi(5, 0))} />
        <g opacity={pi(5, 0.1)}>
          <rect x={98} y={250} width={760} height={150} rx={18} fill={C.panel} fillOpacity={0.95} stroke={C.line} strokeWidth={2} />
          <Tx x={128} y={290} s={18} f="mono" c={C.dim}>OTHER EASEMENTS</Tx>
          {["right of way", "light and air", "drainage", "support"].map((t, k) => <Chip key={t} x={128 + k * 180} y={350} a="start" t={t} c={k ? C.blue : C.load} s={19} o={pi(5, 0.2 + k * 0.12)} />)}
        </g>
        <L5 sc="ease" />
      </Ov>
    </>
  );
};

/* ---------- 8 · Rent and standard rent ---------- */

const RENTCAM = {pos: [6.5, 9, 27] as V3, look: [7.0, 2.5, 1] as V3, fov: 46};

export const P5Rent: React.FC = () => {
  const {f, at, pi, span, win} = useS();
  const cam = rig([{t: 0, ...EASECAM}, {t: 0, d: 110, ...GATE5}, {t: at(2, 0), d: 100, ...RENTCAM}], f);
  const pr = projector(cam);
  const moveIn = span(0, 0.3, 1);
  const famP: V3 = [3.0 - 1.4 * moveIn, 0, 11.5 - 6.0 * moveIn];
  const board = pr([BOARD5[0], 2.35, BOARD5[2]]);
  return (
    <>
      <World cam={cam} sh={26} gy={-1.6} fog={[70, 190]}>
        <Bg5 path={1} />
        <SaleBoard c={pi(0, 0.2) > 0.5 ? C.good : C.load} />
        <Family p={famP} o={pi(0, 0.3) * (1 - pi(1, 0.2) * 0) * (moveIn < 1 ? 1 : 1 - pi(1, 0.5))} cols={[C.blue, C.good, C.purple]} />
      </World>
      <Ov>
        <BoardText at={board} t={pi(0, 0.2) > 0.5 ? "TO LET" : "FOR SALE"} c={pi(0, 0.2) > 0.5 ? C.good : C.load} o={1 - pi(2, 0)} />
        <Say o={win(1, 2)} head="RENT" lines={["Paid for the use of", "someone else's property"]} w={720} />
        <Tag at={pr([1, 4.4, 0])} t="first try: ₹12,000 a month" c={C.accent} dx={-60} dy={-110} o={pi(2, 0.3) * (1 - pi(3, 0.2))} />
        <Tag at={pr([15.0 + HOSTEL_OFF[0], 7.0, 4.6 + HOSTEL_OFF[2] - 3])} t="hostel: ₹4,000 a bed × 3 = ₹12,000 a room" c={C.blue} dx={-420} dy={60} o={pi(2, 0.55) * (1 - pi(3, 0))} />
        <g opacity={pi(3, 0.3)}>
          <rect x={98} y={250} width={720} height={170} rx={14} fill="#e9e2cf" fillOpacity={0.96} stroke={C.ink} strokeWidth={2} />
          <Tx x={128} y={290} s={20} f="mono" c={C.bg} w={600}>RENT CONTROLLER · ORDER</Tx>
          <Tx x={128} y={345} s={32} f="head" w={700} c={C.bg}>Standard rent: ₹9,000 a month</Tx>
          <Tx x={128} y={390} s={20} c="#4a4436">This town is under rent control.</Tx>
        </g>
        <g opacity={pi(4, 0.05)}>
          <rect x={98} y={450} width={1000} height={190} rx={18} fill={C.panel} fillOpacity={0.95} stroke={C.accent} strokeWidth={2.5} />
          <Tx x={128} y={490} s={18} f="mono" c={C.accent}>STANDARD RENT</Tx>
          <Tx x={128} y={545} s={28} f="head" w={700}>fair return on the land and building</Tx>
          <Tx x={128} y={600} s={28} f="head" w={700} c={C.blue} o={pi(4, 0.5)}>+ yearly outgoings</Tx>
        </g>
        <g opacity={pi(5, 0.3)}>
          <rect x={98} y={670} width={1000} height={110} rx={18} fill={C.panel} fillOpacity={0.95} stroke={C.load} strokeWidth={2.5} />
          <Tx x={128} y={725} s={28} f="mono" w={600} c={C.load}>(₹12,000 − ₹9,000) × 12 = ₹36,000 back</Tx>
        </g>
        <L5 sc="rent" />
      </Ov>
    </>
  );
};

/* ---------- 9 · Gross and net income ---------- */

const OUT: {t: string; v: number; i: number; fr: number; c: string}[] = [
  {t: "property tax", v: 8000, i: 2, fr: 0.55, c: C.load},
  {t: "repairs", v: 9000, i: 2, fr: 0.7, c: C.load},
  {t: "insurance", v: 2000, i: 2, fr: 0.85, c: C.load},
  {t: "roof's sinking fund", v: 5700, i: 3, fr: 0.45, c: C.purple},
  {t: "empty weeks", v: 2300, i: 3, fr: 0.75, c: C.purple},
  {t: "agent's collection", v: 1000, i: 3, fr: 0.9, c: C.dim},
];

export const P5Income: React.FC = () => {
  const {f, pi} = useS();
  const cam = rig([{t: 0, ...RENTCAM}, {t: 0, d: 110, ...HOME5}], f, 0.00005);
  const X = 128, Y = 380, S = 0.0105, BH = 70;
  const join = pi(1, 0.1, 30);
  let cut = 0;
  const offs = OUT.map((o) => {
    const k = pi(o.i, o.fr, 20);
    cut += o.v * k;
    return {...o, k};
  });
  const net = 108000 - cut;
  return (
    <>
      <World cam={cam} sh={22} gy={-1.6} fog={[60, 170]}>
        <Bg5 path={1} />
        <SaleBoard c={C.good} />
      </World>
      <Ov>
        <g opacity={pi(0, 0.05) * (1 - pi(5, 0.05))}>
          <rect x={98} y={250} width={1280} height={520} rx={18} fill={C.panel} fillOpacity={0.95} stroke={C.line} strokeWidth={2} />
          <Tx x={X} y={290} s={18} f="mono" c={C.dim}>A YEAR'S RENT · 12 × ₹9,000</Tx>
          {Array.from({length: 12}, (_, m) => {
            const w = 9000 * S;
            const x = X + m * (w + 10 * (1 - join));
            return <rect key={m} x={x} y={Y} width={w} height={BH} rx={4} fill={C.blue} fillOpacity={0.75} stroke={C.bg} strokeWidth={join > 0.9 ? 0 : 2} opacity={pi(0, 0.05 + m * 0.04)} />;
          })}
          <Tx x={X} y={Y + 110} s={30} f="head" w={700} c={C.blue} o={pi(1, 0.3)}>GROSS INCOME  ₹1,08,000</Tx>
          <Chip x={X + 640} y={Y - 40} a="start" t="fees planned on all of it" c={C.load} s={20} o={pi(0, 0.4) * (1 - pi(2, 0))} />
          {(() => {
            let x = X + 108000 * S;
            return offs.map((o, k) => {
              x -= o.v * S;
              const w = o.v * S;
              return (
                <g key={o.t} opacity={o.k}>
                  <rect x={x} y={Y + o.k * 180} width={w} height={BH} rx={4} fill={o.c} fillOpacity={0.8} />
                  <Tx x={X + (k % 3) * 400} y={Y + 270 + Math.floor(k / 3) * 44} s={21} c={o.c}>{`− ${o.t} ₹${o.v.toLocaleString("en-IN")}`}</Tx>
                </g>
              );
            });
          })()}
          <rect x={X} y={Y} width={net * S} height={BH} rx={4} fill={C.good} fillOpacity={0.85 * pi(4, 0.05)} />
          <Tx x={X + 20} y={Y + 36} s={26} f="mono" w={700} c={C.bg} o={pi(4, 0.2)}>NET INCOME ≈ ₹80,000</Tx>
        </g>
        <g opacity={pi(5, 0.1)}>
          <rect x={98} y={250} width={1000} height={200} rx={18} fill={C.panel} fillOpacity={0.95} stroke={C.accent} strokeWidth={2.5} />
          <Tx x={128} y={290} s={18} f="mono" c={C.accent}>LIKE A SALARY</Tx>
          <Tx x={128} y={350} s={30} f="head" w={700} c={C.dim}>Offer letter: ₹1,08,000</Tx>
          <Tx x={128} y={405} s={30} f="head" w={700} c={C.good} o={pi(5, 0.4)}>In your account: ₹80,000</Tx>
        </g>
        <L5 sc="income" />
      </Ov>
    </>
  );
};

/* ---------- 10 · Capitalized value and years' purchase ---------- */

export const P5Cap: React.FC = () => {
  const {f, pi, span, win} = useS();
  const cam = rig([{t: 0, ...HOME5}], f, 0.00006);
  const grow = span(2, 0.15, 0.85);
  const lakh = 10 * grow;
  const SX = 980, SY = 800, SH = 40; // deposit stack: one band per lakh
  return (
    <>
      <World cam={cam} sh={22} gy={-1.6} fog={[60, 170]}>
        <Bg5 path={1} />
        <SaleBoard c={C.good} />
      </World>
      <Ov>
        <Ask q="₹80,000 a year, clear. What is it worth?" o={win(0, 2)} w={900} />
        <g opacity={pi(2, 0.02) * (1 - pi(6, 0))}>
          <rect x={98} y={250} width={1300} height={600} rx={18} fill={C.panel} fillOpacity={0.95} stroke={C.line} strokeWidth={2} />
          <Tx x={128} y={290} s={18} f="mono" c={C.dim}>ASK THE BANK INSTEAD</Tx>
          <Tx x={128} y={360} s={30} f="head" w={700}>House: ₹80,000 a year</Tx>
          <Tx x={128} y={415} s={30} f="head" w={700} c={C.accent} o={pi(2, 0.3)}>Deposit at 8%: ₹80,000 a year</Tx>
          <Tx x={128} y={480} s={24} c={C.dim} o={pi(2, 0.3)}>how big a deposit?</Tx>
          {Array.from({length: 10}, (_, k) => {
            const kk = clamp01(lakh - k);
            return kk > 0.01 ? <rect key={k} x={SX} y={SY - (k + 1) * SH + 4} width={240} height={(SH - 6) * kk} rx={5} fill="#4f9e72" opacity={kk} /> : null;
          })}
          <Tx x={SX + 120} y={SY + 28} s={24} f="mono" w={700} a="middle" c={C.good}>{`₹${lakh.toFixed(1)} lakh`}</Tx>
          <Arw x1={SX + 270} y1={SY - 10 * SH * grow} x2={SX + 360} y2={SY - 10 * SH * grow - 50} c={C.accent} o={grow > 0.98 ? 1 : 0} />
          <Tx x={SX + 270} y={SY - 10 * SH - 80} s={22} f="mono" c={C.accent} o={grow > 0.98 ? 1 : 0}>8% → ₹80,000</Tx>
          <g opacity={pi(3, 0.1)}>
            <Chip x={128} y={560} a="start" t="capitalized value = ₹10 lakh" c={C.good} s={26} />
            <Tx x={128} y={615} s={22} c={C.dim}>the money that would earn the same income</Tx>
          </g>
          <g opacity={pi(4, 0.1)}>
            {Array.from({length: 13}, (_, k) => <rect key={k} x={128 + k * 52} y={680} width={k === 12 ? 22 : 46} height={40} rx={4} fill={C.accent} fillOpacity={0.75} opacity={pi(4, 0.1 + k * 0.03)} />)}
            <Tx x={128} y={750} s={24} c={C.ink}>12½ years of net income → <tspan fill={C.accent} fontWeight={700}>years' purchase</tspan></Tx>
          </g>
          <g opacity={pi(5, 0.2)}>
            <Tx x={128} y={805} s={22} f="mono" c={C.purple}>50 years of life left: YP = 1 ÷ (8% + sinking fund) ≈ 12.2</Tx>
          </g>
        </g>
        <g opacity={pi(6, 0.1)}>
          <rect x={98} y={260} width={620} height={430} rx={14} fill="#1b2a44" stroke={C.blue} strokeWidth={3} />
          <rect x={98} y={260} width={40} height={430} rx={8} fill={C.blue} fillOpacity={0.5} />
          <Tx x={170} y={310} s={28} f="head" w={700} c={C.blue}>VALUATION TABLES</Tx>
          {["rate", "6%", "8%", "10%"].map((t, k) => <Tx key={t} x={170 + k * 130} y={370} s={20} f="mono" c={k ? C.ink : C.dim}>{t}</Tx>)}
          {[["YP ∞", "16.7", "12.5", "10.0"], ["YP 50 yr", "15.8", "12.2", "9.9"], ["SF 15 yr", "0.043", "0.037", "0.031"]].map((r, j) =>
            r.map((t, k) => <Tx key={j + t + k} x={170 + k * 130} y={420 + j * 50} s={20} f="mono" c={k ? C.accent : C.dim} o={pi(6, 0.2 + j * 0.1)}>{t}</Tx>),
          )}
          <Tx x={170} y={630} s={20} c={C.dim} o={pi(6, 0.5)}>every rate, every life</Tx>
        </g>
        <L5 sc="cap" />
      </Ov>
    </>
  );
};

/* ---------- 11 · Methods of valuation ---------- */

const TABLE: [string, string][] = [
  ["House, owner lives in it", "comparison · land and building"],
  ["Rented house", "rental: net income × YP"],
  ["Hostel, cinema, hotel", "profit"],
  ["Factory", "land and building"],
  ["Farmland", "crop income × YP"],
  ["Land to cut into plots", "development"],
  ["Deep plot", "belting (front strip worth most)"],
];

export const P5Methods: React.FC = () => {
  const {f, at, pi} = useS();
  const cam = rig([{t: 0, ...HOME5}, {t: at(1, 0), d: 100, pos: [1, 10, 24] as V3, look: [-11, 5, -1] as V3, fov: 44}, {t: at(2, 0.3), d: 100, ...HOME5}, {t: at(5, 0), d: 120, ...WIDE5}], f);
  const pr = projector(cam);
  const sheetO = pi(0, 0.1) * (1 - pi(5, 0));
  const col = (x: number, i: number, head: string, l1: string, l2: string, amt: string) => (
    <g opacity={pi(i, 0.1)}>
      <Tx x={x} y={330} s={20} f="mono" c={C.blue}>{head}</Tx>
      <Tx x={x} y={380} s={21} c={C.dim}>{l1}</Tx>
      <Tx x={x} y={415} s={21} c={C.dim}>{l2}</Tx>
      <Tx x={x} y={475} s={34} f="mono" w={700} c={C.ink} o={pi(i, 0.6)}>{amt}</Tx>
    </g>
  );
  return (
    <>
      <World cam={cam} sh={30} gy={-1.6} fog={[80, 210]}>
        <Bg5 path={1} />
        <SaleBoard c={C.good} />
      </World>
      <Ov>
        <g opacity={sheetO}>
          <rect x={98} y={250} width={1320} height={330} rx={18} fill={C.panel} fillOpacity={0.95} stroke={C.line} strokeWidth={2} />
          <Tx x={128} y={290} s={18} f="mono" c={C.dim}>THE VALUER'S FINAL SHEET</Tx>
          {col(128, 1, "COMPARISON", "neighbour's sale last year,", "adjusted for size and age", "≈ ₹10.8 lakh")}
          {col(560, 2, "LAND + BUILDING", "land ₹7 lakh + building", "today's cost − depreciation ₹3.3 lakh", "≈ ₹10.3 lakh")}
          {col(1000, 3, "RENTAL", "net income ₹80,000", "× years' purchase", "≈ ₹10 lakh")}
          <g opacity={pi(4, 0.1)}>
            <rect x={128} y={515} width={1260} height={46} rx={10} fill={C.good} fillOpacity={0.2} stroke={C.good} strokeWidth={2} />
            <Tx x={758} y={539} s={26} f="head" w={700} a="middle" c={C.good}>all three: ₹10–11 lakh</Tx>
          </g>
        </g>
        <g opacity={pi(4, 0.4) * (1 - pi(5, 0))}>
          <rect x={98} y={610} width={420} height={100} rx={14} fill={C.panel} fillOpacity={0.95} stroke={C.load} strokeWidth={2.5} />
          <Tx x={128} y={660} s={34} f="head" w={700} c={C.load}>₹14 lakh</Tx>
          <Ln x1={120} y1={662} x2={120 + 260 * pi(4, 0.55, 14)} y2={662} c={C.load} w={5} />
          <Tx x={320} y={660} s={22} c={C.dim}>(what it cost)</Tx>
        </g>
        <Tag at={pr([NEIGH.x, 3.7, NEIGH.z])} t="sold last year" c={C.blue} dx={60} dy={90} o={pi(1, 0.3) * (1 - pi(2, 0.3))} />
        <g opacity={pi(5, 0.1)}>
          <rect x={98} y={250} width={940} height={110 + TABLE.length * 52} rx={18} fill={C.panel} fillOpacity={0.95} stroke={C.line} strokeWidth={2} />
          <Tx x={128} y={290} s={18} f="mono" c={C.dim}>THE METHOD FOLLOWS THE USE</Tx>
          {TABLE.map(([a, b], k) => {
            const t = k < 2 ? pi(5, 0.1) : k === 2 ? pi(5, 0.4) : k === 3 ? pi(5, 0.7) : k === 4 ? pi(6, 0.1) : k === 5 ? pi(6, 0.55) : pi(6, 0.85);
            return (
              <g key={a} opacity={t}>
                <Tx x={128} y={340 + k * 52} s={23}>{a}</Tx>
                <Tx x={560} y={340 + k * 52} s={22} f="mono" c={C.accent}>{b}</Tx>
              </g>
            );
          })}
        </g>
        <Tag at={pr([14.2 + HOSTEL_OFF[0], 8, 1 + HOSTEL_OFF[2] - 3])} t="profit" c={C.accent} dx={-140} dy={150} o={pi(5, 0.45) * (1 - pi(6, 0))} />
        <Tag at={pr([(FIELD.x0 + FIELD.x1) / 2, 0.2, (FIELD.z0 + FIELD.z1) / 2])} t="crops × YP" c={C.accent} dx={60} dy={-70} o={pi(6, 0.15)} />
        <L5 sc="methods" />
      </Ov>
    </>
  );
};

/* ---------- 12 · Recap ---------- */

const RC: {i: number; title: string; lines: string[]}[] = [
  {i: 2, title: "VALUE, PRICE, COST", lines: ["cost = spent · price = paid · value = worth today (dated)", "market · book · replacement · distress · sentimental", "scrap = materials after demolition · salvage = reused as it is"]},
  {i: 3, title: "DEPRECIATION AND OBSOLESCENCE", lines: ["Straight line: D = (C − S) / n", "Book value after m years = C − m·D", "Constant %: p = 1 − (S / C)^(1/n)", "Obsolescence: internal (design) · external (surroundings)"]},
  {i: 4, title: "SINKING FUND AND INCOME", lines: ["Yearly instalment = S·i / [(1 + i)ⁿ − 1]", "Net income = gross income − outgoings", "Outgoings: taxes · repairs · insurance · management · sinking fund · loss of rent"]},
  {i: 5, title: "CAPITALIZED VALUE", lines: ["CV = net income × years' purchase", "YP = 1 / i (for ever)", "YP = 1 / (i + sinking fund factor) for a limited life", "Valuation tables give YP and sinking fund factors"]},
  {i: 6, title: "LAND AND RIGHTS", lines: ["Freehold = owned outright · leasehold = use for a term (99 yr = long lease)", "Easement: dominant gains, servient loses (20 years' open use)", "Standard rent = fair return + outgoings", "Methods: comparison · land and building · rental · profit · development · belting"]},
];

export const P5Recap: React.FC = () => {
  const {f, pi} = useS();
  const cam = rig([{t: 0, ...WIDE5}, {t: 0, d: 140, ...HOME5}], f, -0.0001);
  const pr = projector(cam);
  const q1 = pi(7, 0) * (1 - pi(10, 0));
  const q2 = pi(10, 0);
  return (
    <>
      <World cam={cam} sh={22} gy={-1.6} fog={[60, 170]}>
        <Bg5 path={1} />
        <SaleBoard c={C.good} />
      </World>
      <Ov>
        <BoardText at={pr([BOARD5[0], 2.35, BOARD5[2]])} t="LET" sub="rent pays the fees" c={C.good} o={pi(0, 0.2) * (1 - pi(2, 0))} />
        <Tag at={pr([-6, 0.1, -12])} t="land value still climbing" c={C.good} dx={-60} dy={-90} o={pi(0, 0.6) * (1 - pi(2, 0))} />
        {RC.map((c, k) => {
          const o = pi(c.i, 0, 16) * (1 - pi(k === RC.length - 1 ? 7 : c.i + 1, 0, 12));
          if (o <= 0.01) return null;
          return (
            <g key={c.title} opacity={o}>
              <rect x={98} y={250} width={1340} height={110 + c.lines.length * 60} rx={18} fill={C.panel} fillOpacity={0.95} stroke={C.line} strokeWidth={2} />
              <Tx x={128} y={294} s={20} f="mono" c={C.blue}>{c.title}</Tx>
              {c.lines.map((l, j) => <Tx key={l} x={128} y={350 + j * 60} s={j === 0 ? 28 : 24} f={j === 0 ? "head" : "mono"} w={600} c={j === 0 ? C.ink : C.accent} o={pi(c.i, 0.1 + j * 0.12)}>{l}</Tx>)}
            </g>
          );
        })}
        {q1 > 0.01 ? (
          <g opacity={q1}>
            <Ask q="₹50,000 a year, clear; bank pays 10%. Worth?" o={1} w={1000} />
            <Say o={pi(9, 0.02)} y={440} w={1000} head="ANSWER" lines={["₹5 lakh: the deposit that earns the same."]} c={C.good} />
          </g>
        ) : null}
        {q2 > 0.01 ? (
          <g opacity={q2}>
            <Ask q="Old mixer, sold working to another site?" o={1} w={1000} />
            <Say o={pi(12, 0.02)} y={440} w={1000} head="ANSWER" lines={["Salvage value: sold to be used again."]} c={C.good} />
          </g>
        ) : null}
        <Chip x={1600} y={900} t="PPV complete: Units 1–5" c={C.good} s={22} o={pi(12, 0.4)} />
        <L5 sc="recap" />
      </Ov>
    </>
  );
};

export {Valuer};
