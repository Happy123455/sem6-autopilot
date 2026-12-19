import {memo, useCallback, useEffect, useLayoutEffect, useRef, useState} from "react";
import {useBack} from "./screen";
import {createPortal} from "react-dom";
import {LikeBar} from "./LikeBar";
import {LEVELS, itemOf, likeOf, setLike, useLikes} from "./likes";
import {fmtAge, fmtViews} from "./catalog";
import {openExternal} from "./net";
import {Comments, SaveSheet, fmtCount, shareLink} from "./Yt";
import {WATCH_LATER, isIn, keyOfClip, toggleIn, useLibrary} from "./libstore";
import {Icon} from "./icons";
import {thumbSrc} from "./media";
import {Clip, Data, Question, SEEN, STARTED, Views, clipSeen, fmt, seenRuns} from "./model";
import {ClipItem, Ctx, Item, NoteItem, QuizItem, markOnce, nextItem, noteQuiz} from "./recommend";
import {playerBox, sideLayout} from "./youtube";
import {OriginPanel, UnitBadge} from "./Origin";

type Props = {
  data: Data; first: Item; views: Views; ver: number;
  active: Clip | null; pos: number;
  /** bumps each time the playing clip reaches its end */
  endTick: number;
  /** go to the next card by itself when a clip ends or a quiz is answered */
  autoScroll: boolean;
  /** The live state the recommender reads (views, answers, questions, filter, skips). */
  ctx: React.MutableRefObject<Ctx>;
  onActive: (c: Clip | null) => void; onScrolling: (b: boolean) => void; onSeek: (frac: number) => void;
  /** Takes a YouTube short out of the feed for good. */
  onRemove: (c: Clip) => void;
  /** Records an answer; returns a clip to show again if it was wrong. */
  onAnswer: (q: Question, chosen: string, correct: boolean, ms: number, sure?: boolean) => {clip: Clip; from?: number} | null;
  /** "…more" opened or closed (the player shrinks to make room for the details) */
  onMore: (open: boolean) => void;
};

const SKIP_MS = 3000; // leaving a clip this fast counts as a skip

/**
 * Full-screen cards with scroll snap, built one ahead as you go. Each time you land on a card,
 * the card after it is decided again from the latest state, so it reflects what you just did.
 * The video itself is one shared player laid over the active card.
 */
