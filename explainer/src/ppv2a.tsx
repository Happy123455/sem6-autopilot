// PPV Unit 2, scenes 1–5: cold open, footing, porch frame, staircase and lintel, steel weight.
// Same plot, same house and street as Unit 1.
import React from "react";
import {C, useS, Tx, Chip} from "./kit";
import {World, rig, projector, Tag, Ov, V3, BoxB, Rod} from "./k3";
import {Folk, Bill} from "./u5w";
import {House, Street, Ledger, Ask, Say, HX, HZ} from "./ppvw";
import {H2, YS, ST, BD, CS, PCOL, PIT, FOUND_HOLES, Cutaway, FTG, Roof, Porch, Footing, Stair, STR, STAIR, Lintel, ALL_LINTELS, DOOR, Hill, Extras, Truck, LEDGER2, SCP2, CONC} from "./ppv2w";

export const HOME2 = {pos: [12, 8, 17] as V3, look: [2.6, 1.7, 0] as V3, fov: 34};
export const L2: React.FC<{sc: string}> = ({sc}) => <Ledger sc={sc} entries={LEDGER2} scp={SCP2} />;

// The world as it stands in a given scene.
export const Bg2: React.FC<{holes?: number[][]; roof?: number; porch?: number; stair?: number; lintels?: number; family?: number; hillCut?: number; hillO?: number; noFront?: boolean; extras?: boolean}> = ({holes = [], roof = 1, porch = 1, stair = 1, lintels = 1, family = 1, hillCut = 0, hillO = 1, noFront = false, extras = true}) => (
  <>
    <Street u2 holes={holes} noFront={noFront} />
    <Hill cut={hillCut} o={hillO} />
    {extras ? <Extras /> : null}
    <House H={H2} />
    {roof > 0.01 ? <Roof o={roof} /> : null}
    {porch > 0.01 ? <Porch o={porch} /> : null}
    {stair > 0.01 ? <Stair waistO={stair} stepO={stair} landO={stair} posts={stair} /> : null}
    {lintels > 0.01 ? ALL_LINTELS.map((l, i) => <Lintel key={i} {...l} o={lintels} />) : null}
    {family > 0.01 ? (
      <>
        <Folk p={[2.6, 0, 7.4]} o={family} c={C.accent} />
        <Folk p={[3.3, 0, 7.7]} o={family} c={C.blue} />
      </>
    ) : null}
  </>
);

/* ---------- 1 · Intro (cold open) ---------- */

const GHOSTS: {i: number; t: string}[] = [
  {i: 0.05, t: "footings"},
  {i: 0.25, t: "porch: columns + beam"},
  {i: 0.45, t: "roof slab"},
  {i: 0.62, t: "stairs"},
  {i: 0.8, t: "lintels"},
];

