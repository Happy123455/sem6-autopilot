import React from "react";
import {Arw, BACK, C, Card, Chip, G, IO, Ln, Pop, Tx, clamp01, iso, lerp, poly, useS} from "./kit";
import {Flip} from "./u1";

type Pt = [number, number];
const lp = (A: Pt[], B: Pt[], t: number): Pt[] => A.map((a, i) => [lerp(a[0], B[i][0], t), lerp(a[1], B[i][1], t)]);
const rp = (x: number, y: number, w: number, h: number) => `M${x},${y} h${w} v${h} h${-w} Z`;

// Cross-fading text block for the right-hand card.
const Says: React.FC<{x: number; y: number; o: number; title: string; lines: string[]; c?: string}> = ({x, y, o, title, lines, c = C.ink}) =>
  o <= 0.001 ? null : (
    <g opacity={o}>
      <Tx x={x} y={y} s={40} f="head" w={700} c={c}>{title}</Tx>
      {lines.map((l, k) => (
        <Tx key={k} x={x} y={y + 64 + k * 44} s={28} c={C.dim}>{l}</Tx>
      ))}
    </g>
  );

// ---------- Intro: soil slumps, a wall rises to hold it ----------
export const U2Intro: React.FC = () => {
  const {pi} = useS();
  const slump = pi(1, 0.1, 40, IO) * (1 - pi(2, 0.1, 30, IO));
  const xt = lerp(1420, 1600, slump), xb = lerp(1420, 1240, slump);
  const rise = pi(2, 0.2, 30, BACK);
  const uses = ["road cut", "basement", "bridge approach"];
  return (
    <>
      <Tx x={140} y={320} s={30} f="mono" c={C.blue} o={pi(0)}>DRCS · UNIT 2</Tx>
      <Tx x={140} y={410} s={92} f="head" w={700} o={pi(0, 0.05, 24)}>Design of</Tx>
      <Tx x={140} y={510} s={92} f="head" w={700} o={pi(0, 0.12, 24)}>Retaining Wall</Tx>
      <Chip x={140} y={610} a="start" t="10 hours · 20% of marks" c={C.accent} o={pi(0, 0.3)} />
      {uses.map((u, k) => (
        <Pop key={u} x={1130 + k * 230} y={300} p={pi(1, 0.3 + k * 0.15)}>
          <Chip x={0} y={0} t={u} s={24} c={C.soilL} />
        </Pop>
      ))}
      <G o={pi(0, 0.1)}>
        <rect x={1050} y={800} width={760} height={80} fill="url(#hatch)" />
        <path d={poly([[xt, 430], [1810, 430], [1810, 880], [1050, 880], [1050, 800], [xb, 800]])} fill={C.soil} opacity={0.55} />
        <path d={poly([[xt, 430], [1810, 430], [1810, 880], [1050, 880], [1050, 800], [xb, 800]])} fill="url(#dots)" />
        <Ln x1={1050} y1={800} x2={xb} y2={800} c={C.soilL} w={3} />
        <Ln x1={xt} y1={430} x2={1810} y2={430} c={C.soilL} w={3} />
        <Ln x1={xb} y1={800} x2={xt} y2={430} c={C.soilL} w={3} />
      </G>
      <Tx x={1420} y={620} s={60} f="head" w={700} a="middle" c={C.load} o={pi(1, 0.5) * (1 - pi(2))}>✗</Tx>
      <G y={(1 - rise) * 120} o={pi(2, 0.2, 10)}>
        <path d={poly([[1260, 840], [1260, 800], [1370, 800], [1372, 430], [1420, 430], [1420, 800], [1580, 800], [1580, 840]])} fill={C.conc} stroke={C.concL} strokeWidth={3} />
      </G>
      <Chip x={1396} y={385} t="retaining wall" c={C.blue} o={pi(2, 0.5)} />
    </>
  );
};

// ---------- Types: one wall that morphs from gravity to cantilever to counterfort ----------
export const U2Types: React.FC = () => {
  const {pi, win} = useS();
  const GR: Pt[] = [[520, 850], [520, 800], [580, 800], [660, 380], [740, 380], [860, 800], [900, 800], [900, 850]];
  const CA: Pt[] = [[500, 850], [500, 800], [650, 800], [670, 380], [720, 380], [740, 800], [960, 800], [960, 850]];
  const m = pi(2, 0, 36, IO);
  const W = lp(GR, CA, m);
  const fill: Pt[] = [W[4], [1250, 380], [1250, 850], W[7], W[6], W[5]];
  const info: [number, number | undefined, string, string[]][] = [
    [0, 1, "Retaining wall", ["Holds soil at two", "different levels"]],
    [1, 2, "Gravity wall", ["Its own weight resists the soil", "Practical only for low heights"]],
    [2, 3, "Cantilever wall", ["Stem + base slab (toe, heel)", "The most common RC wall", "Soil on the heel holds it down"]],
    [3, 4, "Counterfort / Buttress", ["Ribs tie the stem to the base", "Behind the stem: counterfort", "In front: buttress"]],
  ];
  const usesL = ["Highways & road cuts", "Basements", "Bridge abutments", "Hill roads"];
  return (
    <>
      <rect x={150} y={850} width={1100} height={50} fill="url(#hatch)" opacity={pi(0)} />
      <rect x={150} y={800} width={W[0][0] - 150} height={50} fill="url(#hatch)" opacity={pi(0)} />
      <Ln x1={150} y1={800} x2={W[0][0]} y2={800} c={C.soilL} w={3} o={pi(0)} />
      <path d={poly(fill)} fill={C.soil} opacity={0.5 * pi(0)} />
      <path d={poly(fill)} fill="url(#dots)" opacity={pi(0)} />
      <path d={poly(W)} fill={C.conc} stroke={C.concL} strokeWidth={3} opacity={pi(0, 0.1)} />
      {/* soil pushes */}
      {[480, 580, 680].map((y, k) => (
        <Arw key={y} x1={W[4][0] + 70 + k * 30} y1={y} x2={W[4][0] + (W[5][0] - W[4][0]) * ((y - 380) / 420) + 8} y2={y} p={pi(0, 0.5 + k * 0.08)} c={C.soilL} w={4} o={1 - pi(2)} />
      ))}
      {/* gravity: weight */}
      <G o={win(1, 2)}>
        <Arw x1={720} y1={560} x2={720} y2={700} p={pi(1, 0.3, 20)} c={C.accent} w={6} hs={20} />
        <Tx x={745} y={620} s={34} f="head" w={700} c={C.accent}>W</Tx>
      </G>
      {/* cantilever: soil on the heel */}
      <G o={win(2, 3)}>
        {[790, 850, 910].map((x, k) => (
          <Arw key={x} x1={x} y1={620} x2={x} y2={790} p={pi(2, 0.55 + k * 0.06, 20)} c={C.accent} w={4} />
        ))}
      </G>
      <G o={pi(2, 0.3) * (1 - 0.3 * pi(4))}>
        <Tx x={695} y={345} s={24} f="mono" a="middle" c={C.ink}>STEM</Tx>
        <Tx x={575} y={876} s={24} f="mono" a="middle" c={C.ink}>TOE</Tx>
        <Tx x={850} y={876} s={24} f="mono" a="middle" c={C.ink}>HEEL</Tx>
      </G>
      {/* counterfort and buttress */}
      <G o={pi(3, 0.15) * (1 - 0.5 * pi(4))}>
        <path d={poly([[740, 430], [740, 800], [940, 800]])} fill={C.blue} fillOpacity={0.3} stroke={C.blue} strokeWidth={3} strokeDasharray="8 6" />
        <Tx x={830} y={560} s={22} c={C.blue}>counterfort</Tx>
      </G>
      <G o={pi(3, 0.6) * (1 - 0.5 * pi(4))}>
        <path d={poly([[650, 470], [650, 800], [520, 800]])} fill={C.purple} fillOpacity={0.3} stroke={C.purple} strokeWidth={3} />
        <Tx x={500} y={560} s={22} a="end" c={C.purple}>buttress</Tx>
      </G>
      <Card x={1300} y={250} w={520} h={600} o={pi(0, 0.3)}>
        {info.map(([a, z, t, l]) => (
          <Says key={t} x={1336} y={320} o={win(a, z)} title={t} lines={l} />
        ))}
        <g opacity={pi(4)}>
          <Tx x={1336} y={320} s={40} f="head" w={700}>Where you see them</Tx>
          {usesL.map((u, k) => (
            <g key={u} opacity={pi(4, 0.2 + k * 0.12)}>
              <circle cx={1352} cy={400 + k * 70} r={8} fill={C.accent} />
              <Tx x={1376} y={400 + k * 70} s={30} c={C.ink}>{u}</Tx>
            </g>
          ))}
        </g>
      </Card>
    </>
  );
};