export function Feed({data, first, views, ver, active, pos, endTick, autoScroll, ctx, onActive, onScrolling, onSeek, onAnswer, onRemove, onMore}: Props) {
  const box = useRef<HTMLDivElement>(null);
  const idx = useRef(0);
  const arrivedAt = useRef(Date.now());
  const [items, setItems] = useState<Item[]>(() => [{...first, visited: true}]);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  // "…more" open on the card you're on; and when you last touched anything (the feed waits for you)
  const [more, setMoreState] = useState(false);
  const moreTo = useRef<"comments" | undefined>(undefined); // open the sheet at the comments
  const moreRef = useRef(false);
  const setMore = useCallback((m: boolean) => { moreRef.current = m; setMoreState(m); onMore(m); }, [onMore]);
  const touchedAt = useRef(0);
  // where the reel is from: the badge, or a left-to-right swipe, opens the subject's mind map
  const [origin, setOrigin] = useState<Clip | null>(null);
  const openOrigin = useCallback((c: Clip) => setOrigin(c), []);
  const quizNoted = useRef(new Set<string>());
  const BUSY_MS = 4000;

  // land on card i: start its clip (or pause), note a skip, and decide the card after it
  const arrive = useCallback((i: number, from: number) => {
    let its = itemsRef.current;
    const prev = its[from];
    // scrolled past a quiz without answering: quizzes come a little less often
    if (prev?.kind === "quiz" && prev.chosen === null && prev.shownAt !== null && !quizNoted.current.has(prev.key)) {
      quizNoted.current.add(prev.key); noteQuiz(false);
    }
    if (from >= 0 && from < i && prev?.kind === "clip" && !prev.again && Date.now() - arrivedAt.current < SKIP_MS && clipSeen(prev.clip, views) < SEEN) {
      ctx.current.skipped.set(prev.clip.topic, from);
    }
    arrivedAt.current = Date.now();
    if (moreRef.current) setMore(false);
    const it = its[i];
    if (!it) return;
    onActive(it.kind === "clip" ? {...it.clip, from: it.from} : null);
    // keep what you've seen (and a pinned rewatch); re-decide the cards ahead of you
    let lastKept = i;
    its.forEach((x, k) => { if (k > i && (x.visited || (x.kind === "clip" && x.pinned))) lastKept = k; });
    const kept = its.slice(0, lastKept + 1).map((x, k) => {
      if (k !== i) return x;
      if (x.kind === "quiz" && x.shownAt === null) return {...x, visited: true, shownAt: Date.now()};
      return {...x, visited: true};
    });
    // two cards ready ahead, so a quick double swipe never hits the end
    while (kept.length - 1 < i + 2) {
      const next = nextItem(kept, kept.length - 1, {...ctx.current, now: Date.now()});
      if (!next) break;
      kept.push(next);
    }
    setItems(kept);
    // a note in the middle of the feed moves on by itself
    clearTimeout(autoTimer.current);
    if (it.kind === "note" && it.once) markOnce(it.once); // the weekly card and each déjà vu come once
    if (it.kind === "note" && !it.end && !it.stay && autoRef.current) autoTimer.current = window.setTimeout(() => goWhenFree(i, i + 1), 3500);
  }, [ctx, onActive, views, setMore]); // eslint-disable-line react-hooks/exhaustive-deps

  // smooth scroll to card i (auto-advance)
  const autoTimer = useRef(0);
  const autoRef = useRef(autoScroll);
  autoRef.current = autoScroll;
  const goTo = (i: number) => {
    const el = box.current;
    if (!el || i >= itemsRef.current.length) return;
    el.scrollTo({top: i * el.clientHeight, behavior: "smooth"});
  };
  // moving on by itself waits while you're doing something: "more" open, or a tap in the last few seconds
  const goWhenFree = (at: number, to: number) => {
    if (idx.current !== at) return;
    const wait = moreRef.current ? 700 : touchedAt.current + BUSY_MS - Date.now();
    if (wait > 0) { clearTimeout(autoTimer.current); autoTimer.current = window.setTimeout(() => goWhenFree(at, to), Math.max(300, wait)); return; }
    goTo(to);
  };
  // the clip ended: on to the next card
  const firstTick = useRef(endTick);
  useEffect(() => {
    if (endTick === firstTick.current || !autoScroll) return;
    const at = idx.current;
    clearTimeout(autoTimer.current);
    autoTimer.current = window.setTimeout(() => goWhenFree(at, at + 1), 400);
  }, [endTick]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => clearTimeout(autoTimer.current), []);

  useLayoutEffect(() => {
    box.current!.scrollTop = 0;
    arrive(0, -1);
    onScrolling(false);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // the scroll listener is set up once and reads these, so a re-render mid-swipe can't cancel the settle
  const arriveRef = useRef(arrive);
  arriveRef.current = arrive;
  const scrollingRef = useRef(onScrolling);
  scrollingRef.current = onScrolling;
  useEffect(() => {
    const el = box.current!;
    const onScrolling = (b: boolean) => scrollingRef.current(b);
    const arrive = (i: number, from: number) => arriveRef.current(i, from);
    let timer = 0;
    let moving = false;
    const settle = () => {
      moving = false;
      onScrolling(false);
      const i = Math.max(0, Math.min(itemsRef.current.length - 1, Math.round(el.scrollTop / el.clientHeight)));
      if (i !== idx.current) {
        const from = idx.current;
        idx.current = i;
        arrive(i, from);
      }
    };
    const onScroll = () => {
      // tiny scroll jitter (address bar resizing) shouldn't hide the player
      const off = Math.abs(el.scrollTop - idx.current * el.clientHeight);
      if (!moving && off > 24) {
        moving = true;
        onScrolling(true);
      }
      clearTimeout(timer);
      timer = window.setTimeout(settle, 140);
    };
    el.addEventListener("scroll", onScroll, {passive: true});
    return () => {
      el.removeEventListener("scroll", onScroll);
      clearTimeout(timer);
    };
  }, []);

  // Gestures. A left-to-right swipe on a reel opens where it's from. The video floats above the feed (a separate
  // layer), so a swipe that starts on your own video is passed here by App ("ss-swipe") and moves the feed.
  const originRef = useRef(openOrigin);
  originRef.current = openOrigin;
  useEffect(() => {
    const el = box.current!;
    const cur = () => { const it = itemsRef.current[idx.current]; return it?.kind === "clip" ? it.clip : null; };
    const sideways = (dx: number, dy: number) => dx > 70 && Math.abs(dx) > 1.6 * Math.abs(dy);
    let t0: {x: number; y: number} | null = null;
    const start = (e: TouchEvent) => { t0 = {x: e.touches[0].clientX, y: e.touches[0].clientY}; };
    const end = (e: TouchEvent) => {
      if (!t0 || moreRef.current) return;
      const dx = e.changedTouches[0].clientX - t0.x, dy = e.changedTouches[0].clientY - t0.y;
      t0 = null;
      const c = cur();
      if (c && sideways(dx, dy)) originRef.current(c);
    };
    el.addEventListener("touchstart", start, {passive: true});
    el.addEventListener("touchend", end, {passive: true});
    let base = 0;
    const onSwipe = (ev: Event) => {
      const d = (ev as CustomEvent<{phase: "start" | "move" | "end"; dx: number; dy: number; vy: number}>).detail;
      if (moreRef.current) return;
      touchedAt.current = Date.now();
      if (d.phase === "start") { base = el.scrollTop; el.style.scrollSnapType = "none"; return; }
      if (d.phase === "move") { if (Math.abs(d.dy) > Math.abs(d.dx)) el.scrollTop = base - d.dy; return; }
      const c = cur();
      const h = el.clientHeight, i = Math.round(base / h);
      const go = c && sideways(d.dx, d.dy) ? 0 : d.dy < -60 || d.vy < -0.5 ? 1 : d.dy > 60 || d.vy > 0.5 ? -1 : 0;
      const top = Math.max(0, Math.min(itemsRef.current.length - 1, i + go)) * h;
      // glide there first, and only then hand back to scroll snapping (switching it on mid-glide snaps back)
      el.scrollTo({top, behavior: "smooth"});
      let n = 0;
      const back = () => { if (Math.abs(el.scrollTop - top) < 2 || ++n > 40) el.style.scrollSnapType = ""; else setTimeout(back, 30); };
      setTimeout(back, 30);
      if (c && go === 0 && sideways(d.dx, d.dy)) originRef.current(c);
    };
    window.addEventListener("ss-swipe", onSwipe);
    return () => {
      el.removeEventListener("touchstart", start);
      el.removeEventListener("touchend", end);
      window.removeEventListener("ss-swipe", onSwipe);
    };
  }, []);

  const answer = (k: string, chosen: number, sure?: boolean) => {
    const i = itemsRef.current.findIndex((x) => x.key === k);
    const it = itemsRef.current[i];
    if (!it || it.kind !== "quiz" || it.chosen !== null) return;
    if (!quizNoted.current.has(k)) { quizNoted.current.add(k); noteQuiz(true); }
    const correct = chosen === 0; // -1: "I don't know"
    const again = onAnswer(it.q, chosen < 0 ? "(didn't know)" : it.q.options[chosen], correct, it.shownAt ? Date.now() - it.shownAt : 0, chosen < 0 ? false : sure);
    // the app hasn't re-rendered with this answer yet, so hand it to the recommender directly
    const now = Date.now();
    const answers = new Map(ctx.current.answers);
    answers.set(it.q.topic, [...(answers.get(it.q.topic) || []), {qid: it.q.id, topic: it.q.topic, correct, at: now, sure}]);
    const fresh = {...ctx.current, answers, now};
    setItems((cur) => {
      // drop the card that was decided before you answered; a rewatch comes next if you missed it
      const next = cur.slice(0, i + 1).map((x) => (x.key === k && x.kind === "quiz" ? {...x, chosen} : x));
      if (again) {
        const qs = it.q.q.length > 60 ? `${it.q.q.slice(0, 58)}…` : it.q.q;
        next.push({key: `${again.clip.id}#again${Date.now()}`, kind: "clip", clip: again.clip, from: again.from, again: true, pinned: true,
          why: `Explains: ${qs}`});
      } else {
        const n = nextItem(next, i, fresh);
        if (n) next.push(n);
      }
      return next;
    });
    if (autoRef.current) {
      clearTimeout(autoTimer.current);
      touchedAt.current = 0; // answering is the interaction this timer is for
      autoTimer.current = window.setTimeout(() => goWhenFree(i, i + 1), correct ? 2500 : chosen < 0 ? 2500 : 5000);
    }
  };

  return (
    <div className={`feed${more ? " moreopen" : ""}`} ref={box} onPointerDown={() => { touchedAt.current = Date.now(); }}>
      {items.map((it, i) => {
        const near = Math.abs(i - idx.current) <= 2;
        const last = i === items.length - 1;
        if (it.kind === "quiz") return <QuizCard key={it.key} item={it} data={data} onPick={(c, sure) => answer(it.key, c, sure)} last={last} />;
        if (it.kind === "note") return <NoteCard key={it.key} item={it} last={last} />;
        const here = active?.id === it.clip.id && i === idx.current;
        return (
          <Card
            key={it.key}
            item={it}
            near={near}
            data={data}
            views={views}
            ver={near ? ver : 0}
            isActive={here}
            pos={here ? pos : -1}
            onSeek={onSeek}
            onMore={(to) => { if (here) { moreTo.current = to; setMore(true); } }}
            more={here && more}
            onOrigin={openOrigin}
            first={i === 0}
            last={last}
          />
        );
      })}
      {origin && <OriginPanel c={origin} data={data} onClose={() => setOrigin(null)} />}
      {more && (() => {
        const it = items[idx.current];
        return it?.kind === "clip" ? (
          <div onPointerDown={() => { touchedAt.current = Date.now(); }}>
            <MoreSheet item={it} data={data} views={views} focus={moreTo.current} onClose={() => setMore(false)} onRemove={onRemove} />
          </div>
        ) : null;
      })()}
    </div>
  );
}

const Card = memo(function Card({item, near, data, views, isActive, pos, onSeek, onMore, more, onOrigin, first, last}: {
  item: ClipItem; near: boolean; data: Data; views: Views; ver: number; isActive: boolean; pos: number;
  onSeek: (f: number) => void; onMore: (to?: "comments") => void; more: boolean; onOrigin: (c: Clip) => void; first: boolean; last: boolean;
}) {
  const c = item.clip;
  const runs = seenRuns(c, views);
  const len = c.end - c.start;
  const head = pos >= 0 ? Math.max(0, Math.min(1, (pos - c.start) / len)) : -1;
  const img = c.yt ? c.yt.thumb : c.thumb && thumbSrc(c.thumb);
  const unit = data.units.find((u) => u.subject === c.subject && u.unit === c.unit)!;
  const meta = c.yt
    ? [`@${c.yt.channel.replace(/\s+/g, "")}`, fmtViews(c.yt.views ?? null), fmtAge(c.yt.published ?? null)].filter(Boolean).join(" · ")
    : [tagOf(item, views), c.parts > 1 ? `Part ${c.part} of ${c.parts}` : "", `${unit.subjectName} U${c.unit}`].filter(Boolean).join(" · ");
  return (
    <section className={`card ${c.subject}${c.yt ? " yt" : " own"}${sideLayout(c) && !more ? " side" : ""}`} style={playerBox("shorts", c, more)}>
      {!c.yt && img && <div className="cardbg" style={{backgroundImage: `url("${img}")`}} />}
      <div className="band">
        {img && <img src={img} alt="" loading={near ? "eager" : "lazy"} decoding="async" />}
      </div>
      <div className={`info slim${more ? " hide" : ""}`}>
        <div
          className={`bar slim${isActive ? " live" : ""}`}
          onClick={(e) => {
            if (!isActive) return;
            const r = e.currentTarget.getBoundingClientRect();
            onSeek((e.clientX - r.left) / r.width);
          }}
        >
          {runs.map((r, i) => (
            <span key={i} className={`run${r.multi ? " multi" : ""}`} style={{left: `${r.from * 100}%`, width: `${(r.to - r.from) * 100}%`}} />
          ))}
          {head >= 0 && <span className="head" style={{left: `${head * 100}%`}} />}
        </div>
        <div className="slimrow">
          <UnitBadge c={c} onOpen={() => onOrigin(c)} />
          <button className="slimtext" onClick={() => onMore()} aria-label="More about this video">
            {!c.yt && (
              <span className="chan">
                <span className={`avatar sm ${c.subject}`}>{c.subject.toUpperCase()[0]}</span>
                <b>@{c.subject}.unit{c.unit}</b>
                <span className="why">{item.why}</span>
              </span>
            )}
            <span className="slimtitle">{c.title}</span>
            <span className="slimmeta">{meta} <b>…more</b></span>
          </button>
          <Rail c={c} onMore={onMore} />
        </div>
      </div>
      {first && !last && !more && !c.yt && <div className="hint">Swipe up for the next one</div>}
    </section>
  );
});

function tagOf(item: ClipItem, views: Views) {
  const c = item.clip, seen = clipSeen(c, views);
  return item.again ? "Rewatch" : c.topic === "review" ? "Recap" : c.topic === "intro" ? "Intro" : seen >= SEEN ? "Seen ✓" : seen >= STARTED ? "Partly seen" : "New";
}

/** The buttons beside a short, like YouTube's: like (with its count), dislike, comments, share, ⋯ more.
 * Over your own clips they stand up the right side; under a YouTube short (nothing may cover its player) they sit in a row. */
function Rail({c, onMore}: {c: Clip; onMore: (to?: "comments") => void}) {
  useLikes();
  const item = itemOf(c);
  const v = likeOf(item);
  const [pop, setPop] = useState(0);
  const [note, setNote] = useState("");
  const y = c.yt;
  const like = (to: number) => { setLike(item, v === to ? 0 : to); if (v !== to) setPop((x) => x + 1); };
  const btn = (key: string, icon: string, label: string, on: boolean, run: () => void, cls = "") => (
    <button key={key} className={`rb ${cls}${on ? " on" : ""}`} aria-label={label} aria-pressed={on} onClick={(e) => { e.stopPropagation(); run(); }}>
      <span className="rbi" key={on ? `on${pop}` : "off"}>{icon.length > 2 ? <Icon name={icon} filled={on} size={26} /> : icon}</span>
      <small>{label}</small>
    </button>
  );
  return (
    <div className="rail" onClick={(e) => e.stopPropagation()}>
      {btn("like", "like", y?.likes ? fmtCount(y.likes + (v > 0 ? 1 : 0)) : v > 1 ? (LEVELS.find((l) => l.v === v)?.label ?? "Like") : "Like", v > 0, () => like(v > 0 ? v : 1))}
      {btn("dislike", "dislike", "Dislike", v < 0, () => like(-1))}
      {y ? btn("cmt", "comment", "Comments", false, () => onMore("comments"))
        : btn("love", "heart", "Love", v === 2, () => like(2))}
      {y && btn("share", "share", note || "Share", false, async () => {
        const n = await shareLink(`https://www.youtube.com/shorts/${y.id}`, c.title);
        if (n) { setNote(n); setTimeout(() => setNote(""), 1800); }
      }, "share")}
      {btn("more", "dotsh", "More", false, () => onMore(), "more")}
    </div>
  );
}

/** "…more": everything about the video, under the shrunken player (YouTube's player is never covered). */
function MoreSheet({item, data, views, focus, onClose, onRemove}: {
  item: ClipItem; data: Data; views: Views; focus?: "comments"; onClose: () => void; onRemove: (c: Clip) => void;
}) {
  useBack(true, onClose);
  const c = item.clip;
  useLibrary();
  const ekey = keyOfClip(c);
  const [saving, setSaving] = useState(false);
  const [removed, setRemoved] = useState(false);
  const unit = data.units.find((u) => u.subject === c.subject && u.unit === c.unit)!;
  const topic = data.topics.find((t) => t.id === c.topic);
  const seen = clipSeen(c, views);
  const y = c.yt;
  const rate = y?.likes != null && y.views ? `${((100 * y.likes) / y.views).toFixed(1)}% liked` : "";
  return createPortal(
    <div className="moresheet" onClick={(e) => e.stopPropagation()}>
      <div className="mshead">
        <b>Description</b>
        <button className="iconbtn" onClick={onClose} aria-label="Close">✕</button>
      </div>
      <div className="msbody">
        <div className="why">{item.why}</div>
        <h2>{c.title}</h2>
        {y && (
          <div className="msstats">
            {y.views != null && <div><b>{fmtViews(y.views).replace(" views", "")}</b><small>views</small></div>}
            {y.likes != null && <div><b>{fmtViews(y.likes).replace(" views", "")}</b><small>likes</small></div>}
            {y.published && <div><b>{fmtAge(y.published)}</b><small>uploaded</small></div>}
          </div>
        )}
        <div className="meta"><span className={`dot ${c.subject}`} />{unit.subjectName} · Unit {c.unit} · {unit.name}</div>
        {topic && <div className="mstopic">Topic: <b>{topic.name}</b></div>}
        {y?.taste && <div className="mstaste">🎯 Your taste: {y.taste}</div>}
        <div className="sub">
          <span className={`tag t-${tagOf(item, views).split(" ")[0].toLowerCase()}`}>{tagOf(item, views)}</span>
          {c.parts > 1 && <span>Part {c.part} of {c.parts}</span>}
          <span>{fmt(c.end - c.start)} · {y ? `YouTube · ${y.channel}` : c.kind === "short" ? "from the short" : "from the full video"}</span>
          {rate && <span>{rate}</span>}
        </div>
        <div className="mslabel">How much do you like it?</div>
        <LikeBar item={itemOf(c)} />
        {!y && c.line && <p className="line">“{c.line}”</p>}
        <div className="mslabel">{Math.round(seen * 100)}% watched</div>
        <div className="bar">
          {seenRuns(c, views).map((r, i) => <span key={i} className={`run${r.multi ? " multi" : ""}`} style={{left: `${r.from * 100}%`, width: `${(r.to - r.from) * 100}%`}} />)}
        </div>
        <div className="msbtns">
          {ekey && <button className="chip small" onClick={() => toggleIn(WATCH_LATER, ekey)}>{isIn(WATCH_LATER, ekey) ? "✓ In Watch later" : "🕒 Watch later"}</button>}
          {ekey && <button className="chip small" onClick={() => setSaving(true)}>＋ Save to playlist</button>}
          {y && <button className="chip small" onClick={() => openExternal(`https://www.youtube.com/shorts/${y.id}`)}>Open on YouTube ↗</button>}
          {y && (removed ? <span className="note">Removed: it won't come back.</span>
            : <button className="chip small" onClick={() => { setRemoved(true); onRemove(c); }}>Remove from my feed</button>)}
        </div>
        {saving && ekey && <SaveSheet ekey={ekey} onClose={() => setSaving(false)} />}
        {y && <Comments vid={y.id} focus={focus === "comments"} />}
      </div>
    </div>,
    document.querySelector(".app") ?? document.body, // inside .app, where the layout sizes (--mh, --gw, --sh) are set
  );
}

function QuizCard({item, data, onPick, last}: {item: QuizItem; data: Data; onPick: (orig: number, sure?: boolean) => void; last: boolean}) {
  const {q, order, chosen} = item;
  // tap an option, then say whether you were sure: only sure right answers count towards your safe marks
  const [pending, setPending] = useState<number | null>(null);
  const t = data.topics.find((x) => x.id === q.topic);
  const unit = t && data.units.find((u) => u.subject === t.subject && u.unit === t.unit);
  const done = chosen !== null;
  const sc = q.src?.clip ? data.clips.find((c) => c.id === q.src!.clip) : null;
  const src = sc && q.src ? {video: data.videos[sc.video]?.title ?? sc.title, at: q.src.at, text: q.src.text} : null;
  return (
    <section className={`card quiz ${t?.subject ?? ""}`}>
      <div className="qbox">
        <div className="why">{item.why}</div>
        <div className="meta">
          <span className={`dot ${t?.subject}`} />
          {unit ? `${unit.subjectName} · Unit ${unit.unit} · ${unit.name}` : ""}
        </div>
        {q.about && <div className="qabout">▶ “{q.about.title}” · {q.about.channel}</div>}
        <h2 className="qtext">{q.q}</h2>
        <div className="opts">
          {order.map((orig) => {
            const cls = !done ? (orig === pending ? " picked" : "") : orig === 0 ? " right" : orig === chosen ? " wrong" : " dim";
            return (
              <button key={orig} className={`opt${cls}`} disabled={done} onClick={() => (orig === pending ? onPick(orig, true) : setPending(orig))}>
                {q.options[orig]}
              </button>
            );
          })}
        </div>
        {!done && pending !== null && (
          <div className="sure">
            <button className="sure-y" onClick={() => onPick(pending, true)}>🎯 Sure</button>
            <button className="sure-n" onClick={() => onPick(pending, false)}>🤔 Guessing</button>
          </div>
        )}
        {!done && pending === null && <button className="idk" onClick={() => onPick(-1)}>🤷 I don't know</button>}
        {done && (
          <div className={`verdict ${chosen === 0 ? "ok" : "no"}`}>
            <b>{chosen === 0 ? "Right." : chosen === -1 ? "No problem." : "Not quite."}</b> {q.why}
            {src && (
              <span className="qsrc">📍 {src.video} · {fmt(src.at)}: “{src.text}”</span>
            )}
            <small>{chosen === 0 ? "Swipe up to carry on." : "Swipe up: the next reel is the part of the video this question comes from."}</small>
          </div>
        )}
      </div>
      {last && done && <div className="hint">That's the end for now</div>}
    </section>
  );
}

function NoteCard({item, last}: {item: NoteItem; last: boolean}) {
  return (
    <section className={`card notecard${item.end ? " end" : ""}`}>
      <div className="notebox">
        <div className="notemark">{item.mark ?? (item.end ? "☾" : "✓")}</div>
        <h2>{item.title}</h2>
        <p>{item.text}</p>
      </div>
      {!last && <div className="hint">Swipe up</div>}
    </section>
  );
}
