import { THREE, C, D, mat, mesh, box, rbox, cyl, sph, caps, grp, text3, canvasTex, scene, clamp, lerp, seg, ease } from './engine.js';
const M = window.MV; const TAU = Math.PI * 2;
// ---------- faces are drawn, not modelled: anime eyes/mouths on a canvas
export function face(w, h, pw, ph, parent, p, def) {
  const ct = canvasTex(w, h); const m = mesh(new THREE.PlaneGeometry(pw, ph), mat('#fff', { map: ct.t, flat: true, tr: true, def, noid: true }), p, parent); m.castShadow = false; m.renderOrder = 5;
  const o = { m, last: '' };
  // open 0..1, lx/ly look, brow -1 sad..1 angry, mouth: 'smile','open','grit','flat','wob','o','smirk', mo 0..1, blush, sweat, glasses
  o.draw = (f) => {
    const key = JSON.stringify(f, (k, v) => typeof v === 'number' ? Math.round(v * 40) / 40 : v); if (key === o.last) return; o.last = key;
    const g = ct.g, ink = C.ink; g.clearRect(0, 0, w, h); g.save(); g.translate(w / 2, h / 2); const s = h / 300; g.scale(s, s); g.lineCap = g.lineJoin = 'round';
    const ex = f.ex ?? 150, er = f.er ?? 62, ey = f.ey ?? -30, op = clamp(f.open ?? 1), lx = (f.lx || 0) * er * .34, ly = (f.ly || 0) * er * .34;
    for (const sd of [-1, 1]) {
      const x = sd * ex, o1 = f.wink === sd ? 0 : op;
      if (f.eye === 'x') { g.strokeStyle = ink; g.lineWidth = 16; g.beginPath(); const q = er * .6; g.moveTo(x - sd * q, ey - q); g.lineTo(x + sd * q * .5, ey); g.lineTo(x - sd * q, ey + q); g.stroke(); }
      else if (f.eye === 'happy') { g.strokeStyle = ink; g.lineWidth = 15; g.beginPath(); g.arc(x, ey + er * .4, er * .75, Math.PI * 1.12, Math.PI * 1.88); g.stroke(); }
      else if (o1 < .12) { g.strokeStyle = ink; g.lineWidth = 14; g.beginPath(); g.arc(x, ey - er * .35, er * .85, Math.PI * .18, Math.PI * .82); g.stroke(); }
      else {
        g.save(); g.beginPath(); g.ellipse(x, ey, er * .86, er * 1.08 * o1, 0, 0, TAU); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 11; g.strokeStyle = ink; g.stroke(); g.clip();
        const pr = er * (f.pr ?? .58); g.fillStyle = f.iris || ink; g.beginPath(); g.ellipse(x + lx, ey + ly, pr, pr * 1.18, 0, 0, TAU); g.fill();
        if (f.iris) { g.fillStyle = ink; g.beginPath(); g.ellipse(x + lx, ey + ly, pr * .55, pr * .65, 0, 0, TAU); g.fill(); }
        g.fillStyle = '#fff'; g.beginPath(); g.arc(x + lx - pr * .35, ey + ly - pr * .45, pr * .34, 0, TAU); g.arc(x + lx + pr * .35, ey + ly + pr * .4, pr * .16, 0, TAU); g.fill(); g.restore();
      }
      if (f.brow !== undefined) { g.strokeStyle = f.browCol || ink; g.lineWidth = f.bw || 17; g.beginPath(); const by = ey - er * 1.45 - (f.by || 0); g.moveTo(x - er * .8, by - sd * -f.brow * 24 * 1); g.lineTo(x + er * .8, by + sd * -f.brow * 24); g.stroke(); }
      if (f.blush) { g.fillStyle = `rgba(255,90,130,${.5 * f.blush})`; g.beginPath(); g.ellipse(x + sd * er * .7, ey + er * 1.35, er * .55, er * .28, 0, 0, TAU); g.fill(); }
      if (f.glasses) { g.strokeStyle = f.glasses; g.lineWidth = 13; g.beginPath(); g.moveTo(x - sd * er * 1.15, ey - er * .5); g.quadraticCurveTo(x, ey - er * 1.5, x + sd * er * 1.6, ey - er * 1.35); g.quadraticCurveTo(x + sd * er * 1.5, ey + er * 1.2, x, ey + er * 1.2); g.quadraticCurveTo(x - sd * er * 1.2, ey + er, x - sd * er * 1.15, ey - er * .5); g.stroke(); }
    }
    if (f.glasses) { g.beginPath(); g.moveTo(-ex + er * 1.15, ey - er * .3); g.quadraticCurveTo(0, ey - er * .7, ex - er * 1.15, ey - er * .3); g.stroke(); }
    const mo = clamp(f.mo || 0), my = f.my ?? 62, mw = f.mw ?? 62; g.strokeStyle = ink; g.lineWidth = 12; g.fillStyle = '#7a1230';
    const k = f.mouth || 'smile'; g.beginPath();
    if (k === 'smile' && mo < .12) { g.arc(0, my - mw * .6, mw, Math.PI * .2, Math.PI * .8); g.stroke(); }
    else if (k === 'smile' || k === 'open') { const a = 12 + mo * 62; g.moveTo(-mw, my - 8); g.quadraticCurveTo(0, my + 6, mw, my - 8); g.quadraticCurveTo(mw * .8, my + a, 0, my + a); g.quadraticCurveTo(-mw * .8, my + a, -mw, my - 8); g.closePath(); g.fill(); g.save(); g.clip(); g.fillStyle = '#ff7b98'; g.beginPath(); g.ellipse(0, my + a, mw * .55, a * .45, 0, 0, TAU); g.fill(); g.restore(); g.stroke(); }
    else if (k === 'grit') { g.roundRect(-mw * 1.15, my - 16, mw * 2.3, 46, 16); g.fillStyle = '#fff'; g.fill(); g.stroke(); g.lineWidth = 7; g.beginPath(); for (let i = -2; i <= 2; i++) { g.moveTo(i * mw * .4, my - 16); g.lineTo(i * mw * .4, my + 30); } g.moveTo(-mw * 1.15, my + 7); g.lineTo(mw * 1.15, my + 7); g.stroke(); }
    else if (k === 'flat') { g.moveTo(-mw * .7, my + 8); g.lineTo(mw * .7, my + 8); g.stroke(); }
    else if (k === 'o') { g.ellipse(0, my + 14, 20 + mo * 22, 24 + mo * 34, 0, 0, TAU); g.fill(); g.stroke(); }
    else if (k === 'wob') { g.moveTo(-mw, my + 10); for (let i = 1; i <= 24; i++) g.lineTo(-mw + i * mw / 12, my + 10 + Math.sin(i * 1.3 + (f.ph || 0)) * 10); g.stroke(); }
    else if (k === 'smirk') { g.moveTo(-mw * .7, my + 12); g.quadraticCurveTo(mw * .3, my + 24, mw, my - 16); g.stroke(); }
    if (f.sweat) { g.fillStyle = '#7fd9ff'; g.strokeStyle = ink; g.lineWidth = 8; const sx = ex + er * 1.5, sy = ey - er + f.sweat * 40; g.beginPath(); g.moveTo(sx, sy - 44); g.quadraticCurveTo(sx + 34, sy + 12, sx, sy + 16); g.quadraticCurveTo(sx - 34, sy + 12, sx, sy - 44); g.fill(); g.stroke(); }
    if (f.vein) { g.strokeStyle = C.quake; g.lineWidth = 12; const x = ex + er * 1.6, y = ey - er * 1.3; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.beginPath(); g.moveTo(x + a * 10, y + b * 34); g.quadraticCurveTo(x + a * 10, y + b * 10, x + a * 34, y + b * 10); g.stroke(); } }
    g.restore(); ct.t.needsUpdate = true;
  };
  return o;
}
// ---------- the building
const d = { def: 1 };
export const B = grp([0, 0, 0], scene);
const cc = mat(C.conc, d), cD = mat(C.concD, d), head = mat('#fff0d2', d), br = mat(C.brick, d);
export const XS = [-7.5, -2.5, 2.5, 7.5], FL = [1, 4, 7, 10, 13];
B.cols = []; B.beams = []; B.slabs = [];
for (const x of XS) for (const z of [-3, 3]) B.cols.push(box([.46, 13, .46], [x, 6.5, z], cc, B));
for (const y of FL) { B.slabs.push(box([15.7, .2, 6.72], [0, y - .1, 0], cc, B)); for (const z of [-3, 3]) B.beams.push(box([15.4, .42, y > 9 ? .26 : .4], [0, y - .4, z * .985], cD, B)); for (const x of XS) B.beams.push(box([.4, .42, 6], [x, y - .4, 0], cD, B)); }
const wallCols = [['#7a5cff', '#ff8f6b', '#4a3aa8'], ['#ffc46b', '#ff9aa8', '#6fd6e6'], ['#8fe0b0', '#c59bff', '#ffd98a']];
B.walls = [];
for (let f = 0; f < 3; f++) for (let b = 0; b < 3; b++) B.walls.push(box([4.6, 2.5, .14], [-5 + b * 5, FL[f] + 1.25, -2.9], mat(wallCols[f][b], d), B));
for (let f = 0; f < 3; f++) { B.walls.push(box([.16, 2.4, 5.6], [-7.6, FL[f] + 1.2, 0], br, B)); if (f < 2) B.walls.push(box([.16, 2.4, 5.6], [7.6, FL[f] + 1.2, 0], br, B)); for (const x of [-2.5, 2.5]) if (f) box([.14, 2.5, 5.2], [x, FL[f] + 1.25, -.2], mat('#f3e6d6', d), B); }
box([15.3, 2.6, .3], [0, 11.5, 3.05], head, B); box([15.3, 2.6, .3], [0, 11.5, -3.05], head, B); for (const x of [-7.6, 7.6]) box([.3, 2.6, 6], [x, 11.5, 0], head, B);
for (const z of [-3.2, 3.2]) box([15.7, .7, .22], [0, 13.35, z], head, B); for (const x of [-7.75, 7.75]) box([.22, .7, 6.4], [x, 13.35, 0], head, B);
for (const x of [-5.9, 5.9]) { box([1.5, 1.3, .1], [x, 11.6, 3.24], mat('#2b2350', d), B); box([1.3, .12, .14], [x, 11.6, 3.28], head, B); box([.12, 1.2, .14], [x, 11.6, 3.28], head, B); }
B.face = face(1024, 300, 8.6, 2.52, B, [0, 11.5, 3.27], true);
// balcony
B.balc = grp([0, 0, 0], B); box([3.2, .22, 5], [9.3, 6.9, 0], cc, B.balc); for (const z of [-2.4, 2.4]) { box([3.2, .1, .1], [9.3, 8, z], mat(C.ink, d), B.balc); for (let i = 0; i < 6; i++) box([.07, 1, .07], [7.9 + i * .58, 7.5, z], mat(C.ink, d), B.balc); } box([.1, .1, 4.9], [10.85, 8, 0], mat(C.ink, d), B.balc); for (let i = 0; i < 8; i++) box([.07, 1, .07], [10.85, 7.5, -2.3 + i * .66], mat(C.ink, d), B.balc);
// footings (seen only when the ground is cut away)
B.foot = grp([0, 0, 0], B); for (const x of XS) for (const z of [-3, 3]) { box([.46, 2.2, .46], [x, -1.1, z], cc, B.foot); box([2.2, .5, 2.2], [x, -2.4, z], cD, B.foot); box([1.2, .4, 1.2], [x, -2, z], cD, B.foot); }
// door, steps, bell
B.front = grp([0, 0, 0], B); for (const x of [-1.6, 1.6]) box([1.5, 2.45, .16], [x, 2.22, 3.1], mat('#ffcf5c', d), B.front); box([1.8, .35, .16], [0, 3.3, 3.1], mat('#ffcf5c', d), B.front);
for (let i = 0; i < 3; i++) box([3 + i * .5, .33, .8], [0, .83 - i * .33, 3.8 + i * .5], cD, B);
B.door = grp([-.8, 1, 3.15], B); box([1.6, 2.12, .12], [.8, 1.06, 0], mat('#e5386d', d), B.door); sph(.09, [1.4, 1.05, .12], mat(C.live, { def: 1, flat: 1 }), B.door); box([1, .7, .06], [.8, 1.5, .07], mat('#ff86a8', d), B.door);
B.bell = cyl(.16, .16, .1, [1.35, 2.3, 3.24], mat(C.live, { def: 1 }), B, 20, [Math.PI / 2, 0, 0]);
// ---------- furniture
const F = (c) => mat(c, d);
for (let i = 0; i < 9; i++) box([.5, .33 * (i + 1), 1.5], [-6.9 + i * .5, 1 + .165 * (i + 1), -1.5], F('#f0e4ff'), B);
const kit = grp([-5, 4, -1.6], B); rbox([2.6, 1, .9], [.4, .5, -.6], F('#fff'), kit); box([2.7, .1, 1], [.4, 1.04, -.6], F('#b7474b'), kit); rbox([.95, 2.1, .9], [-1.6, 1.05, -.6], F('#39c6b4'), kit); box([.06, .6, .08], [-1.25, 1.3, -.1], F(C.ink), kit); cyl(.3, .26, .3, [.4, 1.24, -.5], F(C.ink), kit); cyl(.22, .18, .25, [1.1, 1.22, -.5], F(C.quake), kit); rbox([1.8, .5, .4], [.6, 2, -.95], F('#ffd98a'), kit);
const bath = grp([5, 4, -1], B); rbox([2.4, .9, 1.3], [-.5, .45, 0], F('#fff'), bath, .3); box([2, .1, .95], [-.5, .86, 0], mat('#59d6ff', { def: 1, flat: 1 }), bath); B.duck = grp([-.1, .95, .1], bath); sph(.17, [0, .1, 0], F(C.live), B.duck); sph(.11, [.1, .28, 0], F(C.live), B.duck); cyl(0, .05, .12, [.23, .27, 0], F('#ff8a1f'), B.duck, 8, [0, 0, -1.57]); rbox([.6, .5, .7], [1.6, .25, 0], F('#fff'), bath, .12); rbox([.6, .8, .25], [1.6, .85, -.35], F('#fff'), bath);
const bed = grp([-5, 7, -1], B); rbox([3, .5, 1.9], [0, .35, 0], F('#8b5a3c'), bed); rbox([2.9, .3, 1.8], [0, .7, 0], F('#ff7fb0'), bed, .12); rbox([.7, .25, 1.4], [-1, .92, 0], F('#fff'), bed, .1);
const lv = grp([0, 4, 0], B); box([4, .04, 2.6], [0, .02, .9], F('#ff5e8a'), lv); B.lamp = grp([1.95, 0, -1.2], lv); cyl(.05, .05, 1.7, [0, .85, 0], F(C.ink), B.lamp); cyl(.2, .4, .5, [0, 1.8, 0], mat('#fff2a8', { def: 1, flat: 1 }), B.lamp);
export function makeSofa(parent, p, def, col = C.live) { const o = grp(p, parent), m = mat(col, { def, uniq: 1 }), m2 = mat(col, { def, uniq: 1 }); rbox([3.1, .5, 1.2], [0, .45, 0], m, o, .14); rbox([3.1, 1, .35], [0, .85, -.5], m2, o, .14); for (const x of [-1.6, 1.6]) rbox([.35, .8, 1.25], [x, .6, 0], m2, o, .14); for (const x of [-1.4, 1.4]) for (const z of [-.4, .4]) cyl(.07, .05, .2, [x, .1, z], mat(C.ink, { def }), o); o.m = [m, m2]; return o; }
export const sofa = makeSofa(B, [0, 4, 1], 1);
// plants, DJ
for (const [x, y] of [[-1.9, 7], [1.7, 7], [-1.9, 4]]) { cyl(.22, .16, .4, [x, y + .2, -1.6], F('#b7474b'), B); for (let i = 0; i < 5; i++) caps(.07, .6, [x + Math.sin(i * 1.3) * .2, y + .75, -1.6 + Math.cos(i * 1.3) * .2], F(C.green), B, [Math.cos(i * 1.3) * .5, 0, -Math.sin(i * 1.3) * .5]); }
const dj = grp([5, 1, -1.6], B); rbox([2, 1, .8], [0, .5, 0], F(C.ink), dj); B.spk = []; for (const x of [-1.7, 1.7]) { rbox([.9, 1.9, .8], [x, .95, 0], F('#2b2350'), dj); for (const y of [.55, 1.35]) { const s = cyl(.3, .3, .1, [x, y, .42], F(C.pink), dj, 20, [1.57, 0, 0]); B.spk.push(s); } } B.disco = sph(.42, [4.6, 3, 1], mat('#e8f4ff', { def: 1 }), B);
// ---------- people
const GC = ['#ff6b6b', '#48c9ff', '#7ee081', '#ff9f43', '#b987ff', '#ff7ac8', '#2ed3b7', '#f7e05a'];
export const guests = [];
export function makeGuest(parent, p, i, def = 1) {
  const o = grp(p, parent), b = grp([0, 0, 0], o), c = GC[i % GC.length], q = { def };
  caps(.3, .5, [0, .62, 0], mat(c, q), b); sph(.3, [0, 1.28, 0], mat(i % 3 ? C.skin : '#b87a52', q), b); const hr = sph(.32, [0, 1.36, -.05], mat(['#2b2350', '#7a3b1e', '#111', '#e5386d'][i % 4], q), b, [1, .8, .95]); hr.position.set(0, 1.42, -.09); if (i % 4 === 3) cyl(.0, .22, .4, [0, 1.76, 0], mat(C.live, q), b);
  for (const s of [-1, 1]) { const e = sph(.045, [s * .11, 1.27, .285], mat(C.ink, { def, flat: 1 }), b, [1, 1.5, 1]); e.castShadow = false; }
  const mo = sph(.05, [0, 1.12, .265], mat('#7a1230', { def, flat: 1 }), b, [1.5, .7, .4]);
  o.arms = [-1, 1].map((s) => { const a = grp([s * .3, .95, 0], b); caps(.085, .42, [0, .25, 0], mat(c, q), a); return a; });
  o.legs = [-1, 1].map((s) => caps(.1, .2, [s * .14, .16, 0], mat('#2b2350', q), b)); o.b = b; o.i = i; o.home = p; return o;
}
const add = (n, grpName, fn) => { for (let k = 0; k < n; k++) { const g = makeGuest(B, fn(k), guests.length); g.zone = grpName; guests.push(g); } };
add(6, 'dance', (k) => [3.3 + (k % 3) * 1.5, 1, .4 + Math.floor(k / 3) * 1.5]); add(2, 'kit', (k) => [-6.2 + k * 2, 4, .9]); add(1, 'tub', () => [4.2, 4.15, -1]); add(2, 'live', (k) => [k ? 2 : -2, 4, 2.2]); add(2, 'bed', (k) => [-5.6 + k * 1.3, 7.85, -1]); add(3, 'mid', (k) => [-1.5 + k * 1.5, 7, 1.6]); add(9, 'balc', (k) => [8 + (k % 3) * .95 + .2, 7, -1.5 + Math.floor(k / 3) * 1.5]); add(6, 'roof', (k) => [(k < 3 ? -7 : 5.2) + (k % 3) * .9, 13, 2.2]);
export const street = []; for (let k = 0; k < 10; k++) { const g = makeGuest(scene, [(k < 5 ? -13 : 10) + (k % 5) * 1.35 + (k % 2) * .3, 0, 5.5 + (k * 37 % 5) * .55], k + 3, 0); g.zone = 'street'; street.push(g); }
export function dance(g, t, amp = 1, freeze) { // two-beat groove, every guest with its own move
  const bt = freeze ?? M.beat(t), ph = g.i * .37, j = Math.abs(Math.sin(Math.PI * bt)), k = g.i % 3; g.b.position.y = amp * (k === 2 ? .12 : .34) * j; g.b.rotation.z = amp * .16 * Math.sin(Math.PI * bt + ph); g.b.rotation.y = amp * .5 * Math.sin(Math.PI * .5 * bt + ph * 3);
  g.b.scale.set(1 + .08 * amp * (1 - j), 1 - .1 * amp * (1 - j), 1); g.arms.forEach((a, s) => { const q = s ? -1 : 1; a.rotation.z = q * (amp > .05 ? (k === 0 ? .35 + .4 * j : k === 1 ? 1.2 + 1.1 * Math.sin(Math.PI * bt + s * 3.14) : .25 + .9 * (1 - j)) : 2.75); a.rotation.x = amp > .05 ? 0 : 0; });
}
// Bunty: one job, sleeping on the sofa
export function makeBunty(parent, p, def) {
  const o = grp(p, parent), q = { def }, b = grp([0, 0, 0], o); caps(.42, .95, [.15, 0, 0], mat('#ff8a3d', q), b, [0, 0, Math.PI / 2]); caps(.43, .3, [.2, 0, .01], mat('#fff', q), b, [0, 0, Math.PI / 2]);
  const hd = grp([-1, .12, .05], b); sph(.42, [0, 0, 0], mat(C.skin, q), hd); sph(.45, [-.1, .06, -.06], mat('#2b2350', q), hd, [.95, 1, 1]); for (let i = 0; i < 4; i++) cyl(0, .1, .3, [-.35 + i * .06, .34 - Math.abs(i - 1.5) * .05, .05], mat('#2b2350', q), hd, 6, [0, 0, .9 - i * .35]);
  o.f = face(256, 200, .72, .56, hd, [.1, -.04, .44], def); caps(.11, .5, [.1, .1, .42], mat('#ff8a3d', q), b, [0, 0, 1.1]); for (const z of [-.12, .16]) caps(.13, .55, [1.05, -.16, z], mat('#3b5bd6', q), b, [0, 0, Math.PI / 2 - .1]);
  o.bub = grp([.16, -.06, .5], hd); { const z = sph(.17, [.15, .02, 0], mat('#bfefff', { def, flat: 1 }), o.bub); z.castShadow = false; sph(.045, [.11, .09, .14], mat('#ffffff', { def, flat: 1 }), o.bub); } o.hd = hd; o.b = b; o.zz = []; return o;
}
export const bunty = makeBunty(sofa, [.15, 1.08, .05], 1);
// Auntie Wind: a cloud with opinions
export const auntie = (() => {
  const o = grp([0, 0, 0], scene), c = mat('#dff8ff'), c2 = mat(C.wind), puffs = []; for (const [r, x, y, z, m] of [[1.7, 0, 0, 0, c], [1.2, -1.5, -.4, 0, c], [1.25, 1.5, -.35, 0, c], [1, -.9, .9, -.2, c], [1.05, .9, .95, -.2, c], [.9, -2.5, -.8, -.1, c2], [.9, 2.5, -.75, -.1, c2], [.8, 0, -1.4, .1, c2], [.75, -1.2, -1.4, 0, c2], [.75, 1.2, -1.4, 0, c2]]) puffs.push(sph(r, [x, y, z], m, o));
  const hair = mat('#3458d6'); sph(1.35, [0, 1.35, -.3], hair, o, [1.15, .7, 1]); const bun = sph(.72, [0, 2.5, -.3], hair, o); cyl(.05, .05, 1.9, [0, 2.5, -.2], mat(C.pink), o, 8, [0, 0, 1.2]);
  for (let i = -4; i <= 4; i++) sph(.16, [i * .34, -1.05 - .25 * Math.cos(i * .35), 1.5 - Math.abs(i) * .06], mat('#fff', { flat: 1 }), o);
  o.f = face(512, 360, 3.1, 2.18, o, [0, .12, 1.78], 0);
  o.arm = grp([1.9, -.5, .9], o); caps(.22, 1.2, [.4, .4, 0], c, o.arm, [0, 0, -.8]); o.clip = grp([1.15, 1, .3], o.arm); rbox([1.35, 1.75, .1], [0, 0, 0], mat(C.wood), o.clip, .05); box([1.1, 1.4, .05], [0, -.05, .06], mat('#fff', { flat: 1 }), o.clip); box([.5, .2, .12], [0, .85, .05], mat(C.steel), o.clip); for (let i = 0; i < 4; i++) box([.8, .07, .02], [0, .4 - i * .3, .1], mat(C.ink, { flat: 1 }), o.clip);
  o.arm2 = grp([-1.9, -.5, .9], o); caps(.22, 1.2, [-.4, .4, 0], c, o.arm2, [0, 0, .8]); const pen = cyl(.09, .09, 1.1, [-1, 1, .2], mat(C.live), o.arm2, 8, [0, 0, .5]); o.puffs = puffs; o.bun = bun; return o;
})();
// Earthquake: lives under the floor, not on the list
export const quake = (() => {
  const o = grp([0, 0, 0], scene), m = mat(C.quake), m2 = mat('#a3122f'); const b = grp([0, 0, 0], o); const g = new THREE.IcosahedronGeometry(2.2, 1); const pos = g.attributes.position; for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), k = 1 + .22 * Math.sin(x * 5 + y * 3) * Math.cos(z * 4 + x); pos.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); mesh(g, m, [0, 1, 0], b);
  for (let i = 0; i < 9; i++) { const a = -1.35 + i * .34; cyl(0, .45, 1.5, [Math.sin(a) * 2.2, 1 + Math.cos(a) * 2.2, -.3], m2, b, 5, [0, 0, -a]); }
  o.f = face(512, 360, 3.2, 2.25, b, [0, 1.75, 2.45], 0); for (const s of [-1, 1]) { const a = grp([s * 2.2, .6, .6], b); rbox([1, 1, 1], [s * .5, .4, 0], m, a, .2); o['a' + s] = a; } o.b = b;
  o.cr = grp([0, .03, 0], o); const r = M.rng('crack'); for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + r() * .3; let x = 0, z = 0; const pts = [], L = 4 + r() * 5; for (let k = 0; k <= 6; k++) { const q = k / 6 * L; pts.push([Math.cos(a + (r() - .5) * .35) * q, Math.sin(a + (r() - .5) * .35) * q, .55 * (1 - k / 6)]); } const s = new THREE.Shape(); pts.forEach((p, k) => { const nx = -Math.sin(a) * p[2], ny = Math.cos(a) * p[2]; k ? s.lineTo(p[0] + nx, p[1] + ny) : s.moveTo(p[0] + nx, p[1] + ny); }); pts.reverse().forEach((p) => s.lineTo(p[0] + Math.sin(a) * p[2], p[1] - Math.cos(a) * p[2])); const me = mesh(new THREE.ShapeGeometry(s), mat('#2a0712', { flat: 1, side: THREE.DoubleSide }), [0, 0, 0], o.cr, [-Math.PI / 2, 0, 0]); me.castShadow = false; } return o;
})();
// The wall, as a guest (dead load)
export const wallG = (() => { const o = grp([0, 0, 0], scene), m = mat(C.dead), m2 = mat('#2b56c4'), dk = mat('#1d3a8c'); box([3.7, 2.76, .62], [0, 1.4, 0], dk, o);
  for (let r = 0; r < 5; r++) { const row = r % 2 ? [[-1.66, .44], [-.95, .9], [0, .9], [.95, .9], [1.66, .44]] : [[-1.425, .9], [-.475, .9], [.475, .9], [1.425, .9]]; row.forEach(([x, w], k) => rbox([w, .5, .8], [x, .28 + r * .555, 0], (k * 3 + r) % 4 === 1 ? m2 : m, o, .05)); }
  o.f = face(512, 300, 3, 1.76, o, [0, 1.5, .48], 0); return o; })();