// ---------- Rankine: soil wedges for active and passive pressure ----------
export const U2Rankine: React.FC = () => {
  const {f, pi, win} = useS();
  const a = pi(1, 0.1, 30, IO) * (1 - pi(2, 0, 20)) + pi(3, 0, 30, IO) * (1 - pi(5, 0, 20));
  const q = pi(2, 0.1, 30, IO) * (1 - pi(3, 0, 30, IO));
  const tri = pi(5, 0.1, 30);
  const tilt = -3 * a + 3 * q;
  const t60 = Math.tan(Math.PI / 3), t30 = Math.tan(Math.PI / 6);
  const dots: React.ReactNode[] = [];
  for (let x = 664; x < 1180; x += 24)
    for (let y = 352; y < 840; y += 24) {
      const jx = ((x * 7 + y * 13) % 9) - 4, jy = ((x * 11 + y * 5) % 9) - 4;
      const inA = y <= 800 && x < 650 + (800 - y) / t60;
      const inP = y <= 800 && x < 650 + (800 - y) / t30;
      const dx = (inA ? -8 * a : 0) + (inP ? 10 * q : 0), dy = (inA ? 12 * a : 0) + (inP ? -14 * q : 0);
      const hi = (inA ? a : 0) + (inP ? q : 0);
      dots.push(<circle key={x + "-" + y} cx={x + jx + dx} cy={y + jy + dy} r={5} fill={hi > 0.3 ? C.accent : C.soilL} opacity={(0.75 - 0.4 * tri) * (hi > 0.3 ? 1 : 0.8)} />);
    }
  const Kv = 90 + (55 - 90) * clamp01(a) + (380 - 90) * q;
  const arrowsO = pi(0, 0.3) * (1 - pi(5, 0, 20));
  const pulse = 0.5 + 0.5 * Math.sin(f / 7);
  return (
    <>
      <rect x={150} y={840} width={1040} height={50} fill="url(#hatch)" />
      <rect x={150} y={800} width={370} height={40} fill="url(#hatch)" />
      <Ln x1={150} y1={800} x2={520} y2={800} c={C.soilL} w={3} />
      <rect x={650} y={340} width={540} height={500} fill={C.soil} opacity={0.18} />
      <Ln x1={650} y1={340} x2={1190} y2={340} c={C.soilL} w={3} />
      {dots}
      {/* active and passive wedges */}
      <G o={a * (1 - tri)}>
        <path d={poly([[650, 340], [650 + 460 / t60, 340], [650, 800]])} fill={C.accent} fillOpacity={0.12} stroke={C.accent} strokeWidth={3} strokeDasharray="10 7" />
        <Tx x={712} y={742} s={22} f="mono" c={C.accent}>45° + φ/2</Tx>
      </G>
      <G o={q}>
        <path d={poly([[650, 340], [1190, 340], [1190, 800 - 540 * t30], [650, 800]])} fill={C.load} fillOpacity={0.1} stroke={C.load} strokeWidth={3} strokeDasharray="10 7" />
        <Tx x={785} y={822} s={22} f="mono" c={C.load}>45° − φ/2</Tx>
      </G>
      <g transform={`rotate(${tilt} 625 820)`}>
        <rect x={600} y={340} width={50} height={460} fill={C.conc} stroke={C.concL} strokeWidth={3} />
        <rect x={520} y={800} width={240} height={40} fill={C.conc} stroke={C.concL} strokeWidth={3} />
        {[380, 460, 540, 620, 700, 780].map((y, k) => {
          const L = ((y - 340) / 460) * Kv;
          return <Arw key={y} x1={654 + L + 12} y1={y} x2={654} y2={y} c={q > 0.5 ? C.load : C.ink} w={4} hs={14} o={arrowsO} p={pi(0, 0.3 + k * 0.05, 16)} />;
        })}
      </g>
      <Chip x={900} y={282} t="AT REST" c={C.dim} o={win(0, 1)} />
      <Chip x={900} y={282} t="ACTIVE · Ka · minimum" c={C.accent} o={win(1, 2)} />
      <Chip x={900} y={282} t="PASSIVE · Kp · maximum" c={C.load} o={win(2, 3)} />
      <Chip x={900} y={282} t="DESIGN USES ACTIVE" c={C.accent} o={win(3, 5)} />
      <G o={win(1, 2)}>
        <Arw x1={585} y1={300} x2={505} y2={300} c={C.accent} w={5} hs={18} p={pi(1, 0.15)} />
        <Tx x={545} y={262} s={22} a="middle" c={C.accent}>wall moves away</Tx>
      </G>
      <G o={win(2, 3)}>
        <Arw x1={505} y1={300} x2={585} y2={300} c={C.load} w={5} hs={18} p={pi(2, 0.15)} />
        <Tx x={545} y={262} s={22} a="middle" c={C.load}>pushed into soil</Tx>
      </G>
      {/* pressure triangle and resultant */}
      <G o={tri}>
        <path d={poly([[652, 340], [652, 800], [652 + 170 * tri, 800]])} fill={C.load} fillOpacity={0.35} stroke={C.load} strokeWidth={3} />
        <Tx x={830} y={800} s={22} f="mono" c={C.load}>Ka·γ·H</Tx>
        <Arw x1={880} y1={647} x2={656} y2={647} p={pi(5, 0.6, 20)} c={C.accent} w={8} hs={24} />
        <Tx x={900} y={647} s={36} f="head" w={700} c={C.accent} o={pi(5, 0.65)}>P</Tx>
        <Ln x1={560} y1={652} x2={560} y2={798} c={C.accent} w={2} o={pi(5, 0.7)} />
        <Ln x1={548} y1={647} x2={572} y2={647} c={C.accent} w={2} o={pi(5, 0.7)} />
        <Tx x={545} y={722} s={24} f="mono" a="end" c={C.accent} o={pi(5, 0.7)}>H/3</Tx>
        <Ln x1={470} y1={344} x2={470} y2={796} c={C.dim} w={2} o={pi(5, 0.2)} />
        <Tx x={455} y={570} s={26} f="mono" a="end" c={C.dim} o={pi(5, 0.2)}>H</Tx>
      </G>
      {/* formulas */}
      <Card x={1240} y={240} w={580} h={620} o={pi(3, 0, 20)}>
        <Tx x={1270} y={290} s={22} f="mono" c={C.dim}>RANKINE</Tx>
        <G o={pi(3, 0.3)}>
          <Tx x={1270} y={380} s={36} f="mono" c={C.accent}>Ka =</Tx>
          <Tx x={1500} y={352} s={34} f="mono" a="middle" c={C.accent}>1 − sin φ</Tx>
          <Ln x1={1385} y1={380} x2={1615} y2={380} c={C.accent} w={3} />
          <Tx x={1500} y={410} s={34} f="mono" a="middle" c={C.accent}>1 + sin φ</Tx>
        </G>
        <Tx x={1270} y={462} s={34} f="mono" c={C.load} o={pi(3, 0.75)}>Kp = 1 / Ka</Tx>
        <Ln x1={1270} y1={505} x2={1790} y2={505} c={C.line} w={2} o={pi(4)} />
        <Tx x={1270} y={545} s={28} f="mono" c={C.ink} o={pi(4, 0.1)}>φ = 30° → sin φ = 0.5</Tx>
        <Tx x={1270} y={595} s={34} f="mono" c={C.accent} o={pi(4, 0.4)}>Ka = 0.5/1.5 = 1/3</Tx>
        <Tx x={1270} y={645} s={34} f="mono" c={C.load} o={pi(4, 0.75)}>Kp = 3</Tx>
        <Ln x1={1270} y1={690} x2={1790} y2={690} c={C.line} w={2} o={pi(5)} />
        <Tx x={1270} y={735} s={28} f="mono" c={C.ink} o={pi(5, 0.2)}>p = Ka·γ·h</Tx>
        <Tx x={1270} y={795} s={36} f="mono" w={600} c={C.accent} o={pi(5, 0.5)}>P = Ka·γ·H²/2</Tx>
        <circle cx={1760} cy={795} r={8 + 3 * pulse} fill={C.accent} opacity={pi(5, 0.6)} />
      </Card>
    </>
  );
};

