/* Topic explainers for the unit mind maps: a short narrated motion graphic per topic.
   Data: explain/<subject>-u<unit>.json, made by feed/scripts/explain/build.py (SVG drawing, beats with the
   narration and what moves, voice timing); voice: explain/audio/<key>.m4a (Kokoro, the videos' voice).
   Everything on screen is worked out from the time alone (seek-safe): each frame starts from the drawing
   as written and replays every action up to now. */
(function () {
  "use strict";
  var CSS = [
    ".xp{position:fixed;inset:0;z-index:60;background:#0d1114;display:flex;flex-direction:column;color:#e6e9eb;font:14px/1.4 -apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif}",
    ".xp[hidden]{display:none}",
    ".xp-bar{display:flex;align-items:center;gap:10px;padding:8px 12px;padding-top:calc(8px + env(safe-area-inset-top,0px))}",
    ".xp-t{font-weight:700;font-size:15px;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
    ".xp-n{color:#9ba5ac;font-size:12px;white-space:nowrap}",
    ".xp button{background:#1c2125;color:#e6e9eb;border:1px solid #2f373c;border-radius:999px;height:34px;min-width:34px;padding:0 10px;font:inherit;cursor:pointer}",
    ".xp button:disabled{opacity:.35}",
    ".xp-stage{flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:0 10px;position:relative}",
    ".xp-stage svg{width:100%;height:auto;aspect-ratio:16/9;max-height:100%;background:#f7f5ef;border-radius:12px;display:block}",
    ".xp-rot{display:none;color:#9aa5ad;font-size:13px}",
    "@media (orientation:portrait) and (max-width:700px){.xp-rot{display:block}.xp-cap{font-size:17px!important}}",
    ".xp-cap{min-height:3.2em;padding:10px 18px 4px;text-align:center;font-size:17px;font-weight:500;max-width:980px;margin:0 auto}",
    ".xp-ctl{display:flex;align-items:center;gap:8px;padding:8px 12px;padding-bottom:calc(10px + env(safe-area-inset-bottom,0px))}",
    ".xp-prog{flex:1;height:22px;position:relative;cursor:pointer}",
    ".xp-prog i{position:absolute;left:0;right:0;top:9px;height:4px;background:#2f373c;border-radius:2px}",
    ".xp-prog b{position:absolute;left:0;top:9px;height:4px;background:#82b2e2;border-radius:2px}",
    ".xp-prog s{position:absolute;top:6px;width:2px;height:10px;background:#59636a;text-decoration:none}",
    ".xp-end{position:absolute;inset:auto 0 18px 0;display:flex;justify-content:center;gap:10px}",
    ".xp-end[hidden]{display:none}",
    ".xp-end button{background:#2a5d8f;border-color:#2a5d8f;height:40px;padding:0 18px;font-weight:700}",
    "@media (max-width:700px){.xp-cap{font-size:15px;min-height:4.2em;padding:8px 12px 2px}.xp-stage{padding:0 4px}.xp-ctl{gap:5px;padding:6px 8px}}",
    /* drawing styles */
    ".xs text{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;fill:#1f2a33}",
    ".xs .lbl{font-size:18px;font-weight:600}.xs .sm{font-size:15px;font-weight:500}.xs .big{font-size:30px;font-weight:800}.xs .hd{font-size:24px;font-weight:800}",
    ".xs .mut{fill:#6b7780}.xs text.bad{fill:#c0392b}.xs text.good{fill:#1e8449}.xs text.blue{fill:#1f5fbf}.xs text.st{fill:#a93226}",
    ".xs .ink{fill:none;stroke:#1f2a33;stroke-width:2.5;stroke-linecap:round;stroke-linejoin:round}",
    ".xs .thin{fill:none;stroke:#6b7780;stroke-width:1.5}",
    ".xs .dash{stroke-dasharray:8 6}",
    ".xs .conc{fill:#cfd4d8;stroke:#4f5b63;stroke-width:2.5}",
    ".xs .conc2{fill:#b9c0c6;stroke:#4f5b63;stroke-width:2.5}",
    ".xs .paper{fill:#fffdf8;stroke:#4f5b63;stroke-width:2}",
    ".xs .beam{fill:#9aa5ad;stroke:#3d474e;stroke-width:2.5}",
    ".xs .col{fill:#7d8a93;stroke:#2f383e;stroke-width:2.5}",
    ".xs .steel{fill:none;stroke:#c0392b;stroke-width:4;stroke-linecap:round}",
    ".xs .steelf{fill:#c0392b}",
    ".xs .load{fill:none;stroke:#1f5fbf;stroke-width:3;stroke-linecap:round}",
    ".xs .loadf{fill:#1f5fbf}",
    ".xs .zone{fill:rgba(214,69,65,.18);stroke:#d64541;stroke-width:2;stroke-dasharray:6 5}",
    ".xs .band{fill:rgba(31,95,191,.13);stroke:none}.xs .band2{fill:rgba(224,123,0,.16);stroke:none}",
    ".xs .crack{fill:none;stroke:#c0392b;stroke-width:3;stroke-linecap:round}",
    ".xs .mom{fill:rgba(31,95,191,.16);stroke:#1f5fbf;stroke-width:2.5}",
    ".xs .momn{fill:rgba(214,69,65,.16);stroke:#c0392b;stroke-width:2.5}",
    ".xs .chip{fill:#fff;stroke:#4f5b63;stroke-width:1.5}",
    ".xs .card{fill:#fff;stroke:#c9ced2;stroke-width:1.5}",
    ".xs .bad:not(text){stroke:#d64541!important}.xs .badf{fill:#d64541!important}",
    ".xs .good:not(text){stroke:#1e8449!important}.xs .goodf{fill:#1e8449!important}",
    ".xs .hot{fill:rgba(224,123,0,.22)!important;stroke:#e07b00!important}",
    ".xs .flow{stroke-dasharray:10 8;animation:xflow 0.9s linear infinite}",
    "@keyframes xflow{to{stroke-dashoffset:-18}}",
    ".xs .drip{animation:xdrip 1.8s ease-in infinite}.xs .d1{animation-delay:.6s}.xs .d2{animation-delay:1.2s}",
    "@keyframes xdrip{0%{transform:translateY(0);opacity:0}12%{opacity:1}90%{opacity:1}100%{transform:translateY(160px);opacity:0}}",
    ".xs .h{opacity:0}"
  ].join("\n");
  var DEFS = '<defs>' + [["load", "#1f5fbf"], ["bad", "#d64541"], ["good", "#1e8449"], ["ink", "#1f2a33"], ["steel", "#c0392b"], ["mut", "#6b7780"]].map(function (m) {
    return '<marker id="xa-' + m[0] + '" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="' + m[1] + '"/></marker>';
  }).join("") + '<pattern id="xhatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="8" stroke="#8a949b" stroke-width="2"/></pattern></defs>';

  var data = {}, root = null, svg = null, els = [], P = null;
  var A = new Audio(); A.preload = "auto";
  var voiceOn = true, rate = 1;
  try { voiceOn = localStorage.getItem("explain-voice") !== "0"; rate = parseFloat(localStorage.getItem("explain-rate") || "1") || 1; } catch (e) {}

  function $(c) { return root.querySelector(c); }
  function ease(p) { return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; }
  function lerp(a, b, p) { return a + (b - a) * p; }
  var NUM = /-?\d*\.?\d+(?:e-?\d+)?/g;
  function lerpPath(a, b, p) {
    if (p >= 1 || !a) return b; if (p <= 0) return a;
    var na = (a.match(NUM) || []).map(Number), i = 0;
    return b.replace(NUM, function (m) { var v = i < na.length ? lerp(na[i], +m, p) : +m; i++; return (Math.round(v * 100) / 100).toString(); });
  }

  // ---------- data ----------
  function load(subj, unit) {
    var id = subj + "-u" + unit;
    if (data[id] !== undefined) return Promise.resolve(data[id]);
    return fetch("explain/" + id + ".json", {cache: "no-cache"}).then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; }).then(function (d) { data[id] = d; return d; });
  }
  function all() { var t = {}; Object.keys(data).forEach(function (k) { if (data[k]) Object.assign(t, data[k].topics); }); return t; }
  function keyOf(n) {
    var T = all();
    if (n.x && T[n.x]) return n.x;
    if (!n.deck && n.topics && n.topics.length === 1) {
      for (var id in data) if (data[id] && data[id].bytopic && data[id].bytopic[n.topics[0]] && T[data[id].bytopic[n.topics[0]]]) return data[id].bytopic[n.topics[0]];
    }
    return null;
  }
  // a topic's own explainer, or its parts' explainers in order
  function listFor(n) {
    var own = keyOf(n); if (own) return [own];
    var out = [];
    (function walk(m) { var k = keyOf(m); if (k) { if (out.indexOf(k) < 0) out.push(k); return; } (m.c || []).forEach(walk); })(n);
    return out;
  }

  // ---------- player ----------
  function build() {
    if (root) return;
    var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
    root = document.createElement("div"); root.className = "xp"; root.hidden = true;
    root.innerHTML = '<div class="xp-bar"><span class="xp-t"></span><span class="xp-n"></span><button type="button" data-a="close" aria-label="Close">✕</button></div>' +
      '<div class="xp-stage"><svg class="xs" viewBox="0 0 960 540" preserveAspectRatio="xMidYMid meet"></svg><div class="xp-rot">↻ Turn your phone sideways for a bigger picture</div><div class="xp-end" hidden><button type="button" data-a="replay">⟲ Replay</button><button type="button" data-a="nextt">Next topic ›</button></div></div>' +
      '<div class="xp-cap"></div>' +
      '<div class="xp-ctl"><button type="button" data-a="prev" aria-label="Previous step">⏮</button><button type="button" data-a="play" aria-label="Play or pause">❚❚</button><button type="button" data-a="next" aria-label="Next step">⏭</button>' +
      '<div class="xp-prog"><i></i><b></b></div><button type="button" data-a="rate" title="Speed" aria-label="Speed">1×</button><button type="button" data-a="voice" title="Voice on or off" aria-label="Voice on or off">🔊</button></div>';
    document.body.appendChild(root);
    svg = root.querySelector("svg");
    root.addEventListener("click", function (e) {
      var b = e.target.closest("[data-a]"); if (!b) return;
      var a = b.getAttribute("data-a");
      if (a === "close") close();
      else if (a === "play") toggle();
      else if (a === "prev") stepBeat(-1);
      else if (a === "next") stepBeat(1);
      else if (a === "replay") { seek(0); play(); }
      else if (a === "nextt") openTopic(P.i + 1, true);
      else if (a === "rate") { rate = rate >= 1.5 ? 0.85 : rate < 1 ? 1 : rate < 1.25 ? 1.25 : 1.5; try { localStorage.setItem("explain-rate", rate); } catch (x) {} A.playbackRate = rate; ui(); }
      else if (a === "voice") { voiceOn = !voiceOn; try { localStorage.setItem("explain-voice", voiceOn ? "1" : "0"); } catch (x) {} if (!voiceOn) A.pause(); else if (P.playing) syncAudio(true); ui(); }
    });
    $(".xp-prog").addEventListener("click", function (e) {
      var r = this.getBoundingClientRect(); seek(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * P.topic.dur);
    });
    document.addEventListener("keydown", function (e) {
      if (root.hidden) return;
      if (e.key === "Escape") close(); else if (e.key === " ") { e.preventDefault(); toggle(); }
      else if (e.key === "ArrowRight") stepBeat(1); else if (e.key === "ArrowLeft") stepBeat(-1);
      else return;
      e.stopPropagation();  // the page behind (mind map) must not act on the same key
    }, true);
    A.addEventListener("ended", function () { if (P && P.playing) P.audioDone = true; });
  }

  function open(keys, opts) {
    build();
    opts = opts || {};
    P = {keys: keys, i: 0, playing: false, t: 0, last: 0, onDone: opts.onDone || null, onPlayed: opts.onPlayed || null};
    root.hidden = false;
    if (window.parent !== window) parent.postMessage({ssViewer: true}, "*");
    openTopic(0, true);
    requestAnimationFrame(tick);
  }
  function close() {
    if (!root || root.hidden) return;
    A.pause(); root.hidden = true; P.playing = false;
    if (window.parent !== window) parent.postMessage({ssViewer: false}, "*");
    if (P.onDone) P.onDone();
  }
  function openTopic(i, autoplay) {
    if (i >= P.keys.length) { close(); return; }
    var T = all(), tp = T[P.keys[i]];
    P.i = i; P.topic = tp; P.t = 0; P.audioDone = false; P.ended = false;
    svg.innerHTML = DEFS + tp.svg;
    els = [].slice.call(svg.querySelectorAll("[data-k]")).map(function (e) {
      var o = e.getAttribute("data-o"), c = null;
      if (o) c = o.split(",").map(Number);
      else { try { var bb = e.getBBox(); c = [bb.x + bb.width / 2, bb.y + bb.height / 2]; } catch (x) { c = [0, 0]; } }
      var cl = e.classList;
      e.__i = {op: cl.contains("h") ? 0 : 1, sx: cl.contains("gr") || cl.contains("grx") ? 0 : 1, sy: cl.contains("gr") || cl.contains("gry") ? 0 : 1,
               dash: cl.contains("dr") ? 1 : null, d: e.getAttribute("d"), txt: null, o: c,
               t0: (e.tagName === "text" || e.tagName === "tspan") && !e.children.length ? e.textContent : undefined};
      if (cl.contains("h")) cl.remove("h");
      e.__add = {};
      return e;
    });
    P.byK = {};
    els.forEach(function (e) { var k = e.getAttribute("data-k"); (P.byK[k] = P.byK[k] || []).push(e); });
    $(".xp-t").textContent = tp.title;
    $(".xp-n").textContent = P.keys.length > 1 ? (i + 1) + " of " + P.keys.length : "";
    var pr = $(".xp-prog"); [].slice.call(pr.querySelectorAll("s")).forEach(function (s) { s.remove(); });
    tp.beats.forEach(function (b, j) { if (!j) return; var s = document.createElement("s"); s.style.left = (b.t[0] / tp.dur * 100) + "%"; pr.appendChild(s); });
    A.pause();
    if (tp.audio) { A.src = tp.audio; A.playbackRate = rate; }
    else A.removeAttribute("src");
    frame(0);
    if (autoplay) play(); else ui();
  }
  function play() { if (P.t >= P.topic.dur - 0.05) seek(0); P.playing = true; P.last = performance.now(); syncAudio(true); ui(); }
  function pause() { P.playing = false; A.pause(); ui(); }
  function toggle() { if (P.playing) pause(); else play(); }
  function syncAudio(start) {
    if (!voiceOn || !P.topic.audio || P.audioDone) return;
    try { if (Math.abs(A.currentTime - P.t) > 0.15) A.currentTime = P.t; } catch (e) {}
    A.playbackRate = rate;
    if (start && P.playing) { var pr = A.play(); if (pr && pr.catch) pr.catch(function () {}); }
  }
  function seek(t) { P.t = Math.max(0, Math.min(P.topic.dur, t)); P.audioDone = false; P.ended = false; frame(P.t); if (P.playing) syncAudio(true); else { try { A.currentTime = P.t; } catch (e) {} } ui(); }
  function beatAt(t) { var b = P.topic.beats, i = 0; for (var j = 0; j < b.length; j++) if (b[j].t[0] <= t + 0.01) i = j; return i; }
  function stepBeat(d) {
    var i = beatAt(P.t), b = P.topic.beats;
    if (d < 0 && P.t - b[i].t[0] > 1.2) return seek(b[i].t[0]);
    var j = i + d;
    if (j < 0) return seek(0);
    if (j >= b.length) { if (P.i + 1 < P.keys.length) openTopic(P.i + 1, P.playing); else seek(P.topic.dur); return; }
    seek(b[j].t[0]);
  }

  function tick(now) {
    if (!root || root.hidden) return;
    if (P.playing) {
      var a = voiceOn && P.topic.audio && !A.paused && !P.audioDone;
      if (a) P.t = A.currentTime; else P.t += (now - P.last) / 1000 * rate;
      P.last = now;
      if (P.t >= P.topic.dur) {
        P.t = P.topic.dur; P.playing = false; P.ended = true; A.pause();
        if (P.onPlayed) P.onPlayed(P.keys[P.i]);
        if (P.i + 1 < P.keys.length) setTimeout(function () { if (P.ended && !root.hidden) openTopic(P.i + 1, true); }, 1400);
      }
      frame(P.t); ui();
    }
    requestAnimationFrame(tick);
  }

  // ---------- drawing state from time ----------
  function frame(t) {
    var st = new Map();
    function S(e) { var s = st.get(e); if (!s) { var i = e.__i; s = {op: i.op, tx: 0, ty: 0, sx: i.sx, sy: i.sy, dash: i.dash, d: i.d, txt: i.txt, sh: 0, pu: 0, add: {}}; st.set(e, s); } return s; }
    els.forEach(S);
    P.topic.beats.forEach(function (b) {
      if (b.t[0] > t) return;
      var dur = Math.max(0.3, b.t[1] - b.t[0]), lt = (t - b.t[0]) / dur;
      (b.do || []).forEach(function (a) { act(a, lt, S); });
    });
    st.forEach(function (s, e) {
      e.style.opacity = s.op >= 0.999 ? "" : String(Math.max(0, s.op));
      var o = e.__i.o, sx = s.sx * (1 + s.pu), sy = s.sy * (1 + s.pu);
      var tr = (s.tx || s.ty || s.sh ? "translate(" + (s.tx + s.sh).toFixed(2) + "," + s.ty.toFixed(2) + ") " : "") +
               (sx !== 1 || sy !== 1 ? "translate(" + o[0] + "," + o[1] + ") scale(" + Math.max(0.0001, sx).toFixed(4) + "," + Math.max(0.0001, sy).toFixed(4) + ") translate(" + (-o[0]) + "," + (-o[1]) + ")" : "");
      if (tr) e.setAttribute("transform", tr); else e.removeAttribute("transform");
      if (s.dash !== null) {
        var list = e.hasAttribute("pathLength") ? [e] : [].slice.call(e.querySelectorAll("[pathLength]"));
        list.forEach(function (x) { x.style.strokeDasharray = "1 1"; x.style.strokeDashoffset = String(s.dash); });
      }
      if (s.d !== e.__i.d || e.getAttribute("d") !== s.d) { if (s.d) e.setAttribute("d", s.d); }
      if (s.txt !== null) { if (e.textContent !== s.txt) e.textContent = s.txt; }
      else if (e.__i.t0 !== undefined && e.textContent !== e.__i.t0) e.textContent = e.__i.t0;
      for (var c in e.__add) if (!s.add[c]) { e.classList.remove(c); delete e.__add[c]; }
      for (var c2 in s.add) if (s.add[c2] && !e.__add[c2]) { e.classList.add(c2); e.__add[c2] = 1; }
    });
    var bi = beatAt(t), cap = P.topic.beats[bi] ? P.topic.beats[bi].say : "";
    var ce = $(".xp-cap"); if (ce.textContent !== cap) ce.textContent = cap;
  }
  function act(a, lt, S) {
    var op = a[0], list = P.byK[a[1]] || [];
    var win = {in: [0, .35], out: [0, .35], op: [0, .35], draw: [0, .6], grow: [0, .45], growx: [0, .45], growy: [0, .45], scale: [0, .45],
               move: [0, .5], shake: [0, .3], pulse: [0, .4], count: [0, .6], morph: [0, .6], cls: [0, 0], uncls: [0, 0], text: [0, 0]}[op] || [0, .4];
    var nArgs = {in: 2, out: 2, op: 3, draw: 2, grow: 2, growx: 2, growy: 2, scale: 4, move: 4, shake: 2, pulse: 2, count: 6, morph: 3, cls: 3, uncls: 3, text: 3}[op] || 2;
    var wa = a.length > nArgs ? a[nArgs] : win[0], wb = a.length > nArgs + 1 ? a[nArgs + 1] : (op === "cls" || op === "uncls" || op === "text" ? wa : win[1]);
    if (op === "cls" || op === "uncls" || op === "text") { wa = a.length > 3 ? a[3] : 0; wb = wa; }
    if (op === "count") { wa = a.length > 4 ? a[4] : 0; wb = a.length > 5 ? a[5] : .6; }
    var raw = wb <= wa ? (lt >= wa ? 1 : 0) : Math.max(0, Math.min(1, (lt - wa) / (wb - wa)));
    if (raw <= 0 && op !== "count") return;
    var p = ease(raw);
    list.forEach(function (e) {
      var s = S(e);
      switch (op) {
        case "in": s.op = lerp(s.op, 1, p); break;
        case "out": s.op = lerp(s.op, 0, p); break;
        case "op": s.op = lerp(s.op, a[2], p); break;
        case "draw": s.dash = lerp(s.dash === null ? 1 : s.dash, 0, p); if (s.op < 1 && e.__i.op === 0) s.op = 1; break;
        case "grow": s.sx = lerp(s.sx, 1, p); s.sy = lerp(s.sy, 1, p); s.op = Math.max(s.op, 1); break;
        case "growx": s.sx = lerp(s.sx, 1, p); s.op = Math.max(s.op, 1); break;
        case "growy": s.sy = lerp(s.sy, 1, p); s.op = Math.max(s.op, 1); break;
        case "scale": s.sx = lerp(s.sx, a[2], p); s.sy = lerp(s.sy, a[3], p); break;
        case "move": s.tx = lerp(s.tx, a[2], p); s.ty = lerp(s.ty, a[3], p); break;
        case "shake": if (raw < 1) s.sh = Math.sin(raw * Math.PI * 10) * 7 * (1 - raw); break;
        case "pulse": if (raw < 1) s.pu = Math.sin(raw * Math.PI) * 0.12; break;
        case "count": var v = lerp(a[2], a[3], raw <= 0 ? 0 : p), dp = a.length > 6 ? a[6] : 0; s.txt = (a.length > 7 ? a[7] : "").replace("#", v.toFixed(dp)); break;
        case "morph": s.d = lerpPath(s.d, a[2], p); break;
        case "cls": s.add[a[2]] = true; break;
        case "uncls": s.add[a[2]] = false; break;
        case "text": s.txt = a[2]; break;
      }
    });
  }
  function ui() {
    if (!P) return;
    $("[data-a=play]").textContent = P.playing ? "❚❚" : "▶";
    $("[data-a=rate]").textContent = (rate === 1 ? "1" : rate) + "×";
    $("[data-a=voice]").textContent = voiceOn ? "🔊" : "🔇";
    $(".xp-prog b").style.width = (P.topic.dur ? P.t / P.topic.dur * 100 : 0) + "%";
    var end = $(".xp-end"); end.hidden = !P.ended;
    end.querySelector("[data-a=nextt]").hidden = P.i + 1 >= P.keys.length;
    $("[data-a=next]").disabled = false;
  }

  window.Explain = {load: load, keyOf: keyOf, listFor: listFor, open: open, title: function (k) { var t = all()[k]; return t ? t.title : ""; },
                    seek: function (t) { if (P) { pause(); seek(t); } }, isOpen: function () { return root && !root.hidden; }};
})();