export const P2Intro: React.FC = () => {
  const {f, at, pi, span, win} = useS();
  const cam = rig([{t: 0, pos: [-1.0, 3.2, 14.5], look: [-6.5, 1.6, 7.5], fov: 46}, {t: at(2, 0), d: 110, ...HOME2}], f);
  const pr = projector(cam);
  const [cx, cz] = PCOL[0];
  const pour = 1.7;
  const cold = 1 - pi(2, 0.0, 30);
  const g = (k: number) => span(2, GHOSTS[k].i, GHOSTS[k].i + 0.12) * (1 - pi(4, 0.6));
  return (
    <>
      <World cam={cam} sh={18} gy={-1.6}>
        <Bg2 roof={0} porch={0} stair={0} lintels={0} family={pi(2, 0.2)} />
        {/* cold open: the half-poured column in its formwork, the empty truck */}
        {cold > 0.01 ? (
          <>
            <BoxB a={[cx - 0.25, 0, cz - 0.25]} b={[cx + 0.25, YS, cz + 0.25]} c="#9a7650" o={0.35 * cold} cast={false} />
            <BoxB a={[cx - CS / 2, 0, cz - CS / 2]} b={[cx + CS / 2, pour, cz + CS / 2]} c={CONC} o={cold} />
            <BoxB a={[cx - 0.27, pour - 0.03, cz - 0.27]} b={[cx + 0.27, pour + 0.03, cz + 0.27]} c={C.load} e={C.load} ei={0.8 * pi(1, 0.2)} o={cold * pi(1, 0.2)} cast={false} />
            <Truck p={[-10, 0, 11.2]} rot={Math.PI} o={cold} />
          </>
        ) : null}
        {/* what this unit will measure */}
        <group>
          <Porch o={0.35 * g(1)} slab={0} />
          {g(2) > 0.01 ? <Roof o={0.35 * g(2)} c={C.blue} /> : null}
          {g(2) > 0.01 ? <Porch o={0.35 * g(2)} col={0} beam={0} /> : null}
          {g(3) > 0.01 ? <Stair waistO={0.35 * g(3)} stepO={0.35 * g(3)} landO={0.35 * g(3)} posts={0.35 * g(3)} /> : null}
          {g(4) > 0.01 ? ALL_LINTELS.map((l, i) => <Lintel key={i} {...l} c={C.blue} o={0.7 * g(4)} />) : null}
          {g(0) > 0.01
            ? PCOL.map(([x, z]) => <BoxB key={x} a={[x - 0.7, 0.01, z - 0.7]} b={[x + 0.7, 0.04, z + 0.7]} c={C.blue} o={0.6 * g(0)} edge={C.blue} cast={false} />)
            : null}
        </group>
      </World>
      <Ov>
        <Tag at={pr([-9.4, 3.2, 11.2])} t="drum: empty" c={C.load} dx={60} dy={-80} o={pi(0, 0.3) * (1 - pi(1, 0.1))} />
        <Tag at={pr([cx + 0.27, pour, cz + 0.27])} t="weak joint" c={C.load} dx={-90} dy={-90} o={pi(1, 0.25) * cold} />
        <Bill x={1180} y={760} t="Column broken out and recast" amt="₹22,000" o={pi(1, 0.55) * cold} />
        <g opacity={pi(1, 0.15, 20) * (1 - pi(2, 0.05, 20))}>
          <rect x={0} y={0} width={1000} height={1080} fill="url(#lscrim)" />
          <Tx x={140} y={320} s={30} f="mono" c={C.blue}>PPV · UNIT 2</Tx>
          <Tx x={140} y={410} s={92} f="head" w={700}>Quantities of</Tx>
          <Tx x={140} y={510} s={92} f="head" w={700}>Structural Elements</Tx>
          <Chip x={140} y={610} a="start" t="concrete · steel · earthwork" c={C.accent} />
        </g>
        {GHOSTS.map((gh, k) => {
          const pts: V3[] = [[PCOL[1][0] + 0.7, 0.05, PCOL[1][1]], [PCOL[0][0], YS - 0.6, PCOL[0][1]], [-2, YS + ST, -1], [HX + 1.9, 2.4, -0.5], [DOOR.a0 - 0.1, DOOR.top + 0.08, HZ + 0.2]];
          const d: [number, number][] = [[60, 70], [60, -90], [-40, -90], [50, -110], [-60, -60]];
          return <Tag key={gh.t} at={pr(pts[k])} t={gh.t} c={C.blue} dx={d[k][0]} dy={d[k][1]} o={g(k)} />;
        })}
        <g opacity={win(3, 4)}>
          <Chip x={98} y={300} a="start" t="Too little → a weak joint" c={C.load} s={28} o={pi(3, 0.35)} />
          <Chip x={98} y={380} a="start" t="Too much → it sets in the drum" c={C.load} s={28} o={pi(3, 0.7)} />
        </g>
        <Say o={pi(4, 0.05)} head="BEFORE EVERY POUR" lines={["The volume of each element,", "and the weight of its steel."]} />
        <L2 sc="intro" />
      </Ov>
    </>
  );
};

/* ---------- 2 · Foundation ---------- */

export const FCAM = {pos: [3.0, 1.7, 9.4] as V3, look: [0.2, -0.75, 4.6] as V3, fov: 36};