// ---------- street
export const env = grp([0, 0, 0], scene);
const groundM = mat('#8fdc8a', { uniq: 1, noid: true }); env.ground = mesh(new THREE.PlaneGeometry(700, 700), groundM, [0, 0, 0], env, [-Math.PI / 2, 0, 0]); env.ground.castShadow = false; env.groundM = groundM;
env.road = box([400, .04, 7], [0, .02, 14], mat('#5a5670', { uniq: 1 }), env); env.lines = grp([0, 0, 0], env); for (let i = -14; i < 15; i++) box([2.4, .02, .28], [i * 5, .06, 14], mat('#fff', { flat: 1 }), env.lines); box([400, .16, 1.4], [0, .08, 9.8], mat('#d9d2e6'), env);
env.trees = []; for (const [x, z, s] of [[-13, 1, 1.1], [-17.5, -3, 1.5], [14.5, 1.5, 1.2], [19, -4, 1.6], [-24, 2, 1.2], [26, 3, 1.3], [-31, -5, 1.6], [33, -6, 1.5]]) { const g = grp([x, 0, z], env); cyl(.2, .28, 1.8, [0, .9, 0], mat(C.wood), g); sph(1.3, [0, 2.6, 0], mat('#37b86c'), g); sph(.9, [.8, 2.1, .3], mat('#37b86c'), g); sph(.95, [-.7, 2.2, .2], mat('#2fa35e'), g); g.scale.setScalar(s); g.s = s; env.trees.push(g); }
env.houses = []; const hc = ['#ffb3c7', '#b6a4ff', '#9fe3ff', '#ffe08a', '#ffc49b', '#a9f0c5']; for (let i = 0; i < 18; i++) { const r = M.rng('h' + i), s = i % 2 ? 1 : -1, x = s * (17 + (i >> 1) * 8 + r() * 3), z = -14 - r() * 16, w = 5 + r() * 3, h = 4 + r() * 7; const g = grp([x, 0, z], env); box([w, h, 5], [0, h / 2, 0], mat(hc[i % 6]), g); box([w + .5, .4, 5.5], [0, h + .2, 0], mat('#fff'), g); for (let a = 0; a < 3; a++) for (let b = 0; b < Math.floor(h / 2.2); b++) box([.8, 1, .1], [-w / 3 + a * w / 3, 1.5 + b * 2, 2.55], mat('#3a3170', { flat: 1 }), g); g.x0 = x; env.houses.push(g); }
// ---------- loads as blocks: height = size of the load
export function loadBlock(col, label, parent, h0, w = 8, dep = 4) { const o = grp([0, 0, 0], parent), m = mat(col, { uniq: 1 }); o.bx = rbox([w, 1, dep], [0, .5, 0], m, o, .02); o.tx = text3(label, 1.05, '#ffffff', o, [0, h0 / 2, dep / 2 + .15], { d: .18 }); o.h0 = h0; o.set = (k) => { o.bx.scale.y = h0 * k; o.bx.position.y = h0 * k / 2; o.tx.position.y = h0 * k / 2; o.h = h0 * k; }; o.set(1); return o; }
export const LD = loadBlock(C.dead, 'DEAD', scene, 2.5), LL = loadBlock(C.live, 'LIVE', scene, 1.8), LW = loadBlock(C.wind, 'WIND', scene, 1.8), LQ = loadBlock(C.quake, 'QUAKE', scene, 1.8);
const ghost = (w, dep) => { const g = new THREE.BoxGeometry(w, 1, dep), l = new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineDashedMaterial({ color: '#fff', dashSize: .1, gapSize: .1 })); return l; };
// wind arrows
export const arrows = []; export function makeArrow(col, parent) { const o = grp([0, 0, 0], parent), m = mat(col, { flat: 1 }); o.sh = box([1, .34, .34], [-.5, 0, 0], m, o); o.hd = cyl(0, .5, 1, [.5, 0, 0], m, o, 4, [0, 0, -Math.PI / 2]); o.set = (L, s = 1) => { o.visible = L > .05; o.sh.scale.set(Math.max(.01, L - 1), s, s); o.sh.position.x = -.5 - (L - 1) / 2 ; o.hd.scale.set(s, 1, s); }; return o; } // tip at x=+1
export const windGrp = grp([0, 0, 0], scene); for (let i = 0; i < 7; i++) arrows.push(makeArrow(C.wind, windGrp));
// streaks of wind
export const streaks = []; const stM = mat('#ffffff', { flat: 1, op: .75 }); for (let i = 0; i < 46; i++) { const r = M.rng('st' + i); const s = box([1, .07, .07], [0, 0, 0], stM, scene); s.castShadow = false; s.q = [r(), r(), r(), r()]; s.scale.x = 2 + r() * 6; streaks.push(s); }
// confetti / debris
const cfN = 260; export const confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(.26, .16), mat('#ffffff', { flat: 1, side: THREE.DoubleSide, uniq: 1, noid: true }), cfN); confetti.frustumCulled = false; scene.add(confetti); { const r = M.rng('cf'); confetti.q = []; for (let i = 0; i < cfN; i++) { confetti.q.push([r(), r(), r(), r(), r(), r()]); confetti.setColorAt(i, new THREE.Color([C.live, C.pink, C.wind, C.green, '#fff', C.violet][i % 6])); } }
// ---------- stages away from the street
export const voidS = grp([300, 0, 0], scene); // items for the quiz
export const items = {}; { const mk = (n, f) => { const g = grp([0, 0, 0], voidS); f(g); items[n] = g; };
  mk('wall', (g) => { for (let r = 0; r < 7; r++) for (let k = 0; k < 5; k++) rbox([.94, .42, .5], [-2 + k + (r % 2 ? .5 : 0) - .25, .25 + r * .46, 0], mat((k + r) % 3 ? C.brick : '#c24f31'), g, .04); });
  mk('chair', (g) => { const m = mat('#ffb02e'); rbox([1.7, .2, 1.6], [0, 1.3, 0], m, g); rbox([1.7, 1.8, .2], [0, 2.3, -.75], m, g); for (const x of [-.7, .7]) for (const z of [-.65, .65]) box([.18, 1.3, .18], [x, .65, z], mat(C.wood), g); });
  mk('beam', (g) => { for (const x of [-2.6, 2.6]) box([.7, 2.6, .7], [x, 1.3, 0], mat(C.conc), g); box([6.4, .8, .7], [0, 2.9, 0], mat(C.concD), g); for (const y of [2.65, 3.1]) for (const z of [-.2, .2]) cyl(.05, .05, 7, [0, y, z], mat(C.ink), g, 8, [0, 0, Math.PI / 2]); });
  mk('guests', (g) => { g.ps = [-1.5, 0, 1.5].map((x, i) => { const q = makeGuest(g, [x, 0, i === 1 ? .6 : 0], i + 1, 0); q.scale.setScalar(1.75); return q; }); });
  mk('sofa', (g) => { g.s = makeSofa(g, [0, 0, 0], 0, '#ff5e8a'); g.s.scale.setScalar(1.35); });
  mk('bunty', (g) => { g.s = makeSofa(g, [0, 0, 0], 0, '#ff5e8a'); g.b = makeBunty(g.s, [.15, 1.08, .05], 0); g.s.scale.setScalar(1.35); });
  mk('cubes', (g) => { // one cubic metre each
    const br = grp([-3.4, 0, 0], g); for (let y = 0; y < 5; y++) for (let k = 0; k < 2; k++) for (let z = 0; z < 2; z++) rbox([y % 2 ? .95 : .95, .36, .95], [-.5 + k + 0, .2 + y * .4, -.5 + z], mat((k + y + z) % 2 ? C.brick : '#c24f31'), br, .03); const pc = grp([0, 0, 0], g); rbox([2, 2, 2], [0, 1, 0], mat(C.conc), pc, .04); const r = M.rng('agg'); for (let i = 0; i < 26; i++) sph(.07 + r() * .07, [-.85 + r() * 1.7, .15 + r() * 1.7, 1], mat(r() > .5 ? '#8e94a8' : '#eef0f5'), pc, [1, 1, .25]); const rc = grp([3.4, 0, 0], g); rbox([2, 2, 2], [0, 1, 0], mat(C.concD), rc, .04); for (const x of [-.6, 0, .6]) for (const z of [-.6, .6]) { cyl(.085, .085, .8, [x, 2.3, z], mat('#c65a2e'), rc, 8); } for (const y of [.5, 1, 1.5]) cyl(.07, .07, .5, [1.15, y, .6], mat('#c65a2e'), rc, 8, [0, 0, 1.57]); g.c = [br, pc, rc]; g.n = [text3('20', 1.3, C.live, br, [0, 3.2, 0]), text3('24', 1.3, C.live, pc, [0, 3.2, 0]), text3('25', 1.3, C.live, rc, [0, 3.55, 0])]; });
}
voidS.floor = mesh(new THREE.CircleGeometry(60, 48), mat('#ffffff', { uniq: 1, noid: true }), [0, 0, 0], voidS, [-Math.PI / 2, 0, 0]); voidS.floor.castShadow = false;
// Sir's board
export const school = grp([-300, 0, 0], scene); school.bd = canvasTex(1600, 800); box([12.6, 6.6, .3], [0, 4.6, -.2], mat(C.wood), school); { const m = mesh(new THREE.PlaneGeometry(12, 6), mat('#fff', { map: school.bd.t, flat: 1 }), [0, 4.6, .0], school); m.castShadow = false; } box([12, .2, .5], [0, 1.4, .2], mat(C.wood), school); mesh(new THREE.PlaneGeometry(80, 60), mat('#f5d9a8', { noid: true }), [0, 0, 0], school, [-Math.PI / 2, 0, 0]); mesh(new THREE.PlaneGeometry(80, 40), mat('#ffe9c4', { noid: true }), [0, 12, -.6], school);
export const sir = (() => { const o = grp([7.6, 0, 1.6], school); caps(.75, 1.5, [0, 1.9, 0], mat('#f4f7ff'), o); box([.22, 1.1, .08], [0, 2.1, .76], mat(C.violet), o); for (const s of [-1, 1]) caps(.26, .7, [s * .34, .5, 0], mat('#3a3170'), o); const h = grp([0, 3.9, 0], o); sph(.72, [0, 0, 0], mat('#c98e62'), h); sph(.76, [0, .16, -.12], mat('#1b1530'), h, [1, .9, 1]); o.f = face(400, 300, 1.25, .94, h, [0, -.02, .73], 0); o.h = h; o.arm = grp([-.7, 2.9, .2], o); caps(.2, 1.1, [-.5, .25, 0], mat('#f4f7ff'), o.arm, [0, 0, 1.1]); sph(.22, [-1.1, .55, 0], mat('#c98e62'), o.arm); cyl(.05, .05, .4, [-1.25, .75, 0], mat('#fff', { flat: 1 }), o.arm, 8, [0, 0, .6]); caps(.2, 1, [.85, 2.4, 0], mat('#f4f7ff'), o, [0, 0, .35]); return o; })();
// tin shed for the bridge, mast for 10 m, hill, neighbours for k2
export const shed = grp([-14, 0, 2], scene); { const m = mat('#b9c4d6'), r = mat('#ff7a5c'); for (const x of [-1.6, 1.6]) for (const z of [-1.2, 1.2]) box([.12, 2.4, .12], [x, 1.2, z], mat(C.steel), shed); for (let i = 0; i < 9; i++) box([.34, 2, .06], [-1.5 + i * .375, 1.1, 1.25], i % 2 ? m : mat('#93a1ba'), shed); shed.roof = grp([0, 2.5, 0], shed); for (let i = 0; i < 10; i++) box([.4, .1, 3], [-1.8 + i * .4, 0, 0], i % 2 ? r : mat('#e85f42'), shed.roof, [0, 0, 0]); shed.f = face(300, 220, 1.7, 1.25, shed, [0, 1.25, 1.32], 0); }
export const mast = grp([-13, 0, 4], scene); cyl(.09, .13, 10, [0, 5, 0], mat('#fff'), mast); for (let i = 0; i <= 10; i++) box([i % 5 ? .5 : 1, .09, .09], [.3, i, 0], mat(i % 5 ? C.ink : C.quake), mast); mast.cup = grp([0, 10.25, 0], mast); for (let i = 0; i < 3; i++) { const a = i * TAU / 3; cyl(.04, .04, 1.1, [Math.cos(a) * .55, 0, -Math.sin(a) * .55], mat(C.ink), mast.cup, 6, [0, a, Math.PI / 2]); sph(.3, [Math.cos(a) * 1.15, 0, -Math.sin(a) * 1.15], mat(C.quake), mast.cup); } mast.tx = text3('10 m', 1.5, C.live, mast, [-4.2, 10.3, 0]);
export const hill = mesh(new THREE.PlaneGeometry(1, 1), mat('#7fd07a', { uniq: 1 }), [0, 0, 0], scene); hill.visible = false;
export const texts = {}; const T3 = (n, s, sz, c) => texts[n] = text3(s, sz, c, scene);
T3('x15', '×1.5', 3.2, '#ffffff'); T3('x12', '×1.2', 3.2, '#ffffff'); T3('n2', '2', 1.5, C.live); T3('n2b', '2', 1.5, C.live); T3('n2c', '2', 1.5, C.live); T3('n3', '3', 2, C.live); T3('n3b', '3', 1.5, C.live); T3('tDEAD', 'DEAD', 4.2, C.dead); T3('tLIVE', 'LIVE', 4.2, C.live); T3('tLOAD1', 'LOAD', 4.2, C.dead); T3('tLOAD2', 'LOAD', 4.2, C.live); T3('v44', '44', 3.4, C.live); T3('v39', '39', 3.4, C.live); T3('Vb', 'Vb', 1.9, C.wind); T3('k1', 'k1', 1.9, C.live); T3('k2', 'k2', 1.9, C.green); T3('k3', 'k3', 1.9, C.pink); T3('m1', '×', 1.4, '#ffffff'); T3('m2', '×', 1.4, '#ffffff'); T3('m3', '×', 1.4, '#ffffff'); T3('p9', '×0.9', 2.6, C.pink); T3('p15', '×1.5', 2.6, C.pink); T3('fifty', '50', 4, C.live); T3('h23', '23 m', 1.5, C.live);
export const all = { B, auntie, quake, wallG, env, voidS, school, shed, mast, confetti, windGrp, LD, LL, LW, LQ };