// ---------- Stability: overturning, sliding, bearing, middle third ----------
export const U2Stability: React.FC = () => {
  const {pi, win, span} = useS();
  const ov = -7 * Math.sin(Math.PI * clamp01((span(1, 0.3, 0.75)))) ;
  const sl = -40 * Math.sin(Math.PI * clamp01(span(2, 0.15, 0.55)));
  const bump = Math.sin(Math.PI * clamp01(span(4, 0.1, 0.8)));
  const eps = 0.1 + 0.13 * bump;
  const pmax = 1 + 6 * eps, pmin = 1 - 6 * eps, K = 48;
  const dia = pi(3, 0.1, 24);
  const x0 = pmin < 0 ? 300 + (460 * pmax) / (pmax - pmin) : 760;
  const xR = 530 - eps * 460;
  const wall = (
    <>
      <path d={rp(440, 330, 60, 430)} />
      <path d={rp(300, 760, 460, 50)} />
    </>
  );
  return (
    <>
      <rect x={150} y={810} width={850} height={60} fill="url(#hatch)" opacity={1 - pi(3, 0, 20)} />
      <rect x={150} y={740} width={150} height={70} fill="url(#hatch)" />
      <Ln x1={150} y1={740} x2={300} y2={740} c={C.soilL} w={3} />
      <path d={poly([[500, 330], [1000, 330], [1000, 810], [760, 810], [760, 760], [500, 760]])} fill={C.soil} opacity={0.45} />
      <path d={poly([[500, 330], [1000, 330], [1000, 810], [760, 810], [760, 760], [500, 760]])} fill="url(#dots)" />
      <g fill={C.conc} stroke={C.concL} strokeWidth={3}>{wall}</g>
      {/* thirds on the base */}
      <G o={pi(4, 0, 16)}>
        <rect x={453} y={760} width={154} height={50} fill={C.accent} opacity={0.35} />
        {[453, 607].map((x) => <Ln key={x} x1={x} y1={752} x2={x} y2={818} c={C.accent} w={3} />)}
      </G>
      {/* ghost movement */}
      <g transform={`translate(${sl} 0) rotate(${ov} 300 810)`} fill="none" stroke={C.accent} strokeWidth={3} strokeDasharray="8 6" opacity={Math.abs(ov) > 0.2 || Math.abs(sl) > 1 ? 1 : 0}>{wall}</g>
      <Ln x1={760} y1={330} x2={760} y2={810} c={C.dim} w={2} dash="6 6" o={pi(0, 0.3)} />
      <Arw x1={920} y1={650} x2={768} y2={650} p={pi(0, 0.4, 20)} c={C.load} w={7} hs={22} />
      <Tx x={940} y={650} s={34} f="head" w={700} c={C.load} o={pi(0, 0.45)}>P</Tx>
      <Arw x1={470} y1={500} x2={470} y2={620} p={pi(0, 0.55, 20)} c={C.accent} w={6} hs={20} />
      <Tx x={410} y={520} s={30} f="head" w={700} a="end" c={C.accent} o={pi(0, 0.6)}>W</Tx>
      <Arw x1={630} y1={480} x2={630} y2={620} p={pi(0, 0.65, 20)} c={C.accent} w={6} hs={20} />
      <Tx x={655} y={490} s={30} f="head" w={700} c={C.accent} o={pi(0, 0.7)}>Ws</Tx>
      <circle cx={300} cy={810} r={10} fill={C.load} opacity={win(1, 2)} />
      <Tx x={290} y={850} s={22} f="mono" a="end" c={C.load} o={win(1, 2)}>toe (pivot)</Tx>
      {/* sliding resistance */}
      <G o={win(2, 3)}>
        {[340, 480, 620].map((x, k) => <Arw key={x} x1={x} y1={826} x2={x + 90} y2={826} p={pi(2, 0.4 + k * 0.06)} c={C.good} w={5} />)}
        <Tx x={530} y={858} s={24} f="mono" a="middle" c={C.good} o={pi(2, 0.5)}>μ · ΣW</Tx>
        <rect x={680} y={810} width={46} height={56} fill={C.conc} stroke={C.concL} strokeWidth={3} opacity={pi(2, 0.7)} />
        <Tx x={750} y={884} s={22} c={C.ink} o={pi(2, 0.75)}>shear key</Tx>
      </G>
      {/* bearing pressure */}
      <G o={dia}>
        <path d={poly([[300, 810], [x0, 810], ...(pmin < 0 ? [] : [[760, 810 + pmin * K] as Pt]), [300, 810 + pmax * K]])} fill={C.accent} fillOpacity={0.3} stroke={C.accent} strokeWidth={3} />
        {pmin < 0 ? <path d={poly([[x0, 810], [760, 810], [760, 810 + pmin * K]])} fill={C.load} fillOpacity={0.35} stroke={C.load} strokeWidth={3} strokeDasharray="6 4" /> : null}
        {[330, 420, 510, 600, 690].map((x) => {
          const pv = pmax + ((pmin - pmax) * (x - 300)) / 460;
          return pv > 0.15 ? <Arw key={x} x1={x} y1={810 + pv * K} x2={x} y2={818} c={C.accent} w={3} hs={10} /> : null;
        })}
        <Tx x={290} y={810 + pmax * K} s={22} f="mono" a="end" c={C.accent}>p max</Tx>
        <Tx x={775} y={810 + Math.max(pmin, 0) * K + 4} s={22} f="mono" c={pmin < 0 ? C.load : C.accent}>{pmin < 0 ? "tension!" : "p min"}</Tx>
      </G>
      <G o={pi(4, 0, 16)}>
        <Arw x1={xR} y1={690} x2={xR} y2={800} c={C.ink} w={6} hs={18} />
        <Tx x={xR + 14} y={700} s={30} f="head" w={700} c={C.ink}>R</Tx>
      </G>
      {/* explanation card */}
      <Card x={1080} y={240} w={740} h={620} o={pi(0, 0.2)}>
        {["1 · Overturning", "2 · Sliding", "3 · Bearing"].map((t, k) => (
          <g key={t}>
            <rect x={1110 + k * 236} y={268} width={222} height={48} rx={24} fill={C.accent} fillOpacity={win(k + 1, k + 2) > 0.5 ? 0.9 : pi(k + 1) > 0.5 ? 0.2 : 0.06} stroke={C.accent} strokeWidth={2} />
            <Tx x={1221 + k * 236} y={293} s={20} f="mono" w={600} a="middle" c={win(k + 1, k + 2) > 0.5 ? C.bg : C.accent}>{t}</Tx>
          </g>
        ))}
        <Says x={1110} y={380} o={win(0, 1)} title="Is the whole wall stable?" lines={["Earth thrust P pushes it.", "Weight W and the soil on", "the heel Ws hold it back."]} />
        <G o={win(1, 2)}>
          <Says x={1110} y={380} o={1} title="Overturning about the toe" lines={["Restoring moment from W, Ws", "must beat P × H/3, with margin."]} />
          <Tx x={1110} y={560} s={22} c={C.dim}>restoring</Tx>
          <rect x={1250} y={545} width={420 * pi(1, 0.5, 24)} height={30} rx={6} fill={C.good} />
          <Tx x={1110} y={610} s={22} c={C.dim}>overturning</Tx>
          <rect x={1250} y={595} width={230 * pi(1, 0.55, 24)} height={30} rx={6} fill={C.load} />
        </G>
        <G o={win(2, 3)}>
          <Says x={1110} y={380} o={1} title="Sliding forward" lines={["Friction under the base resists P.", "A shear key adds passive resistance."]} />
          <Tx x={1110} y={590} s={40} f="mono" w={600} c={C.accent} o={pi(2, 0.45)}>μ·ΣW / P ≥ 1.4</Tx>
        </G>
        <G o={win(3, 4)}>
          <Says x={1110} y={380} o={1} title="Bearing pressure" lines={["Highest at the toe, lowest at the heel."]} />
          <Tx x={1110} y={530} s={36} f="mono" c={C.accent} o={pi(3, 0.3)}>p = (V/B)(1 ± 6e/B)</Tx>
          <Tx x={1110} y={600} s={30} f="mono" c={C.ink} o={pi(3, 0.55)}>p max ≤ SBC ✓</Tx>
          <Tx x={1110} y={650} s={30} f="mono" c={C.ink} o={pi(3, 0.75)}>p min ≥ 0 ✓</Tx>
        </G>
        <G o={pi(4)}>
          <Says x={1110} y={380} o={1} title="Keep R in the middle third" lines={["Then the whole base stays in", "compression: no tension at the heel."]} />
          <Tx x={1110} y={590} s={44} f="mono" w={600} c={C.accent} o={pi(4, 0.4)}>e ≤ B/6</Tx>
          <Tx x={1110} y={660} s={26} f="mono" c={bump > 0.75 ? C.load : C.dim} o={pi(4, 0.2)}>{`e = ${(eps * 1).toFixed(2)} B  ${eps > 1 / 6 ? "✗ outside" : "✓ inside"}`}</Tx>
        </G>
      </Card>
    </>
  );
};

