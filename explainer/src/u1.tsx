import React from "react";
import {Easing, interpolate} from "remotion";
import {Arw, BACK, C, Card, Chip, G, IO, Ln, Path, Pop, Tx, clamp01, iso, lerp, poly, useS} from "./kit";

const rp = (x: number, y: number, w: number, h: number) => `M${x},${y} h${w} v${h} h${-w} Z`;
const LIN = Easing.linear;

// ---------- Intro: a G+3 frame draws itself while the unit title comes in ----------
export const U1Intro: React.FC = () => {
  const {f, p, pi, span} = useS();
  const xs = [1160, 1340, 1520, 1700], ys = [800, 680, 560, 440, 320];
  const bp = p(10, 150, IO);
  const ideas = ["1 · Loads", "2 · Earthquakes", "3 · Load flow", "4 · Combinations", "5 · Layout", "6 · G+3 design"];
  const scan = span(1, 0, 1);
  return (
    <>
      <Tx x={140} y={320} s={30} f="mono" c={C.blue} o={pi(0)}>DRCS · UNIT 1</Tx>
      <Tx x={140} y={410} s={92} f="head" w={700} o={pi(0, 0.05, 24)}>Structural Layout</Tx>
      <Tx x={140} y={510} s={92} f="head" w={700} o={pi(0, 0.12, 24)}>and Design</Tx>
      <Chip x={140} y={610} a="start" t="14 hours · 20% of marks" c={C.accent} o={pi(0, 0.3)} />
      {ideas.map((t, k) => (
        <Pop key={t} x={140 + (k % 3) * 300} y={730 + Math.floor(k / 3) * 78} p={pi(2, 0.12 + k * 0.11)}>
          <Chip x={0} y={0} a="start" t={t} s={24} c={C.blue} />
        </Pop>
      ))}
      <rect x={1080} y={800} width={700} height={34} fill="url(#hatch)" opacity={bp} />
      <Ln x1={1080} y1={800} x2={1780} y2={800} p={bp} c={C.dim} w={3} />
      {ys.slice(1).map((y, k) => (
        <rect key={y} x={xs[0]} y={y} width={xs[3] - xs[0]} height={ys[k] - y} fill={C.blue} opacity={0.07 * clamp01(bp * 5.5 - k - 0.5)} />
      ))}
      {xs.map((x, i) => (
        <Ln key={x} x1={x} y1={800} x2={x} y2={320} p={clamp01(bp * 1.4 - i * 0.12)} c={C.concL} w={8} />
      ))}
      {ys.slice(1).map((y, k) => (
        <Ln key={y} x1={xs[0] - 10} y1={y} x2={xs[3] + 10} y2={y} p={clamp01(bp * 5.5 - k - 0.6)} c={C.ink} w={12} />
      ))}
      {["G", "1", "2", "3"].map((t, k) => (
        <Tx key={t} x={1110} y={(ys[k] + ys[k + 1]) / 2} s={30} f="head" w={700} a="middle" c={C.dim} o={clamp01(bp * 5.5 - k - 0.8)}>{t}</Tx>
      ))}
      <Chip x={1430} y={262} t="G+3 RC frame" c={C.blue} o={pi(1)} />
      <g opacity={pi(1) * (1 - pi(2))}>
        <rect x={1140} y={lerp(310, 790, scan) - 3} width={580} height={6} fill={C.accent} opacity={0.8} />
        <rect x={1140} y={lerp(310, 790, scan) - 40} width={580} height={40} fill={C.accent} opacity={0.08} />
      </g>
      <circle cx={1700} cy={320} r={10 + 4 * Math.sin(f / 6)} fill={C.accent} opacity={bp > 0.98 ? 0.8 : 0} />
    </>
  );
};