export const P2Foundation: React.FC = () => {
  const {f, at, pi, span, win} = useS();
  const cam = rig([{t: 0, ...HOME2}, {t: at(0, 0), d: 80, ...FCAM}, {t: at(7, 0.7), d: 70, pos: [4.0, 2.6, 10.5], look: [0.4, -0.4, 4.6], fov: 38}], f);
  const pr = projector(cam);
  const {x, z, d} = PIT;
  const cutO = pi(0, 0, 20);
  const yb = -d + FTG.pccT, yk = yb + FTG.bT;
  const areas = win(4, 5);
  const bill = win(6, 7);
  const buried = win(7) * (1 - pi(7, 0.55));
  const fill = span(7, 0.55, 0.85);
  return (
    <>
      <World cam={cam} sh={14} gy={-1.6}>
        <Bg2 holes={FOUND_HOLES} roof={0} porch={0} stair={0} lintels={0} family={0} noFront />
        <Cutaway o={cutO} />
        <Footing
          dig={span(0, 0.15, 0.7)}
          bed={pi(1, 0.3, 30)}
          block={pi(2, 0.25, 30)}
          slope={pi(3, 0.1, 30)}
          col={pi(5, 0.1, 40)}
          fill={fill}
          fillC={C.good}
          fillO={0.45}
          solidC={buried > 0.01 ? C.accent : CONC}
          solidE={0.5 * buried}
          pitGhost={bill}
        />
        {areas > 0.01 ? (
          <>
            {[[FTG.b, 0, C.blue, 0], [(FTG.b + FTG.top) / 2, FTG.sT / 2, C.accent, 0.35], [FTG.top, FTG.sT, C.blue, 0.7]].map(([s, dy, c, fr]) => (
              <BoxB key={String(dy)} a={[x - (s as number) / 2 - 0.06, yk + (dy as number) - 0.012, z - (s as number) / 2 - 0.06]} b={[x + (s as number) / 2 + 0.06, yk + (dy as number) + 0.012, z + 0.03]} c={c as string} e={c as string} ei={0.6} o={0.8 * areas * pi(4, fr as number)} cast={false} />
            ))}
          </>
        ) : null}
      </World>
      <Ov>
        <Tag at={pr([x + 0.9, -0.5, z])} t="excavation: L × B × D" c={C.blue} dx={-60} dy={-120} o={win(0, 1) * pi(0, 0.6)} />
        <Tag at={pr([x + 0.8, -d + 0.05, z])} t="plain concrete bed" c={C.blue} dx={90} dy={40} o={win(1, 2) * pi(1, 0.35)} />
        <Tag at={pr([x + 0.7, yb + 0.15, z])} t="block: easy" c={C.good} dx={90} dy={30} o={win(2, 3) * pi(2, 0.35)} />
        <Tag at={pr([x + 0.4, yk + 0.15, z])} t="a pyramid, top cut off" c={C.accent} dx={90} dy={-70} o={win(3, 4) * pi(3, 0.3)} />
        <Tag at={pr([x + 0.76, yk, z])} t="bottom" c={C.blue} dx={100} dy={50} o={areas * pi(4, 0.05)} />
        <Tag at={pr([x + 0.5, yk + FTG.sT / 2, z])} t="one in between" c={C.accent} dx={120} dy={-10} o={areas * pi(4, 0.4)} />
        <Tag at={pr([x + 0.25, yk + FTG.sT, z])} t="top" c={C.blue} dx={100} dy={-80} o={areas * pi(4, 0.75)} />
        <Say o={win(4, 5) * pi(4, 0.55)} head="THE SLOPED PART" lines={["Height × an average of three areas:", "bottom, top, and one in between."]} y={720} />
        <Tag at={pr([x - 0.15, -0.4, z])} t="column, up to ground level" c={C.good} dx={-60} dy={-140} o={win(5, 6) * pi(5, 0.3)} />
        <Bill x={1180} y={760} t="Backfill billed: the whole pit" amt="₹6,000" o={bill * pi(6, 0.4)} />
        <Say o={pi(7, 0.3)} head="BACKFILL" lines={["What we dug,", "minus everything we buried."]} c={C.good} y={720} />
        <Chip x={98} y={180} a="start" t="cut-away view" c={C.dim} s={20} o={cutO} />
        <L2 sc="foundation" />
      </Ov>
    </>
  );
};

/* ---------- 3 · Porch frame: one joint, paid for three times ---------- */

const PCAM = {pos: [6.4, 6.4, 13] as V3, look: [-1.8, 3.3, 4.2] as V3, fov: 34};
const JCAM = {pos: [3.0, 5.4, 8.6] as V3, look: [0.2, 3.9, 4.8] as V3, fov: 30};