// ---------- Cantilever wall: three cantilevers, exploded ----------
export const U2Cantilever: React.FC = () => {
  const {f, pi, win} = useS();
  const ex = pi(0, 0.35, 30, IO) * (1 - pi(4, 0, 30, IO));
  const dyS = -50 * ex, dxT = -80 * ex, dxH = 80 * ex;
  const sOn = win(1, 4), hOn = win(2, 4), tOn = win(3, 4);
  const drips = [0, 1].map((k) => (f * 3 + k * 70) % 150);
  return (
    <>
      <rect x={150} y={810} width={850} height={60} fill="url(#hatch)" opacity={0.6} />
      <path d={poly([[500, 330], [1000, 330], [1000, 810], [760, 810], [760, 760], [500, 760]])} fill={C.soil} opacity={0.3 * (1 - 0.6 * ex)} />
      <path d={poly([[500, 330], [1000, 330], [1000, 810], [760, 810], [760, 760], [500, 760]])} fill="url(#dots)" opacity={1 - 0.6 * ex} />
      {/* junction stays fixed */}
      <rect x={440} y={760} width={60} height={50} fill="url(#hatchW)" stroke={C.concL} strokeWidth={3} />
      {/* stem */}
      <G y={dyS}>
        <rect x={440} y={330} width={60} height={430} fill={C.conc} stroke={C.concL} strokeWidth={3} />
        <G o={sOn}>
          <path d={poly([[502, 330], [502, 760], [570, 760]])} fill={C.load} fillOpacity={0.3} stroke={C.load} strokeWidth={2} />
          <path d={`M470,760 Q470,520 432,332`} fill="none" stroke={C.accent} strokeWidth={3} strokeDasharray="8 6" />
          <Ln x1={492} y1={345} x2={492} y2={750} p={pi(1, 0.45, 24)} c={C.steel} w={7} />
        </G>
        <G o={pi(5, 0.4)}>
          {Array.from({length: 13}, (_, i) => <circle key={i} cx={492} cy={360 + i * 30} r={5} fill={C.steel} />)}
        </G>
        <G o={pi(5, 0.1)}>
          {[620, 700].map((y, k) => (
            <g key={y}>
              <path d={`M502,${y} L438,${y + 10}`} stroke={C.water} strokeWidth={8} />
              <circle cx={432} cy={y + 14 + drips[k]} r={6} fill={C.water} opacity={1 - drips[k] / 150} />
            </g>
          ))}
        </G>
      </G>
      {/* toe */}
      <G x={dxT}>
        <rect x={300} y={760} width={140} height={50} fill={C.conc} stroke={C.concL} strokeWidth={3} />
        <G o={tOn}>
          {[320, 370, 420].map((x, k) => <Arw key={x} x1={x} y1={900} x2={x} y2={818} p={pi(3, 0.2 + k * 0.06)} c={C.accent} w={5} />)}
          <path d="M440,785 Q370,785 300,760" fill="none" stroke={C.accent} strokeWidth={3} strokeDasharray="8 6" />
          <Ln x1={436} y1={802} x2={304} y2={802} p={pi(3, 0.5, 20)} c={C.steel} w={7} />
        </G>
      </G>
      {/* heel */}
      <G x={dxH}>
        <rect x={500} y={760} width={260} height={50} fill={C.conc} stroke={C.concL} strokeWidth={3} />
        <G o={hOn}>
          {[540, 610, 680, 740].map((x, k) => <Arw key={x} x1={x} y1={630} x2={x} y2={752} p={pi(2, 0.2 + k * 0.05)} c={C.soilL} w={6} hs={20} />)}
          {[560, 680].map((x) => <Arw key={x} x1={x} y1={870} x2={x} y2={818} p={pi(2, 0.35)} c={C.accent} w={3} hs={12} />)}
          <path d="M500,785 Q630,785 760,815" fill="none" stroke={C.accent} strokeWidth={3} strokeDasharray="8 6" />
          <Ln x1={504} y1={768} x2={756} y2={768} p={pi(2, 0.55, 20)} c={C.steel} w={7} />
        </G>
      </G>
      {/* dimensions after reassembly */}
      <G o={win(4, 5)}>
        <Ln x1={250} y1={330} x2={250} y2={810} c={C.ink} w={2} />
        <Tx x={235} y={570} s={30} f="mono" a="end" c={C.ink}>H</Tx>
        <Ln x1={300} y1={895} x2={760} y2={895} c={C.accent} w={2} />
        {[300, 760].map((x) => <Ln key={x} x1={x} y1={883} x2={x} y2={907} c={C.accent} w={2} />)}
        <Tx x={530} y={925} s={24} f="mono" a="middle" c={C.accent}>B ≈ 0.5 – 0.6 H</Tx>
        <Ln x1={300} y1={845} x2={440} y2={845} c={C.good} w={2} />
        <Tx x={370} y={868} s={22} f="mono" a="middle" c={C.good}>toe ≈ B/3</Tx>
      </G>
      <G o={pi(5, 0.15)}>
        <Tx x={420} y={600} s={22} a="end" c={C.water}>weep holes</Tx>
        <Tx x={520} y={300} s={22} c={C.steel} o={pi(5, 0.45)}>distribution steel</Tx>
      </G>
      <Card x={1080} y={240} w={740} h={620} o={pi(0, 0.2)}>
        <Tx x={1110} y={290} s={22} f="mono" c={C.dim}>THREE CANTILEVERS · MAIN STEEL ON THE TENSION FACE</Tx>
        {([["Stem", "back (earth) face", 1], ["Heel", "top face", 2], ["Toe", "bottom face", 3]] as [string, string, number][]).map(([n, t, bi], k) => (
          <g key={n} opacity={pi(bi, 0.2)}>
            <rect x={1110} y={330 + k * 90} width={680} height={70} rx={14} fill={C.steel} fillOpacity={win(bi, bi + 1) > 0.5 ? 0.18 : 0.06} stroke={C.steel} strokeWidth={win(bi, bi + 1) > 0.5 ? 2 : 1} />
            <Tx x={1140} y={365 + k * 90} s={34} f="head" w={700} c={C.ink}>{n}</Tx>
            <Tx x={1300} y={365 + k * 90} s={28} f="mono" c={C.steel}>{"→ " + t}</Tx>
          </g>
        ))}
        <G o={pi(4, 0.3)}>
          <Tx x={1110} y={650} s={22} f="mono" c={C.dim}>FIRST TRIAL</Tx>
          <Tx x={1110} y={700} s={32} f="mono" c={C.accent}>B ≈ 0.5–0.6 H · toe ≈ B/3</Tx>
        </G>
        <G o={pi(5, 0.2)}>
          <Tx x={1110} y={775} s={26} c={C.ink}>+ distribution steel along the length</Tx>
          <Tx x={1110} y={818} s={26} c={C.water}>+ weep holes, so water never builds up</Tx>
        </G>
      </Card>
    </>
  );
};