// ---------- Loads: what one square metre of floor carries ----------
export const U1Loads: React.FC = () => {
  const {pi, win} = useS();
  const slabO = 1 - pi(5, 0, 20);
  const labels: [number, number, string, string][] = [
    [1, 3, "DEAD LOAD · IS 875 PART 1", C.concL],
    [3, 4, "FLOOR FINISH", C.tan],
    [4, 5, "IMPOSED LOAD · IS 875 PART 2", C.load],
    [5, 99, "WIND LOAD · IS 875 PART 3", C.wind],
  ];
  // 1 m cube squashed to a 125 mm slab strip
  const sq = pi(2, 0.45, 30, IO);
  const h = lerp(1, 0.125, sq);
  const P = iso(330, 420, 120);
  const cube = {
    top: poly([P(0, h, 0), P(1, h, 0), P(1, h, 1), P(0, h, 1)]),
    front: poly([P(0, 0, 1), P(1, 0, 1), P(1, h, 1), P(0, h, 1)]),
    side: poly([P(1, 0, 0), P(1, 0, 1), P(1, h, 1), P(1, h, 0)]),
  };
  const seg = (v0: number, v1: number, pp: number) => ({y: 820 - (v0 + (v1 - v0) * pp) * 64, h: (v1 - v0) * 64 * pp});
  const bars: [number, number, number, string, string][] = [
    [0, 3.125, pi(2, 0.6, 26), C.concL, "3.125  self weight"],
    [3.125, 4.125, pi(3, 0.25, 22), C.tan, "1.0  floor finish"],
    [4.125, 6.125, pi(4, 0.55, 26), C.load, "2.0  imposed"],
  ];
  const windP = pi(5, 0, 24);
  return (
    <>
      {labels.map(([a, z, t, c]) => (
        <Chip key={t} x={590} y={292} t={t} c={c} o={win(a, z === 99 ? undefined : z)} />
      ))}
      <G o={slabO}>
        <Tx x={590} y={420} s={150} f="head" w={700} a="middle" c={C.accent} o={pi(0, 0.15) * (1 - pi(1))}>?</Tx>
        <path d={rp(180, 560, 820, 50)} fill="url(#concP)" opacity={pi(1, 0.1)} />
        <path d={rp(180, 560, 820, 50)} fill={C.conc} opacity={0.75 * pi(1, 0.1)} />
        <Path d={rp(180, 560, 820, 50)} p={pi(0, 0, 36)} c={C.concL} w={3} />
        <Path d={rp(220, 610, 40, 210)} p={pi(0, 0.1, 36)} c={C.concL} w={3} />
        <Path d={rp(920, 610, 40, 210)} p={pi(0, 0.1, 36)} c={C.concL} w={3} />
        <Tx x={1010} y={585} s={20} f="mono" c={C.dim} o={pi(1, 0.3)}>125 mm</Tx>
        <G o={pi(2) * (1 - pi(3))}>
          <path d={cube.side} fill="#2c3a50" stroke={C.concL} strokeWidth={2} />
          <path d={cube.front} fill={C.conc} stroke={C.concL} strokeWidth={2} />
          <path d={cube.top} fill="#55688a" stroke={C.concL} strokeWidth={2} />
          <Tx x={470} y={330} s={28} f="mono" c={C.ink} o={1 - sq}>1 m³ of RCC = 25 kN</Tx>
          <Tx x={470} y={420} s={28} f="mono" c={C.accent} o={sq}>× 0.125 m = 3.125 kN/m²</Tx>
        </G>
        <rect x={180} y={lerp(430, 548, pi(3, 0.1, 22, BACK))} width={820} height={12} fill={C.tan} opacity={pi(3, 0.1)} rx={3} />
        {[330, 470, 800].map((x, k) => {
          const d = lerp(-260, 0, pi(4, 0.18 + k * 0.08, 22, BACK));
          return (
            <G key={x} y={d} o={pi(4, 0.18 + k * 0.08, 8)}>
              <circle cx={x} cy={470} r={13} fill={C.load} />
              <rect x={x - 14} y={488} width={28} height={58} rx={10} fill={C.load} />
            </G>
          );
        })}
        <G y={lerp(-260, 0, pi(4, 0.42, 22, BACK))} o={pi(4, 0.42, 8)}>
          <rect x={570} y={510} width={140} height={36} rx={8} fill={C.load} opacity={0.85} />
          <rect x={560} y={494} width={22} height={52} rx={6} fill={C.load} />
          <rect x={698} y={494} width={22} height={52} rx={6} fill={C.load} />
        </G>
        <G y={lerp(-260, 0, pi(4, 0.5, 22, BACK))} o={pi(4, 0.5, 8)}>
          <rect x={890} y={500} width={46} height={46} rx={4} fill="none" stroke={C.load} strokeWidth={4} />
          <rect x={906} y={466} width={34} height={34} rx={4} fill="none" stroke={C.load} strokeWidth={4} />
        </G>
      </G>
      {/* wind on the whole building */}
      <G o={windP} x={(1 - windP) * -80}>
        <rect x={500} y={340} width={260} height={480} fill={C.conc} opacity={0.5} stroke={C.concL} strokeWidth={3} />
        {[460, 580, 700].map((y) => (
          <Ln key={y} x1={500} y1={y} x2={760} y2={y} c={C.concL} w={3} />
        ))}
        <rect x={420} y={820} width={480} height={26} fill="url(#hatch)" />
        <Ln x1={420} y1={820} x2={900} y2={820} c={C.dim} />
        {[360, 430, 500, 570, 640, 710, 780].map((y, k) => {
          const L = 80 + 200 * Math.sqrt((820 - y) / 480);
          return <Arw key={y} x1={490 - L} y1={y} x2={490} y2={y} p={pi(5, 0.08 + k * 0.05, 20)} c={C.wind} w={5} />;
        })}
        <Path d={[360, 430, 500, 570, 640, 710, 780].map((y, k) => (k ? "L" : "M") + (490 - 80 - 200 * Math.sqrt((820 - y) / 480)) + "," + y).join(" ")} p={pi(5, 0.45, 30)} c={C.wind} w={2} dash="6 6" />
        <Tx x={170} y={885} s={26} c={C.wind} o={pi(5, 0.5)}>Higher floors → stronger wind</Tx>
      </G>
      {/* load per m² bar */}
      <G o={pi(2, 0.5) * (1 - 0.45 * pi(5))}>
        <Tx x={1470} y={318} s={22} f="mono" a="middle" c={C.dim}>LOAD ON 1 m² OF FLOOR</Tx>
        <Ln x1={1340} y1={820} x2={1800} y2={820} c={C.dim} w={2} />
        {bars.map(([v0, v1, pp, c, t]) => {
          const s = seg(v0, v1, pp);
          return (
            <g key={t}>
              <rect x={1380} y={s.y} width={170} height={s.h} fill={c} opacity={0.9} />
              <Tx x={1575} y={820 - (v0 + v1) * 32} s={24} f="mono" c={c} o={pp}>{t}</Tx>
            </g>
          );
        })}
      </G>
      <Tx x={1465} y={382} s={44} f="head" w={700} a="middle" c={C.accent} o={pi(4, 0.85) * (1 - 0.45 * pi(5))}>6.125 kN/m²</Tx>
    </>
  );
};

