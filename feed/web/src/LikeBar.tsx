// "How much do I like this?": 👎 · 👍 · 😍 · 🔥. Tap one; tap it again to clear. A little burst on tap.
import {useState} from "react";
import {LEVELS, likeOf, setLike, useLikes} from "./likes";

export function LikeBar({item, compact, vertical}: {item: string; compact?: boolean; vertical?: boolean}) {
  useLikes();
  const cur = likeOf(item);
  const [burst, setBurst] = useState(0);
  return (
    <div className={`likebar${compact ? " compact" : ""}${vertical ? " vertical" : ""}`} onClick={(e) => e.stopPropagation()}>
      {LEVELS.map((l) => (
        <button key={l.v} className={`lk${cur === l.v ? " on" : ""}${l.v < 0 ? " down" : ""}`} title={l.label} aria-label={l.label} aria-pressed={cur === l.v}
          onClick={() => { setLike(item, cur === l.v ? 0 : l.v); if (cur !== l.v) setBurst((b) => b + 1); }}>
          <span className="lke" key={cur === l.v ? `on${burst}` : "off"}>{l.emoji}</span>
          {!compact && <span className="lkl">{l.label}</span>}
        </button>
      ))}
    </div>
  );
}