// ---------- Counterfort wall: isometric view from the soil side ----------
export const U2Counterfort: React.FC = () => {
  const {pi, win} = useS();
  const P = iso(380, 575, 36);
  const thick = pi(0, 0.3, 36, IO) * (1 - pi(1, 0, 30, IO));
  const t = 0.3 + 0.6 * thick;
  const XS = [1.5, 4.5, 7.5, 10.5], TH = 0.35;
  const g = XS.map((_, k) => pi(1, 0.15 + k * 0.08, 24, BACK));
  const hp = win(2, 3), hh = win(3, 4), st = pi(4, 0.1, 24);
  const q = (pts: [number, number, number][]) => poly(pts.map(([x, y, z]) => P(x, y, z)));
  const panels = XS.slice(0, 3).map((x, k) => [x + TH, XS[k + 1]]);
  const dbl = (a: [number, number], b: [number, number], c: string, o: number, key: string) => (
    <g key={key} opacity={o}>
      <Arw x1={(a[0] + b[0]) / 2} y1={(a[1] + b[1]) / 2} x2={a[0]} y2={a[1]} c={c} w={3} hs={12} />
      <Arw x1={(a[0] + b[0]) / 2} y1={(a[1] + b[1]) / 2} x2={b[0]} y2={b[1]} c={c} w={3} hs={12} />
    </g>
  );
  return (
    <>
      {/* base slab */}
      <path d={q([[0, 0.6, -1.2], [12, 0.6, -1.2], [12, 0.6, 4.5], [0, 0.6, 4.5]])} fill="#3e5070" stroke={C.concL} strokeWidth={2} />
      <path d={q([[0, 0, 4.5], [12, 0, 4.5], [12, 0.6, 4.5], [0, 0.6, 4.5]])} fill={C.conc} stroke={C.concL} strokeWidth={2} />
      <path d={q([[12, 0, -1.2], [12, 0, 4.5], [12, 0.6, 4.5], [12, 0.6, -1.2]])} fill="#2c3a50" stroke={C.concL} strokeWidth={2} />
      {/* heel panels */}
      {panels.map(([a, b], k) => (
        <path key={"h" + k} d={q([[a, 0.62, t], [b, 0.62, t], [b, 0.62, 4.5], [a, 0.62, 4.5]])} fill={C.purple} opacity={0.4 * hh} />
      ))}
      {panels.map(([a, b], k) => dbl(P(a + 0.2, 0.62, 3), P(b - 0.2, 0.62, 3), C.purple, hh, "hd" + k))}
      {/* stem */}
      <path d={q([[0, 0.6, t], [12, 0.6, t], [12, 9, t], [0, 9, t]])} fill={C.conc} stroke={C.concL} strokeWidth={2} />
      <path d={q([[0, 9, 0], [12, 9, 0], [12, 9, t], [0, 9, t]])} fill="#55688a" stroke={C.concL} strokeWidth={2} />
      <path d={q([[12, 0.6, 0], [12, 0.6, t], [12, 9, t], [12, 9, 0]])} fill="#2c3a50" stroke={C.concL} strokeWidth={2} />
      {panels.map(([a, b], k) => (
        <path key={"p" + k} d={q([[a, 0.6, t], [b, 0.6, t], [b, 9, t], [a, 9, t]])} fill={C.accent} opacity={0.3 * hp} />
      ))}
      {panels.flatMap(([a, b], k) => [3, 6].map((y) => dbl(P(a + 0.2, y, t), P(b - 0.2, y, t), C.accent, hp, "sd" + k + y)))}
      {/* horizontal stem steel */}
      {[2, 3.5, 5, 6.5, 8].map((y, k) => {
        const A = P(0.2, y, t + 0.02), B = P(11.8, y, t + 0.02);
        return <Ln key={y} x1={A[0]} y1={A[1]} x2={B[0]} y2={B[1]} p={pi(4, 0.1 + k * 0.05, 20)} c={C.steel} w={4} o={st} />;
      })}
      {/* counterforts, nearest last */}
      {XS.map((x, k) => {
        const top = 0.6 + 7.8 * g[k], zE = t + (4.5 - t) * g[k], xb = x + TH;
        const hl = k === 2 ? hh : 0;
        const A = P(x + TH / 2, top - 0.4, t + 0.25), B = P(x + TH / 2, 0.9, zE - 0.4);
        return g[k] <= 0.01 ? null : (
          <g key={x}>
            <path d={q([[x, top, t], [xb, top, t], [xb, 0.6, zE], [x, 0.6, zE]])} fill="#5d7192" stroke={hl > 0.5 ? C.purple : C.concL} strokeWidth={hl > 0.5 ? 4 : 2} />
            <path d={q([[xb, 0.6, t], [xb, top, t], [xb, 0.6, zE]])} fill="#34445d" stroke={hl > 0.5 ? C.purple : C.concL} strokeWidth={hl > 0.5 ? 4 : 2} />
            <Ln x1={A[0]} y1={A[1]} x2={B[0]} y2={B[1]} p={pi(4, 0.45 + k * 0.06, 20)} c={C.steel} w={5} o={st} />
          </g>
        );
      })}
      {/* spacing dimension */}
      <G o={pi(1, 0.6) * (1 - 0.5 * pi(2))}>
        {(() => {
          const A = P(4.5 + TH / 2, 0, 5.3), B = P(7.5 + TH / 2, 0, 5.3);
          return (
            <>
              {dbl(A, B, C.accent, 1, "sp")}
              <Tx x={(A[0] + B[0]) / 2 - 10} y={(A[1] + B[1]) / 2 + 36} s={22} f="mono" a="middle" c={C.accent}>H/3 – H/2</Tx>
            </>
          );
        })()}
      </G>
      <Chip x={250} y={240} a="start" t="H > 6 m" c={C.load} o={pi(0, 0.15)} />
      <Card x={1000} y={240} w={820} h={620} o={pi(0, 0.2)}>
        <Says x={1036} y={310} o={win(0, 1)} title="Tall cantilever = thick stem" lines={["Above ~6 m the stem must grow", "thicker at the base, and costly."]} c={C.load} />
        <Says x={1036} y={310} o={win(1, 2)} title="Add counterforts" lines={["Triangular ribs behind the stem,", "spaced about H/3 to H/2."]} />
        <Says x={1036} y={310} o={win(2, 3)} title="Stem = continuous slab" lines={["It now spans horizontally", "between the counterforts."]} c={C.accent} />
        <Says x={1036} y={310} o={win(3, 4)} title="Heel slab + T-beams" lines={["The heel also spans between ribs.", "Each counterfort acts as a", "tapered T-beam."]} c={C.purple} />
        <Says x={1036} y={310} o={pi(4)} title="Where the main steel goes" lines={["Stem: horizontal bars", "Counterfort: along its sloping back"]} c={C.steel} />
        {/* continuous slab sketch */}
        <G o={win(2, 3)}>
          <Ln x1={1060} y1={620} x2={1760} y2={620} c={C.accent} w={8} />
          {[1060, 1293, 1527, 1760].map((x) => <path key={x} d={poly([[x, 628], [x - 18, 660], [x + 18, 660]])} fill={C.concL} />)}
          {Array.from({length: 13}, (_, i) => <Arw key={i} x1={1080 + i * 55} y1={560} x2={1080 + i * 55} y2={612} c={C.soilL} w={3} hs={10} />)}
          <Tx x={1060} y={700} s={22} f="mono" c={C.dim}>earth pressure on the stem, ribs as supports</Tx>
        </G>
        {/* T-section */}
        <G o={win(3, 4)}>
          <rect x={1200} y={600} width={440} height={44} fill={C.conc} stroke={C.concL} strokeWidth={2} />
          <rect x={1395} y={644} width={50} height={150} fill={C.purple} fillOpacity={0.5} stroke={C.purple} strokeWidth={2} />
          <Tx x={1660} y={622} s={22} c={C.dim}>stem = flange</Tx>
          <Tx x={1465} y={740} s={22} c={C.purple}>counterfort = web</Tx>
        </G>
      </Card>
    </>
  );
};