export const P2Frame: React.FC = () => {
  const {f, at, pi, span, win} = useS();
  const cam = rig([{t: 0, pos: [5.4, 3.8, 11], look: [0.6, 0, 4.6], fov: 38}, {t: at(0, 0.1), d: 90, ...PCAM}, {t: at(2, 0.1), d: 70, ...JCAM}, {t: at(5, 0), d: 80, ...PCAM}], f);
  const pr = projector(cam);
  const grow = span(0, 0.2, 0.9);
  const first = pi(1, 0) * (1 - pi(5, 0));
  const own = pi(5, 0.1, 30);
  const ex = pi(5, 0.4, 40) * (1 - pi(8, 0.65, 40));
  const joint = win(2, 5);
  const [jx, jz] = PCOL[1];
  const hlS = win(6, 7), hlB = win(7, 8), hlC = pi(8, 0) * (1 - pi(8, 0.7));
  return (
    <>
      <World cam={cam} sh={16} gy={-1.6}>
        <Bg2 roof={0} porch={0} stair={0} lintels={0} family={0} />
        <Roof o={grow > 0.5 ? 1 : grow * 2} lift={ex * 1.0} />
        {first > 0.01 ? (
          <Porch col={grow} beam={grow} slab={grow} own={0} tint={1} o={0.8} />
        ) : (
          <>
            <Porch col={1} beam={0} slab={0} own={own} tint={hlC} />
            <Porch col={0} beam={1} slab={0} own={own} ex={ex} tint={hlB} />
            <Porch col={0} beam={0} slab={1} own={own} ex={ex} tint={hlS} />
          </>
        )}
        {joint > 0.01 ? <BoxB a={[jx - CS / 2 - 0.02, YS - BD - 0.02, jz - CS / 2 - 0.02]} b={[jx + CS / 2 + 0.02, YS + ST + 0.02, jz + CS / 2 + 0.02]} c={C.load} e={C.load} ei={0.7} o={0.85 * joint} cast={false} /> : null}
      </World>
      <Ov>
        <Tag at={pr([PCOL[0][0], 2.0, PCOL[0][1] + 0.15])} t="column: to the top" c={C.blue} dx={-60} dy={-60} o={first * pi(1, 0.35) * (1 - pi(2, 0))} />
        <Tag at={pr([-1.9, YS - BD / 2, PCOL[0][1] + 0.15])} t="beam: centre to centre" c={C.accent} dx={-40} dy={120} o={first * pi(1, 0.55) * (1 - pi(2, 0))} />
        <Tag at={pr([-2.6, YS + ST, 4.6])} t="slab: edge to edge" c={C.good} dx={-60} dy={-90} o={first * pi(1, 0.75) * (1 - pi(2, 0))} />
        <Tag at={pr([jx + CS / 2, YS, jz + CS / 2])} t="in the column, the beam and the slab: paid ×3" c={C.load} dx={-60} dy={150} o={joint * pi(2, 0.35)} />
        <Ask q="How would you count it only once?" o={win(3, 5)} />
        <Say o={win(5, 6) * pi(5, 0.2)} head="THE FIX" lines={["Decide once who owns each piece."]} y={720} />
        <Tag at={pr([-3, YS + ST + 1.0, 4.4])} t="slab: full area × thickness" c={C.good} dx={-60} dy={-80} o={hlS} />
        <Tag at={pr([-1.9, YS - BD + 0.45, PCOL[0][1] + 0.15])} t="beam: below the slab, face to face" c={C.accent} dx={-40} dy={130} o={hlB} />
        <Tag at={pr([PCOL[0][0], YS - 0.6, PCOL[0][1] + 0.15])} t="column: up to the slab's underside" c={C.blue} dx={-60} dy={-60} o={hlC} />
        <Chip x={98} y={300} a="start" t="Every cubic metre counted once" c={C.good} s={28} o={pi(8, 0.6)} />
        <L2 sc="frame" />
      </Ov>
    </>
  );
};

/* ---------- 4 · Staircase, and a lintel that needs a seat ---------- */

const SCAM = {pos: [15.5, 5.8, 8.5] as V3, look: [6.4, 2.0, 0.6] as V3, fov: 36};
const DCAM = {pos: [-0.6, 3.1, 9.6] as V3, look: [-2.6, 2.6, 2.5] as V3, fov: 34};