// ---------- Seismic: ground moves, floors lag, zone factors ----------
const ug = (t: number, A: number) => A * Math.sin((2 * Math.PI * t) / 26);
export const U1Seismic: React.FC = () => {
  const {f, b, pi, win} = useS();
  const amp = (t: number) => 22 * interpolate(t, [b[0], b[0] + 15], [0, 1], {extrapolateLeft: "clamp", extrapolateRight: "clamp"}) * (1 - 0.65 * interpolate(t, [b[2], b[2] + 40], [0, 1], {extrapolateLeft: "clamp", extrapolateRight: "clamp"}));
  const g0 = ug(f, amp(f));
  const fl = [1, 2, 3].map((k) => amp(f) * (1 + 0.45 * k) * Math.sin((2 * Math.PI * (f - 6 * k)) / 26));
  const xsC = [430, 730], ysF = [800, 650, 500, 350];
  const disp = [g0, ...fl];
  const trace = Array.from({length: 150}, (_, i) => {
    const t = f - 149 + i;
    return (i ? "L" : "M") + (220 + i * 4.8).toFixed(1) + "," + (250 + ug(t, amp(t)) * 1.3).toFixed(1);
  }).join(" ");
  const zones: [string, number, number][] = [["II", 0.1, 0.42], ["III", 0.16, 0.58], ["IV", 0.24, 0.74], ["V", 0.36, 0.88]];
  const zc = [C.accent, "#ffb36b", "#ff8a6b", C.load];
  return (
    <>
      <rect x={210} y={205} width={740} height={90} rx={10} fill={C.panel} stroke={C.line} strokeWidth={2} opacity={pi(0)} />
      <Tx x={228} y={222} s={16} f="mono" c={C.dim} o={pi(0)}>GROUND MOTION</Tx>
      <path d={trace} stroke={C.load} strokeWidth={2.5} fill="none" opacity={pi(0)} />
      <G x={g0}>
        <rect x={220} y={800} width={720} height={60} fill="url(#hatch)" opacity={pi(0)} />
        <Ln x1={220} y1={800} x2={940} y2={800} c={C.dim} o={pi(0)} />
        <rect x={400} y={790} width={360} height={14} fill={C.concL} opacity={0.5 * pi(0)} />
      </G>
      {xsC.map((x) =>
        [0, 1, 2].map((k) => {
          const x0 = x + disp[k], x1 = x + disp[k + 1], y0 = ysF[k], y1 = ysF[k + 1];
          return <path key={x + "-" + k} d={`M${x0},${y0} C${x0},${y0 - 60} ${x1},${y1 + 60} ${x1},${y1}`} stroke={C.concL} strokeWidth={10} fill="none" opacity={pi(0)} />;
        }),
      )}
      {[1, 2, 3].map((k) => (
        <G key={k} x={disp[k]} o={pi(0)}>
          <rect x={400} y={ysF[k] - 14} width={360} height={28} rx={4} fill={C.conc} stroke={C.concL} strokeWidth={2} />
          <Tx x={580} y={ysF[k]} s={20} f="mono" a="middle" c={C.ink}>m</Tx>
          <Arw x1={770} y1={ysF[k]} x2={770 + [0, 70, 130, 210][k]} y2={ysF[k]} p={pi(1, 0.2 + k * 0.1, 20)} c={C.load} w={6} hs={20} />
        </G>
      ))}
      <Chip x={790} y={425} t="F = m · a" c={C.load} o={pi(1, 0.5)} a="start" />
      {/* zone factors */}
      <Card x={1120} y={225} w={680} h={620} o={win(2, 3)}>
        <Tx x={1150} y={275} s={36} f="head" w={700}>Zone factor Z</Tx>
        <Tx x={1150} y={318} s={20} f="mono" c={C.dim}>IS 1893 (PART 1) : 2016</Tx>
        <Ln x1={1160} y1={780} x2={1770} y2={780} c={C.dim} w={2} />
        {zones.map(([z, v, fr], k) => {
          const pp = pi(2, fr, 24);
          const x = 1230 + k * 150, hh = v * 1150 * pp;
          return (
            <g key={z}>
              <rect x={x - 48} y={780 - hh} width={96} height={hh} rx={6} fill={zc[k]} opacity={0.9} />
              <Tx x={x} y={810} s={28} f="head" w={700} a="middle" c={C.ink} o={pi(2, 0.3)}>{z}</Tx>
              <Tx x={x} y={780 - hh - 26} s={28} f="mono" a="middle" c={zc[k]} o={pp}>{v.toFixed(2)}</Tx>
            </g>
          );
        })}
      </Card>
      {/* seismic weight */}
      <Card x={1120} y={225} w={680} h={620} o={win(3, 4)}>
        <Tx x={1150} y={275} s={36} f="head" w={700}>Seismic weight W</Tx>
        <Tx x={1160} y={390} s={26} c={C.dim}>Dead load</Tx>
        <rect x={1160} y={415} width={560 * pi(3, 0.25, 24)} height={56} rx={8} fill={C.concL} />
        <Tx x={1705} y={443} s={26} f="mono" a="end" c={C.bg} o={pi(3, 0.35)}>100%</Tx>
        <Tx x={1160} y={530} s={26} c={C.dim}>Imposed load</Tx>
        <rect x={1160} y={555} width={560} height={56} rx={8} fill="none" stroke={C.load} strokeWidth={2} strokeDasharray="8 6" opacity={pi(3, 0.4)} />
        <rect x={1160} y={555} width={140 * pi(3, 0.55, 24)} height={56} rx={8} fill={C.load} />
        <Tx x={1320} y={583} s={26} f="mono" c={C.load} o={pi(3, 0.6)}>25%</Tx>
        <Tx x={1160} y={660} s={20} c={C.dim} o={pi(3, 0.75)}>when imposed load ≤ 3 kN/m² (50% above that)</Tx>
        <Tx x={1160} y={750} s={34} f="mono" c={C.accent} o={pi(3, 0.85)}>W = DL + 0.25 IL</Tx>
      </Card>
      <Card x={1120} y={225} w={680} h={620} o={pi(4)}>
        <Tx x={1150} y={300} s={24} f="mono" c={C.dim}>REMEMBER</Tx>
        <Tx x={1150} y={380} s={52} f="head" w={700}>Lateral force</Tx>
        <Tx x={1150} y={460} s={40} f="head" w={500} c={C.accent}>∝ mass × ground</Tx>
        <Tx x={1150} y={515} s={40} f="head" w={500} c={C.accent}>acceleration</Tx>
        <Chip x={1150} y={640} a="start" t="Worked out in Unit 5" c={C.blue} o={pi(4, 0.55)} />
      </Card>
    </>
  );
};

