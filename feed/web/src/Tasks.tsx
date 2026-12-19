import {useCallback, useEffect, useState} from "react";
import {getJSON, send} from "./net";
import {Filter} from "./model";

/** Tasks and IMPs from class (owner's request, 11 Dec 2026). The Lecture Recorder hub asks NotebookLM, after each
 *  lecture, what the teacher set (homework, drawings, with deadlines) and what they flagged for the exam; the feed
 *  server adds your ticks and the ones you typed in (server/tasks.mjs). Each deadline is a bar: days gone, days left. */
/** set: the date of the lecture it came from (or the day you added it); watched: whether you've watched that lecture's
 *  Short in the app (null: no Short yet, or added by hand); seen: how much of it, 0..1 */
type Common = {id: string; what: string; said: string; subject: string; title: string; set: string; done: boolean; own?: boolean; unit?: number | null;
  watched?: boolean | null; seen?: number | null};
type Task = Common & {due: string};
type Imp = Common & {exam: string; marks: number | null};

/** the Home chips (subject, unit) apply here too; an item with no subject or no unit known stays in view */
const inScope = (f: Filter, t: {subject: string; unit?: number | null}) =>
  f.subject === "all" || !t.subject || (t.subject.toLowerCase() === f.subject && (!f.unit || !t.unit || t.unit === f.unit));
type Resp = {tasks: Task[]; imps: Imp[]; tests: string[]; lectures: number; asked: number};

const DAY = 864e5;
const day = (s: string) => new Date(`${s}T00:00:00`).getTime();
const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
const short = (s: string) => new Date(`${s}T00:00:00`).toLocaleDateString("en-IN", {day: "numeric", month: "short"});
/** the list filters (owner's request, 14 Dec 2026): when it came from class, watched or not, a search, and the order */
type When = "today" | "week" | "month" | "year" | "all";
type Seen = "any" | "yes" | "no";
type Sort = "due" | "new";
type Opts = {when: When; seen: Seen; sort: Sort};
const WHEN: [When, string][] = [["today", "Today"], ["week", "This week"], ["month", "This month"], ["year", "This year"], ["all", "All"]];
const OPTS = "tasksFilter";
const loadOpts = (): Opts => {
  try { return {when: "all", seen: "any", sort: "due", ...JSON.parse(localStorage.getItem(OPTS) || "{}")}; } catch { return {when: "all", seen: "any", sort: "due"}; }
};
/** the first day of the period, as a time (weeks start on Monday) */
function since(w: When): number {
  const d = new Date(); d.setHours(0, 0, 0, 0);
  if (w === "week") d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  else if (w === "month") d.setDate(1);
  else if (w === "year") d.setMonth(0, 1);
  else if (w === "all") return -Infinity;
  return d.getTime();
}
const words = (q: string) => q.toLowerCase().split(/\s+/).filter(Boolean);
const matches = (t: Common & {exam?: string}, ws: string[]) => {
  const hay = `${t.what} ${t.said} ${t.subject} ${t.title} ${t.exam ?? ""}`.toLowerCase();
  return ws.every((w) => hay.includes(w));
};

const left = (n: number) => (n < 0 ? `${-n} day${n === -1 ? "" : "s"} late` : n === 0 ? "today" : n === 1 ? "tomorrow" : `${n} days left`);

/** a bar from when it was set to its deadline, filled up to today */
function Countdown({from, to, label}: {from: string; to: string; label?: string}) {
  const a = day(from), b = day(to), t = today();
  const pct = b > a ? Math.max(0, Math.min(1, (t - a) / (b - a))) : 1;
  const n = Math.round((b - t) / DAY);
  const gone = Math.max(0, Math.round((t - a) / DAY));
  const cls = n < 0 ? "late" : n <= 2 ? "soon" : "";
  return (
    <div className={`cd ${cls}`}>
      <div className="cdbar"><i style={{width: `${pct * 100}%`}} /></div>
      <div className="cdtxt"><span>{gone} day{gone === 1 ? "" : "s"} gone</span><b>{label ?? short(to)} · {left(n)}</b></div>
    </div>
  );
}

