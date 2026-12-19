// YouTube-style pieces shared by Home, Shorts and the watch page: the ⋮ menu sheet, comments, share,
// counts written like YouTube writes them (12K, 1.2M).
import {ReactNode, useEffect, useRef, useState} from "react";
import {useBack} from "./screen";
import {createPortal} from "react-dom";
import {fmtAge, fmtViews} from "./catalog";
import {Icon} from "./icons";
import {LEVELS, likeOf, setLike, useLikes} from "./likes";
import {getJSON, openExternal} from "./net";
import {WATCH_LATER, createPlaylist, isIn, playlists, toggleIn, useLibrary} from "./libstore";

/** 12K, 1.2M: a count without the word "views" */
export const fmtCount = (n: number | null | undefined) => (n == null ? "" : fmtViews(n).replace(" views", ""));

/** Share a YouTube link (the phone's share sheet; the clipboard on a computer). */
export async function shareLink(url: string, title: string): Promise<string> {
  try {
    if (navigator.share) { await navigator.share({title, url}); return ""; }
    await navigator.clipboard.writeText(url);
    return "Link copied";
  } catch { return ""; }
}

export type MenuItem = {icon: string; label: string; on?: boolean; run: () => void};

/** The ⋮ menu: a sheet from the bottom, like YouTube's. */
export function MenuSheet({title, items, onClose, children}: {title?: string; items: MenuItem[]; onClose: () => void; children?: ReactNode}) {
  useBack(true, onClose);
  return createPortal(
    // React passes portal events up to the card the ⋮ sits in: stop them here, or a tap in the menu would also open the video
    <div className="sheetbg" onClick={(e) => { e.stopPropagation(); onClose(); }} onPointerDown={(e) => e.stopPropagation()}>
      <div className="bsheet menusheet" onClick={(e) => e.stopPropagation()}>
        <div className="grabber" />
        {title && <div className="menutitle">{title}</div>}
        {children}
        {items.map((m) => (
          <button key={m.label} className={`menuitem${m.on ? " on" : ""}`} onClick={() => { m.run(); onClose(); }}>
            <Icon name={m.icon} filled={m.on} /><span>{m.label}</span>
          </button>
        ))}
      </div>
    </div>,
    document.querySelector(".app") ?? document.body,
  );
}

/** The menu items every video gets: how much you like it, then share / open on YouTube. */
export function videoMenu(item: string, yt?: {id: string; title: string; vertical?: boolean}): MenuItem[] {
  const v = likeOf(item);
  const out: MenuItem[] = LEVELS.filter((l) => l.v > 0).map((l) => ({
    icon: l.v === 1 ? "like" : l.v === 2 ? "heart" : "fire", label: l.v === 1 ? "Like" : l.v === 2 ? "Love it" : "The best", on: v === l.v,
    run: () => setLike(item, v === l.v ? 0 : l.v),
  }));
  out.push({icon: "ban", label: yt ? "Not interested" : "Not for me", on: v < 0, run: () => setLike(item, v < 0 ? 0 : -1)});
  if (yt) {
    const url = yt.vertical ? `https://www.youtube.com/shorts/${yt.id}` : `https://www.youtube.com/watch?v=${yt.id}`;
    out.push({icon: "share", label: "Share", run: () => { shareLink(url, yt.title); }});
    out.push({icon: "ext", label: "Open in YouTube", run: () => openExternal(url)});
  }
  return out;
}

/** The two save items YouTube puts in every ⋮ menu. */
export function saveItems(ekey: string, onSaveTo: () => void): MenuItem[] {
  const wl = isIn(WATCH_LATER, ekey);
  return [
    {icon: "clock", label: wl ? "Remove from Watch later" : "Save to Watch later", run: () => toggleIn(WATCH_LATER, ekey)},
    {icon: "save", label: "Save to playlist", run: onSaveTo},
  ];
}

/** A ⋮ button that opens the video menu. `ekey` (the catalogue key) adds the save items; `extra` goes on top. */
export function MenuButton({item, yt, title, ekey, extra = [], className = ""}: {
  item: string; yt?: {id: string; title: string; vertical?: boolean}; title: string; ekey?: string; extra?: MenuItem[]; className?: string;
}) {
  useLikes();
  useLibrary();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  return (
    <>
      <span role="button" tabIndex={0} className={`dotsbtn ${className}`} aria-label="More actions"
        onClick={(e) => { e.stopPropagation(); e.preventDefault(); setOpen(true); }}>
        <Icon name="dots" size={20} />
      </span>
      {open && <MenuSheet title={title} items={[...extra, ...(ekey ? saveItems(ekey, () => setSaving(true)) : []), ...videoMenu(item, yt)]} onClose={() => setOpen(false)} />}
      {saving && ekey && <SaveSheet ekey={ekey} onClose={() => setSaving(false)} />}
    </>
  );
}