// ---------- Load flow: plan view tributary areas + the path down to the soil ----------
export const U1Flow: React.FC = () => {
  const {pi, span} = useS();
  const x0 = 180, x1 = 740, y0 = 300, y1 = 680, ym = 490, xa = 370, xb = 550;
  const drop = pi(0, 0.35, 24, Easing.in(Easing.quad));
  const path: [number, number][] = [[1360, 290], [1360, 320], [1113, 320], [1113, 740], [1100, 770], [1100, 830]];
  const segL = path.slice(1).map((pt, i) => Math.hypot(pt[0] - path[i][0], pt[1] - path[i][1]));
  const total = segL.reduce((a, c) => a + c, 0);
  const t = span(3, 0.05, 0.8);
  let rem = t * total, dot = path[0];
  for (let i = 0; i < segL.length; i++) {
    if (rem <= segL[i]) {
      const r = rem / segL[i];
      dot = [lerp(path[i][0], path[i + 1][0], r), lerp(path[i][1], path[i + 1][1], r)];
      break;
    }
    rem -= segL[i];
    dot = path[i + 1];
  }
  const chain = ["Slab", "Beam", "Column", "Footing"];
  const brk = pi(4, 0.55, 14) * (1 - pi(4, 1.05, 14));
  const zm = pi(3, 0, 30, IO);
  return (
    <>
      <defs>
        <clipPath id="slabclip"><rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} /></clipPath>
      </defs>
      <g transform={`translate(${lerp(960, 460, zm)} ${lerp(560, 540, zm)}) scale(${lerp(1.3, 1, zm)}) translate(-460 -540)`} opacity={1 - 0.5 * pi(3)}>
        <rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} fill={C.conc} opacity={0.55 * pi(0)} />
        <g clipPath="url(#slabclip)">
          {[0, 1, 2].map((k) => {
            const q = clamp01(pi(1, 0, 70, LIN) * 1.3 - k * 0.2);
            return <circle key={k} cx={460} cy={ym} r={q * 340} fill="none" stroke={C.accent} strokeWidth={4} opacity={(1 - q) * (q > 0 ? 1 : 0)} />;
          })}
          <path d={poly([[x0, y0], [x1, y0], [xb, ym], [xa, ym]])} fill={C.blue} opacity={0.35 * pi(2, 0.35)} />
          <path d={poly([[x0, y1], [x1, y1], [xb, ym], [xa, ym]])} fill={C.blue} opacity={0.35 * pi(2, 0.35)} />
          <path d={poly([[x0, y0], [xa, ym], [x0, y1]])} fill={C.purple} opacity={0.4 * pi(2, 0.5)} />
          <path d={poly([[x1, y0], [xb, ym], [x1, y1]])} fill={C.purple} opacity={0.4 * pi(2, 0.5)} />
        </g>
        {[[x0, y0, xa, ym], [x0, y1, xa, ym], [x1, y0, xb, ym], [x1, y1, xb, ym], [xa, ym, xb, ym]].map(([a, b2, c, d], k) => (
          <Ln key={k} x1={a} y1={b2} x2={c} y2={d} p={pi(2, k * 0.04, 26)} c={C.ink} w={2} dash="8 6" />
        ))}
        {[[x0, y0, x1, y0], [x1, y0, x1, y1], [x1, y1, x0, y1], [x0, y1, x0, y0]].map(([a, b2, c, d], k) => (
          <g key={k}>
            <Ln x1={a} y1={b2} x2={c} y2={d} p={pi(0, k * 0.06, 26)} c={C.concL} w={14} />
            <Ln x1={a} y1={b2} x2={c} y2={d} c={C.accent} w={14} o={0.85 * pi(1, 0.35) * (1 - pi(2))} />
          </g>
        ))}
        {[[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => (
          <rect key={x + "," + y} x={x - 17} y={y - 17} width={34} height={34} fill={C.ink} opacity={pi(0, 0.2)} />
        ))}
        <circle cx={460} cy={lerp(120, ym, drop)} r={18} fill={C.accent} opacity={pi(0, 0.3, 6) * (1 - pi(1, 0, 8))} />
        <Tx x={460} y={268} s={22} a="middle" c={C.blue} o={pi(2, 0.6)}>long beam ← trapezoid</Tx>
        <g transform={`rotate(-90 140 ${ym})`}>
          <Tx x={140} y={ym} s={22} a="middle" c={C.purple} o={pi(2, 0.7)}>short beam ← triangle</Tx>
        </g>
        <G o={pi(2, 0.75) * (1 - pi(4))}>
          <path d={poly([[180, 795], [289, 752], [391, 752], [500, 795]])} fill={C.blue} opacity={0.6} />
          <Ln x1={180} y1={798} x2={500} y2={798} c={C.concL} w={8} />
          <path d={poly([[580, 795], [660, 752], [740, 795]])} fill={C.purple} opacity={0.65} />
          <Ln x1={580} y1={798} x2={740} y2={798} c={C.concL} w={8} />
          <Tx x={340} y={830} s={20} f="mono" a="middle" c={C.dim}>LONG BEAM</Tx>
          <Tx x={660} y={830} s={20} f="mono" a="middle" c={C.dim}>SHORT BEAM</Tx>
        </G>
      </g>
      {/* elevation: the journey down */}
      <G o={pi(3, 0, 20)}>
        {[1100, 1620].map((x) => (
          <rect key={x} x={x} y={320} width={26} height={420} fill={C.conc} stroke={C.concL} strokeWidth={2} />
        ))}
        {[320, 470, 620].map((y) => (
          <g key={y}>
            <rect x={1090} y={y - 22} width={556} height={12} fill={C.concL} opacity={0.6} />
            <rect x={1100} y={y - 10} width={546} height={24} fill={C.conc} stroke={C.concL} strokeWidth={2} />
          </g>
        ))}
        <rect x={1000} y={740} width={720} height={80} fill="url(#hatch)" />
        <Ln x1={1000} y1={740} x2={1720} y2={740} c={C.dim} w={2} />
        {[1113, 1633].map((x) => (
          <rect key={x} x={x - 45} y={740} width={90} height={34} fill={C.concL} opacity={0.8} />
        ))}
        {[0, 1, 2].map((k) => (
          <ellipse key={k} cx={1113} cy={774} rx={40 + k * 34} ry={20 + k * 20} fill="none" stroke={C.accent} strokeWidth={2} opacity={0.7 * pi(3, 0.82 + k * 0.05)} />
        ))}
        <Path d={path.map((pt, i) => (i ? "L" : "M") + pt[0] + "," + pt[1]).join(" ")} p={t} c={C.accent} w={6} />
        <circle cx={dot[0]} cy={dot[1]} r={14} fill={C.accent} opacity={t > 0 && t < 1 ? 1 : 0} />
        <circle cx={dot[0]} cy={dot[1]} r={34} fill="url(#glow)" opacity={t > 0 && t < 1 ? 0.8 : 0} />
        <Tx x={1380} y={268} s={24} c={C.ink} o={clamp01(t * 20)}>Slab</Tx>
        <Tx x={1250} y={352} s={24} c={C.ink} o={clamp01((t - 0.12) * 20)}>Beam</Tx>
        <Tx x={1145} y={540} s={24} c={C.ink} o={clamp01((t - 0.35) * 20)}>Column</Tx>
        <Tx x={1170} y={762} s={24} c={C.ink} o={clamp01((t - 0.82) * 20)}>Footing</Tx>
        <Tx x={1300} y={800} s={24} c={C.soilL} o={clamp01((t - 0.95) * 20)}>Soil</Tx>
      </G>
      {/* the chain */}
      <G o={pi(4, 0, 16)}>
        {chain.map((t2, k) => {
          const x = 300 + k * 360, isB = k === 1;
          const dy = isB ? brk * 26 : 0;
          const col = isB && brk > 0.5 ? C.load : C.blue;
          return (
            <G key={t2} y={dy} o={(isB ? 1 - 0.6 * brk : 1) * pi(4, k * 0.07)}>
              <rect x={x - 110} y={858} width={220} height={56} rx={28} fill={col} fillOpacity={0.16} stroke={col} strokeWidth={2} />
              <Tx x={x} y={887} s={28} f="head" w={700} a="middle" c={col}>{t2}</Tx>
            </G>
          );
        })}
        {[0, 1, 2].map((k) => (
          <Arw key={k} x1={300 + k * 360 + 118} y1={886} x2={300 + k * 360 + 242} y2={886} c={k < 2 && brk > 0.5 ? C.load : C.dim} w={3} hs={14} p={pi(4, 0.05 + k * 0.07)} />
        ))}
      </G>
    </>
  );
};