export function TasksPanel({filter}: {filter: Filter}) {
  const [d, setD] = useState<Resp | null>(null);
  const [adding, setAdding] = useState<null | "task" | "imp">(null);
  const [what, setWhat] = useState(""), [due, setDue] = useState(""), [exam, setExam] = useState("unit test");
  const [showDone, setShowDone] = useState(false);
  const [opts, setOpts] = useState<Opts>(loadOpts);
  const [q, setQ] = useState("");
  const set = (o: Partial<Opts>) => setOpts((x) => { const n = {...x, ...o}; try { localStorage.setItem(OPTS, JSON.stringify(n)); } catch {} return n; });
  const load = useCallback(() => getJSON<Resp>("/api/tasks", {cache: true}).then(setD).catch(() => {}), []);
  useEffect(() => { load(); const t = setInterval(load, 5 * 60e3); return () => clearInterval(t); }, [load]);
  if (!d) return null;

  const tick = (id: string, done: boolean) => {
    setD((x) => x && {...x, tasks: x.tasks.map((t) => (t.id === id ? {...t, done} : t)), imps: x.imps.map((t) => (t.id === id ? {...t, done} : t))});
    send("POST", "/api/tasks", {id, done});
  };
  const hide = (id: string) => {
    setD((x) => x && {...x, tasks: x.tasks.filter((t) => t.id !== id), imps: x.imps.filter((t) => t.id !== id)});
    send("POST", "/api/tasks", {id, hidden: true});
  };
  const add = () => {
    if (!what.trim() || !adding) return;
    send("POST", "/api/tasks", {add: {kind: adding, what, due, exam: adding === "imp" ? exam : "", subject: filter.subject === "all" ? "" : filter.subject.toUpperCase()}}).then(() => setTimeout(load, 600));
    setWhat(""); setDue(""); setAdding(null);
  };

  const t0 = today();
  // the next unit test (IMPs for "unit test" and "mcq" count down to it; "final" to the last deadline)
  const nextTest = d.tests.find((s) => day(s) >= t0) ?? d.tests[d.tests.length - 1];
  const testNo = d.tests.indexOf(nextTest) + 1;
  const tasksIn = d.tasks.filter((t) => inScope(filter, t)), impsIn = d.imps.filter((t) => inScope(filter, t));
  // the list filters, all together: from class in this period, watched or not, the search words
  const from = since(opts.when), ws = words(q);
  const shown = (t: Common & {exam?: string}) => (showDone || !t.done) && (!t.set || day(t.set) >= from) &&
    (opts.seen === "any" || (opts.seen === "yes" ? t.watched === true : t.watched === false)) && matches(t, ws);
  const newest = (a: Common, b: Common) => (b.set ? day(b.set) : 0) - (a.set ? day(a.set) : 0);
  const open = tasksIn.filter(shown)
    .sort((a, b) => Number(a.done) - Number(b.done) || (opts.sort === "new" ? newest(a, b) : 0) || (a.due ? day(a.due) : 9e15) - (b.due ? day(b.due) : 9e15) || newest(a, b));
  const imps = impsIn.filter(shown).sort((a, b) => (opts.sort === "new" ? newest(a, b) : 0));
  const narrowed = opts.when !== "all" || opts.seen !== "any" || ws.length > 0;
  const allN = tasksIn.filter((t) => showDone || !t.done).length + impsIn.filter((t) => showDone || !t.done).length;
  const none = narrowed ? "Nothing matches these filters" : null;
  const group = (g: string) => imps.filter((t) => (g === "final" ? t.exam === "final" : g === "test" ? t.exam !== "final" : false));
  const doneN = tasksIn.filter((t) => t.done).length + impsIn.filter((t) => t.done).length;
  const scope = filter.subject === "all" ? "" : ` · ${filter.subject.toUpperCase()}${filter.unit ? ` Unit ${filter.unit}` : ""}`;

  return (
    <section className="tasks">
      <div className="gamelinks">
        <a className="gamelink" href="/game/wall3d.html" target="_blank" rel="noreferrer">🔫 Hold the Wall 3D · aim with your hand (DRCS U2)</a>
        <a className="gamelink alt" href="/game/pad.html">📱 Phone gun</a>
        <a className="gamelink alt" href="/game/wall.html" target="_blank" rel="noreferrer">🎮 2D</a>
      </div>
      <div className="tkhead">
        <h2>📋 Tasks & IMPs from class{scope}</h2>
        <span className="tksub">{d.asked} of {d.lectures} lectures read by NotebookLM{doneN ? ` · ${doneN} done` : ""}</span>
        {doneN > 0 && <button className="linkbtn" onClick={() => setShowDone(!showDone)}>{showDone ? "Hide done" : "Show done"}</button>}
      </div>

      <div className="tkfilters">
        <div className="tksearch">
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search tasks and IMPs, subject, lecture" aria-label="Search tasks" />
          {q && <button className="tkx" onClick={() => setQ("")} aria-label="Clear search">✕</button>}
        </div>
        <div className="tkchips" role="group" aria-label="From class">
          {WHEN.map(([k, label]) => <button key={k} className={`chip small${opts.when === k ? " on" : ""}`} onClick={() => set({when: k})}>{label}</button>)}
        </div>
        <div className="tkchips">
          <span role="group" aria-label="Lecture Short">
            {([["any", "Any"], ["yes", "▶ Watched"], ["no", "Not watched"]] as [Seen, string][]).map(([k, label]) =>
              <button key={k} className={`chip small${opts.seen === k ? " on" : ""}`} onClick={() => set({seen: k})}>{label}</button>)}
          </span>
          <span className="chipsep" />
          <span role="group" aria-label="Order">
            <button className={`chip small${opts.sort === "due" ? " on" : ""}`} onClick={() => set({sort: "due"})}>⏳ Deadline</button>
            <button className={`chip small${opts.sort === "new" ? " on" : ""}`} onClick={() => set({sort: "new"})}>🗓 Newest class</button>
          </span>
        </div>
        {narrowed && (
          <div className="tkcount">Showing {open.length + imps.length} of {allN}
            {" · "}<button className="linkbtn" onClick={() => { setQ(""); set({when: "all", seen: "any"}); }}>Clear filters</button></div>
        )}
      </div>

      <h3>Tasks</h3>
      {open.length === 0 && <p className="tkempty">{none ?? `Nothing set in class right now${scope ? " for this subject" : ""}`}.</p>}
      <ul className="tklist">
        {open.map((t) => (
          <li key={t.id} className={t.done ? "done" : ""}>
            <label className="tkchk"><input type="checkbox" checked={t.done} onChange={(e) => tick(t.id, e.target.checked)} /></label>
            <div className="tkbody">
              <div className="tkwhat">{t.what}</div>
              <div className="tkfrom"><b className={`subj ${t.subject.toLowerCase()}`}>{t.subject || "—"}</b> {t.title} · set {short(t.set)} <Watched t={t} /></div>
              {t.said && <div className="tksaid">“{t.said}”</div>}
              {t.due ? !t.done && <Countdown from={t.set} to={t.due} /> : <div className="tknodue">No deadline said</div>}
            </div>
            <button className="tkx" onClick={() => hide(t.id)} aria-label="Remove">✕</button>
          </li>
        ))}
      </ul>

      <h3>IMPs for Unit test {testNo} <small>({short(nextTest)})</small></h3>
      {group("test").length > 0 && <Countdown from={d.tests[testNo - 2] ?? "2026-12-07"} to={nextTest} label={`Unit test ${testNo}`} />}
      <ImpList list={group("test")} tick={tick} hide={hide} />
      {group("final").length > 0 && (
        <>
          <h3>IMPs for the final exam <small>({short(d.tests[d.tests.length - 1])})</small></h3>
          <ImpList list={group("final")} tick={tick} hide={hide} />
        </>
      )}
      {imps.length === 0 && <p className="tkempty">{none ?? `No IMPs flagged yet${scope ? " for this subject" : ""}`}.</p>}

      {adding ? (
        <div className="tkadd">
          <input autoFocus value={what} onChange={(e) => setWhat(e.target.value)} placeholder={adding === "task" ? "What was set?" : "What's important?"}
            onKeyDown={(e) => e.key === "Enter" && add()} />
          {adding === "task" ? (
            <input type="date" value={due} onChange={(e) => setDue(e.target.value)} aria-label="Deadline" />
          ) : (
            <select value={exam} onChange={(e) => setExam(e.target.value)} aria-label="For which exam">
              <option value="unit test">Unit test</option><option value="mcq">MCQ</option><option value="final">Final</option>
            </select>
          )}
          <button className="chip on" onClick={add}>Add</button>
          <button className="chip" onClick={() => setAdding(null)}>Cancel</button>
        </div>
      ) : (
        <div className="tkadd">
          <button className="chip" onClick={() => setAdding("task")}>+ Task</button>
          <button className="chip" onClick={() => setAdding("imp")}>+ IMP</button>
        </div>
      )}
    </section>
  );
}

