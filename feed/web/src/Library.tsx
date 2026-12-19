// History and playlists, laid out like YouTube's: shelves at the top of the You tab, a History page grouped by day,
// and a page for each playlist with Play all / Shuffle.
import {useMemo, useState} from "react";
import {useBack} from "./screen";
import {createPortal} from "react-dom";
import {Entry, fmtLen, fmtViews} from "./catalog";
import {Views} from "./model";
import {Icon} from "./icons";
import {useLikes} from "./likes";
import {
  LIKED, Playlist, WATCH_LATER, Watched, createPlaylist, dayLabel, deletePlaylist, hideFromHistory, historyOf, likeItemOf, moveIn,
  playlist, playlists, renamePlaylist, toggleIn, useLibrary,
} from "./libstore";
import {MenuButton, MenuItem, MenuSheet} from "./Yt";

export type ListRef = {id: string; title: string; keys: string[]};
type Open = (e: Entry, from?: {title: string; list: Entry[]}) => void;
type Play = (list: ListRef, start?: string) => void;

const byKey = (catalog: Entry[]) => new Map(catalog.map((e) => [e.key, e]));

/** "Liked videos": everything you gave 👍 or more, newest like first. */
function likedEntries(catalog: Entry[], likes: Map<string, [number, number]>): Entry[] {
  return catalog
    .map((e) => ({e, l: likes.get(likeItemOf(e))}))
    .filter((x) => x.l && x.l[0] > 0).sort((a, b) => b.l![1] - a.l![1]).map((x) => x.e);
}

/** A playlist's entries (things no longer in your catalogue are skipped). */
export function listEntries(id: string, catalog: Entry[], likes: Map<string, [number, number]>): {p: Playlist; entries: Entry[]} | null {
  if (id === LIKED) {
    const entries = likedEntries(catalog, likes);
    return {p: {id: LIKED, name: "Liked videos", items: entries.map((e) => e.key), at: 0}, entries};
  }
  const p = playlist(id);
  if (!p) return null;
  const m = byKey(catalog);
  return {p, entries: p.items.map((k) => m.get(k)).filter((e): e is Entry => !!e)};
}

function Thumb({e, seen}: {e: Entry; seen?: number}) {
  return (
    <div className="thumb">
      {e.thumb && <img src={e.thumb} alt="" loading="lazy" decoding="async" />}
      <span className="len">{e.vertical ? "SHORTS" : fmtLen(e.secs)}</span>
      {seen !== undefined && seen > 0.02 && <span className="watched"><i style={{width: `${Math.min(100, seen * 100)}%`}} /></span>}
    </div>
  );
}

/** One row: thumbnail on the left, title and channel on the right, ⋮ at the end. */
function LRow({e, seen, onOpen, extra, lead}: {e: Entry; seen?: number; onOpen: () => void; extra?: MenuItem[]; lead?: React.ReactNode}) {
  const c = e.clips[0];
  return (
    <div role="button" tabIndex={0} className="lrow" onClick={onOpen}>
      {lead}
      <Thumb e={e} seen={seen} />
      <div className="lrtext">
        <div className="vtitle">{e.title}</div>
        <div className="vmeta">{e.by}</div>
        {!e.mine && e.views != null && <div className="vmeta">{fmtViews(e.views)}</div>}
      </div>
      <MenuButton ekey={e.key} extra={extra} item={likeItemOf(e)} title={e.title}
        yt={c.yt ? {id: c.yt.id, title: e.title, vertical: e.vertical} : undefined} />
    </div>
  );
}

/** A playlist's cover: its first video, with the count over the side like YouTube's. */
function Cover({entries, icon}: {entries: Entry[]; icon?: string}) {
  const t = entries.find((e) => e.thumb)?.thumb;
  return (
    <div className="pcover">
      <span className="pstack" />
      <div className="thumb">
        {t ? <img src={t} alt="" loading="lazy" decoding="async" /> : <span className="pempty"><Icon name={icon || "list"} size={30} /></span>}
        <span className="pcount"><Icon name="list" size={16} />{entries.length}</span>
      </div>
    </div>
  );
}