export const P2Stair: React.FC = () => {
  const {f, at, pi, span, win} = useS();
  const cam = rig([{t: 0, ...PCAM}, {t: at(0, 0), d: 90, ...SCAM}, {t: at(4, 0), d: 90, ...DCAM}], f);
  const pr = projector(cam);
  const build = span(0, 0.1, 0.8);
  const ex = pi(1, 0, 30) * (1 - pi(4, 0, 30));
  const hlW = win(1, 2), hlS = win(2, 3), hlL = win(3, 4);
  const short = win(5, 6);
  const sag = 0.04 * pi(5, 0.4, 20) * (1 - pi(6, 0));
  const crack = pi(5, 0.45, 25) * (1 - pi(6, 0.1));
  const good = pi(6, 0.2, 25);
  const zf = HZ + 0.17;
  const top = DOOR.top + 0.15;
  return (
    <>
      <World cam={cam} sh={16} gy={-1.6}>
        <Bg2 stair={0} lintels={0} family={0} />
        <Stair waistO={build} stepO={build > 0.5 ? 1 : 0} landO={build} posts={build} ex={ex} hlW={hlW} hlS={hlS} hlL={hlL} slopeLine={hlW} />
        {pi(4, 0.3) > 0.01 && good < 0.99 ? <Lintel bear={0} sag={sag} c={short > 0.01 ? C.load : CONC} o={pi(4, 0.3) * (1 - good)} /> : null}
        {good > 0.01 ? <Lintel bear={1} c={C.good} o={good} /> : null}
        {crack > 0.01
          ? [-1, 1].map((s) => {
              const x0 = s < 0 ? DOOR.a0 : DOOR.a1;
              const pts: V3[] = [[x0, top, zf], [x0 + s * 0.18, top + 0.3, zf], [x0 + s * 0.05, top + 0.55, zf], [x0 + s * 0.3, top + 0.9, zf], [x0 + s * 0.2, top + 1.15, zf]];
              const n = Math.ceil(crack * (pts.length - 1));
              return pts.slice(0, n).map((p, i) => <Rod key={s + "_" + i} a={p} b={pts[i + 1]} r={0.022} c={C.load} e={C.load} ei={0.6} o={crack} />);
            })
          : null}
      </World>
      <Ov>
        <Tag at={pr([STR.xa[1], 1.0, (STR.z0 + STAIR.zTurn) / 2])} t="waist slab: measure along the slope" c={C.blue} dx={60} dy={-120} o={hlW * pi(1, 0.3)} />
        <Tag at={pr([STR.xa[1], 0.02, STAIR.zTurn + 0.6])} t="not the plan" c={C.dim} dx={60} dy={70} o={hlW * pi(1, 0.5)} />
        <Tag at={pr([STR.xb[1], 2.9 + 0.9, 1.0])} t="each step: ½ × rise × tread" c={C.accent} dx={60} dy={-80} o={hlS * pi(2, 0.3)} />
        <Tag at={pr([STAIR.land1.x[1], STAIR.land1.y - 0.5, STAIR.land1.z[0]])} t="landing: a flat slab" c={C.good} dx={60} dy={-60} o={hlL * pi(3, 0.2)} />
        <Say o={win(3, 4) * pi(3, 0.5)} head="A STAIRCASE IS" lines={["A sloping slab, triangle steps,", "and a landing."]} y={720} />
        <Tag at={pr([(DOOR.a0 + DOOR.a1) / 2, DOOR.top + 0.08, HZ + 0.17])} t="lintel: carries the wall above" c={C.blue} dx={60} dy={-90} o={win(4, 5) * pi(4, 0.35)} />
        <Tag at={pr([DOOR.a0, top + 0.6, zf])} t="nothing to sit on: cracks" c={C.load} dx={-60} dy={-80} o={short * pi(5, 0.5)} />
        <Tag at={pr([DOOR.a0 - 0.08, DOOR.top + 0.08, zf])} t="bearing" c={C.good} dx={-70} dy={60} o={good * pi(6, 0.5)} />
        <Tag at={pr([DOOR.a1 + 0.08, DOOR.top + 0.08, zf])} t="bearing" c={C.good} dx={60} dy={60} o={good * pi(6, 0.55)} />
        <Say o={pi(6, 0.6)} head="LINTEL LENGTH" lines={["The opening, plus a bearing", "at each end."]} c={C.good} y={720} />
        <L2 sc="stair" />
      </Ov>
    </>
  );
};

/* ---------- 5 · Steel: why it's weighed ---------- */

export const YCAM = {pos: [6.6, 3.3, 11.6] as V3, look: [3.0, 0.6, 5.5] as V3, fov: 32};
export const BAR = {x0: 1.1, x1: 4.9, y: 0.78, zA: 5.2, zB: 5.6};
export const Trestles: React.FC = () => (
  <>
    {[1.6, 4.4].map((x) => (
      <group key={x}>
        <BoxB a={[x - 0.05, 0.7, 4.9]} b={[x + 0.05, 0.74, 5.9]} c="#8a6a4a" />
        <Rod a={[x, 0, 4.95]} b={[x, 0.7, 5.05]} r={0.03} c="#6b5140" ei={0} m={0} />
        <Rod a={[x, 0, 5.85]} b={[x, 0.7, 5.75]} r={0.03} c="#6b5140" ei={0} m={0} />
      </group>
    ))}
  </>
);