function ImpList({list, tick, hide}: {list: Imp[]; tick: (id: string, done: boolean) => void; hide: (id: string) => void}) {
  return (
    <ul className="tklist">
      {list.map((t) => (
        <li key={t.id} className={`imp${t.done ? " done" : ""}`}>
          <label className="tkchk" title="Learnt it"><input type="checkbox" checked={t.done} onChange={(e) => tick(t.id, e.target.checked)} /></label>
          <div className="tkbody">
            <div className="tkwhat">⭐ {t.what}{t.marks ? <span className="tkmarks"> · {t.marks} marks</span> : null}{t.exam === "mcq" ? <span className="tkmarks"> · MCQ</span> : null}</div>
            <div className="tkfrom"><b className={`subj ${t.subject.toLowerCase()}`}>{t.subject || "—"}</b> {t.title}{t.set ? ` · ${short(t.set)}` : ""} <Watched t={t} /></div>
            {t.said && <div className="tksaid">“{t.said}”</div>}
          </div>
          <button className="tkx" onClick={() => hide(t.id)} aria-label="Remove">✕</button>
        </li>
      ))}
    </ul>
  );
}

/** whether you've watched the Short of the lecture it came from */
function Watched({t}: {t: Common}) {
  if (t.watched == null) return null;
  return t.watched
    ? <span className="tkseen yes" title="You've watched this lecture's Short">▶ watched</span>
    : <span className="tkseen" title={t.seen ? `${Math.round(t.seen * 100)}% of this lecture's Short watched` : "This lecture's Short isn't watched yet"}>
        {t.seen ? `${Math.round(t.seen * 100)}% watched` : "not watched"}</span>;
}