// ---------- Ground conditions: the same wall, five sites ----------
export const U2Ground: React.FC = () => {
  const {f, pi, win} = useS();
  const w1 = win(1, 2), w2 = win(2, 3), w3 = win(3, 4), w4 = pi(4, 0, 20);
  const wl = pi(3, 0.2, 40, IO) * (1 - pi(4, 0.15, 60, IO));
  const yW = lerp(812, 360, wl);
  const rise = 115 * w2;
  const A = 1290, S = 150;
  const sTop = 45 * w1, sBot = S + 45 * w1 + 36 * w2 - 83 * w3, wBot = 245 * w3;
  const tabs = ["Dry", "Surcharge", "Slope", "Water", "Drained"];
  const act = [win(0, 1), w1, w2, w3, w4];
  const wave = Array.from({length: 28}, (_, i) => (i ? "L" : "M") + (472 + i * 20) + "," + (yW + 4 * Math.sin(i * 0.9 + f / 6)).toFixed(1)).join(" ");
  const drips = [0, 1].map((k) => (f * 3 + k * 60) % 140);
  return (
    <>
      <defs>
        <clipPath id="bf"><path d={poly([[470, 340], [1010, 340 - rise], [1010, 820], [640, 820], [640, 780], [470, 780]])} /></clipPath>
      </defs>
      <rect x={150} y={820} width={860} height={50} fill="url(#hatch)" />
      <rect x={150} y={780} width={150} height={40} fill="url(#hatch)" />
      <Ln x1={150} y1={780} x2={300} y2={780} c={C.soilL} w={3} />
      <path d={poly([[470, 340], [1010, 340 - rise], [1010, 820], [640, 820], [640, 780], [470, 780]])} fill={C.soil} opacity={0.4} />
      <path d={poly([[470, 340], [1010, 340 - rise], [1010, 820], [640, 820], [640, 780], [470, 780]])} fill="url(#dots)" />
      <Ln x1={470} y1={340} x2={1010} y2={340 - rise} c={C.soilL} w={3} />
      <g clipPath="url(#bf)" opacity={wl > 0.01 ? 1 : 0}>
        <rect x={470} y={yW} width={560} height={840 - yW} fill={C.water} opacity={0.4} />
        <path d={wave} stroke={C.water} strokeWidth={3} fill="none" />
      </g>
      <rect x={472} y={350} width={26} height={430} fill="url(#dots)" opacity={w4} stroke={C.good} strokeWidth={w4 > 0.5 ? 1.5 : 0} />
      <rect x={420} y={340} width={50} height={440} fill={C.conc} stroke={C.concL} strokeWidth={3} />
      <rect x={300} y={780} width={340} height={40} fill={C.conc} stroke={C.concL} strokeWidth={3} />
      {/* surcharge */}
      <G o={w1} y={(1 - pi(1, 0.1, 24, BACK)) * -60}>
        <rect x={700} y={250} width={190} height={80} rx={6} fill={C.concL} opacity={0.85} />
        <path d={poly([[690, 252], [795, 200], [900, 252]])} fill={C.concL} />
        {[530, 600, 950].map((x) => <Arw key={x} x1={x} y1={270} x2={x} y2={334} c={C.load} w={4} hs={12} />)}
        <Tx x={560} y={240} s={30} f="head" w={700} c={C.load}>q</Tx>
      </G>
      <G o={w2}>
        <Tx x={600} y={300 - 30} s={26} f="mono" c={C.accent}>β</Tx>
      </G>
      {/* weep holes */}
      <G o={w4}>
        {[600, 700].map((y, k) => (
          <g key={y}>
            <path d={`M472,${y} L418,${y + 10}`} stroke={C.water} strokeWidth={8} />
            <circle cx={412} cy={y + 16 + drips[k]} r={6} fill={C.water} opacity={1 - drips[k] / 140} />
          </g>
        ))}
        <Tx x={404} y={560} s={22} a="end" c={C.water}>weep holes</Tx>
        <Tx x={520} y={316} s={22} c={C.good}>filter layer</Tx>
      </G>
      {/* pressure diagram */}
      <Card x={1110} y={225} w={710} h={640} o={pi(0, 0.2)}>
        {tabs.map((t, k) => (
          <g key={t}>
            <rect x={1132 + k * 136} y={248} width={126} height={44} rx={22} fill={C.accent} fillOpacity={act[k] > 0.5 ? 0.9 : 0.06} stroke={C.accent} strokeWidth={1.5} />
            <Tx x={1195 + k * 136} y={271} s={20} w={600} a="middle" c={act[k] > 0.5 ? C.bg : C.accent}>{t}</Tx>
          </g>
        ))}
        <Ln x1={A} y1={340} x2={A} y2={790} c={C.ink} w={3} />
        <Tx x={A - 14} y={345} s={20} f="mono" a="end" c={C.dim}>top</Tx>
        <Tx x={A - 14} y={780} s={20} f="mono" a="end" c={C.dim}>base</Tx>
        <path d={poly([[A, 340], [A + sTop, 340], [A + sBot, 780], [A, 780]])} fill={C.soilL} fillOpacity={0.55} stroke={C.soilL} strokeWidth={3} />
        <path d={poly([[A + sTop, 340], [A + sTop, 340], [A + sBot + wBot, 780], [A + sBot, 780]])} fill={C.water} fillOpacity={0.55} stroke={C.water} strokeWidth={wBot > 2 ? 3 : 0} opacity={wBot > 2 ? 1 : 0} />
        <path d={poly([[A, 340], [A + S, 780], [A, 780]])} fill="none" stroke={C.ink} strokeWidth={2} strokeDasharray="7 6" opacity={0.7} />
        <Tx x={A + 24} y={322} s={22} f="mono" c={C.load} o={w1}>Ka·q</Tx>
        <Tx x={A + sBot + 20} y={760} s={22} f="mono" c={C.soilL} o={w1 + w2}>{w2 > 0.5 ? "≈ 1.24 × dry" : "+ Ka·q·H"}</Tx>
        <Tx x={A + 30} y={820} s={22} f="mono" c={C.soilL} o={w3}>soil (γ′)</Tx>
        <Tx x={A + 200} y={820} s={22} f="mono" c={C.water} o={w3}>water (γw)</Tx>
        <Chip x={1640} y={460} t="≈ 2× thrust" c={C.water} o={w3} />
        <Chip x={1640} y={460} t="back to dry ✓" c={C.good} o={w4} />
        <Tx x={A + S + 20} y={600} s={20} f="mono" c={C.dim} o={win(0, 1)}>dry, level backfill</Tx>
        <Tx x={1640} y={560} s={22} a="middle" c={C.dim} o={w2}>slope angle β ↑ → Ka ↑</Tx>
      </Card>
    </>
  );
};