// ---------- Load combinations: bars built from factored loads ----------
export const U1Combos: React.FC = () => {
  const {pi} = useS();
  const S = 22, X0 = 1080;
  const rows: {y: number; eq: string; segs: [number, string][]; tot: number; pp: number}[] = [
    {y: 320, eq: "1.5 (DL + LL)", segs: [[15, C.concL], [9, C.load]], tot: 24, pp: pi(2, 0.1, 30)},
    {y: 430, eq: "1.2 (DL + LL + EL)", segs: [[12, C.concL], [7.2, C.load], [9.6, C.purple]], tot: 28.8, pp: pi(3, 0.25, 30)},
    {y: 540, eq: "1.5 (DL + EL)", segs: [[15, C.concL], [12, C.purple]], tot: 27, pp: pi(4, 0.05, 30)},
    {y: 650, eq: "0.9 DL + 1.5 EL", segs: [[9, C.concL], [12, C.purple]], tot: 21, pp: pi(4, 0.45, 30)},
  ];
  const gov = pi(5, 0.05, 20);
  const minus = pi(4, 0.7, 30);
  const blocks: [string, number, string][] = [["DL", 10, C.concL], ["LL", 6, C.load], ["EL", 8, C.purple]];
  return (
    <>
      <Tx x={160} y={300} s={22} f="mono" c={C.dim} o={pi(0)}>EXAMPLE LOADS (kN)</Tx>
      {blocks.map(([n, v, c], k) => {
        const pp = pi(0, 0.25 + k * 0.15, 24, BACK);
        return (
          <g key={n}>
            <rect x={160 + k * 95} y={640 - v * 18 * pp} width={70} height={v * 18 * pp} rx={6} fill={c} />
            <Tx x={195 + k * 95} y={670} s={26} f="head" w={700} a="middle" c={c} o={pp}>{n}</Tx>
            <Tx x={195 + k * 95} y={640 - v * 18 - 22} s={22} f="mono" a="middle" c={C.ink} o={pp}>{v}</Tx>
          </g>
        );
      })}
      <Chip x={160} y={750} a="start" t="× partial safety factor γf" c={C.accent} o={pi(1, 0.1)} s={22} />
      <Chip x={160} y={820} a="start" t="IS 456 · Table 18" c={C.blue} o={pi(1, 0.35)} s={22} />
      <Ln x1={X0} y1={270} x2={X0} y2={760} c={C.dim} w={2} o={pi(2)} />
      {rows.map((r, k) => {
        const dim = k === 1 ? 1 : 1 - 0.55 * gov;
        let acc = 0;
        return (
          <G key={r.eq} o={dim * Math.min(1, r.pp * 3)}>
            {k === 1 ? <rect x={500} y={r.y - 46} width={1310} height={92} rx={14} fill={C.accent} fillOpacity={0.08 * gov} stroke={C.accent} strokeWidth={2} opacity={gov} /> : null}
            <Tx x={530} y={r.y} s={34} f="mono" c={C.ink}>{r.eq}</Tx>
            {r.segs.map(([v, c], j) => {
              const start = acc;
              acc += v;
              const shown = clamp01((r.pp * r.tot - start) / v);
              return <rect key={j} x={X0 + start * S} y={r.y - 18} width={v * S * shown} height={36} fill={c} opacity={0.9} />;
            })}
            <Tx x={X0 + r.tot * S * r.pp + 16} y={r.y} s={30} f="mono" w={600} c={C.ink} o={clamp01(r.pp * 2 - 1)}>{String(r.tot)}</Tx>
          </G>
        );
      })}
      {/* the reversed earthquake case: 0.9 DL − 1.5 EL */}
      <G o={minus}>
        <Tx x={530} y={740} s={34} f="mono" c={C.ink}>0.9 DL − 1.5 EL</Tx>
        <rect x={X0} y={727} width={9 * S} height={26} fill={C.concL} opacity={0.9} />
        <Arw x1={X0 + 9 * S} y1={768} x2={X0 + 9 * S - 12 * S * pi(4, 0.8, 26)} y2={768} c={C.purple} w={5} />
        <circle cx={X0 - 3 * S} cy={740} r={9} fill={C.load} opacity={pi(4, 0.95)} />
        <Tx x={X0 - 3 * S} y={806} s={24} f="mono" a="middle" c={C.load} o={pi(4, 0.95)}>−3 → uplift</Tx>
      </G>
      <Chip x={1640} y={384} t="GOVERNS" s={20} c={C.accent} fill={C.accent} o={gov} />
    </>
  );
};

