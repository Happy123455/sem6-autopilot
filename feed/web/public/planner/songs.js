// The owner's song music videos (on their YouTube channel), shown in the MCQ planner, the syllabus map and the unit mind maps.
// New song: add one line to LIST (img = a 16:9 picture in this folder). `node` = the words a mind-map box starts with; its box gets a "Watch the song" button too.
(function () {
  "use strict";
  var LIST = [
    {s: "drcs", u: 1, id: "VIDEO_ID_11", title: "Dead Load, Live Load", sub: "The loads on a building, sung by the building itself", len: "3:44", img: "song-drcs-u1.jpg", node: "Loads on a building"},
    {s: "drcs", u: 1, id: "VIDEO_ID_11", title: "Big Head, Skinny Leg", sub: "Sum 2 as a boxing match: the Wind against the Water Tank", len: "4:11", img: "song-drcs-u1-sum2.jpg", node: "Example 2 · Elevated water tank on a hill"},
    {s: "drcs", u: 4, id: "VIDEO_ID_11", title: "I Don't Need a Beam", sub: "The slab breaks up with the beam and moves in with her columns", len: "3:47", img: "song-drcs-u4.jpg", node: "What a flat slab is"}
  ];
  var css = document.createElement("style");
  css.textContent =
    ".song{display:flex;align-items:center;gap:14px;width:100%;max-width:640px;margin:12px 0;padding:10px;border-radius:14px;background:#1b1140;color:#fff;box-sizing:border-box}" +
    ".song .sv{position:relative;flex:0 0 44%;max-width:250px;aspect-ratio:16/9;border:0;padding:0;border-radius:9px;background:#3a1f78 center/cover;cursor:pointer}" +
    ".song .sv::after{content:'▶';position:absolute;inset:0;margin:auto;width:46px;height:46px;border-radius:50%;background:#ffd21f;color:#140f24;font:700 19px/46px sans-serif;text-align:center;text-indent:3px}" +
    ".song .sv i{position:absolute;right:5px;bottom:5px;background:rgba(0,0,0,.75);color:#fff;font:600 11px sans-serif;border-radius:4px;padding:2px 5px}" +
    ".song .sb{min-width:0;display:flex;flex-direction:column;gap:4px;align-items:flex-start}.song .se{font-size:12px;color:#c9bdf2}.song strong{font-size:17px;line-height:1.2;color:#fff}.song p{margin:0;font-size:13px;line-height:1.35;color:#ddd5f7;max-width:none}" +
    ".song .sa{display:flex;flex-wrap:wrap;gap:7px;margin-top:5px}.song .sa button{border:0;border-radius:999px;min-height:34px;padding:0 13px;font:600 13px sans-serif;cursor:pointer;background:#ffd21f;color:#140f24}.song .sa button+button{background:#3d2c78;color:#fff}" +
    ".song button:focus-visible{outline:3px solid #19d3f0;outline-offset:2px}" +
    "@media(max-width:480px){.song{gap:10px}.song p{display:none}.song strong{font-size:15px}}" +
    ".song-ov{position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.88);display:flex;align-items:center;justify-content:center}.song-box{width:min(96vw,calc(86vh*16/9))}.song-top{display:flex;align-items:center;color:#fff;font:600 14px sans-serif}.song-top b{flex:1}.song-top button{background:none;border:0;color:#fff;font-size:22px;min-width:44px;min-height:44px;cursor:pointer}.song-box iframe{display:block;width:100%;aspect-ratio:16/9;border:0;border-radius:10px;background:#000}";
  document.head.appendChild(css);
  function link(x) { return "https://youtu.be/" + x.id; }
  function get(id) { return LIST.filter(function (x) { return x.id === id; })[0]; }
  function find(s, u) { return LIST.filter(function (x) { return x.s === s && (u === undefined || u === null || x.u === +u); }); }
  function card(x) {
    return '<div class="song"><button type="button" class="sv" data-song="' + x.id + '" aria-label="Watch ' + x.title + '" style="background-image:url(' + x.img + ')"><i>' + x.len + "</i></button>" +
      '<div class="sb"><span class="se">🎵 ' + x.s.toUpperCase() + " · Unit " + x.u + " song</span><strong>" + x.title + "</strong><p>" + x.sub + "</p>" +
      '<div class="sa"><button type="button" data-song="' + x.id + '">Watch</button><button type="button" data-song-copy="' + x.id + '">Copy link</button></div></div></div>';
  }
  function play(id) {
    var x = get(id), was = document.activeElement, o = document.createElement("div");
    o.className = "song-ov"; o.setAttribute("role", "dialog"); o.setAttribute("aria-modal", "true"); o.setAttribute("aria-label", x.title);
    o.innerHTML = '<div class="song-box"><div class="song-top"><b>' + x.title + '</b><button type="button" aria-label="Close">✕</button></div><iframe allow="autoplay; encrypted-media; fullscreen" allowfullscreen title="' + x.title + '" src="https://www.youtube.com/embed/' + x.id + '?autoplay=1&playsinline=1&rel=0"></iframe></div>';
    function close() { o.remove(); document.removeEventListener("keydown", key); if (was && was.focus) was.focus(); }
    function key(e) { if (e.key === "Escape") close(); }
    o.addEventListener("click", function (e) { if (e.target === o || e.target.closest("button")) close(); });
    document.addEventListener("keydown", key); document.body.appendChild(o); o.querySelector("button").focus();
  }
  function copy(b) {
    var t = link(get(b.getAttribute("data-song-copy")));
    function say(m) { b.textContent = m; setTimeout(function () { b.textContent = "Copy link"; }, 1800); }
    function old() { var a = document.createElement("textarea"); a.value = t; document.body.appendChild(a); a.select(); var ok = false; try { ok = document.execCommand("copy"); } catch (e) {} a.remove(); if (ok) say("Copied ✓"); else prompt("Copy this link", t); }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t).then(function () { say("Copied ✓"); }, old); else old();
  }
  document.addEventListener("click", function (e) {
    var p = e.target.closest && e.target.closest("[data-song]"), c = e.target.closest && e.target.closest("[data-song-copy]");
    if (p) { e.preventDefault(); play(p.getAttribute("data-song")); } else if (c) { e.preventDefault(); copy(c); }
  });
  function fill() { document.querySelectorAll("[data-songs]").forEach(function (d) { d.innerHTML = find(d.getAttribute("data-songs"), d.getAttribute("data-songs-u")).map(card).join(""); }); }
  window.Songs = {list: LIST, find: find, card: card, play: play};
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fill); else fill();
})();