const Circ: React.FC<{cx: number; cy: number; r: number; c: string; pizza?: number}> = ({cx, cy, r, c, pizza = 0}) => (
  <g>
    <circle cx={cx} cy={cy} r={r} fill={pizza > 0.5 ? "#e0a458" : c} fillOpacity={pizza > 0.5 ? 1 : 0.25} stroke={pizza > 0.5 ? "#b9783a" : c} strokeWidth={3} />
    {pizza > 0.5 ? [0.3, 0.55, 0.45].map((k, i) => <circle key={i} cx={cx + Math.cos(i * 2.2) * r * k} cy={cy + Math.sin(i * 2.2) * r * k} r={r * 0.14} fill="#c0392b" />) : null}
  </g>
);

export const P2Steel: React.FC = () => {
  const {f, at, pi, win} = useS();
  const cam = rig([{t: 0, ...DCAM}, {t: at(0, 0), d: 90, ...YCAM}], f);
  const pr = projector(cam);
  const pz = pi(4, 0.1);
  const card = pi(3, 0.25);
  return (
    <>
      <World cam={cam} sh={14} gy={-1.6}>
        <Bg2 family={0} />
        <Trestles />
        <Rod a={[BAR.x0, BAR.y, BAR.zA]} b={[BAR.x1, BAR.y, BAR.zA]} r={0.035} c={C.steel} o={pi(0, 0.2)} />
        <Rod a={[BAR.x0, BAR.y, BAR.zB]} b={[BAR.x1, BAR.y, BAR.zB]} r={0.07} c={C.steel} o={pi(1, 0.1)} />
        <BoxB a={[2.0, BAR.y - 0.12, BAR.zA - 0.1]} b={[3.0, BAR.y + 0.12, BAR.zB + 0.12]} c={C.accent} o={0.25 * win(1, 5)} cast={false} />
      </World>
      <Ov>
        <Tag at={pr([BAR.x1, BAR.y, BAR.zA])} t="sold by weight → kg" c={C.steel} dx={60} dy={-70} o={win(0, 1) * pi(0, 0.4)} />
        <Tag at={pr([2.5, BAR.y + 0.12, BAR.zA])} t="one metre" c={C.accent} dx={-40} dy={-110} o={win(1, 3) * pi(1, 0.2)} />
        <Tag at={pr([BAR.x0, BAR.y, BAR.zA])} t="d" c={C.blue} dx={-60} dy={-50} o={win(1, 3) * pi(1, 0.3)} />
        <Tag at={pr([BAR.x0, BAR.y, BAR.zB])} t="2d" c={C.blue} dx={-60} dy={50} o={win(1, 3) * pi(1, 0.45)} />
        <Ask q="Twice as thick: how much heavier?" o={win(1, 3) * pi(1, 0.55)} y={700} />
        {card > 0.01 ? (
          <g opacity={card * (1 - pi(5, 0))}>
            <rect x={98} y={270} width={900} height={330} rx={18} fill={C.panel} fillOpacity={0.94} stroke={C.line} strokeWidth={2} />
            <Tx x={128} y={314} s={20} f="mono" c={C.blue}>{pz > 0.5 ? "PIZZA TWICE AS WIDE" : "CROSS-SECTION"}</Tx>
            <Circ cx={250} cy={450} r={110} c={C.steel} pizza={pz} />
            <Tx x={250} y={590} s={22} f="mono" a="middle" c={C.dim}>2d</Tx>
            <Tx x={430} y={465} s={56} f="head" w={700} a="middle" c={C.accent}>=</Tx>
            {[0, 1, 2, 3].map((k) => (
              <g key={k} opacity={pi(3, 0.35 + k * 0.08)}>
                <Circ cx={560 + (k % 2) * 130} cy={395 + Math.floor(k / 2) * 125} r={55} c={C.steel} pizza={pz} />
              </g>
            ))}
            <Tx x={900} y={465} s={44} f="head" w={700} a="middle" c={C.accent}>× 4</Tx>
            <Tx x={625} y={590} s={22} f="mono" a="middle" c={C.dim}>four of d</Tx>
          </g>
        ) : null}
        <Say o={pi(5, 0.05)} head="THE HANDY RULE" lines={["kg per metre = d² ÷ 162   (d in mm)", "162 = steel's density and π, packed into one number"]} w={1000} />
        <L2 sc="steel" />
      </Ov>
    </>
  );
};