// ---------- Structural layout: drafting on a floor plan ----------
export const U1Layout: React.FC = () => {
  const {pi} = useS();
  const XS = [160, 520, 820, 1060], YS = [260, 540, 820];
  const walls: [number, number, number, number][] = [
    [160, 260, 1060, 260], [1060, 260, 1060, 820], [1060, 820, 160, 820], [160, 820, 160, 260],
    [520, 260, 520, 820], [820, 260, 820, 820], [160, 540, 1060, 540],
  ];
  const rooms: [string, number, number][] = [["Living", 340, 400], ["Dining", 670, 400], ["Kitchen", 940, 400], ["Bedroom", 340, 680], ["Bedroom", 670, 680], ["Bath", 940, 680]];
  const corner = (x: number, y: number) => (x === 160 || x === 1060) && (y === 260 || y === 820);
  const cols = YS.flatMap((y) => XS.map((x) => [x, y] as [number, number]));
  const items = ["Columns at corners & wall junctions", "Spans about 3–6 m", "Beams under the walls", "No columns inside rooms", "Aligned grids, continuous columns", "Name members: C1, B1, S1"];
  const itemBeat: [number, number][] = [[1, 0.2], [2, 0.3], [3, 0.2], [3, 0.6], [4, 0.2], [5, 0.3]];
  const dims: [number, number, string][] = [[160, 520, "4.5 m"], [520, 820, "3.75 m"], [820, 1060, "3.0 m"]];
  return (
    <>
      {walls.map(([a, b2, c, d], k) => (
        <Ln key={k} x1={a} y1={b2} x2={c} y2={d} p={pi(0, 0.05 + k * 0.07, 26)} c="#5f7393" w={16} />
      ))}
      {rooms.map(([n, x, y], k) => (
        <Tx key={k} x={x} y={y + 18} s={24} a="middle" c={C.dim} o={pi(0, 0.65) * (1 - 0.4 * pi(5))}>{n}</Tx>
      ))}
      {/* grid axes */}
      <G o={pi(4, 0, 20)}>
        {XS.map((x, k) => (
          <g key={x}>
            <Ln x1={x} y1={230} x2={x} y2={850} c={C.accent} w={1.5} dash="10 8" o={0.6} />
            <circle cx={x} cy={880} r={20} fill="none" stroke={C.accent} strokeWidth={2} />
            <Tx x={x} y={881} s={20} f="mono" a="middle" c={C.accent}>{"ABCD"[k]}</Tx>
          </g>
        ))}
        {YS.map((y, k) => (
          <g key={y}>
            <Ln x1={130} y1={y} x2={1090} y2={y} c={C.accent} w={1.5} dash="10 8" o={0.6} />
            <circle cx={1112} cy={y} r={20} fill="none" stroke={C.accent} strokeWidth={2} />
            <Tx x={1112} y={y + 1} s={20} f="mono" a="middle" c={C.accent}>{k + 1}</Tx>
          </g>
        ))}
      </G>
      {/* beams */}
      {walls.map(([a, b2, c, d], k) => (
        <Ln key={"b" + k} x1={a} y1={b2} x2={c} y2={d} p={pi(3, 0.05 + k * 0.05, 22)} c={C.steel} w={6} />
      ))}
      {/* dimension lines */}
      <G o={pi(2, 0.1)}>
        {dims.map(([a, z, t]) => (
          <g key={t}>
            <Ln x1={a + 4} y1={215} x2={z - 4} y2={215} c={C.ink} w={2} />
            <Ln x1={a} y1={203} x2={a} y2={227} c={C.ink} w={2} />
            <Ln x1={z} y1={203} x2={z} y2={227} c={C.ink} w={2} />
            <Tx x={(a + z) / 2} y={192} s={22} f="mono" a="middle" c={C.good}>{t}</Tx>
          </g>
        ))}
        {[[260, 540], [540, 820]].map(([a, z]) => (
          <g key={a}>
            <Ln x1={110} y1={a + 4} x2={110} y2={z - 4} c={C.ink} w={2} />
            <Ln x1={98} y1={a} x2={122} y2={a} c={C.ink} w={2} />
            <Ln x1={98} y1={z} x2={122} y2={z} c={C.ink} w={2} />
            <g transform={`rotate(-90 86 ${(a + z) / 2})`}>
              <Tx x={86} y={(a + z) / 2} s={22} f="mono" a="middle" c={C.good}>3.5 m</Tx>
            </g>
          </g>
        ))}
      </G>
      {/* a column that should not be there */}
      <G o={pi(3, 0.45) * (1 - pi(4, 0, 20))}>
        <rect x={415} y={341} width={30} height={30} fill="none" stroke={C.load} strokeWidth={3} strokeDasharray="6 4" />
        <Ln x1={405} y1={331} x2={455} y2={381} p={pi(3, 0.6, 14)} c={C.load} w={5} />
        <Ln x1={455} y1={331} x2={405} y2={381} p={pi(3, 0.66, 14)} c={C.load} w={5} />
      </G>
      {cols.map(([x, y], k) => {
        const pp = pi(1, corner(x, y) ? 0.25 : 0.5 + (k % 6) * 0.05, 20);
        return (
          <Pop key={k} x={x} y={y} p={pp}>
            <rect x={-15} y={-15} width={30} height={30} fill={C.blue} stroke={C.ink} strokeWidth={2} />
            <Tx x={20} y={-26} s={18} f="mono" c={C.accent} o={pi(5, 0.1 + k * 0.02)}>{"C" + (k + 1)}</Tx>
          </Pop>
        );
      })}
      {rooms.map(([, x, y], k) => (
        <Tx key={"s" + k} x={x} y={y - 22} s={26} f="mono" w={600} a="middle" c={C.good} o={pi(5, 0.4 + k * 0.04)}>{"S" + (k + 1)}</Tx>
      ))}
      {[340, 670, 940].map((x, k) => (
        <Tx key={"bl" + k} x={x} y={288} s={18} f="mono" a="middle" c={C.steel} o={pi(5, 0.6)}>{"B" + (k + 1)}</Tx>
      ))}
      {/* checklist */}
      <Card x={1170} y={230} w={650} h={600} o={pi(0, 0.3)}>
        <Tx x={1200} y={276} s={22} f="mono" c={C.dim}>LAYOUT GUIDELINES</Tx>
        {items.map((t, k) => {
          const [bi, fr] = itemBeat[k];
          const on = pi(bi, fr, 16);
          const y = 345 + k * 82;
          return (
            <g key={t}>
              <rect x={1200} y={y - 16} width={32} height={32} rx={7} fill={on > 0.5 ? C.good : "none"} fillOpacity={0.18} stroke={on > 0.5 ? C.good : C.faint} strokeWidth={2} />
              <Path d={`M${1207},${y} l8,8 l14,-16`} p={pi(bi, fr + 0.03, 12)} c={C.good} w={4} />
              <Tx x={1250} y={y} s={26} c={C.ink} o={0.4 + 0.6 * on}>{t}</Tx>
            </g>
          );
        })}
      </Card>
    </>
  );
};

