// The desktop frame, like YouTube in a browser: the masthead (menu, logo, search) and the left menu.
// On a phone both are hidden by CSS and the bottom tabs are used instead.
import {Data, Filter, unitTopics} from "./model";
import {DEFAULT_OPTS, Opts} from "./catalog";
import {Icon, Logo} from "./icons";
import {SyncChip} from "./Sync";
import {isApp} from "./net";
import {useEffect, useRef, useState} from "react";
import {useBack} from "./screen";

export type Tab = "home" | "shorts" | "review" | "planner" | "you" | "news";
export type PlannerPage = "mcq" | "map";

export function Masthead({query, onQuery, onMenu, onHome, muted, onSound}: {
  query: string; onQuery: (q: string) => void; onMenu: () => void; onHome: () => void; muted: boolean; onSound: () => void;
}) {
  return (
    <header className="masthead">
      <div className="mstart">
        <button className="iconbtn" onClick={onMenu} aria-label="Menu"><Icon name="menu" /></button>
        <button className="logobtn" onClick={onHome} aria-label="Home"><Logo /></button>
      </div>
      <form className="msearch" onSubmit={(e) => e.preventDefault()} role="search">
        <input value={query} onChange={(e) => onQuery(e.target.value)} placeholder="Search topics, videos, channels" />
        {query && <button type="button" className="iconbtn" onClick={() => onQuery("")} aria-label="Clear"><Icon name="close" size={20} /></button>}
        <button type="submit" className="msbtn" aria-label="Search"><Icon name="search" size={20} /></button>
      </form>
      <div className="mend">
        <SyncChip />
        {muted && <button className="chip small soundchip" onClick={onSound}>🔇 Sound</button>}
      </div>
    </header>
  );
}

type GuideProps = {
  data: Data; tab: Tab; watching: boolean; mini: boolean; reviewCount: number; planner: PlannerPage;
  filter: Filter; opts: Opts;
  onTab: (t: Tab) => void; onPlanner: (p: PlannerPage) => void; onFilter: (f: Filter) => void; onOpts: (o: Opts) => void;
};