// ---------- Recap ----------
export const U2Recap: React.FC = () => {
  const {pi} = useS();
  const dim = 1 - 0.55 * pi(5);
  return (
    <>
      <Flip x={160} y={240} w={780} h={300} p={pi(1, 0, 22)} o={dim}>
        <Tx x={550} y={320} s={36} f="mono" a="middle" c={C.ink}>Ka = (1 − sin φ)/(1 + sin φ)</Tx>
        <Tx x={550} y={420} s={50} f="head" w={700} a="middle" c={C.accent}>φ = 30° → Ka = 1/3</Tx>
      </Flip>
      <Flip x={980} y={240} w={780} h={300} p={pi(2, 0, 22)} o={dim}>
        <Tx x={1280} y={330} s={44} f="mono" w={600} a="middle" c={C.accent}>P = Ka·γ·H²/2</Tx>
        <Tx x={1280} y={410} s={30} a="middle" c={C.dim}>acts at H/3 above the base</Tx>
        <path d={poly([[1620, 290], [1620, 480], [1700, 480]])} fill={C.load} fillOpacity={0.35} stroke={C.load} strokeWidth={2} />
        <Arw x1={1720} y1={417} x2={1624} y2={417} c={C.accent} w={4} hs={12} />
      </Flip>
      <Flip x={160} y={570} w={780} h={300} p={pi(3, 0, 22)} o={dim}>
        <Tx x={550} y={660} s={52} f="head" w={700} a="middle" c={C.good}>Sliding FOS ≥ 1.4</Tx>
        <Tx x={550} y={750} s={30} a="middle" c={C.dim}>resultant in the middle third: e ≤ B/6</Tx>
      </Flip>
      <Flip x={980} y={570} w={780} h={300} p={pi(4, 0, 22)} o={dim}>
        <Tx x={1030} y={640} s={24} f="mono" c={C.dim}>MAIN STEEL</Tx>
        <Tx x={1030} y={700} s={32} c={C.ink}>Stem → back face</Tx>
        <Tx x={1030} y={750} s={32} c={C.ink}>Heel → top</Tx>
        <Tx x={1030} y={800} s={32} c={C.ink}>Toe → bottom</Tx>
        <rect x={1550} y={630} width={30} height={170} fill={C.conc} stroke={C.concL} strokeWidth={2} />
        <rect x={1480} y={800} width={220} height={26} fill={C.conc} stroke={C.concL} strokeWidth={2} />
        <Ln x1={1576} y1={636} x2={1576} y2={796} c={C.steel} w={5} />
        <Ln x1={1582} y1={804} x2={1696} y2={804} c={C.steel} w={5} />
        <Ln x1={1484} y1={822} x2={1548} y2={822} c={C.steel} w={5} />
      </Flip>
      <Pop x={960} y={555} p={pi(5, 0.1, 22)}>
        <rect x={-380} y={-48} width={760} height={96} rx={48} fill={C.accent} />
        <Tx x={-30} y={2} s={38} f="head" w={700} a="middle" c={C.bg}>Next → Unit 3: Water tanks</Tx>
        <rect x={290} y={-26} width={56} height={34} rx={6} fill={C.bg} />
        <rect x={300} y={8} width={8} height={22} fill={C.bg} />
        <rect x={328} y={8} width={8} height={22} fill={C.bg} />
      </Pop>
    </>
  );
};