// ---------- G+3: isometric build-up, then analysis, design, detailing ----------
export const U1G3: React.FC = () => {
  const {f, pi, win} = useS();
  const P = iso(420, 600, 28);
  const XS = [0, 4, 8, 12], ZS = [0, 4, 8];
  const stage = [pi(1, 0), pi(2, 0), pi(3, 0)];
  const all = pi(4, 0.05);
  const pulse = all * (0.5 + 0.5 * Math.sin(f / 5));
  const frameY = [820, 700, 580, 460, 340], frameX = [1000, 1200, 1400, 1600];
  const bmd = (x0: number, x1: number, yb: number) =>
    Array.from({length: 21}, (_, i) => {
      const t = i / 20, M = (t * (1 - t)) / 2 - 1 / 12;
      return (i ? "L" : "M") + lerp(x0, x1, t).toFixed(1) + "," + (yb + M * 420).toFixed(1);
    }).join(" ") + ` L${x1},${yb} L${x0},${yb} Z`;
  const stir = [...Array.from({length: 7}, (_, i) => 1000 + i * 16), ...Array.from({length: 15}, (_, i) => 1120 + i * 34), ...Array.from({length: 7}, (_, i) => 1740 - i * 16)];
  return (
    <>
      {/* isometric building */}
      <path d={poly([P(-1, 0, -1), P(13, 0, -1), P(13, 0, 9), P(-1, 0, 9)])} fill="url(#hatch)" opacity={0.6 * pi(0)} />
      {[1, 2, 3, 4].map((k) => {
        const pk = pi(0, 0.12 + (k - 1) * 0.17, 22);
        const y0 = 3.2 * (k - 1), y1 = 3.2 * k;
        return (
          <g key={k}>
            {XS.flatMap((x) => ZS.map((z) => {
              const a = P(x, y0, z), b2 = P(x, y0 + 3.2 * pk, z);
              return <line key={x + "-" + z} x1={a[0]} y1={a[1]} x2={b2[0]} y2={b2[1]} stroke={C.concL} strokeWidth={5} opacity={pk > 0 ? 1 : 0} />;
            }))}
            <path d={poly([P(0, y1, 0), P(12, y1, 0), P(12, y1, 8), P(0, y1, 8)])} fill={C.blue} fillOpacity={0.14 + 0.2 * pulse} stroke={C.ink} strokeWidth={3} opacity={pk} />
            <Tx x={P(0, y0 + 1.6, 8)[0] - 40} y={P(0, y0 + 1.6, 8)[1]} s={30} f="head" w={700} a="middle" c={C.dim} o={pk}>{["G", "1", "2", "3"][k - 1]}</Tx>
          </g>
        );
      })}
      <path d={poly([P(0, 0, 8), P(12, 0, 8), P(12, 12.8, 8), P(0, 12.8, 8)])} fill={C.accent} fillOpacity={0.16} stroke={C.accent} strokeWidth={3} opacity={pi(1, 0.15) * (1 - 0.6 * pi(2))} />
      {/* pipeline */}
      {["ANALYSIS", "DESIGN", "DETAILING"].map((t, k) => {
        const on = Math.max(stage[k] * (k < 2 ? 1 - 0.5 * stage[k + 1] : 1), all);
        return (
          <g key={t} opacity={pi(1, 0, 16)}>
            <rect x={940 + k * 300} y={212} width={260} height={56} rx={28} fill={C.accent} fillOpacity={0.12 + 0.6 * on} stroke={C.accent} strokeWidth={2} />
            <Tx x={1070 + k * 300} y={241} s={24} f="mono" w={600} a="middle" c={on > 0.5 ? C.bg : C.accent}>{t}</Tx>
            {k < 2 ? <Arw x1={1205 + k * 300} y1={240} x2={1236 + k * 300} y2={240} c={C.accent} w={3} hs={12} /> : null}
          </g>
        );
      })}
      {/* analysis: frame + bending moment diagrams */}
      <G o={win(1, 2)}>
        {frameX.map((x) => <Ln key={x} x1={x} y1={820} x2={x} y2={340} p={pi(1, 0.15, 24)} c={C.concL} w={6} />)}
        {frameY.slice(1).map((y) => <Ln key={y} x1={1000} y1={y} x2={1600} y2={y} p={pi(1, 0.2, 24)} c={C.ink} w={6} />)}
        <Ln x1={960} y1={820} x2={1640} y2={820} c={C.dim} w={2} />
        {frameY.slice(1).map((y, k) =>
          [0, 1, 2].map((j) => (
            <path key={y + "-" + j} d={bmd(frameX[j], frameX[j + 1], y)} fill={C.load} fillOpacity={0.3} stroke={C.load} strokeWidth={2.5} opacity={pi(1, 0.35 + k * 0.06 + j * 0.03, 16)} />
          )),
        )}
        <Tx x={1630} y={400} s={26} f="head" w={700} c={C.load} o={pi(1, 0.55)}>BMD</Tx>
        <Tx x={1630} y={440} s={22} c={C.dim} o={pi(1, 0.6)}>M and V in</Tx>
        <Tx x={1630} y={470} s={22} c={C.dim} o={pi(1, 0.6)}>every member</Tx>
      </G>
      {/* design: section + SP 16 chart */}
      <G o={win(2, 3)}>
        <rect x={1000} y={360} width={140} height={274} rx={4} fill={C.conc} stroke={C.concL} strokeWidth={3} />
        <rect x={1014} y={374} width={112} height={246} rx={10} fill="none" stroke={C.steel} strokeWidth={3} opacity={pi(2, 0.35)} />
        {[1032, 1070, 1108].map((x) => <circle key={x} cx={x} cy={600} r={12 * pi(2, 0.4, 14, BACK)} fill={C.steel} />)}
        {[1032, 1108].map((x) => <circle key={x} cx={x} cy={394} r={9 * pi(2, 0.45, 14, BACK)} fill={C.steel} />)}
        <Tx x={1070} y={665} s={22} f="mono" a="middle" c={C.dim}>b = 230</Tx>
        <g transform="rotate(-90 975 497)"><Tx x={975} y={497} s={22} f="mono" a="middle" c={C.dim}>D = 450</Tx></g>
        <Ln x1={1300} y1={640} x2={1760} y2={640} c={C.dim} w={2} />
        <Ln x1={1300} y1={640} x2={1300} y2={370} c={C.dim} w={2} />
        {[0.8, 1, 1.2].map((k, j) => (
          <Path key={k} d={Array.from({length: 30}, (_, i) => (i ? "L" : "M") + (1300 + i * 15.5).toFixed(1) + "," + (640 - 250 * k * (1 - Math.exp(-i / 11)) * 0.85).toFixed(1)).join(" ")} p={pi(2, 0.3 + j * 0.06, 24)} c={[C.blue, C.purple, C.good][j]} w={3} />
        ))}
        <Ln x1={1300} y1={500} x2={1300 + 255 * pi(2, 0.6, 20)} y2={500} c={C.accent} w={2} dash="6 5" />
        <Ln x1={1555} y1={500} x2={1555} y2={500 + 140 * pi(2, 0.7, 20)} c={C.accent} w={2} dash="6 5" />
        <circle cx={1555} cy={500} r={9} fill={C.accent} opacity={pi(2, 0.6)} />
        <Tx x={1290} y={360} s={20} f="mono" a="end" c={C.dim}>Mu/bd²</Tx>
        <Tx x={1760} y={670} s={20} f="mono" a="end" c={C.dim}>pt %</Tx>
        <Tx x={1530} y={330} s={24} f="head" w={700} a="middle" c={C.ink}>SP 16 design chart</Tx>
        <Tx x={1000} y={740} s={30} f="mono" c={C.accent} o={pi(2, 0.75)}>Ast = pt · b · d / 100</Tx>
      </G>
      {/* detailing: beam elevation */}
      <G o={pi(3, 0)}>
        <rect x={950} y={380} width={30} height={240} fill={C.conc} stroke={C.concL} strokeWidth={2} />
        <rect x={1760} y={380} width={30} height={240} fill={C.conc} stroke={C.concL} strokeWidth={2} />
        <rect x={980} y={430} width={780} height={130} fill={C.conc} opacity={0.5} stroke={C.concL} strokeWidth={2} />
        {stir.map((x, i) => <Ln key={i} x1={x} y1={442} x2={x} y2={548} p={pi(3, 0.3 + i * 0.012, 10)} c={C.dim} w={2.5} />)}
        <Path d="M968,484 L968,452 L1772,452 L1772,484" p={pi(3, 0.1, 30)} c={C.steel} w={5} />
        <Path d="M968,508 L968,540 L1772,540 L1772,508" p={pi(3, 0.15, 30)} c={C.steel} w={5} />
        <Ln x1={1290} y1={462} x2={1460} y2={462} p={pi(3, 0.5, 16)} c={C.accent} w={5} />
        <Tx x={1375} y={405} s={22} a="middle" c={C.accent} o={pi(3, 0.55)}>lap</Tx>
        <Tx x={1100} y={600} s={22} a="middle" c={C.dim} o={pi(3, 0.6)}>stirrups closer</Tx>
        <Tx x={1100} y={628} s={22} a="middle" c={C.dim} o={pi(3, 0.6)}>near supports</Tx>
        <Tx x={1640} y={600} s={22} a="middle" c={C.steel} o={pi(3, 0.7)}>bends &amp; hooks</Tx>
        <Chip x={1370} y={710} t="SP 34 · detailing handbook" c={C.blue} o={pi(3, 0.4)} />
      </G>
    </>
  );
};