/** The top of the You tab: History and Playlists, each a shelf with "View all". */
export function LibraryShelves({catalog, views, lastAt, ver, onHistory, onList, onOpen}: {
  catalog: Entry[]; views: Views; lastAt: Record<string, Map<number, number>>; ver: number;
  onHistory: () => void; onList: (id: string) => void; onOpen: Open;
}) {
  useLibrary();
  const likes = useLikes();
  const recent = useMemo(() => historyOf(catalog, lastAt, views).slice(0, 15), [catalog, lastAt, views, ver]); // eslint-disable-line react-hooks/exhaustive-deps
  const [naming, setNaming] = useState(false);
  const lists = [listEntries(LIKED, catalog, likes)!, ...playlists().map((p) => listEntries(p.id, catalog, likes)!)].filter(Boolean);
  return (
    <div className="libshelves">
      <section className="section">
        <h3>History<button className="linkbtn seeall" onClick={onHistory}>View all</button></h3>
        {recent.length ? (
          <div className="shelf">
            {recent.map(({e, seen}) => (
              <button key={e.key} className="libcard" onClick={() => onOpen(e, {title: "History", list: recent.map((r) => r.e)})}>
                <Thumb e={e} seen={seen} />
                <div className="vtitle">{e.title}</div>
                <div className="vmeta">{e.by}</div>
              </button>
            ))}
          </div>
        ) : <p className="note libnote">Videos you watch will show up here.</p>}
      </section>
      <section className="section">
        <h3>Playlists
          <button className="iconbtn seeall" onClick={() => setNaming(true)} aria-label="New playlist"><Icon name="plus" /></button>
        </h3>
        <div className="shelf">
          {lists.map(({p, entries}) => (
            <button key={p.id} className="libcard pl" onClick={() => onList(p.id)}>
              <Cover entries={entries} icon={p.id === LIKED ? "like" : p.id === WATCH_LATER ? "clock" : "list"} />
              <div className="vtitle">{p.name}</div>
              <div className="vmeta">{p.id === LIKED || p.id === WATCH_LATER ? "Private" : "Playlist"} · {entries.length} video{entries.length === 1 ? "" : "s"}</div>
            </button>
          ))}
        </div>
      </section>
      {naming && <NameSheet title="New playlist" onDone={(n) => { const p = createPlaylist(n); setNaming(false); onList(p.id); }} onClose={() => setNaming(false)} />}
    </div>
  );
}

function NameSheet({title, start = "", onDone, onClose}: {title: string; start?: string; onDone: (name: string) => void; onClose: () => void}) {
  useBack(true, onClose);
  const [name, setName] = useState(start);
  return createPortal(
    <div className="sheetbg" onClick={(e) => { e.stopPropagation(); onClose(); }}>
      <div className="bsheet menusheet savesheet" onClick={(e) => e.stopPropagation()}>
        <div className="grabber" />
        <div className="savehead"><b>{title}</b></div>
        <div className="newpl">
          <input autoFocus value={name} maxLength={150} placeholder="Name your playlist" onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && name.trim()) onDone(name); }} />
          <div className="newplbtns">
            <button className="chip small" onClick={onClose}>Cancel</button>
            <button className="chip small on" disabled={!name.trim()} onClick={() => onDone(name)}>{start ? "Save" : "Create"}</button>
          </div>
        </div>
      </div>
    </div>,
    document.querySelector(".app") ?? document.body,
  );
}

