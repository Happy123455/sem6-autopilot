import React from "react";
import {Composition} from "remotion";
import {Explainer, SceneDef, Timing, totalFrames} from "./Video";
import {U1Combos, U1Flow, U1G3, U1Intro, U1Layout, U1Loads, U1Recap, U1Seismic} from "./u1";
import {U2Cantilever, U2Counterfort, U2Ground, U2Intro, U2Rankine, U2Recap, U2Stability, U2Types} from "./u2";
import t1 from "./timing/drcs_u1.json";
import t2 from "./timing/drcs_u2.json";
import {U3Intro, U3Classify} from "./u3";
import {U3Stress, U3Circular, U3Rect, U3Underground, U3Intze, U3Recap} from "./u3b";
import t3 from "./timing/drcs_u3.json";
import {U4Intro, U4Why, U4DDM} from "./u4";
import {U4Strips, U4Transfer, U4Shear, U4EFM, U4Recap} from "./u4b";
import t4 from "./timing/drcs_u4.json";
import {U5Intro, U5Philosophy, U5Coeff, U5Dist, U5Stiff} from "./u5a";
import {U5Capacity, U5Ductile, U5Vertical, U5Plan, U5Recap} from "./u5b";
import t5 from "./timing/drcs_u5.json";
import {P1Intro, P1Units, P1Approx, P1Sheets} from "./ppv1a";
import {P1Terms, P1Walls, P1IS1200, P1Recap} from "./ppv1b";
import tp1 from "./timing/ppv_u1.json";
import {P2Intro, P2Foundation, P2Frame, P2Stair, P2Steel} from "./ppv2a";
import {P2BBS, P2Earth, P2Road, P2Recap} from "./ppv2b";
import tp2 from "./timing/ppv_u2.json";
import {P3Intro, P3Spec, P3Types, P3Materials, P3Works} from "./ppv3a";
import {P3Sor, P3Rate, P3Quantities, P3Overheads, P3Recap} from "./ppv3b";
import tp3 from "./timing/ppv_u3.json";
import {P4Intro, P4Decide, P4Tvm, P4Cfd, P4Equiv} from "./ppv4a";
import {P4Tax, P4Inflation, P4Public, P4Bc, P4Recap} from "./ppv4b";
import tp4 from "./timing/ppv_u4.json";
import {P5Intro, P5Vpc, P5Wear, P5Sink, P5Types, P5Land} from "./ppv5a";
import {P5Ease, P5Rent, P5Income, P5Cap, P5Methods, P5Recap} from "./ppv5b";
import tp5 from "./timing/ppv_u5.json";
import {P5S} from "./ppv5s";
import {ShortExplainer} from "./ppv5sw";
import tp5s from "./timing/ppv_u5s.json";
import {P4A} from "./ppv4s";
import tp4a from "./timing/ppv_u4a.json";
import {P4B} from "./ppv4sb";
import tp4b from "./timing/ppv_u4b.json";
import {P4C} from "./ppv4sc";
import tp4c from "./timing/ppv_u4c.json";

const U1: Record<string, SceneDef> = {
  intro: {comp: U1Intro},
  loads: {title: "Loads as per IS 875", comp: U1Loads},
  seismic: {title: "Seismic load as per IS 1893", comp: U1Seismic},
  flow: {title: "Distribution and flow of loads", comp: U1Flow},
  combos: {title: "Load combinations", comp: U1Combos},
  layout: {title: "Guidelines for a structural layout", comp: U1Layout},
  g3: {title: "Analysis, design and detailing of a G+3 building", comp: U1G3},
  recap: {title: "Quick recap for your MCQ", comp: U1Recap},
};

const U2: Record<string, SceneDef> = {
  intro: {comp: U2Intro},
  types: {title: "Types, behaviour and uses", comp: U2Types},
  rankine: {title: "Active and passive earth pressure", comp: U2Rankine},
  stability: {title: "Stability: overturning, sliding, bearing", comp: U2Stability},
  cantilever: {title: "Design of a cantilever retaining wall", comp: U2Cantilever},
  counterfort: {title: "Counterfort retaining wall", comp: U2Counterfort},
  ground: {title: "Different ground conditions", comp: U2Ground},
  recap: {title: "Quick recap for your MCQ", comp: U2Recap},
};

const T1 = t1 as Timing;
const T2 = t2 as Timing;
// Scene components can't go through serialized props, so each video is its own wrapper.
const Unit1: React.FC = () => <Explainer timing={T1} scenes={U1} label="DRCS · UNIT 1" />;
const Unit2: React.FC = () => <Explainer timing={T2} scenes={U2} label="DRCS · UNIT 2" />;

