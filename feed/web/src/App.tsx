import {type TouchEvent as RTouch, useCallback, useEffect, useMemo, useRef, useState} from "react";
import {Answer, Clip, Data, Filter, Interest, Question, Views, byTopic, topicState, unitTopics} from "./model";
import {Tracker, flushOutbox, pendingEvents, recordAnswer} from "./tracker";
import {getJSON, send} from "./net";
import {initMedia, mediaSrc, syncMedia} from "./media";
import {News} from "./News";
import {SyncCard} from "./Sync";
import {Feed} from "./Feed";
import {Ctx, firstItem} from "./recommend";
import {Progress} from "./Progress";
import {QuizCheck} from "./QuizCheck";
import {Curate} from "./Curate";
import {YtMedia, playerBox} from "./youtube";
import {DEFAULT_OPTS, Entry, Opts, activeCount, applyOpts, buildCatalog, inFilter, syllabusOrder} from "./catalog";
import {prefsOf, useLikes} from "./likes";
import {FilterSheet} from "./Home";
import {createPortal} from "react-dom";
import {Taste} from "./Taste";
import {Wellbeing, startUsage, useLimitNote} from "./Wellbeing";
import {Home} from "./Home";
import {Watch} from "./Watch";
import {Review} from "./Review";
import {Chips} from "./Chips";
import {Icon} from "./icons";
import {leaveApp, onBackButton, popBack, setFullScreen, useBack, watchTilt} from "./screen";
import {isApp} from "./net";
import {Guide, Masthead, Planner, PlannerPage, Tab} from "./Shell";
import {HistoryPage, LibraryShelves, ListRef, PlaylistPage} from "./Library";
/** what's on the watch page; `list` when it plays through a playlist (or your history) in order */
export type WatchState = {entry: Entry; chapter: number; list?: ListRef};
type LibPage = {kind: "history"} | {kind: "list"; id: string};