/** YouTube's "Save video to…": a tick for each playlist, and a new playlist at the bottom. */
export function SaveSheet({ekey, onClose}: {ekey: string; onClose: () => void}) {
  useBack(true, onClose);
  useLibrary();
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");
  const make = () => { if (!name.trim()) return; createPlaylist(name, ekey); setName(""); setNaming(false); };
  return createPortal(
    <div className="sheetbg" onClick={(e) => { e.stopPropagation(); onClose(); }} onPointerDown={(e) => e.stopPropagation()}>
      <div className="bsheet menusheet savesheet" onClick={(e) => e.stopPropagation()}>
        <div className="grabber" />
        <div className="savehead"><b>Save video to…</b><button className="linkbtn" onClick={onClose}>Done</button></div>
        {playlists().map((p) => {
          const on = p.items.includes(ekey);
          return (
            <button key={p.id} className="saverow" onClick={() => toggleIn(p.id, ekey)} aria-pressed={on}>
              <span className={`tick${on ? " on" : ""}`}>{on ? "✓" : ""}</span>
              <span className="savename">{p.name}</span>
              <small>{p.items.length}</small>
            </button>
          );
        })}
        {naming ? (
          <div className="newpl">
            <input autoFocus value={name} maxLength={150} placeholder="Name your playlist" onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") make(); }} />
            <div className="newplbtns">
              <button className="chip small" onClick={() => setNaming(false)}>Cancel</button>
              <button className="chip small on" disabled={!name.trim()} onClick={make}>Create</button>
            </div>
          </div>
        ) : (
          <button className="menuitem" onClick={() => setNaming(true)}><Icon name="plus" /><span>New playlist</span></button>
        )}
      </div>
    </div>,
    document.querySelector(".app") ?? document.body,
  );
}

type Comment = {author: string; avatar: string | null; text: string; likes: number; at: number | null; replies: number};

/** A YouTube short's top comments, as YouTube ranks them (fetched by the Mac, kept a week). */
export function Comments({vid, focus}: {vid: string; focus: boolean}) {
  const [st, setSt] = useState<{loading: boolean; list?: Comment[]; off?: boolean; error?: string}>({loading: true});
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState<Set<number>>(new Set());
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let live = true;
    setSt({loading: true}); setAll(false); setOpen(new Set());
    getJSON<{ok: boolean; list?: Comment[]; off?: boolean; error?: string}>(`/api/yt/comments/${vid}`, {timeout: 12000})
      .then((j) => { if (live) setSt({loading: false, list: j.list, off: j.off, error: j.ok ? undefined : j.error}); })
      .catch(() => { if (live) setSt({loading: false, error: "Comments come from the Mac: connect to it once and they're kept."}); });
    return () => { live = false; };
  }, [vid]);
  useEffect(() => { if (focus) ref.current?.scrollIntoView({block: "start", behavior: "smooth"}); }, [focus, st.loading]);
  const list = st.list || [];
  const shown = all ? list : list.slice(0, 5);
  return (
    <div className="comments" ref={ref}>
      <div className="mslabel">Comments{list.length ? ` · top ${list.length}` : ""}</div>
      {st.loading && <p className="note">Loading comments…</p>}
      {!st.loading && st.off && <p className="note">Comments are turned off for this short.</p>}
      {!st.loading && st.error && <p className="note">{st.error}</p>}
      {!st.loading && !st.off && !st.error && !list.length && <p className="note">No comments yet.</p>}
      {shown.map((m, i) => (
        <div key={i} className="cm">
          {m.avatar ? <img className="cmav" src={m.avatar} alt="" loading="lazy" referrerPolicy="no-referrer" />
            : <span className="cmav">{(m.author.replace(/^@/, "")[0] || "?").toUpperCase()}</span>}
          <div className="cmbody">
            <div className="cmhead">{m.author}{m.at ? ` · ${fmtAge(m.at)}` : ""}</div>
            <div className={`cmtext${open.has(i) ? " open" : ""}`} onClick={() => setOpen((o) => new Set(o).add(i))}>{m.text}</div>
            <div className="cmfoot">
              <span>👍 {m.likes ? fmtViews(m.likes).replace(" views", "") : ""}</span>
              {m.replies > 0 && <span>{m.replies} {m.replies === 1 ? "reply" : "replies"}</span>}
            </div>
          </div>
        </div>
      ))}
      {list.length > 5 && !all && <button className="chip small" onClick={() => setAll(true)}>Show all {list.length}</button>}
    </div>
  );
}