const U3: Record<string, SceneDef> = {
  intro: {comp: U3Intro, html: true},
  classify: {title: "Classification of water tanks", comp: U3Classify, html: true},
  stress: {title: "Permissible stresses and IS 3370", comp: U3Stress, html: true},
  circular: {title: "Circular tank: hoop tension", comp: U3Circular, html: true},
  rect: {title: "Rectangular tank", comp: U3Rect, html: true},
  underground: {title: "Underground tank: three load cases", comp: U3Underground, html: true},
  intze: {title: "Intze tank", comp: U3Intze, html: true},
  recap: {title: "Quick recap for your MCQ", comp: U3Recap, html: true},
};
const T3 = t3 as Timing;
const Unit3: React.FC = () => <Explainer timing={T3} scenes={U3} label="DRCS · UNIT 3" />;

const U4: Record<string, SceneDef> = {
  intro: {comp: U4Intro, html: true},
  why: {title: "From beams to flat slab", comp: U4Why, html: true},
  ddm: {title: "Direct design method: total moment", comp: U4DDM, html: true},
  strips: {title: "Column strip and middle strip", comp: U4Strips, html: true},
  transfer: {title: "Moment and shear transfer to columns", comp: U4Transfer, html: true},
  shear: {title: "Punching shear check", comp: U4Shear, html: true},
  efm: {title: "Limits of DDM and the equivalent frame method", comp: U4EFM, html: true},
  recap: {title: "Quick recap for your MCQ", comp: U4Recap, html: true},
};
const T4 = t4 as Timing;
const Unit4: React.FC = () => <Explainer timing={T4} scenes={U4} label="DRCS · UNIT 4" />;

const U5: Record<string, SceneDef> = {
  intro: {comp: U5Intro, html: true},
  philosophy: {title: "Earthquake resistant design philosophy", comp: U5Philosophy, html: true},
  coeff: {title: "Seismic coefficient method: base shear", comp: U5Coeff, html: true},
  dist: {title: "Seismic coefficient method: period and floor forces", comp: U5Dist, html: true},
  stiff: {title: "Strength and stiffness", comp: U5Stiff, html: true},
  capacity: {title: "Ductility and capacity design", comp: U5Capacity, html: true},
  ductile: {title: "Ductile detailing as per IS 13920", comp: U5Ductile, html: true},
  vertical: {title: "Configuration: vertical irregularities", comp: U5Vertical, html: true},
  plan: {title: "Configuration: plan irregularities", comp: U5Plan, html: true},
  recap: {title: "Quick recap for your MCQ", comp: U5Recap, html: true},
};
const T5 = t5 as Timing;
// One continuous site, so scenes only crossfade (same camera and building on both sides of a cut).
const Unit5: React.FC = () => <Explainer timing={T5} scenes={U5} label="DRCS · UNIT 5" fadeOnly />;

const P1: Record<string, SceneDef> = {
  intro: {comp: P1Intro, html: true},
  units: {title: "Units of measurement", comp: P1Units, html: true},
  approx: {title: "Approximate estimates", comp: P1Approx, html: true},
  sheets: {title: "Detailed estimate: measurement and abstract sheets", comp: P1Sheets, html: true},
  terms: {title: "Estimation terms", comp: P1Terms, html: true},
  walls: {title: "Long wall–short wall and centre line methods", comp: P1Walls, html: true},
  is1200: {title: "Accuracy and deductions as per IS 1200", comp: P1IS1200, html: true},
  recap: {title: "Quick recap for your MCQ", comp: P1Recap, html: true},
};
const TP1 = tp1 as Timing;
const PPV1: React.FC = () => <Explainer timing={TP1} scenes={P1} label="PPV · UNIT 1" fadeOnly />;

const P2: Record<string, SceneDef> = {
  intro: {comp: P2Intro, html: true},
  foundation: {title: "Foundation: dig, bed, footing, backfill", comp: P2Foundation, html: true},
  frame: {title: "Column, beam and slab: count each joint once", comp: P2Frame, html: true},
  stair: {title: "Staircase and lintel", comp: P2Stair, html: true},
  steel: {title: "Reinforcement: why steel is weighed", comp: P2Steel, html: true},
  bbs: {title: "Bar bending schedule", comp: P2BBS, html: true},
  earth: {title: "Road and canal: cutting and filling", comp: P2Earth, html: true},
  road: {title: "Asphalt road and culvert", comp: P2Road, html: true},
  recap: {title: "Quick recap for your MCQ", comp: P2Recap, html: true},
};
const TP2 = tp2 as Timing;
const PPV2: React.FC = () => <Explainer timing={TP2} scenes={P2} label="PPV · UNIT 2" fadeOnly />;