/** Watch history, like YouTube's: grouped by day, Shorts in a shelf of their own, search, remove one, clear all. */
export function HistoryPage({catalog, views, lastAt, ver, onBack, onOpen}: {
  catalog: Entry[]; views: Views; lastAt: Record<string, Map<number, number>>; ver: number; onBack: () => void; onOpen: Open;
}) {
  useLibrary();
  const [q, setQ] = useState("");
  const [searching, setSearching] = useState(false);
  useBack(searching, () => { setSearching(false); setQ(""); });
  const [menu, setMenu] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const all = historyOf(catalog, lastAt, views);
  const needle = q.trim().toLowerCase();
  const list = needle ? all.filter((w) => `${w.e.title} ${w.e.by}`.toLowerCase().includes(needle)) : all;
  const groups: {day: string; items: Watched[]}[] = [];
  for (const w of list) {
    const day = dayLabel(w.at);
    const g = groups[groups.length - 1];
    if (g && g.day === day) g.items.push(w); else groups.push({day, items: [w]});
  }
  void ver;
  return (
    <div className="libpage">
      <header className="libbar">
        <button className="iconbtn" onClick={onBack} aria-label="Back"><Icon name="back" /></button>
        {searching ? (
          <input className="libsearch" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search watch history" />
        ) : <h1>History</h1>}
        <span className="grow" />
        <button className="iconbtn" onClick={() => { setSearching(!searching); setQ(""); }} aria-label="Search history"><Icon name={searching ? "close" : "search"} /></button>
        <button className="iconbtn" onClick={() => setMenu(true)} aria-label="History options"><Icon name="dots" /></button>
      </header>
      {groups.map((g) => {
        const shorts = g.items.filter((w) => w.e.vertical);
        const rest = g.items.filter((w) => !w.e.vertical);
        return (
          <section key={g.day} className="hday">
            <h2>{g.day}</h2>
            {shorts.length > 0 && (
              <div className="hshorts">
                <div className="hshead"><Icon name="shorts" size={20} filled />Shorts</div>
                <div className="shelf">
                  {shorts.map(({e}) => (
                    <div key={e.key} role="button" tabIndex={0} className="scard" onClick={() => onOpen(e, {title: "History", list: shorts.map((s) => s.e)})}>
                      <div className="sthumb">
                        {e.thumb && <img src={e.thumb} alt="" loading="lazy" decoding="async" />}
                        <div className="sover"><div className="stitle">{e.title}</div><div className="sviews">{fmtViews(e.views)}</div></div>
                        <MenuButton className="onthumb" ekey={e.key} item={likeItemOf(e)} title={e.title}
                          extra={[{icon: "trash", label: "Remove from watch history", run: () => hideFromHistory(e.key)}]}
                          yt={{id: e.clips[0].yt!.id, title: e.title, vertical: true}} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {rest.map(({e, seen}) => (
              <LRow key={e.key} e={e} seen={seen} onOpen={() => onOpen(e)}
                extra={[{icon: "trash", label: "Remove from watch history", run: () => hideFromHistory(e.key)}]} />
            ))}
          </section>
        );
      })}
      {!list.length && <p className="empty">{needle ? "Nothing in your history matches." : "Videos you watch will show up here."}</p>}
      <p className="note libnote">Removing something from history doesn't change your study progress: the seconds you watched still count.</p>
      {menu && <MenuSheet title="History" onClose={() => setMenu(false)}
        items={[{icon: "trash", label: "Clear all watch history", run: () => setConfirm(true)}]} />}
      {confirm && <MenuSheet title="Clear all watch history? Your study progress stays." onClose={() => setConfirm(false)}
        items={[{icon: "trash", label: "Clear watch history", run: () => hideFromHistory("*")}, {icon: "close", label: "Cancel", run: () => {}}]} />}
    </div>
  );
}

/** One playlist: a header with its cover, Play all and Shuffle, then the videos in order. */
export function PlaylistPage({id, catalog, onBack, onPlay}: {id: string; catalog: Entry[]; onBack: () => void; onPlay: Play}) {
  useLibrary();
  const likes = useLikes();
  const [menu, setMenu] = useState(false);
  const [rename, setRename] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const got = listEntries(id, catalog, likes);
  if (!got || got.p.deleted) return (
    <div className="libpage"><header className="libbar"><button className="iconbtn" onClick={onBack} aria-label="Back"><Icon name="back" /></button><h1>Playlist</h1></header>
      <p className="empty">This playlist was deleted.</p></div>
  );
  const {p, entries} = got;
  const own = id !== LIKED && id !== WATCH_LATER;
  const ref: ListRef = {id, title: p.name, keys: entries.map((e) => e.key)};
  const shuffled = (): ListRef => {
    const k = [...ref.keys];
    for (let i = k.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [k[i], k[j]] = [k[j], k[i]]; }
    return {...ref, keys: k};
  };
  const cover = entries.find((e) => e.thumb)?.thumb;
  return (
    <div className="libpage">
      <header className="libbar">
        <button className="iconbtn" onClick={onBack} aria-label="Back"><Icon name="back" /></button>
        <span className="grow" />
        {own && <button className="iconbtn" onClick={() => setMenu(true)} aria-label="Playlist options"><Icon name="dots" /></button>}
      </header>
      <div className="plhero">
        {cover && <div className="plbg" style={{backgroundImage: `url("${cover}")`}} />}
        <div className="plinner">
          <Cover entries={entries} />
          <h1>{p.name}</h1>
          <div className="vmeta">{own ? "Playlist" : "Private"} · {entries.length} video{entries.length === 1 ? "" : "s"}</div>
          <div className="plbtns">
            <button className="playall" disabled={!entries.length} onClick={() => onPlay(ref)}><Icon name="play" size={20} />Play all</button>
            <button className="apill" disabled={!entries.length} onClick={() => onPlay(shuffled())}><Icon name="shuffle" size={20} />Shuffle</button>
          </div>
        </div>
      </div>
      {entries.map((e, i) => (
        <LRow key={e.key} e={e} onOpen={() => onPlay(ref, e.key)} lead={<span className="plno">{i + 1}</span>}
          extra={id === LIKED ? [] : [
            {icon: "trash", label: `Remove from ${p.name}`, run: () => toggleIn(id, e.key, false)},
            {icon: "up", label: "Move to top", run: () => moveIn(id, e.key, "top")},
            {icon: "down", label: "Move to bottom", run: () => moveIn(id, e.key, "bottom")},
          ]} />
      ))}
      {!entries.length && (
        <p className="empty">{id === LIKED ? "Videos you like (👍, 😍, 🔥) show up here." : "Nothing here yet. Tap ⋮ on any video and choose “Save to playlist”."}</p>
      )}
      {menu && <MenuSheet title={p.name} onClose={() => setMenu(false)} items={[
        {icon: "edit", label: "Rename playlist", run: () => setRename(true)},
        {icon: "trash", label: "Delete playlist", run: () => setConfirm(true)},
      ]} />}
      {rename && <NameSheet title="Rename playlist" start={p.name} onDone={(n) => { renamePlaylist(id, n); setRename(false); }} onClose={() => setRename(false)} />}
      {confirm && <MenuSheet title={`Delete “${p.name}”? The videos stay in your library.`} onClose={() => setConfirm(false)} items={[
        {icon: "trash", label: "Delete playlist", run: () => { deletePlaylist(id); onBack(); }},
        {icon: "close", label: "Cancel", run: () => {}},
      ]} />}
    </div>
  );
}
