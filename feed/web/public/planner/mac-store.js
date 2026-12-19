// Saves the planner pages' marks on the Mac running Syllabus Shorts (instead of a claude.ai account),
// so the phone and the laptop see the same marks. Works offline in the phone app: marks are kept on the
// phone and sent when the Mac is next reachable; the Mac keeps whichever change is newest.
//
// - MCQ planner: provides the small part of the artifact runtime it uses: claude.use("user").id() and
//   claude.use("db").doc(path) with set() and onSnapshot().
// - Syllabus map: its localStorage key is copied to and from the Mac (window.MAC_SYNC_KEYS before this script).
(function () {
  var POLL_MS = 15000;
  // no checks while the page is out of sight (the phone app keeps it loaded but hidden for a few minutes)
  function hid() { try { return document.hidden || !!(window.frameElement && !window.frameElement.offsetParent); } catch (e) { return document.hidden; } }
  function whenSeen(fn) { return function () { if (!hid()) fn(); }; }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { rawSet.call(localStorage, k, v); } catch (e) {} }
  var rawSet = Storage.prototype.setItem;
  // in the app the Mac's address is found by the app and saved here; in a browser the page comes from the Mac
  function base() { return lsGet("isApp") === "1" ? lsGet("macBase") || null : ""; }
  function url(id) { var b = base(); return b === null ? null : b + "/api/kv/" + encodeURIComponent(id); }
  function pending() { try { return JSON.parse(lsGet("kv-pending") || "{}") || {}; } catch (e) { return {}; } }
  function setPending(p) { lsSet("kv-pending", JSON.stringify(p)); }
  function cacheGet(id) { try { return JSON.parse(lsGet("kv-cache:" + id) || "null"); } catch (e) { return null; } }
  function cachePut(id, data, at) { lsSet("kv-cache:" + id, JSON.stringify({data: data, at: at})); }

  function flush() {
    var p = pending();
    Object.keys(p).forEach(function (id) {
      var u = url(id);
      if (!u) return;
      fetch(u + "?at=" + p[id].at, {method: "PUT", headers: {"content-type": "application/json"}, body: JSON.stringify(p[id].body)})
        .then(function (r) {
          if (!r.ok) return;
          var q = pending();
          if (q[id] && q[id].at === p[id].at) { delete q[id]; setPending(q); }
        }).catch(function () {});
    });
  }
  function save(id, body) {
    var at = Date.now();
    cachePut(id, body, at);
    var p = pending();
    p[id] = {body: body, at: at};
    setPending(p);
    flush();
  }
  // the Mac's copy, if it's newer than ours and we have nothing waiting to send
  function fetchNewer(id, cb, onMissing, onSame) {
    var u = url(id);
    if (!u) return;
    fetch(u, {cache: "no-store"}).then(function (r) { if (!r.ok) throw new Error("load failed"); return r.json(); }).then(function (j) {
      var mine = cacheGet(id);
      if (pending()[id]) { if (onSame) onSame(); return; } // ours is newer and on its way
      if (!j.exists) { if (mine) save(id, mine.data); else if (onMissing) onMissing(); return; } // the Mac hasn't got it yet: send ours
      if (mine && mine.at >= j.at) { if (onSame) onSame(); return; }
      cachePut(id, j.data, j.at);
      cb(j.data);
    }).catch(function () {});
  }

  function doc(path) {
    var id = String(path).split("/").pop().replace(/[^\w.-]/g, "_");
    var last = null;
    return {
      set: function (body) { last = JSON.stringify(body); save(id, body); return Promise.resolve(); },
      onSnapshot: function (next) {
        var stopped = false;
        var confirmed = false;
        function emit(data, fromCache) {
          var s = JSON.stringify(data);
          if (stopped || (s === last && (fromCache || confirmed))) return;
          if (!fromCache) confirmed = true;
          last = s;
          next({exists: true, data: function () { return data; }, metadata: {hasPendingWrites: false, fromCache: fromCache}});
        }
        var c = cacheGet(id);
        if (c) setTimeout(function () { emit(c.data, true); }, 0);
        else if (base() === null) setTimeout(function () { if (!stopped && last === null) next({exists: false, data: function () { return undefined; }, metadata: {fromCache: true}}); }, 0);
        function load() {
          fetchNewer(id, function (d) { emit(d, false); }, function () {
            if (!stopped && last === null) { last = "null"; confirmed = true; next({exists: false, data: function () { return undefined; }, metadata: {hasPendingWrites: false, fromCache: false}}); }
          }, function () {
            var c = cacheGet(id); // the Mac has nothing newer than what we show: say it's confirmed, once
            if (!confirmed && c) emit(c.data, false);
          });
        }
        load();
        var t = setInterval(whenSeen(load), POLL_MS);
        return function () { stopped = true; clearInterval(t); };
      },
    };
  }
  window.claude = window.claude || {};
  window.claude.use = function (name) {
    if (name === "user") return Promise.resolve({id: function () { return Promise.resolve("owner"); }});
    if (name === "db") return Promise.resolve({doc: doc});
    return Promise.resolve(null);
  };

  // pages that keep their data in localStorage (the syllabus map)
  (window.MAC_SYNC_KEYS || []).forEach(function (key) {
    var id = key.replace(/[^\w.-]/g, "_");
    var c = cacheGet(id), local = lsGet(key);
    if (local != null && (!c || JSON.stringify(c.data) !== local)) {
      try { save(id, JSON.parse(local)); } catch (e) {}
    }
    Storage.prototype.setItem = function (k, v) {
      rawSet.call(this, k, v);
      if (this === localStorage && k === key) { try { save(id, JSON.parse(v)); } catch (e) {} }
    };
    function load() {
      fetchNewer(id, function (d) {
        var s = JSON.stringify(d);
        if (lsGet(key) === s) return;
        lsSet(key, s);
        location.reload(); // the page reads its data once, at the start
      });
    }
    load();
    setInterval(whenSeen(load), POLL_MS);
  });
  setInterval(whenSeen(flush), POLL_MS);
  flush();
})();