const store = {
  get<T>(k: string, d: T): T {
    try { const v = JSON.parse(localStorage.getItem(k) || "null"); return v ?? d; } catch { return d; }
  },
  set(k: string, v: unknown) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
const loadFilter = (): Filter => {
  const f = store.get<Filter | null>("filter", null);
  return f && typeof f.subject === "string" && typeof f.unit === "number" ? f : {subject: "all", unit: 0};
};

export function App() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const views = useRef<Views>({});
  const lastAt = useRef<Record<string, Map<number, number>>>({});
  const [ver, setVer] = useState(0); // bumps when views change
  const [filter, setFilter] = useState<Filter>(loadFilter);
  const [opts, setOpts] = useState<Opts>(DEFAULT_OPTS);
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<Tab>(() => store.get<Tab>("tab", "home"));
  const [plannerPage, setPlannerPage] = useState<PlannerPage>(() => store.get<PlannerPage>("plannerPage", "mcq"));
  const [guideMini, setGuideMini] = useState<boolean>(() => store.get("guideMini", window.innerWidth < 1300));
  const [watch, setWatch] = useState<WatchState | null>(null);
  const [lib, setLib] = useState<LibPage | null>(null); // History or a playlist, over the You tab
  // the video page shrunk to the floating bar above the tabs (your own videos; it keeps playing while you browse)
  const [mini, setMini] = useState(false);
  // full screen: the video fills the whole screen (bars hidden; a wide video turns to landscape on the phone)
  const [full, setFull] = useState(false);
  const fullRef = useRef(false); fullRef.current = full;
  const watchOpen = useRef(false); watchOpen.current = !!watch;
  const [shortsPick, setShortsPick] = useState<string | null>(null);
  const [shortsRun, setShortsRun] = useState(0); // a new visit to the Shorts tab starts from where you are now
  // swiping in Shorts goes through the list you opened it from (a search, a shelf), in its order
  const [shortsQueue, setShortsQueue] = useState<{title: string; clips: Clip[]} | null>(null);
  const [shortsOpts, setShortsOpts] = useState<Opts>(DEFAULT_OPTS);
  const [shortsSheet, setShortsSheet] = useState(false);
  const [shortsMore, setShortsMore] = useState(false); // "…more" open: the player shrinks to the top
  const [active, setActive] = useState<Clip | null>(null);
  const [scrolling, setScrolling] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [paused, setPaused] = useState(true);
  const [ended, setEnded] = useState(false);
  const [endTick, setEndTick] = useState(0);
  const [pos, setPos] = useState(0);
  const [frameReady, setFrameReady] = useState(false);
  const [ytReveal, setYtReveal] = useState(false);
  const [autoScroll, setAutoScroll] = useState(() => store.get("autoScroll", true));
  const [autoplay, setAutoplay] = useState(() => store.get("autoplay", true));
  const [showCheck, setShowCheck] = useState(false);
  const [showCurate, setShowCurate] = useState(false);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [reviewCount, setReviewCount] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);
  const tracker = useRef<Tracker | null>(null);
  const ytHost = useRef<HTMLDivElement>(null);
  const yt = useRef<YtMedia | null>(null);
  const ytTracker = useRef<Tracker | null>(null);
  const [ytError, setYtError] = useState("");

  const mode: "shorts" | "watch" | "review" | "none" = watch && !mini ? "watch" : tab === "shorts" ? "shorts" : tab === "review" ? "review" : "none";
  const overlayOpen = showCheck || showCurate;

  // ---------- load clips, past watching, quiz, review count ----------
  const loadClips = useCallback(() =>
    getJSON<Data>("/api/clips").then((d) => setData((old) => (old && old.built === d.built ? old : d))), []);
  // the weekly interest check (what you watch and skip, lane by lane): re-read when the Mac comes back and every hour
  const interest = useRef<Interest | undefined>(undefined);
  const loadInterest = useCallback(() => getJSON<Interest>("/api/interest").then((x) => { if (x?.weeks) interest.current = x; }).catch(() => {}), []);
  const loadReviewCount = useCallback(() =>
    getJSON<{counts?: {new?: number}}>("/api/yt/status").then((s) => setReviewCount(s.counts?.new || 0)).catch(() => {}), []);
  // past watching and answers: the Mac's record plus anything done here that hasn't reached it yet
  // (offline in college, say). Re-read every minute, so watching on the laptop shows up on the phone and back.
  type State = {views: Record<string, [number, number, number][]>; answers: [string, string, number, number, number | null][]};
  const applyState = useCallback(async (st: State) => {
    const v: Views = {};
    const la: Record<string, Map<number, number>> = {};
    for (const [vid, rows] of Object.entries(st.views || {})) {
      v[vid] = new Map(rows.map(([s, n]) => [s, n]));
      la[vid] = new Map(rows.map(([s, , at]) => [s, at]));
    }
    const ans: Answer[] = (st.answers || []).map(([qid, topic, correct, at, sure]) => ({qid, topic, correct: !!correct, at, sure: sure == null ? undefined : !!sure}));
    for (const e of await pendingEvents()) {
      if (e.kind === "usage") continue;
      if (e.kind === "answer") { ans.push({qid: e.qid, topic: e.topic, correct: e.correct, at: e.at, sure: e.sure}); continue; }
      const m = v[e.video] || (v[e.video] = new Map());
      const l = la[e.video] || (la[e.video] = new Map());
      for (const s of e.secs) { m.set(s, (m.get(s) || 0) + 1); l.set(s, e.endedAt); }
    }
    views.current = v;
    lastAt.current = la;
    setAnswers(ans.sort((a, b) => a.at - b.at));
    setVer((x) => x + 1);
  }, []);
  const refreshState = useCallback(() => flushOutbox().then(() => getJSON<State>("/api/state")).then((st) => { if (!st._stale) return applyState(st); }).catch(() => {}), [applyState]);
  useEffect(() => {
    initMedia().then(() => Promise.all([
      getJSON<Data>("/api/clips"),
      getJSON<State>("/api/state").catch(() => ({views: {}, answers: []} as State)),
      getJSON<{questions: Question[]}>("/api/quiz").catch(() => ({questions: []})),
    ]))
      .then(async ([d, st, qz]) => {
        await applyState(st);
        setQuestions(qz.questions || []);
        setData(d);
        syncMedia(d);
      })
      .catch(() => setError("Can't reach the Mac yet, and nothing is saved on this phone. Connect once at home (same Wi-Fi, or the USB cable), then it works anywhere."));
    loadReviewCount();
    loadInterest();
    const ti = setInterval(loadInterest, 3600e3);
    // the Mac came back (home, or the cable): send what waited, fetch what changed, copy new videos
    const back = () => {
      refreshState();
      loadReviewCount();
      loadInterest();
      getJSON<Data>("/api/clips").then((d) => { setData((old) => (old && old.built === d.built ? old : d)); syncMedia(d); }).catch(() => {});
      getJSON<{questions: Question[]}>("/api/quiz").then((qz) => setQuestions(qz.questions || [])).catch(() => {});
    };
    window.addEventListener("mac-online", back);
    const t = setInterval(refreshState, 60e3);
    return () => { window.removeEventListener("mac-online", back); clearInterval(t); clearInterval(ti); };
  }, [loadReviewCount, applyState, refreshState, loadInterest]);
  // while no Mac was found at start, keep waiting for it rather than showing an error forever
  useEffect(() => {
    if (!error) return;
    const retry = () => location.reload();
    window.addEventListener("mac-online", retry);
    return () => window.removeEventListener("mac-online", retry);
  }, [error]);

  // ---------- the shared players ----------
  useEffect(() => {
    const v = videoRef.current;
    if (!v || tracker.current) return;
    const mark = (vid: string, s: number) => {
      const m = views.current[vid] || (views.current[vid] = new Map());
      m.set(s, (m.get(s) || 0) + 1);
      (lastAt.current[vid] || (lastAt.current[vid] = new Map())).set(s, Date.now());
      setVer((x) => x + 1);
    };
    const onEnd = () => { setEnded(true); setEndTick((x) => x + 1); };
    tracker.current = new Tracker(v, mark, onEnd);
    const y = new YtMedia(ytHost.current!);
    yt.current = y;
    ytTracker.current = new Tracker(y, mark, onEnd);
    y.addEventListener("timeupdate", () => setPos(y.currentTime));
    y.addEventListener("play", () => setYtReveal(true));
    y.addEventListener("error", () => setYtError(y.error));
    const onPlay = () => { setPaused(false); setFrameReady(true); };
    const onPause = () => setPaused(true);
    const onTime = () => setPos(v.currentTime);
    const onFrame = () => setFrameReady(true);
    v.addEventListener("play", onPlay);
    v.addEventListener("pause", onPause);
    v.addEventListener("timeupdate", onTime);
    v.addEventListener("seeked", onFrame);
    v.addEventListener("loadeddata", onFrame);
    const send = setInterval(() => flushOutbox(), 5000);
    const onVis = () => {
      if (document.hidden) {
        v.pause();
        yt.current?.pause();
        tracker.current?.leave();
        ytTracker.current?.leave();
        flushOutbox(true);
      } else {
        loadClips().catch(() => {}); // pick up new renders or approvals
        loadReviewCount();
        refreshState();
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => clearInterval(send);
  }, [!!data]); // eslint-disable-line react-hooks/exhaustive-deps

  // leaving every player screen: stop playing
  useEffect(() => {
    if (mode === "none" && !mini) setActive(null); // the mini player keeps playing
    if (mode !== "shorts") setShortsMore(false);
  }, [mode, mini]);

  // cue the active clip (your video, a YouTube short, or a short being reviewed)
  useEffect(() => {
    const v = videoRef.current;
    if (!v || !data) return;
    setEnded(false);
    setFrameReady(false);
    if (!active) {
      tracker.current?.setClip(null);
      ytTracker.current?.setClip(null);
      v.pause();
      yt.current?.pause();
      return;
    }
    if (active.yt) {
      tracker.current?.setClip(null);
      v.pause();
      ytTracker.current?.setClip(active); // watching while you review counts too
      setYtError("");
      setPos(active.from ?? 0);
      const y = yt.current!;
      setYtReveal(false); // the thumbnail shows until it plays (or YouTube's own play button after 2.5 s, if autoplay was blocked)
      const t = setTimeout(() => setYtReveal(true), 2500);
      y.setMuted(!unlocked); // starts by itself, muted until your first tap, like YouTube
      y.load(active.yt.id, Math.floor(active.from ?? 0), !overlayOpen);
      return () => clearTimeout(t);
    }
    ytTracker.current?.setClip(null);
    yt.current?.pause();
    tracker.current?.setClip(active);
    const src = mediaSrc(data.videos[active.video].file); // the copy on the phone, if there is one
    const go = () => {
      v.currentTime = active.from ?? active.start; // a partly watched clip resumes
      v.muted = !unlocked; // plays by itself; muted until your first tap
      if (!overlayOpen) v.play().catch(() => setPaused(true));
    };
    const t = setTimeout(() => setFrameReady(true), 1500);
    if (v.getAttribute("src") === src && v.readyState >= 1) go();
    else {
      v.setAttribute("src", src);
      v.addEventListener("loadedmetadata", go, {once: true});
    }
    return () => clearTimeout(t);
  }, [active, data]); // eslint-disable-line react-hooks/exhaustive-deps

  // pause while swiping; carry on if you settle back on the same clip
  const wasPlaying = useRef(false);
  const settledOn = useRef<string | null>(null);
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    const y = yt.current;
    const onYt = !!active?.yt;
    if (scrolling) {
      wasPlaying.current = onYt ? !!y && !y.paused : !v.paused;
      settledOn.current = active?.id ?? null;
      v.pause();
      y?.pause();
    } else if (wasPlaying.current && active?.id === settledOn.current && !ended) {
      if (onYt) y?.play();
      else v.play().catch(() => {});
    }
  }, [scrolling]); // eslint-disable-line react-hooks/exhaustive-deps

  // digital wellbeing: count time on screen, per tab
  const usageTab = useRef("home");
  usageTab.current = watch ? "watch" : tab;
  useEffect(() => startUsage(() => usageTab.current), []);
  const limitNote = useLimitNote();

  useEffect(() => store.set("filter", filter), [filter]);
  useEffect(() => store.set("tab", tab), [tab]);
  useEffect(() => store.set("plannerPage", plannerPage), [plannerPage]);
  // keep the planner loaded for 5 minutes after leaving it, so popping back is instant; after that its memory is freed
  const plannerOn = mode === "none" && tab === "planner";
  const [plannerAlive, setPlannerAlive] = useState(plannerOn);
  useEffect(() => {
    if (plannerOn) { setPlannerAlive(true); return; }
    const t = setTimeout(() => setPlannerAlive(false), 5 * 60000);
    return () => clearTimeout(t);
  }, [plannerOn]);
  useEffect(() => store.set("guideMini", guideMini), [guideMini]);
  useEffect(() => store.set("autoScroll", autoScroll), [autoScroll]);
  useEffect(() => store.set("autoplay", autoplay), [autoplay]);

  // the phone's Back button (sent by the Android app): the newest open sheet, then the video page, History or a
  // playlist, then Home; from Home it leaves the app to the background, like YouTube
  // (each open thing joins the Back stack with useBack: sheets and menus in their own components; these here)
  useBack(!!lib, () => closeLib());
  useBack(!!watch && !mini, () => minimize());
  useBack(full, () => goFull(false));
  useBack(showCurate, () => { setShowCurate(false); loadClips().catch(() => {}); loadReviewCount(); });
  useBack(showCheck, () => setShowCheck(false));
  useBack(shortsSheet, () => { setShortsSheet(false); setShortsRun((x) => x + 1); });
  const backState = useRef({tab}); backState.current = {tab};
  useEffect(() => onBackButton(() => {
    if (popBack()) return;
    if (backState.current.tab !== "home") { setTab("home"); return; }
    leaveApp();
  }), []);
  // in a browser, leaving full screen with Esc
  useEffect(() => {
    const f = () => { if (!document.fullscreenElement && fullRef.current && !isApp) setFull(false); };
    document.addEventListener("fullscreenchange", f);
    return () => document.removeEventListener("fullscreenchange", f);
  }, []);
  // turning the phone sideways on a wide video goes full screen, and upright again leaves it (like YouTube;
  // only with the phone's auto-rotate on)
  const wide = !!active && !(active.yt && active.yt.h > active.yt.w * 1.2);
  useEffect(() => watchTilt(!!watch && !mini && wide, (land) => {
    if (land && !fullRef.current) goFull(true);
    else if (!land && fullRef.current) goFull(false);
  }), [!!watch && !mini && wide]); // eslint-disable-line react-hooks/exhaustive-deps
  // the browser's back gesture closes the watch page, then History or a playlist
  useEffect(() => {
    const onPop = () => { if (watchOpen.current) { setWatch(null); setMini(false); } else setLib(null); };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // ---------- recommender state ----------
  useLikes(); // likes change what comes next
  // Shorts with search filters on: the matching shorts and clips, in the filters' order
  const catalog = useMemo(() => (data ? buildCatalog(data) : []), [data]);
  const filtered = useMemo(() => {
    if (!activeCount(shortsOpts)) return null;
    const list = applyOpts(catalog.filter((e) => e.kind !== "video" && inFilter(filter, e)).sort(syllabusOrder), shortsOpts, views.current);
    return {title: "Filtered", clips: list.map((e) => e.clips[0])};
  }, [catalog, shortsOpts, filter, shortsRun]); // eslint-disable-line react-hooks/exhaustive-deps
  const queue = shortsQueue || filtered;
  const feedKey = `${filter.subject}-${filter.unit}-${shortsPick ?? ""}-${shortsRun}-${data?.built ?? ""}-${queue ? queue.title + queue.clips.length : ""}`;
  const skipped = useMemo(() => new Map<string, number>(), [feedKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const ctx = useRef<Ctx>(null!);
  if (data) {
    ctx.current = {data, views: views.current, questions, answers: byTopic(answers), filter, lastAt: lastAt.current, skipped, now: Date.now(),
      prefs: prefsOf(data), queue: mode === "shorts" && queue ? queue : undefined, interest: interest.current};
  }
  const first = useMemo(() => {
    if (!data) return null;
    const pick = shortsPick ? [...data.clips, ...(data.yt || [])].find((c) => c.id === shortsPick) : null;
    return firstItem(ctx.current, pick);
  }, [feedKey, mode === "shorts"]); // eslint-disable-line react-hooks/exhaustive-deps

  // a wrong answer (or "I don't know"): the next reel is the part of your video the question came from
  const onAnswer = useCallback((q: Question, chosen: string, correct: boolean, ms: number, sure?: boolean): {clip: Clip; from?: number} | null => {
    const at = Date.now();
    recordAnswer({qid: q.id, topic: q.topic, chosen, correct, ms, at, sure});
    setAnswers((a) => [...a, {qid: q.id, topic: q.topic, correct, at, sure}]);
    if (correct || !data) return null;
    if (q.about) { const c = (data.yt || []).find((x) => x.id === q.about!.clip); if (c) return {clip: c}; } // a short's own question: watch it again
    const src = q.src?.clip ? data.clips.find((c) => c.id === q.src!.clip) : null;
    if (src) return {clip: src, from: Math.max(src.start, q.src!.at - 1.5)}; // a moment before the sentence, so it starts on a clean cut
    const t = data.topics.find((x) => x.id === q.topic);
    const c = t ? topicState(t, data, views.current).firstClip : null;
    return c ? {clip: c} : null;
  }, [data]);

  // ---------- player controls ----------
  // your first tap anywhere turns the sound on, for the rest of the visit
  const unlock = useCallback(() => {
    const v = videoRef.current;
    if (v) v.muted = false;
    yt.current?.setMuted(false);
    setUnlocked(true);
  }, []);
  useEffect(() => {
    if (unlocked) return;
    document.addEventListener("click", unlock, {capture: true});
    return () => document.removeEventListener("click", unlock, {capture: true});
  }, [unlocked, unlock]);

  // Your video floats above the Shorts feed, so a swipe that starts on it would move nothing: pass it to the feed
  // ("ss-swipe", handled in Feed). A tap still plays/pauses; a drag doesn't count as a tap.
  const drag = useRef<{x: number; y: number; t: number; on: boolean} | null>(null);
  const dragged = useRef(0);
  const swipe = (phase: "start" | "move" | "end", dx: number, dy: number, vy = 0) =>
    window.dispatchEvent(new CustomEvent("ss-swipe", {detail: {phase, dx, dy, vy}}));
  const playerTouch = {
    onTouchStart: (e: RTouch) => { if (mode !== "shorts" || showMini) return; drag.current = {x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now(), on: false}; },
    onTouchMove: (e: RTouch) => {
      const d = drag.current;
      if (!d) return;
      const dx = e.touches[0].clientX - d.x, dy = e.touches[0].clientY - d.y;
      if (!d.on && Math.hypot(dx, dy) > 10) { d.on = true; swipe("start", 0, 0); }
      if (d.on) swipe("move", dx, dy);
    },
    onTouchEnd: (e: RTouch) => {
      const d = drag.current;
      drag.current = null;
      if (!d?.on) return;
      const dx = e.changedTouches[0].clientX - d.x, dy = e.changedTouches[0].clientY - d.y;
      dragged.current = Date.now();
      swipe("end", dx, dy, dy / Math.max(1, Date.now() - d.t));
    },
  };

  const tapPlayer = useCallback(() => {
    if (Date.now() - dragged.current < 400) return;   // that was a swipe, not a tap
    const v = videoRef.current;
    if (!v || !active) return;
    if (!unlocked) {
      unlock();
      if (v.paused) v.play().catch(() => {});
      return;
    }
    if (ended) {
      setEnded(false);
      v.currentTime = active.start;
      v.play().catch(() => {});
    } else if (v.paused) v.play().catch(() => {});
    else v.pause();
  }, [active, unlocked, ended]);

  const seek = useCallback((frac: number) => {
    const v = videoRef.current;
    if (!v || !active) return;
    setEnded(false);
    const t = active.start + frac * (active.end - active.start);
    if (active.yt) {
      yt.current?.seek(t);
      yt.current?.play();
      return;
    }
    v.currentTime = t;
    if (unlocked) v.play().catch(() => {});
  }, [active, unlocked]);

  const removeShort = useCallback((c: Clip) => {
    yt.current?.pause();
    if (c.yt && !c.yt.own) send("POST", "/api/yt/decide", {vid: c.yt.id, status: "no", topic: c.topic}, {key: `decide:${c.yt.id}`});
  }, []);

  // ---------- the planner pages can open shorts for a unit (MCQ planner: tap a unit → "Revise with shorts") ----------
  useEffect(() => {
    if (!data) return;
    const at = byTopic(answers);
    const topicsOf = (subject: string, unit: number) => unitTopics(data, subject, unit).map((t) => {
      const st = topicState(t, data, views.current, at.get(t.id));
      const weak = st.status === "none" || st.status === "started" || st.needsReview || st.isDue;
      return {id: t.id, name: t.name, seen: st.seen, status: st.status, weak, missed: st.needsReview, has: st.sources > 0};
    });
    const clipsOf = (topic: string) => [
      ...data.clips.filter((c) => c.topic === topic && c.kind === "full" && data.videos[c.video]?.available).sort((a, b) => a.start - b.start),
      ...(data.yt || []).filter((c) => c.topic === topic).sort((a, b) => (b.yt?.score ?? 0) - (a.yt?.score ?? 0)).slice(0, 4),
    ];
    (window as unknown as {ssPlanner: unknown}).ssPlanner = {
      topics: topicsOf,
      /** open Shorts on these topics: one topic, the weak ones of a unit, or the whole unit */
      revise(subject: string, unit: number, topic: string | null, weakOnly = false) {
        const ts = topicsOf(subject, unit).filter((t) => t.has && (topic ? t.id === topic : !weakOnly || t.weak));
        const clips = ts.flatMap((t) => clipsOf(t.id));
        if (!clips.length) return false;
        const u = data.units.find((x) => x.subject === subject && x.unit === unit);
        const title = topic ? `Revise: ${ts[0]?.name ?? ""}` : `${weakOnly ? "Weak spots" : "Revise"} · ${u ? `${subject.toUpperCase()} U${unit}` : ""}`;
        setWatch(null);
        setShortsQueue({title, clips});
        setShortsPick(clips[0].id);
        setShortsRun((x) => x + 1);
        setTab("shorts");
        return true;
      },
    };
  }, [data, ver, answers]);

  // ---------- navigation ----------
  const openEntry = useCallback((e: Entry, chapter = 0, from?: {title: string; list: Entry[]}, list?: ListRef) => {
    if (e.kind === "yt" && e.vertical && !list) {
      // vertical shorts open in the Shorts player, like on YouTube; swiping goes on through the list you opened it from
      setWatch(null);
      setMini(false);
      const clips = from ? from.list.filter((x) => x.kind !== "video").map((x) => x.clips[0]) : [];
      setShortsQueue(clips.length > 1 ? {title: from!.title, clips} : null);
      setShortsPick(e.clips[0].id);
      setShortsRun((x) => x + 1);
      setTab("shorts");
      return;
    }
    if (!watch && !isApp) history.pushState({watch: 1}, ""); // the phone's Back button is handled by the app itself
    setWatch({entry: e, chapter, list});
    setMini(false);
    window.scrollTo(0, 0);
  }, [watch]);
  // a playlist: play from the start (or from the one you tapped), in order, on the watch page
  const playList = (list: ListRef, start?: string) => {
    const e = catalog.find((x) => x.key === (start ?? list.keys[0]));
    if (e) openEntry(e, 0, undefined, list);
  };
  const openLib = (p: LibPage) => { if (!lib && !isApp) history.pushState({lib: 1}, ""); setLib(p); };
  const closeLib = () => { if (!isApp && history.state?.lib) history.back(); else setLib(null); };
  function goFull(on: boolean) {
    setFull(on);
    setFullScreen(on, wide);
  }
  const closeWatch = () => {
    if (fullRef.current) goFull(false);
    setMini(false);
    if (!isApp && history.state?.watch) history.back();
    else setWatch(null);
  };
  /** Back or ⌄ on the video page: your own video shrinks to the mini player and keeps playing. A YouTube video can't
   * (YouTube's player may not be shown smaller than 200 × 200), so it closes. */
  function minimize() {
    if (fullRef.current) goFull(false);
    if (!active || active.yt) closeWatch();
    else setMini(true);
  }
  const goTab = (t: Tab) => {
    if (!mini || t === "shorts" || t === "review") { setWatch(null); setMini(false); } // Shorts and Review take the player
    if (t !== "you" || tab === "you") setLib(null);
    if (t === "shorts" && (tab !== "shorts" || watch)) { setShortsPick(null); setShortsQueue(null); setShortsRun((x) => x + 1); }
    if (tab === "review" && t !== "review") loadClips().catch(() => {}); // newly approved shorts
    setTab(t);
  };
  // the logo: back to the Home page, at the top, with no search or filters (like YouTube)
  const goHome = () => {
    if (watch && !mini) closeWatch();
    goTab("home");
    setQuery("");
    setOpts(DEFAULT_OPTS);
    requestAnimationFrame(() => document.querySelector(".home")?.scrollTo({top: 0}));
  };
  const searchFor = (q: string) => {
    setQuery(q);
    if ((watch && !mini) || tab !== "home") { if (watch && !mini) closeWatch(); goTab("home"); }
  };
  const pickTopic = (clip: Clip) => {
    const e = catalog.find((x) => x.key === (clip.yt ? `y:${clip.yt.id}` : `c:${clip.id}`));
    if (e) return openEntry(e);
    const v = catalog.find((x) => x.key === `v:${clip.video}`); // a clip of a short version: open that video at it
    if (v) openEntry(v, Math.max(0, v.clips.findIndex((c) => c.id === clip.id)));
  };

  if (error) return <div className="message">{error}</div>;
  if (!data) return <div className="message">Loading…</div>;

  const showMini = mini && !!watch && !!active && !active.yt;
  const box = showMini ? playerBox("mini", active) : playerBox(mode, active, mode === "shorts" && shortsMore);
  const own = !!active && !active.yt;
  const showPlayer = own && (mode !== "none" || showMini) && !scrolling && !overlayOpen;
  const showYt = !!active?.yt && mode !== "none" && !scrolling && !overlayOpen;
  return (
    <div className={`app mode-${mode} tab-${tab}${guideMini ? " mini" : ""}${showMini ? " hasmini" : ""}${full ? " fs" : ""}`}>
      <Masthead query={query} onQuery={searchFor} onMenu={() => setGuideMini((x) => !x)} onHome={goHome} muted={!unlocked} onSound={unlock} />
      {(!watch || mini) && (
        <Guide
          data={data} tab={tab} watching={!!watch} mini={guideMini} reviewCount={reviewCount} planner={plannerPage}
          filter={filter} opts={opts} onTab={goTab} onPlanner={setPlannerPage} onFilter={setFilter} onOpts={setOpts}
        />
      )}
      {mode === "none" && tab === "home" && (
        <Home
          data={data} catalog={catalog} views={views.current} ver={ver} lastAt={lastAt.current} ctx={ctx}
          filter={filter} onFilter={setFilter} opts={opts} onOpts={setOpts} query={query} onQuery={setQuery}
          onOpen={(e, list, title) => openEntry(e, 0, list ? {list, title: title || "Your list"} : undefined)}
          onHome={goHome} onNews={() => goTab("news")} onYou={() => goTab("you")}
        />
      )}
      {watch && (
        <Watch
          data={data} catalog={catalog} watch={watch} views={views.current} ver={ver} lastAt={lastAt.current} ctx={ctx}
          active={active} pos={pos} endTick={endTick} autoplay={autoplay} onAutoplay={setAutoplay}
          onActive={setActive} onChapter={(chapter) => setWatch((w) => (w ? {...w, chapter} : w))}
          onOpen={(e, chapter, list, auto) => {
            // autoplay inside the mini player: the next one plays there too (a YouTube video can't be that small, so it stops)
            if (auto && mini) { if (e.kind === "yt") closeWatch(); else { openEntry(e, chapter, undefined, list); setMini(true); } }
            else openEntry(e, chapter, undefined, list);
          }} onClose={closeWatch} onSeek={seek} muted={!unlocked} onSound={unlock}
          paused={paused} ended={ended} onTap={tapPlayer}
          hidden={mini} full={full} onFull={goFull} onMinimize={minimize}
        />
      )}
      {mode === "shorts" && (
        <>
          <div className="shortsbar">
            {queue ? (
              <button className="chip small on queuechip" onClick={() => { setShortsQueue(null); setShortsOpts(DEFAULT_OPTS); setShortsPick(null); setShortsRun((x) => x + 1); }}
                title="Back to your feed">
                {queue.title} · {queue.clips.length} <span aria-hidden>✕</span>
              </button>
            ) : (
              <Chips data={data} filter={filter} onFilter={(f) => { setShortsPick(null); setFilter(f); }} compact />
            )}
            <button className={`chip small tunechip${activeCount(shortsOpts) ? " on" : ""}`} onClick={() => setShortsSheet(true)} aria-label="Search filters">
              <Icon name="tune" size={18} />{activeCount(shortsOpts) ? <b>{activeCount(shortsOpts)}</b> : null}
            </button>
            {!unlocked && <button className="chip small soundchip" onClick={unlock}>🔇 Sound</button>}
            <button className={`chip small auto${autoScroll ? " on" : ""}`} onClick={() => setAutoScroll((x: boolean) => !x)} title="Go to the next one by itself">
              Auto {autoScroll ? "on" : "off"}
            </button>
          </div>
          {first ? (
            <Feed
              key={feedKey} data={data} first={first} ctx={ctx} views={views.current} ver={ver} active={active} pos={pos}
              endTick={endTick} autoScroll={autoScroll}
              onActive={setActive} onScrolling={setScrolling} onSeek={seek} onAnswer={onAnswer} onRemove={removeShort} onMore={setShortsMore}
            />
          ) : (
            <div className="message">Nothing here yet for this unit.</div>
          )}
        </>
      )}
      {shortsSheet && createPortal(
        <FilterSheet opts={shortsOpts} onOpts={(o) => { setShortsOpts(o); setShortsQueue(null); setShortsPick(null); }}
          onClose={() => { setShortsSheet(false); setShortsRun((x) => x + 1); }} />, document.body)}
      {mode === "review" && (
        <Review data={data} filter={filter} onFilter={setFilter} active={active} onActive={setActive} onScrolling={setScrolling}
          onCount={setReviewCount} muted={!unlocked} onSound={unlock} />
      )}
      {plannerAlive && <Planner page={plannerPage} onPage={setPlannerPage} hidden={!(mode === "none" && tab === "planner")} />}
      {mode === "none" && tab === "news" && <News data={data} filter={filter} onFilter={setFilter} />}
      {mode === "none" && tab === "you" && (
        <Progress
          inTab data={data} views={views.current} ver={ver} focus={filter} answers={answers} questions={questions}
          onClose={() => goTab("home")} onPick={pickTopic} onCheck={() => setShowCheck(true)} onCurate={() => setShowCurate(true)}
          extra={<><LibraryShelves catalog={catalog} views={views.current} lastAt={lastAt.current} ver={ver}
            onHistory={() => openLib({kind: "history"})} onList={(id) => openLib({kind: "list", id})}
            onOpen={(e, from) => openEntry(e, 0, from)} /><Taste topicName={(id) => data.topics.find((t) => t.id === id)?.name ?? id} /><Wellbeing /><SyncCard data={data} /></>}
        />
      )}

      {tab === "you" && lib && (
        <div className={`libwrap${watch ? " behind" : ""}`}>
          {lib.kind === "history"
            ? <HistoryPage catalog={catalog} views={views.current} lastAt={lastAt.current} ver={ver} onBack={closeLib} onOpen={(e, from) => openEntry(e, 0, from)} />
            : <PlaylistPage id={lib.id} catalog={catalog} onBack={closeLib} onPlay={playList} />}
        </div>
      )}

      {/* your videos: one shared <video>, so a single tap lets later clips play with sound */}
      <div className={`player${showPlayer && (frameReady || !unlocked) ? " on" : ""}${showMini ? " minip" : ""}`} style={box}
        onClick={showMini ? () => setMini(false) : tapPlayer} {...playerTouch}>
        <video ref={videoRef} playsInline preload="auto" />
        {showPlayer && !unlocked && mode !== "watch" && !showMini && <button className="soundpill inplayer">🔇 Tap for sound</button>}
        {showPlayer && unlocked && ended && !(mode === "shorts" && autoScroll) && mode !== "watch" && !showMini && <div className="overlay bigplay"><span><Icon name="replay" size={30} /></span></div>}
        {showPlayer && paused && !ended && frameReady && mode !== "watch" && !showMini && <div className="overlay bigplay"><span><Icon name="play" size={34} /></span></div>}
      </div>
      {/* YouTube's own player: nothing of ours is drawn over it */}
      <div className={`player yt${showYt && ytReveal ? " on" : ""}`} style={box}>
        <div ref={ytHost} style={{width: "100%", height: "100%"}} />
      </div>
      {showYt && ytError && <div className="yterror">{ytError}</div>}

      {showMini && watch && (
        <MiniPlayer
          title={watch.entry.kind === "video" ? (watch.entry.clips[watch.chapter] ?? watch.entry.clips[0]).title : watch.entry.title}
          by={watch.entry.by} paused={paused || ended} prog={active ? Math.max(0, Math.min(1, (pos - active.start) / (active.end - active.start))) : 0}
          onExpand={() => setMini(false)} onPlay={tapPlayer} onClose={closeWatch}
        />
      )}

      {limitNote}
      {(!watch || mini) && (
        <nav className="bottomnav">
          {([["home", "Home"], ["shorts", "Shorts"], ["review", "Review"], ["planner", "Planner"], ["you", "You"]] as [Tab, string][]).map(([t, label]) => (
            <button key={t} className={tab === t ? "on" : ""} onClick={() => (t === "home" && tab === "home" ? goHome() : goTab(t))}>
              <Icon name={t} filled={tab === t} />
              <span>{label}</span>
              {t === "review" && reviewCount > 0 && <b className="navbadge">{reviewCount > 99 ? "99+" : reviewCount}</b>}
            </button>
          ))}
        </nav>
      )}
      {showCurate && <Curate data={data} onClose={() => { setShowCurate(false); loadClips().catch(() => {}); loadReviewCount(); }} />}
      {showCheck && (
        <QuizCheck
          data={data} questions={questions}
          onChange={(id, status) => setQuestions((qs) => qs.map((q) => (q.id === id ? {...q, status} : q)))}
          onClose={() => setShowCheck(false)}
        />
      )}
    </div>
  );
}

/** YouTube's mini player: the video small on the left, title and channel, play / pause and ✕. Tap it to open the video
 * page again; swipe it down to close it. (The video itself is the shared player, moved into the left corner.) */
function MiniPlayer({title, by, paused, prog, onExpand, onPlay, onClose}: {
  title: string; by: string; paused: boolean; prog: number; onExpand: () => void; onPlay: () => void; onClose: () => void;
}) {
  const start = useRef<{x: number; y: number} | null>(null);
  const [dy, setDy] = useState(0);
  return (
    <div className="miniplayer" style={dy ? {transform: `translateY(${dy}px)`, opacity: Math.max(0.2, 1 - dy / 90)} : undefined}
      onPointerDown={(e) => { start.current = {x: e.clientX, y: e.clientY}; }}
      onPointerMove={(e) => { if (start.current) setDy(Math.max(0, e.clientY - start.current.y)); }}
      onPointerUp={() => { const d = dy; start.current = null; setDy(0); if (d > 40) onClose(); }}
      onPointerCancel={() => { start.current = null; setDy(0); }}
      onClick={() => { if (!dy) onExpand(); }}>
      <i className="miniprog" style={{width: `${prog * 100}%`}} />
      <div className="minitext"><b>{title}</b><span>{by}</span></div>
      <button className="iconbtn" aria-label={paused ? "Play" : "Pause"} onClick={(e) => { e.stopPropagation(); onPlay(); }}><Icon name={paused ? "play" : "pause"} /></button>
      <button className="iconbtn" aria-label="Close" onClick={(e) => { e.stopPropagation(); onClose(); }}><Icon name="close" /></button>
    </div>
  );
}
