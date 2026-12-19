// E-notes kept on the phone (owner's request, 15 Dec 2026): the app copies everything in the Mac's data/ums
// (web/src/media.ts syncNotes) and lists it in localStorage "umsLocal" = {root, files: {"<path>": version}}.
// The syllabus map and the unit mind maps use these copies, so they work with no Mac. In a browser this does nothing.
window.NOTES = (function () {
  function ls(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  var isApp = ls("isApp") === "1", base = isApp ? (ls("macBase") || "") : "";
  function local() { try { return JSON.parse(ls("umsLocal") || "{}"); } catch (e) { return {}; } }
  function enc(p) { return p.split("/").map(encodeURIComponent).join("/"); }
  var L = isApp ? local() : {};
  function onPhone(rel) { return !!(isApp && L.root && L.files && L.files[rel] !== undefined); }
  /** address of a file in data/ums: the phone's copy, else the Mac's */
  function url(rel) { return onPhone(rel) ? L.root + "/" + enc(rel) + "?v=" + encodeURIComponent(L.files[rel]) : base + "/ums/" + enc(rel); }
  /** JSON from the Mac; with no Mac (or a slow one), the phone's last copy */
  function getJ(u) {
    var rel = "json/" + u.replace(/^\/api\//, "").replace(/\//g, "-") + ".json";
    function ok(r) { if (!r.ok) throw new Error(u); return r.json(); }
    function saved(err) { L = isApp ? local() : {}; if (!onPhone(rel)) throw err; return fetch(url(rel)).then(ok); }
    if (isApp && !base) return Promise.resolve().then(function () { return saved(new Error("no Mac")); });
    var c = isApp && onPhone(rel) ? new AbortController() : null, t = c && setTimeout(function () { c.abort(); }, 2500);
    return fetch(base + u, c ? {cache: "no-store", signal: c.signal} : {cache: "no-cache"}).then(ok)
      .then(function (j) { clearTimeout(t); return j; }, function (e) { clearTimeout(t); return saved(e); });
  }
  // a tap on an e-note that is on the phone: the app opens it in the phone's PDF viewer
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[data-note]"), rel = a && a.getAttribute("data-note");
    if (!a || !isApp) return;
    L = local();
    if (!onPhone(rel)) return;
    e.preventDefault();
    window.top.postMessage({ssOpenNote: rel}, location.origin);
  });
  return {url: url, getJ: getJ, onPhone: onPhone};
})();
