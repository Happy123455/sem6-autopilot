// "You liked these: search for more like them?" Ideas come from the Mac (channels you liked, plus searches Gemini
// suggests from the titles you liked). Nothing is searched until you tap Yes; each search uses some of the day's
// YouTube quota, and what it finds waits in Review like everything else.
import {useCallback, useEffect, useState} from "react";
import {getJSON, macReady, macUrl} from "./net";

type Sg = {key: string; kind: "channel" | "query"; label: string; why?: string; topic?: string; spicy?: boolean};

export function Suggest({onFound, max = 5}: {onFound?: () => void; max?: number}) {
  const [list, setList] = useState<Sg[]>([]);
  const [left, setLeft] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const load = useCallback(() => {
    if (!macReady()) return;
    getJSON<{list: Sg[]; left: number}>("/api/yt/suggest").then((j) => { setList(j.list || []); setLeft(j.left || 0); }).catch(() => {});
  }, []);
  useEffect(() => { load(); }, [load]);
  const post = (url: string, body: unknown) =>
    fetch(macUrl(url), {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(body)}).then((r) => r.json());

  const yes = async (s: Sg) => {
    setBusy(s.key); setMsg("");
    const r = await post("/api/yt/suggest/run", {key: s.key}).catch(() => ({ok: false, error: "Can't reach the Mac."}));
    setBusy(null);
    setMsg(!r.ok ? r.error || "Search failed." : r.queued ? "Saved. Today's YouTube searches are used up, so it runs first when they reset (1:30 pm), and what it finds waits in Review."
      : r.added ? `Found ${r.added} new short${r.added === 1 ? "" : "s"}: they're waiting in Review.` : "Searched, but nothing new was good enough.");
    if (r.ok && r.added) onFound?.();
    setList((l) => l.filter((x) => x.key !== s.key));
    load();
  };
  const no = (s: Sg) => { post("/api/yt/suggest/dismiss", {key: s.key}).catch(() => {}); setList((l) => l.filter((x) => x.key !== s.key)); };

  if (!list.length && !msg) return null;
  return (
    <section className="suggest">
      <h3>❤️ More like what you liked?</h3>
      <p className="note">Your likes suggest these searches. Nothing is searched until you say yes{left < 1 ? ". Today's searches are used up: a yes now runs first at 1:30 pm" : ""}.</p>
      {msg && <p className="note ok">{msg}</p>}
      {list.slice(0, max).map((s) => (
        <div key={s.key} className="sgrow">
          <span className="sgicon">{s.kind === "channel" ? "📺" : "🔎"}</span>
          <div className="sgtext">
            <b>{s.label}</b>
            {s.why && <small>{s.why}</small>}
          </div>
          <button className="chip small" onClick={() => no(s)} disabled={!!busy}>No</button>
          <button className="chip small on" onClick={() => yes(s)} disabled={!!busy}>{busy === s.key ? "Searching…" : "Yes, search"}</button>
        </div>
      ))}
    </section>
  );
}