export function Guide({data, tab, watching, mini, reviewCount, planner, filter, opts, onTab, onPlanner, onFilter, onOpts}: GuideProps) {
  const on = (t: Tab) => !watching && tab === t;
  const Item = ({icon, label, active, onClick, badge}: {icon: string; label: string; active: boolean; onClick: () => void; badge?: number}) => (
    <button className={`gitem${active ? " on" : ""}`} onClick={onClick} title={label}>
      <Icon name={icon} filled={active} />
      <span>{label}</span>
      {!!badge && <b className="gbadge">{badge > 99 ? "99+" : badge}</b>}
    </button>
  );
  const home = () => onTab("home");
  const explore = (o: Partial<Opts>) => { onOpts({...DEFAULT_OPTS, ...o}); home(); };
  const isOpts = (o: Partial<Opts>) => tab === "home" && JSON.stringify({...DEFAULT_OPTS, ...o}) === JSON.stringify(opts);
  if (mini) {
    return (
      <nav className="guide mini">
        <Item icon="home" label="Home" active={on("home")} onClick={home} />
        <Item icon="shorts" label="Shorts" active={on("shorts")} onClick={() => onTab("shorts")} />
        <Item icon="review" label="Review" active={on("review")} onClick={() => onTab("review")} badge={reviewCount} />
        <Item icon="news" label="News" active={on("news")} onClick={() => onTab("news")} />
        <Item icon="planner" label="Planner" active={on("planner")} onClick={() => onTab("planner")} />
        <Item icon="you" label="You" active={on("you")} onClick={() => onTab("you")} />
      </nav>
    );
  }
  return (
    <nav className="guide">
      <Item icon="home" label="Home" active={on("home") && filter.subject === "all"} onClick={() => { onFilter({subject: "all", unit: 0}); home(); }} />
      <Item icon="shorts" label="Shorts" active={on("shorts")} onClick={() => onTab("shorts")} />
      <Item icon="review" label="Review" active={on("review")} onClick={() => onTab("review")} badge={reviewCount} />
      <Item icon="news" label="News" active={on("news")} onClick={() => onTab("news")} />
      <hr />
      <h4>Study</h4>
      <Item icon="planner" label="MCQ planner" active={on("planner") && planner === "mcq"} onClick={() => { onPlanner("mcq"); onTab("planner"); }} />
      <Item icon="map" label="Syllabus map" active={on("planner") && planner === "map"} onClick={() => { onPlanner("map"); onTab("planner"); }} />
      <Item icon="you" label="My progress" active={on("you")} onClick={() => onTab("you")} />
      <Item icon="history" label="Continue watching" active={isOpts({watched: "partly"})} onClick={() => explore({watched: "partly"})} />
      <hr />
      <h4>Explore</h4>
      <Item icon="fire" label="Spicy" active={isOpts({features: ["spicy"]})} onClick={() => explore({features: ["spicy"]})} />
      <Item icon="trend" label="Trending" active={isOpts({features: ["trending"], sort: "views"})} onClick={() => explore({features: ["trending"], sort: "views"})} />
      <Item icon="cube" label="3D animated" active={isOpts({features: ["3d"], sort: "views"})} onClick={() => explore({features: ["3d"], sort: "views"})} />
      <Item icon="eye" label="Most viewed" active={isOpts({source: "youtube", sort: "views"})} onClick={() => explore({source: "youtube", sort: "views"})} />
      {[...new Set(data.units.map((u) => u.subject))].map((s) => {
        const units = data.units.filter((u) => u.subject === s);
        return (
          <div key={s}>
            <hr />
            <h4>{units[0]?.subjectName ?? s.toUpperCase()}</h4>
            {units.map((u) => {
              const open = filter.subject === s && filter.unit === u.unit;
              return (
                <div key={u.unit} className={`gunit${open ? " open" : ""}`}>
                  <button className={`gitem unit${on("home") && open && !filter.topic ? " on" : ""}`}
                    onClick={() => { onFilter(open && on("home") && !filter.topic ? {subject: s, unit: 0} : {subject: s, unit: u.unit}); home(); }} title={u.name}>
                    <span className={`uchip ${s}`}>{u.unit}</span>
                    <span>{u.name}</span>
                    <span className="gcaret" aria-hidden>▸</span>
                  </button>
                  <div className="gtopics"><div>
                    {open && unitTopics(data, s, u.unit).map((t, i) => (
                      <button key={t.id} className={`gtopic${filter.topic === t.id ? " on" : ""}`} style={{animationDelay: `${i * 30}ms`}}
                        onClick={() => { onFilter({subject: s, unit: u.unit, topic: filter.topic === t.id ? undefined : t.id}); home(); }} title={t.name}>
                        {t.name}
                      </button>
                    ))}
                  </div></div>
                </div>
              );
            })}
          </div>
        );
      })}
      <p className="gfoot">Syllabus Shorts · your own videos and YouTube shorts, on your Mac</p>
    </nav>
  );
}

/** The MCQ planner and the syllabus map (your two dashboards), hosted on the Mac. */
// The planner pages stay loaded after the first visit (both of them once both are opened), hidden while you're
// elsewhere, so coming back is instant; App drops them a few minutes after you leave the Planner tab.
export function Planner({page, onPage, hidden}: {page: PlannerPage; onPage: (p: PlannerPage) => void; hidden?: boolean}) {
  const [seen, setSeen] = useState<PlannerPage[]>([page]);
  useEffect(() => { setSeen((x) => x.includes(page) ? x : [...x, page]); }, [page]);
  // the planner's full-screen infographic viewer: the phone's Back button closes it instead of leaving the planner
  const frame = useRef<HTMLIFrameElement>(null);
  const [viewer, setViewer] = useState(false);
  useEffect(() => {
    const on = (e: MessageEvent) => { if (e.source === frame.current?.contentWindow && typeof e.data?.ssViewer === "boolean") setViewer(e.data.ssViewer); };
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  }, []);
  useBack(viewer, () => { frame.current?.contentWindow?.postMessage({ssViewerClose: true}, "*"); setViewer(false); });
  return (
    <div className="planner" style={hidden ? {display: "none"} : undefined}>
      <div className="plbar">
        <button className={`chip small${page === "mcq" ? " on" : ""}`} onClick={() => onPage("mcq")}>MCQ planner</button>
        <button className={`chip small${page === "map" ? " on" : ""}`} onClick={() => onPage("map")}>Syllabus map</button>
        {!isApp && <a className="linkbtn plopen" href={`/planner/${page}.html`} target="_blank" rel="noreferrer">Open full page</a>}
      </div>
      {seen.map((p) => (
        <iframe key={p} ref={p === page ? frame : undefined} src={`/planner/${p}.html`} allow="autoplay; encrypted-media; fullscreen" allowFullScreen title={p === "mcq" ? "MCQ planner" : "Syllabus map"}
          style={p === page ? undefined : {display: "none"}} />
      ))}
    </div>
  );
}
