import type React from "react";
import {useMemo, useState} from "react";
import {Answer, Clip, Data, Filter, Question, Status, TopicState, Views, byTopic, clipSeen, safeMarks, setYtCounts, topicState, unitTopics, ytCountsOn} from "./model";
import {thumbSrc} from "./media";

const LABEL: Record<Status, string> = {
  coming: "Video still rendering",
  none: "Not started",
  started: "Partly seen",
  seen: "Seen",
  recalled: "Recalled",
  solid: "Solid",
};

function label(s: TopicState) {
  let out = LABEL[s.status];
  if (s.status === "started" || s.status === "seen") out += ` · ${Math.round(s.seen * 100)}%`;
  if (s.needsReview) out += " · missed last quiz";
  else if (s.isDue) out += " · review due";
  if (s.seenIn > 1) out += ` · in ${s.seenIn} videos`;
  if (s.ytSeen && s.ytSeen > 0.05) out += ` · YouTube ${Math.round(s.ytSeen * 100)}%`;
  return out;
}

export function Progress({inTab, data, views, ver, focus, answers, questions, onClose, onPick, onCheck, onCurate, extra}: {
  /** shown as the You tab (bottom nav stays), rather than as a sheet over the feed */
  inTab?: boolean; data: Data; views: Views; ver: number; focus: Filter; answers: Answer[]; questions: Question[];
  onClose: () => void; onPick: (c: Clip) => void; onCheck: () => void; onCurate: () => void; extra?: React.ReactNode;
}) {
  const shorts = data.yt?.length ?? 0;
  const [open, setOpen] = useState<string | null>(focus.subject !== "all" && focus.unit ? `${focus.subject}-${focus.unit}` : null);
  const toCheck = questions.filter((q) => !q.status).length;
  const kept = questions.filter((q) => q.status === "ok").length;
  const [ytOn, setYtOn] = useState(ytCountsOn);
  // the videos that teach each topic: your clips (full videos first), then the YouTube shorts you approved
  const videosOf = useMemo(() => {
    const m = new Map<string, Clip[]>();
    const add = (c: Clip) => (m.get(c.topic) || m.set(c.topic, []).get(c.topic)!).push(c);
    data.clips.filter((c) => data.videos[c.video]?.available).sort((a, b) => Number(b.kind === "full") - Number(a.kind === "full") || a.start - b.start).forEach(add);
    (data.yt || []).forEach(add);
    return m;
  }, [data]);

  const rows = useMemo(() => {
    const at = byTopic(answers);
    const now = Date.now();
    return data.units.map((u) => {
      const ts = unitTopics(data, u.subject, u.unit).map((t) => ({t, s: topicState(t, data, views, at.get(t.id), now)}));
      const n = ts.length || 1;
      return {
        u, ts,
        seen: ts.reduce((a, x) => a + x.s.seen, 0) / n,
        recalled: ts.filter((x) => x.s.status === "recalled" || x.s.status === "solid").length,
        seenCount: ts.filter((x) => x.s.seen >= 0.8).length,
        due: ts.filter((x) => x.s.isDue).length,
        marks: safeMarks(ts.map((x) => x.t.id), at),
        coming: ts.every((x) => x.s.status === "coming"),
      };
    });
  }, [data, views, ver, answers, ytOn]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={inTab ? "sheet intab" : "sheet"}>
      <div className="sheethead">
        <h1>{inTab ? "You" : "My progress"}</h1>
        {!inTab && <button className="chip" onClick={onClose}>Back to feed</button>}
      </div>
      {extra}
      <p className="note">
        Two separate scores. <b>Seen</b>: you've watched at least 80% of the seconds that teach a topic, in one video.{" "}
        <b>Recalled</b>: you got its last quiz card right. <b>Solid</b>: right again at a review a week or more later.{" "}
        <b>🎯 Safe marks</b>: out of a 30-MCQ unit test, the marks you can count on: topics you got right <i>and</i> said you were sure of.
        Lucky guesses don't count.
      </p>
      <button className="checkbtn" onClick={onCheck}>
        {toCheck > 0
          ? `Check the draft quiz questions: ${toCheck} waiting`
          : `Quiz questions: ${kept} kept`}
        <small>{kept === 0 ? "Quiz cards appear in the feed once you've kept some." : "Only the ones you keep appear in the feed."}</small>
      </button>
      <label className="ytcount">
        <input type="checkbox" checked={ytOn} onChange={(e) => { setYtCounts(e.target.checked); setYtOn(e.target.checked); }} />
        <span><b>Count YouTube shorts in my progress</b><small>Each approved short you watch to the end counts as half a topic, so two of them and it's seen.</small></span>
      </label>
      <button className="checkbtn" onClick={onCurate}>
        {shorts ? `YouTube shorts: ${shorts} approved` : "Find YouTube shorts for each topic"}
        <small>Only the ones you approve appear in the feed, after you've seen a unit's own clips.</small>
      </button>
      {[...new Set(rows.map((r) => r.u.subject))].map((sid) => {
        const us = rows.filter((r) => r.u.subject === sid);
        const seen = us.reduce((a, r) => a + r.seen, 0) / us.length;
        const topics = us.reduce((a, r) => a + r.ts.length, 0);
        const recalled = us.reduce((a, r) => a + r.recalled, 0);
        return (
          <section key={sid} className={`subject ${sid}`}>
            <h2>
              {us[0].u.subjectName} <small>{us[0].u.code}</small>
              <span className="pct">{Math.round(seen * 100)}% seen · {Math.round((recalled / topics) * 100)}% recalled</span>
            </h2>
            {us.map(({u, ts, seen, recalled, seenCount, due, coming, marks}) => {
              const key = `${u.subject}-${u.unit}`;
              const isOpen = open === key;
              return (
                <div key={key} className="unit">
                  <button className={`unithead${isOpen ? " open" : ""}`} onClick={() => setOpen(isOpen ? null : key)} aria-expanded={isOpen}>
                    <span className="uname">U{u.unit} · {u.name}</span>
                    <span className="ustat">
                      {coming ? "rendering…" : `${seenCount}/${ts.length} seen · ${recalled} recalled${due ? ` · ${due} due` : ""}`}
                    </span>
                    {!coming && (
                      <span className="umarks" title="Safe: topics you answered right and were sure of. Likely: plus shaky ones and lucky guesses.">
                        🎯 safe ≥ <b>{marks.safe}</b>/{marks.of} · likely {marks.likely}
                        {marks.guessedRight > 0 ? ` · ${marks.guessedRight} right by guessing` : ""}
                      </span>
                    )}
                    <span className="ubar"><i style={{width: `${seen * 100}%`}} /><b style={{width: `${(recalled / (ts.length || 1)) * 100}%`}} /></span>
                  </button>
                  <div className={`uexp${isOpen ? " open" : ""}`}><div>
                  {isOpen && (
                    <ul className="topics">
                      {ts.map(({t, s}, i) => {
                        const vids = videosOf.get(t.id) || [];
                        return (
                        <li key={t.id} style={{animationDelay: `${i * 40}ms`}}>
                          <button disabled={!s.firstClip} onClick={() => s.firstClip && onPick(s.firstClip)}>
                            <span className="tname">{t.name}</span>
                            <span className={`tstat s-${s.status}${s.isDue || s.needsReview ? " due" : ""}`}>{label(s)}</span>
                            <span className="tbar"><i style={{width: `${s.seen * 100}%`}} />{ytOn && s.ytSeen ? <u style={{width: `${s.ytSeen * 100}%`}} /> : null}</span>
                          </button>
                          {vids.length > 0 && (
                            <div className="tvids">
                              {vids.slice(0, 12).map((c) => {
                                const th = c.yt ? c.yt.thumb : c.thumb ? thumbSrc(c.thumb) : null;
                                const sn = clipSeen(c, views);
                                return (
                                  <button key={c.id} className={`tvid${c.yt ? " yt" : ""}`} onClick={() => onPick(c)} title={c.title}>
                                    {th && <img src={th} alt="" loading="lazy" />}
                                    <span className="tvlabel">{c.yt ? "▶ YouTube" : c.parts > 1 ? `Part ${c.part}` : "Your video"}</span>
                                    {sn > 0.02 && <span className="watched"><i style={{width: `${Math.min(100, sn * 100)}%`}} /></span>}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </li>
                        );
                      })}
                    </ul>
                  )}
                  </div></div>
                </div>
              );
            })}
          </section>
        );
      })}
      <p className="note small">
        The thin bright line under each unit is the share of topics recalled. Everything is stored on your Mac in{" "}
        <code>feed/data/feed.db</code>. <a href="/api/export">Download a backup</a>
      </p>
    </div>
  );
}
