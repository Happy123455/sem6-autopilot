import {useEffect, useState} from "react";
import {getJSON} from "./net";

/** The day's automation, start to finish (the hub's /api/pipeline, through the feed server): every lecture
 *  through NotebookLM, its Short and its YouTube upload, as one time bar. Owner's request, 10 Dec 2026. */
type Run = {
  active: boolean; at: number; started?: number; elapsed?: number; remaining?: number; pct?: number; lectures?: number;
  busy_now?: {lectures: number; shorts: number; uploads: number}; label?: string; notes?: string[];
  last?: {took: number; ended: number; lectures: number} | null;
};

const mins = (s: number) => {
  s = Math.max(0, Math.round(s));
  if (s < 60) return `${s} s`;
  const m = Math.round(s / 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
};
const clock = (t: number) => new Date(t * 1000).toLocaleTimeString([], {hour: "2-digit", minute: "2-digit"});

export function usePipeline() {
  const [run, setRun] = useState<Run | null>(null);
  const [, tick] = useState(0);
  useEffect(() => {
    let dead = false;
    const load = () => {
      if (document.hidden) return;
      getJSON<Run>("/api/pipeline", {cache: false, timeout: 6000}).then((r) => { if (!dead) setRun({...r, at: Date.now() / 1000}); }).catch(() => {});
    };
    load();
    const a = setInterval(load, 10000), b = setInterval(() => tick((x) => x + 1), 1000);
    document.addEventListener("visibilitychange", load);
    return () => { dead = true; clearInterval(a); clearInterval(b); document.removeEventListener("visibilitychange", load); };
  }, []);
  return run;
}

export function PipelineBar({run}: {run: Run | null}) {
  if (!run || (!run.active && !run.last)) return null;
  if (!run.active && run.last) {
    return (
      <section className="pipe done">
        <div className="pipesub"><b>✅ Done {clock(run.last.ended)}</b> · {run.last.lectures} lecture{run.last.lectures === 1 ? "" : "s"}: infographics, Shorts and YouTube uploads took {mins(run.last.took)}</div>
      </section>
    );
  }
  // count down between the hub's updates (every 10 s)
  const since = Date.now() / 1000 - run.at;
  const left = Math.max(0, (run.remaining ?? 0) - since), el = (run.elapsed ?? 0) + since;
  const pct = Math.min(99, Math.round((100 * el) / Math.max(1, el + left)));
  const b = run.busy_now;
  return (
    <section className="pipe">
      <div className="pipehead"><b>⚙️ {mins(left)} left · done ≈ {clock(Date.now() / 1000 + left)}</b><span>{pct}%</span></div>
      <div className="pipebar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><i style={{width: `${pct}%`}} /></div>
      <div className="pipesub">{run.label}{b && <span className="dim">{" · "}{[b.lectures && `${b.lectures} in NotebookLM`, b.shorts && `${b.shorts} Short${b.shorts > 1 ? "s" : ""}`,
        b.uploads && `${b.uploads} to upload`].filter(Boolean).join(" · ")} · since {clock(run.started ?? run.at)}</span>}</div>
      {(run.notes || []).map((n) => <div key={n} className="pipesub dim">⏸ {n}</div>)}
    </section>
  );
}
