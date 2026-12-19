import React, {useEffect, useState} from "react";
import {AbsoluteFill, continueRender, delayRender} from "remotion";
import {TransitionSeries, linearTiming} from "@remotion/transitions";
import {fade} from "@remotion/transitions/fade";
import {slide} from "@remotion/transitions/slide";
import {wipe} from "@remotion/transitions/wipe";
import "@fontsource/space-grotesk/500.css";
import "@fontsource/space-grotesk/700.css";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/jetbrains-mono/500.css";
import "@fontsource/jetbrains-mono/600.css";
import {C, SceneCtx, Stage} from "./kit";

export type Timing = {video: string; title: string; fps: number; scenes: {id: string; dur: number; beats: number[]; ends: number[]; caps: string[]}[]};
export type SceneDef = {title?: string; comp: React.FC; html?: boolean};

export const TR = 16;
export const totalFrames = (t: Timing) => t.scenes.reduce((a, s) => a + s.dur, 0) - TR * (t.scenes.length - 1);

export const FontGate: React.FC = () => {
  const [h] = useState(() => delayRender("fonts"));
  useEffect(() => {
    const specs = ['700 56px "Space Grotesk"', '500 40px "Space Grotesk"', "400 30px Inter", "500 30px Inter", "600 30px Inter", '500 24px "JetBrains Mono"', '600 24px "JetBrains Mono"'];
    Promise.all(specs.map((s) => document.fonts.load(s)))
      .then(() => continueRender(h))
      .catch(() => continueRender(h));
  }, [h]);
  return null;
};

const presentations = [fade(), wipe({direction: "from-left"}), slide({direction: "from-right"}), fade()];

export const Explainer: React.FC<{timing: Timing; scenes: Record<string, SceneDef>; label: string; fadeOnly?: boolean}> = ({timing, scenes, label, fadeOnly = false}) => {
  const topics = timing.scenes.filter((s) => s.id !== "intro" && s.id !== "recap").map((s) => s.id);
  return (
    <AbsoluteFill style={{background: C.bg}}>
      <FontGate />
      <TransitionSeries>
        {timing.scenes.flatMap((s, i) => {
          const def = scenes[s.id];
          const n = topics.indexOf(s.id);
          const kicker = s.id === "recap" ? `${label} · RECAP` : `${label} · TOPIC ${n + 1} / ${topics.length}`;
          const Comp = def.comp;
          const seq = (
            <TransitionSeries.Sequence key={s.id} name={s.id} durationInFrames={s.dur}>
              <SceneCtx.Provider value={{beats: s.beats, ends: s.ends, dur: s.dur}}>
                <Stage kicker={kicker} title={def.title} audio={`audio/${timing.video}/${s.id}.wav`} caps={s.caps} html={def.html}>
                  <Comp />
                </Stage>
              </SceneCtx.Provider>
            </TransitionSeries.Sequence>
          );
          if (i === 0) return [seq];
          return [
            <TransitionSeries.Transition key={s.id + "-tr"} presentation={(fadeOnly ? presentations[0] : presentations[i % presentations.length]) as never} timing={linearTiming({durationInFrames: TR})} />,
            seq,
          ];
        })}
      </TransitionSeries>
    </AbsoluteFill>
  );
};