// ---------- Recap: flash cards ----------
export const Flip: React.FC<{x: number; y: number; w: number; h: number; p: number; o?: number; children: React.ReactNode}> = ({x, y, w, h, p, o = 1, children}) => {
  if (p <= 0.001) return null;
  const sx = Math.max(0.02, BACK(clamp01(p)));
  const cx = x + w / 2;
  return (
    <g transform={`translate(${cx} 0) scale(${sx} 1) translate(${-cx} 0)`} opacity={o * Math.min(1, p * 2)}>
      <rect x={x} y={y} width={w} height={h} rx={22} fill={C.panel} stroke={C.blue} strokeWidth={2} />
      {children}
    </g>
  );
};
export const U1Recap: React.FC = () => {
  const {pi} = useS();
  const dim = 1 - 0.5 * pi(4);
  return (
    <>
      <Flip x={160} y={250} w={500} h={520} p={pi(1, 0, 22)} o={dim}>
        <Tx x={410} y={350} s={110} f="head" w={700} a="middle" c={C.accent}>25</Tx>
        <Tx x={410} y={430} s={30} f="mono" a="middle">kN/m³</Tx>
        <Tx x={410} y={470} s={24} a="middle" c={C.dim}>unit weight of RCC</Tx>
        <Ln x1={220} y1={530} x2={600} y2={530} c={C.line} w={2} />
        <Tx x={410} y={610} s={72} f="head" w={700} a="middle" c={C.load}>2 kN/m²</Tx>
        <Tx x={410} y={680} s={24} a="middle" c={C.dim}>residential imposed load</Tx>
      </Flip>
      <Flip x={710} y={250} w={500} h={520} p={pi(2, 0, 22)} o={dim}>
        {["Slab", "Beam", "Column", "Footing"].map((t, k) => (
          <g key={t}>
            <Tx x={960} y={320 + k * 120} s={48} f="head" w={700} a="middle" c={[C.blue, C.steel, C.concL, C.soilL][k]}>{t}</Tx>
            {k < 3 ? <Arw x1={960} y1={352 + k * 120} x2={960} y2={408 + k * 120} c={C.dim} w={3} hs={14} /> : null}
          </g>
        ))}
      </Flip>
      <Flip x={1260} y={250} w={500} h={520} p={pi(3, 0, 22)} o={dim}>
        <Tx x={1510} y={350} s={110} f="head" w={700} a="middle" c={C.accent}>1.5</Tx>
        <Tx x={1510} y={430} s={28} f="mono" a="middle">DL + LL</Tx>
        <Ln x1={1320} y1={500} x2={1700} y2={500} c={C.line} w={2} />
        <Tx x={1510} y={590} s={96} f="head" w={700} a="middle" c={C.purple}>1.2</Tx>
        <Tx x={1510} y={665} s={26} f="mono" a="middle">DL + LL + WL/EL</Tx>
      </Flip>
      <Pop x={960} y={860} p={pi(4, 0.1, 22)}>
        <rect x={-390} y={-44} width={780} height={88} rx={44} fill={C.accent} />
        <Tx x={-40} y={2} s={36} f="head" w={700} a="middle" c={C.bg}>Next → Unit 2: Retaining walls</Tx>
        <path d="M322,-26 v42 h-40 v10 h66 v-10 h-14 v-42 Z" fill={C.bg} />
      </Pop>
    </>
  );
};
