import {Data, Filter, unitTopics} from "./model";

/** Subject chips, then the units of the chosen subject; a chosen unit opens a row of its topics.
 * Compact: units as a small dropdown (Shorts, Review). */
export function Chips({data, filter, onFilter, compact, topicChip}: {data: Data; filter: Filter; onFilter: (f: Filter) => void; compact?: boolean; topicChip?: boolean}) {
  const units = filter.subject === "all" ? [] : data.units.filter((u) => u.subject === filter.subject);
  return (
    <div className={`chips${compact ? " compact" : ""}`}>
      {["all", ...new Set(data.units.map((u) => u.subject))].map((s) => (
        <button key={s} className={`chip small ${s}${filter.subject === s ? " on" : ""}`} onClick={() => onFilter({subject: s, unit: 0})}>
          {s === "all" ? "All" : s.toUpperCase()}
        </button>
      ))}
      {units.length > 0 && compact && (
        <select className="chip small unitsel" value={filter.unit} onChange={(e) => onFilter({subject: filter.subject, unit: Number(e.target.value)})}>
          <option value={0}>All units</option>
          {units.map((u) => <option key={u.unit} value={u.unit}>Unit {u.unit}: {u.name}</option>)}
        </select>
      )}
      {topicChip && filter.topic && (
        <button className="chip small on topicon" onClick={() => onFilter({subject: filter.subject, unit: filter.unit})} title="Show all topics">
          {data.topics.find((t) => t.id === filter.topic)?.name ?? "Topic"} ✕
        </button>
      )}
      {units.length > 0 && !compact && (
        <>
          <span className="chipsep" />
          {units.map((u) => (
            <button key={u.unit} className={`chip small${filter.unit === u.unit ? " on" : ""}`} onClick={() => onFilter({subject: filter.subject, unit: filter.unit === u.unit ? 0 : u.unit})}>
              Unit {u.unit}
            </button>
          ))}
        </>
      )}
    </div>
  );
}

/** The chosen unit's topics, sliding in under the chips (Home). */
export function TopicRow({data, filter, onFilter}: {data: Data; filter: Filter; onFilter: (f: Filter) => void}) {
  const topics = filter.subject !== "all" && filter.unit ? unitTopics(data, filter.subject, filter.unit) : [];
  if (!topics.length) return null;
  return (
      <div className="chips topicrow" key={`${filter.subject}-${filter.unit}`}>
        <button className={`chip small${!filter.topic ? " on" : ""}`} style={{animationDelay: "0ms"}} onClick={() => onFilter({...filter, topic: undefined})}>All topics</button>
        {topics.map((t, i) => (
          <button key={t.id} className={`chip small${filter.topic === t.id ? " on" : ""}`} style={{animationDelay: `${(i + 1) * 35}ms`}}
            onClick={() => onFilter({...filter, topic: filter.topic === t.id ? undefined : t.id})}>{t.name}</button>
        ))}
      </div>
  );
}