const P3: Record<string, SceneDef> = {
  intro: {comp: P3Intro, html: true},
  spec: {title: "Specification: how good, not how big", comp: P3Spec, html: true},
  types: {title: "Types of specification", comp: P3Types, html: true},
  materials: {title: "Specification of materials", comp: P3Materials, html: true},
  works: {title: "Specification of works", comp: P3Works, html: true},
  sor: {title: "Schedule of rates vs market rate", comp: P3Sor, html: true},
  rate: {title: "Rate analysis: a rate is a recipe", comp: P3Rate, html: true},
  quantities: {title: "Materials and manpower for 10 m³", comp: P3Quantities, html: true},
  overheads: {title: "Overheads and profit", comp: P3Overheads, html: true},
  recap: {title: "Quick recap for your MCQ", comp: P3Recap, html: true},
};
const TP3 = tp3 as Timing;
const PPV3: React.FC = () => <Explainer timing={TP3} scenes={P3} label="PPV · UNIT 3" fadeOnly />;
const P4: Record<string, SceneDef> = {
  intro: {comp: P4Intro, html: true},
  decide: {title: "Economic decisions: decide in steps", comp: P4Decide, html: true},
  tvm: {title: "Time value of money", comp: P4Tvm, html: true},
  cfd: {title: "Cash flow diagram", comp: P4Cfd, html: true},
  equiv: {title: "Equivalence: present, annual, future worth", comp: P4Equiv, html: true},
  tax: {title: "Effect of taxation", comp: P4Tax, html: true},
  inflation: {title: "Effect of inflation", comp: P4Inflation, html: true},
  public: {title: "Evaluating public projects", comp: P4Public, html: true},
  bc: {title: "Benefit cost ratio", comp: P4Bc, html: true},
  recap: {title: "Quick recap for your MCQ", comp: P4Recap, html: true},
};
const TP4 = tp4 as Timing;
const PPV4: React.FC = () => <Explainer timing={TP4} scenes={P4} label="PPV · UNIT 4" fadeOnly />;
const P5: Record<string, SceneDef> = {
  intro: {comp: P5Intro, html: true},
  vpc: {title: "Value, price and cost", comp: P5Vpc, html: true},
  wear: {title: "Depreciation and obsolescence", comp: P5Wear, html: true},
  sink: {title: "Sinking fund", comp: P5Sink, html: true},
  types: {title: "Types of value", comp: P5Types, html: true},
  land: {title: "Land value, leasehold and freehold", comp: P5Land, html: true},
  ease: {title: "Easements", comp: P5Ease, html: true},
  rent: {title: "Rent and standard rent", comp: P5Rent, html: true},
  income: {title: "Gross income, outgoings and net income", comp: P5Income, html: true},
  cap: {title: "Capitalized value and years' purchase", comp: P5Cap, html: true},
  methods: {title: "Methods of valuation", comp: P5Methods, html: true},
  recap: {title: "Quick recap for your MCQ", comp: P5Recap, html: true},
};
const TP5 = tp5 as Timing;
const TP5S = tp5s as Timing;
const TP4A = tp4a as Timing;
const PPV4A: React.FC = () => <ShortExplainer timing={TP4A} scenes={P4A} />;
const TP4B = tp4b as Timing;
const PPV4B: React.FC = () => <ShortExplainer timing={TP4B} scenes={P4B} />;
const TP4C = tp4c as Timing;
const PPV4C: React.FC = () => <ShortExplainer timing={TP4C} scenes={P4C} />;
const PPV5S: React.FC = () => <ShortExplainer timing={TP5S} scenes={P5S} />;
const PPV5: React.FC = () => <Explainer timing={TP5} scenes={P5} label="PPV · UNIT 5" fadeOnly />;

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="DRCS-U1" component={Unit1} durationInFrames={totalFrames(T1)} fps={30} width={1920} height={1080} />
    <Composition id="DRCS-U2" component={Unit2} durationInFrames={totalFrames(T2)} fps={30} width={1920} height={1080} />
    <Composition id="DRCS-U3" component={Unit3} durationInFrames={totalFrames(T3)} fps={30} width={1920} height={1080} />
    <Composition id="DRCS-U4" component={Unit4} durationInFrames={totalFrames(T4)} fps={30} width={1920} height={1080} />
    <Composition id="DRCS-U5" component={Unit5} durationInFrames={totalFrames(T5)} fps={30} width={1920} height={1080} />
      <Composition id="PPV-U1" component={PPV1} durationInFrames={totalFrames(TP1)} fps={30} width={1920} height={1080} />
      <Composition id="PPV-U2" component={PPV2} durationInFrames={totalFrames(TP2)} fps={30} width={1920} height={1080} />
      <Composition id="PPV-U3" component={PPV3} durationInFrames={totalFrames(TP3)} fps={30} width={1920} height={1080} />
      <Composition id="PPV-U4" component={PPV4} durationInFrames={totalFrames(TP4)} fps={30} width={1920} height={1080} />
      <Composition id="PPV-U5" component={PPV5} durationInFrames={totalFrames(TP5)} fps={30} width={1920} height={1080} />
      <Composition id="PPV-U5S" component={PPV5S} durationInFrames={totalFrames(TP5S)} fps={30} width={1920} height={1080} />
      <Composition id="PPV-U4A" component={PPV4A} durationInFrames={totalFrames(TP4A)} fps={30} width={1920} height={1080} />
      <Composition id="PPV-U4B" component={PPV4B} durationInFrames={totalFrames(TP4B)} fps={30} width={1920} height={1080} />
      <Composition id="PPV-U4C" component={PPV4C} durationInFrames={totalFrames(TP4C)} fps={30} width={1920} height={1080} />
  </>
);
