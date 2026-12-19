import {useMemo, useState} from "react";
import {send} from "./net";
import {Data, Question, fmt} from "./model";

type Tab = "todo" | "ok" | "no";

/** Draft questions, unit by unit. Only the ones you keep go into the feed. */
export function QuizCheck({data, questions, onChange, onClose}: {
  data: Data; questions: Question[]; onChange: (id: string, status: Question["status"]) => void; onClose: () => void;
}) {
  const [tab, setTab] = useState<Tab>("todo");
  const [unit, setUnit] = useState<string>(() => {
    const first = questions.find((q) => !q.status);
    const t = first && data.topics.find((x) => x.id === first.topic);
    return t ? `${t.subject}-${t.unit}` : `${data.units[0].subject}-${data.units[0].unit}`;
  });
  const topicOf = useMemo(() => new Map(data.topics.map((t) => [t.id, t])), [data]);

  const inUnit = questions.filter((q) => {
    const t = topicOf.get(q.topic);
    return t && `${t.subject}-${t.unit}` === unit;
  });
  const shown = inUnit.filter((q) => (tab === "todo" ? !q.status : q.status === tab));
  const count = (k: string, st: Tab) =>
    questions.filter((q) => {
      const t = topicOf.get(q.topic);
      return t && `${t.subject}-${t.unit}` === k && (st === "todo" ? !q.status : q.status === st);
    }).length;

  const set = (id: string, status: Question["status"]) => {
    onChange(id, status);
    send("POST", "/api/qcheck", {qid: id, status}, {key: `qcheck:${id}`});
  };

  return (
    <div className="sheet check">
      <div className="sheethead">
        <h1>Quiz questions</h1>
        <button className="chip" onClick={onClose}>Done</button>
      </div>
      <p className="note">
        I drafted these from your videos' narration. The right answer is marked; in the feed the options are shuffled.
        Keep the good ones, drop the rest. <b>⚠</b> marks a fact to check against your notes.
      </p>
      <div className="row units wrap">
        {data.units.map((u) => {
          const k = `${u.subject}-${u.unit}`;
          const left = count(k, "todo");
          return (
            <button key={k} className={`chip small ${u.subject}${unit === k ? " on" : ""}`} onClick={() => setUnit(k)}>
              {u.subjectName} U{u.unit}{left ? ` · ${left}` : " ✓"}
            </button>
          );
        })}
      </div>
      <div className="row tabs">
        {(["todo", "ok", "no"] as Tab[]).map((t) => (
          <button key={t} className={`chip small${tab === t ? " on" : ""}`} onClick={() => setTab(t)}>
            {t === "todo" ? "To check" : t === "ok" ? "Kept" : "Dropped"} ({count(unit, t)})
          </button>
        ))}
      </div>
      {shown.length === 0 && <p className="note">{tab === "todo" ? "All checked in this unit." : "None here."}</p>}
      {shown.length > 0 && tab === "todo" && (
        <button className="keepall" onClick={() => shown.forEach((q) => set(q.id, "ok"))}>
          Keep all {shown.length} in this unit
        </button>
      )}
      <ul className="qlist">
        {shown.map((q) => (
          <li key={q.id} className="qitem">
            <div className="qtopic">{topicOf.get(q.topic)?.name}{q.check && <span className="warn">⚠ check your notes</span>}</div>
            <div className="qq">{q.q}</div>
            <ol className="qopts">
              {q.options.map((o, i) => <li key={i} className={i === 0 ? "right" : ""}>{i === 0 ? "✓ " : ""}{o}</li>)}
            </ol>
            {q.why && <div className="qwhy">{q.why}</div>}
            {(() => {
              const c = q.src?.clip ? data.clips.find((x) => x.id === q.src!.clip) : null;
              return c && q.src ? (
                <div className="qsrcline">📍 {data.videos[c.video]?.title ?? c.title} · {fmt(q.src.at)}: “{q.src.text}”</div>
              ) : <div className="qsrcline none">📍 Not found in your videos yet</div>;
            })()}
            <div className="qbtns">
              {q.status !== "ok" && <button className="keep" onClick={() => set(q.id, "ok")}>Keep</button>}
              {q.status !== "no" && <button className="drop" onClick={() => set(q.id, "no")}>Drop</button>}
              {q.status && <button className="undo" onClick={() => set(q.id, null)}>Undo</button>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
