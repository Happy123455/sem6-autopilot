// On Home: flashcards made from your recorded lectures (only the few most important things), their key words
// (tap one to search), and a box for topics you don't know. Everything here also steers the feed: a card you
// mark "Again" or a topic in the box lifts that topic, and the Mac searches YouTube for popular shorts on it.
import {useCallback, useEffect, useMemo, useState} from "react";
import {getJSON, macReady, macUrl, send} from "./net";

type Card = {id: string; lecture: string; subject: string; at: number | null; q: string; a: string; topic: string | null; topicName: string | null; by?: "notebooklm" | "ai"; mark: "know" | "again" | null; markedAt: number | null};
type Lec = {lecture: string; subject: string; title: string; at: number | null; relevant: boolean | null; keywords: string[]; topics: {id: string; name: string}[]; error: string | null};
type Weak = {id: string; text: string; topic: string | null; topicName: string | null; at: number; done_at: number | null; search: {status: string; added: number} | null};
type StudyData = {cards: Card[]; lectures: Lec[]; weak: Weak[]; focus: {id: string; name: string; w: number; why: string}[]; pending: number; running: boolean; error: string; ai: boolean};

const AGAIN_AFTER = 3 * 3600e3; // a card you didn't know comes back after 3 hours

export function Study({onSearch}: {onSearch: (q: string) => void}) {
  const [d, setD] = useState<StudyData | null>(null);
  const [flip, setFlip] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const load = useCallback(() => { getJSON<StudyData>("/api/study").then(setD).catch(() => {}); }, []);
  useEffect(() => { load(); const t = setInterval(load, 5 * 60e3); return () => clearInterval(t); }, [load]);

  // the deck: cards not marked yet (newest lecture first), then ones you didn't know that are due again
  const deck = useMemo(() => {
    if (!d) return [];
    const now = Date.now();
    const fresh = d.cards.filter((c) => !c.mark);
    const again = d.cards.filter((c) => c.mark === "again" && now - (c.markedAt || 0) > AGAIN_AFTER);
    return [...fresh, ...again];
  }, [d]);
  const card = deck[0];
  const mark = (c: Card, m: "know" | "again") => {
    send("POST", "/api/study/mark", {id: c.id, mark: m, topic: c.topic}, {key: `card:${c.id}`});
    setFlip(false);
    setD((x) => x && {...x, cards: x.cards.map((y) => (y.id === c.id ? {...y, mark: m, markedAt: Date.now()} : y))});
  };

  const add = async () => {
    const t = text.trim();
    if (t.length < 3 || busy) return;
    if (!macReady()) { setMsg("The Mac isn't reachable right now."); return; }
    setBusy(true); setMsg("");
    const r = await fetch(macUrl("/api/weak"), {method: "POST", headers: {"content-type": "application/json"}, body: JSON.stringify({text: t})})
      .then((x) => x.json()).catch(() => ({ok: false, error: "Can't reach the Mac."}));
    setBusy(false);
    if (!r.ok) { setMsg(r.error || "Couldn't add it."); return; }
    setText("");
    setMsg(r.topic ? `Filed under “${r.topicName}”. Searching YouTube for popular shorts on it; they show up in your feed once checked.`
      : "Saved, but it isn't a DRCS or PPV topic, so there are no shorts for it in the feed.");
    load();
  };
  const weakSet = (w: Weak, body: {done?: boolean; removed?: boolean}) => {
    send("POST", "/api/weak/done", {id: w.id, ...body});
    setD((x) => x && {...x, weak: body.removed ? x.weak.filter((y) => y.id !== w.id) : x.weak.map((y) => (y.id === w.id ? {...y, done_at: body.done ? Date.now() : null} : y))});
  };

  if (!d) return null;
  const known = d.cards.filter((c) => c.mark === "know").length;
  const recent = d.lectures.filter((l) => l.relevant && l.keywords.length).slice(0, 3);
  const open = d.weak.filter((w) => !w.done_at);
  const learned = d.weak.filter((w) => w.done_at);
  const wstatus = (w: Weak) => !w.topic ? "Not a DRCS / PPV topic: no shorts"
    : !w.search ? "Waiting to search" : w.search.status === "queued" ? "Searching YouTube… (runs when today's quota allows)"
    : w.search.added ? `${w.search.added} short${w.search.added === 1 ? "" : "s"} found: in your feed once the AI check passes them` : "Searched: nothing popular enough yet";

  return (
    <section className="study">
      <div className="studyhead">
        <h3>🧠 Flashcards from your lectures</h3>
        {d.cards.length > 0 && <small>{known} of {d.cards.length} known</small>}
      </div>
      {card ? (
        <div className={`fcard ${card.subject}${flip ? " flip" : ""}`} onClick={() => setFlip((f) => !f)}>
          <div className="fmeta"><span>{card.lecture}</span>{card.by === "notebooklm" && <span className="tag">NotebookLM</span>}{card.topicName && <span className="tag">{card.topicName}</span>}<span className="grow" /><span>{deck.length} left</span></div>
          <p className="fq">{card.q}</p>
          {flip ? <p className="fa">{card.a}</p> : <p className="fhint">Tap to see the answer</p>}
          {flip && (
            <div className="fbtns" onClick={(e) => e.stopPropagation()}>
              <button className="chip again" onClick={() => mark(card, "again")}>✗ Again</button>
              <button className="chip know" onClick={() => mark(card, "know")}>✓ Know it</button>
            </div>
          )}
        </div>
      ) : (
        <p className="note">{d.cards.length ? "All cards done for now. Ones you didn't know come back in a few hours."
          : d.pending ? `Making cards for ${d.pending} lecture${d.pending === 1 ? "" : "s"}…` : "Cards appear here after a lecture is recorded and summarised."}
          {!d.ai && " (Needs GEMINI_API_KEY on the Mac.)"}</p>
      )}

      {recent.length > 0 && (
        <div className="kwrows">
          {recent.map((l) => (
            <div key={l.lecture} className="kwrow">
              <small>{l.title}</small>
              <div className="kws">{l.keywords.map((k) => <button key={k} className="chip small" onClick={() => onSearch(k)}>{k}</button>)}</div>
            </div>
          ))}
        </div>
      )}

      <div className="studyhead"><h3>❓ Topics I don't know</h3></div>
      <form className="weakform" onSubmit={(e) => { e.preventDefault(); add(); }}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. sinking fund, punching shear, Intze tank" maxLength={120} />
        <button className="chip on" disabled={busy || text.trim().length < 3}>{busy ? "Adding…" : "Add"}</button>
      </form>
      {msg && <p className="note ok">{msg}</p>}
      {open.map((w) => (
        <div key={w.id} className="weakrow">
          <div className="sgtext"><b>{w.text}</b><small>{w.topicName ? `${w.topicName} · ` : ""}{wstatus(w)}</small></div>
          <button className="chip small" onClick={() => weakSet(w, {done: true})}>Learned ✓</button>
          <button className="iconbtn x" onClick={() => weakSet(w, {removed: true})} aria-label="Remove">✕</button>
        </div>
      ))}
      {learned.length > 0 && <p className="note">Learned: {learned.map((w) => w.text).join(", ")}</p>}

      {d.focus.length > 0 && (
        <p className="note focusline">🎯 Your feed leans towards: {d.focus.slice(0, 4).map((f) => f.name).join(" · ")}</p>
      )}
    </section>
  );
}
