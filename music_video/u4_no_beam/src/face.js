import { THREE, C, mat, mesh, canvasTex, clamp } from './engine.js';
const TAU = Math.PI * 2;
export function heart(g, x, y, r) { g.beginPath(); g.moveTo(x, y + r * .95); g.bezierCurveTo(x - r * 1.5, y - r * .1, x - r * .95, y - r * 1.15, x, y - r * .4); g.bezierCurveTo(x + r * .95, y - r * 1.15, x + r * 1.5, y - r * .1, x, y + r * .95); g.closePath(); }
export function star(g, x, y, r, n = 5, k = .48, a0 = -Math.PI / 2) { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = a0 + i * Math.PI / n, q = i % 2 ? r * k : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); }
// Faces are drawn, not modelled. open 0..1, lx/ly look, brow -1 sad..1 angry, lid 0..1 (needs skin), lash, lip colour, eye: x happy heart star swirl, shades, mouth: smile open grit flat o wob smirk pout grin
export function drawFace(g, w, h, f) {
  const ink = C.ink; g.save(); g.translate(w / 2, h / 2); const s = h / 300; g.scale(s, s); g.lineCap = g.lineJoin = 'round';
  const ex = f.ex ?? 150, er = f.er ?? 62, ey = f.ey ?? -30, op = clamp(f.open ?? 1), lx = (f.lx || 0) * er * .34, ly = (f.ly || 0) * er * .34, t = f.ph || 0;
  if (f.shades) { const a = er * 1.5, b = er * 1.02, yy = ey + (f.sy || 0); g.lineWidth = 13; g.strokeStyle = ink; for (const sd of [-1, 1]) { const x = sd * ex; if (f.sy) { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x, ey, er * .8, er * .62, 0, 0, TAU); g.fill(); g.stroke(); g.fillStyle = f.iris || ink; g.beginPath(); g.arc(x + lx, ey + ly, er * .4, 0, TAU); g.fill(); }
      g.fillStyle = '#0c0a18'; g.beginPath(); g.moveTo(x - a, yy - b * .78); g.lineTo(x + a, yy - b * .78); g.lineTo(x + a * .82, yy + b * .55); g.quadraticCurveTo(x, yy + b * 1.05, x - a * .82, yy + b * .55); g.closePath(); g.fill(); g.stroke(); g.save(); g.clip(); g.fillStyle = f.shine || '#4f7dff'; g.globalAlpha = .85; g.beginPath(); const q = (f.gl ?? .3) * a * 3 - a * 1.6; g.moveTo(x + q, yy - b); g.lineTo(x + q + a * .5, yy - b); g.lineTo(x + q - a * .1, yy + b); g.lineTo(x + q - a * .6, yy + b); g.fill(); g.restore(); }
    g.lineWidth = 16; g.beginPath(); g.moveTo(-ex + a * .9, yy - b * .62); g.lineTo(ex - a * .9, yy - b * .62); g.stroke(); }
  else for (const sd of [-1, 1]) {
    const x = sd * ex, o1 = f.wink === sd ? 0 : op; let lidY = ey - er * 1.08 * o1;
    if (f.eye === 'x') { g.strokeStyle = ink; g.lineWidth = 17; g.beginPath(); const q = er * .62; g.moveTo(x - sd * q, ey - q); g.lineTo(x + sd * q * .5, ey); g.lineTo(x - sd * q, ey + q); g.stroke(); }
    else if (f.eye === 'happy') { g.strokeStyle = ink; g.lineWidth = 16; g.beginPath(); g.arc(x, ey + er * .4, er * .75, Math.PI * 1.12, Math.PI * 1.88); g.stroke(); lidY = ey - er * .35; }
    else if (f.eye === 'heart') { g.lineWidth = 11; g.strokeStyle = ink; g.fillStyle = '#ff2f5e'; heart(g, x, ey, er * (f.es || 1.05)); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.ellipse(x - er * .42, ey - er * .34, er * .2, er * .13, -.6, 0, TAU); g.fill(); }
    else if (f.eye === 'star') { g.lineWidth = 11; g.strokeStyle = ink; g.fillStyle = '#ffd21f'; star(g, x, ey, er * (f.es || 1.15), 5, .5, -Math.PI / 2 + .12 * Math.sin(t)); g.fill(); g.stroke(); }
    else if (f.eye === 'swirl') { g.strokeStyle = ink; g.lineWidth = 11; g.beginPath(); for (let i = 0; i < 40; i++) { const a = i * .42 + t * 4 * sd, r = er * .95 * i / 40; g.lineTo(x + Math.cos(a) * r, ey + Math.sin(a) * r); } g.stroke(); }
    else if (o1 < .12) { g.strokeStyle = ink; g.lineWidth = 15; g.beginPath(); g.arc(x, ey - er * .35, er * .85, Math.PI * .18, Math.PI * .82); g.stroke(); if (f.lash) { g.lineWidth = 9; g.beginPath(); for (const a of [.2, .34, .5]) { const A = sd > 0 ? Math.PI * a : Math.PI * (1 - a); g.moveTo(x + Math.cos(A) * er * .85, ey - er * .35 + Math.sin(A) * er * .85); g.lineTo(x + Math.cos(A) * er * 1.2, ey - er * .35 + Math.sin(A) * er * 1.2); } g.stroke(); } }
    else {
      const ry = er * 1.08 * o1; g.save(); g.beginPath(); g.ellipse(x, ey, er * .88, ry, 0, 0, TAU); g.fillStyle = '#fff'; g.fill(); g.clip();
      const pr = er * (f.pr ?? .6); g.fillStyle = f.iris || ink; g.beginPath(); g.ellipse(x + lx, ey + ly, pr, pr * 1.18, 0, 0, TAU); g.fill();
      if (f.iris) { g.lineWidth = 6; g.strokeStyle = ink; g.stroke(); g.fillStyle = ink; g.beginPath(); g.ellipse(x + lx, ey + ly, pr * .55, pr * .65, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.ellipse(x + lx, ey + ly + pr * .75, pr * .6, pr * .3, 0, 0, TAU); g.fill(); }
      g.fillStyle = '#fff'; g.beginPath(); g.arc(x + lx - pr * .35, ey + ly - pr * .45, pr * .36, 0, TAU); g.arc(x + lx + pr * .35, ey + ly + pr * .4, pr * .17, 0, TAU); g.fill();
      if (f.water) { g.fillStyle = '#8fe0ff'; g.globalAlpha = .9; g.beginPath(); g.ellipse(x, ey + ry * (1.15 - .35 * f.water) + 4 * Math.sin(t * 6), er, ry * .5, 0, 0, TAU); g.fill(); g.globalAlpha = 1; }
      if (f.lid) { lidY = ey - ry + 2 * ry * f.lid; g.fillStyle = f.skin || C.slab; g.fillRect(x - er, ey - ry - 4, er * 2, lidY - ey + ry + 4); g.fillStyle = f.shadow || 'rgba(120,30,160,.28)'; g.fillRect(x - er, ey - ry - 4, er * 2, lidY - ey + ry + 4); g.strokeStyle = ink; g.lineWidth = 14; g.beginPath(); g.moveTo(x - er, lidY + (f.lidA || 0) * sd * -10); g.lineTo(x + er, lidY + (f.lidA || 0) * sd * 10); g.stroke(); }
      g.restore(); g.lineWidth = 11; g.strokeStyle = ink; g.beginPath(); g.ellipse(x, ey, er * .88, ry, 0, 0, TAU); g.stroke();
      if (f.lash) { g.strokeStyle = ink; g.lineWidth = 15; g.beginPath(); g.ellipse(x, ey, er * .9, ry, 0, Math.PI * 1.08, Math.PI * 1.92); g.stroke(); g.lineWidth = 10; g.beginPath(); for (const a of [.06, .17, .29]) { const A = sd > 0 ? -Math.PI * a : Math.PI * (1 + a); const X = x + Math.cos(A) * er * .9, Y = ey + Math.sin(A) * ry; g.moveTo(X, Y); g.quadraticCurveTo(X + Math.cos(A) * er * .2, Y + Math.sin(A) * er * .14, X + Math.cos(A + sd * -.18) * er * .46, Y + Math.sin(A) * er * .3 - er * .1); } g.stroke(); }
    }
    if (f.brow !== undefined && f.brow !== null) { g.strokeStyle = f.browCol || ink; g.lineWidth = f.bw || 17; g.beginPath(); const by = Math.min(ey - er * 1.42, 999) - (f.by || 0) - (f['by' + (sd > 0 ? 'R' : 'L')] || 0); const bl = er * (f.bl || .8); g.moveTo(x - bl, by + sd * f.brow * 24); g.lineTo(x + bl, by - sd * -f.brow * -24); g.stroke(); }
    if (f.blush) { g.fillStyle = `rgba(${f.bcol || '255,60,110'},${.5 * f.blush})`; g.beginPath(); g.ellipse(x + sd * er * .75, ey + er * 1.3, er * .55, er * .27, 0, 0, TAU); g.fill(); }
    if (f.glasses) { g.strokeStyle = f.glasses; g.lineWidth = 13; g.beginPath(); g.arc(x, ey, er * 1.28, 0, TAU); g.stroke(); }
    if (f.tears) { g.fillStyle = '#7fdcff'; g.strokeStyle = ink; g.lineWidth = 6; for (let i = 0; i < 2; i++) { const u = (t * 1.1 + i * .5 + (sd > 0 ? .25 : 0)) % 1, yy = ey + er * (1 + 1.5 * u), q = 15 * f.tears * Math.sin(Math.PI * Math.min(1, u * 1.5)); if (q > 2) { g.beginPath(); g.moveTo(x + sd * er * .35, yy - q * 2); g.quadraticCurveTo(x + sd * er * .35 + q * 1.5, yy + q, x + sd * er * .35, yy + q * 1.1); g.quadraticCurveTo(x + sd * er * .35 - q * 1.5, yy + q, x + sd * er * .35, yy - q * 2); g.fill(); g.stroke(); } } }
  }
  if (f.glasses) { g.beginPath(); g.moveTo(-ex + er * 1.28, ey); g.quadraticCurveTo(0, ey - er * .4, ex - er * 1.28, ey); g.stroke(); }
  const mo = clamp(f.mo || 0), my = f.my ?? 62, mw = f.mw ?? 62, mx = f.mx || 0; g.save(); g.translate(mx, 0); g.strokeStyle = ink; g.lineWidth = 12; g.fillStyle = '#7a1230';
  let k = f.mouth || 'smile'; if (f.lip) { // painted lips around whatever the mouth does
    const a = k === 'open' || (k === 'smile' && mo > .12) ? 14 + mo * 58 : k === 'o' ? 26 + mo * 36 : k === 'pout' ? 20 : 12, ww = k === 'o' ? 30 + mo * 16 : k === 'pout' ? 26 : k === 'flat' ? mw * .72 : mw; const c = k === 'flat' || k === 'wob' ? 0 : k === 'smirk' ? 0 : -7;
    g.fillStyle = f.lip; g.lineWidth = 10; g.beginPath(); g.moveTo(-ww - 12, my + c - (k === 'smirk' ? -4 : 0)); g.quadraticCurveTo(-ww * .5, my - 26, -9, my - 19); g.quadraticCurveTo(0, my - 13, 9, my - 19); g.quadraticCurveTo(ww * .5, my - 26, ww + 12, my + c - (k === 'smirk' ? 18 : 0)); g.quadraticCurveTo(ww * .75, my + a + 19, 0, my + a + 19); g.quadraticCurveTo(-ww * .75, my + a + 19, -ww - 12, my + c); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#7a1230';
    g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.ellipse(-ww * .3, my + a + 9, 11, 4.5, .1, 0, TAU); g.fill(); g.fillStyle = '#7a1230'; g.lineWidth = 9; }
  g.beginPath();
  if (k === 'smile' && mo < .12) { if (f.lip) { g.moveTo(-mw, my - 4); g.quadraticCurveTo(0, my + 12, mw, my - 4); } else g.arc(0, my - mw * .6, mw, Math.PI * .2, Math.PI * .8); g.stroke(); }
  else if (k === 'smile' || k === 'open') { const a = 12 + mo * 62; g.moveTo(-mw, my - 8); g.quadraticCurveTo(0, my + 6, mw, my - 8); g.quadraticCurveTo(mw * .8, my + a, 0, my + a); g.quadraticCurveTo(-mw * .8, my + a, -mw, my - 8); g.closePath(); g.fill(); g.save(); g.clip(); g.fillStyle = '#ff7b98'; g.beginPath(); g.ellipse(0, my + a, mw * .55, a * .45, 0, 0, TAU); g.fill(); if (mo > .3) { g.fillStyle = '#fff'; g.fillRect(-mw * .62, my - 14, mw * 1.24, 13 + mo * 7); } g.restore(); g.stroke(); }
  else if (k === 'grit' || k === 'grin') { const q = k === 'grin' ? 14 : 0; g.moveTo(-mw * 1.15, my - 16 - q); g.quadraticCurveTo(0, my - 16 + q, mw * 1.15, my - 16 - q); g.quadraticCurveTo(mw * 1.1, my + 34 - q * .3, 0, my + 32 + q); g.quadraticCurveTo(-mw * 1.1, my + 34 - q * .3, -mw * 1.15, my - 16 - q); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.stroke(); g.save(); g.clip(); g.lineWidth = 6; g.beginPath(); for (let i = -2; i <= 2; i++) { g.moveTo(i * mw * .4, my - 30); g.lineTo(i * mw * .4, my + 50); } g.moveTo(-mw * 1.2, my + 8); g.quadraticCurveTo(0, my + 8 + q, mw * 1.2, my + 8); g.stroke(); if (f.gold) { g.fillStyle = '#ffd21f'; g.fillRect(mw * .4, my - 26, mw * .4, 34 + q * .4); } g.restore(); }
  else if (k === 'flat') { g.moveTo(-mw * .7, my + 4); g.lineTo(mw * .7, my + 4); g.stroke(); }
  else if (k === 'o') { g.ellipse(0, my + 14, 18 + mo * 20, 22 + mo * 32, 0, 0, TAU); g.fill(); g.stroke(); }
  else if (k === 'pout') { g.ellipse(0, my + 2, 9, 8, 0, 0, TAU); g.fill(); }
  else if (k === 'wob') { g.moveTo(-mw, my + 6); for (let i = 1; i <= 24; i++) g.lineTo(-mw + i * mw / 12, my + 6 + Math.sin(i * 1.3 + t * 9) * 8); g.stroke(); }
  else if (k === 'smirk') { g.moveTo(-mw * .8, my + 8); g.quadraticCurveTo(mw * .3, my + 20, mw, my - 16); g.stroke(); }
  g.restore();
  if (f.sweat) { g.fillStyle = '#7fd9ff'; g.strokeStyle = ink; g.lineWidth = 8; const sx = ex + er * 1.5, sy = ey - er * .6 + f.sweat * 40; g.beginPath(); g.moveTo(sx, sy - 40); g.quadraticCurveTo(sx + 32, sy + 12, sx, sy + 16); g.quadraticCurveTo(sx - 32, sy + 12, sx, sy - 40); g.fill(); g.stroke(); }
  if (f.vein) { g.strokeStyle = C.quake; g.lineWidth = 12; const x = ex + er * 1.6, y = ey - er * .9; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.beginPath(); g.moveTo(x + a * 10, y + b * 30); g.quadraticCurveTo(x + a * 10, y + b * 10, x + a * 30, y + b * 10); g.stroke(); } }
  if (f.plaster) { g.save(); g.translate(ex + er * 1.75, 40); g.rotate(-.5); g.fillStyle = '#ffd9a8'; g.strokeStyle = ink; g.lineWidth = 8; g.beginPath(); g.roundRect(-52, -18, 104, 36, 18); g.fill(); g.stroke(); g.fillStyle = '#f2b880'; g.fillRect(-17, -13, 34, 26); g.restore(); }
  g.restore();
}
export function face(w, h, pw, ph, parent, p, def, base = {}, r) {
  const ct = canvasTex(w, h), m = mesh(new THREE.PlaneGeometry(pw, ph, def === 2 ? 12 : 1, def === 2 ? 4 : 1), mat('#fff', { map: ct.t, flat: true, tr: true, def, noid: true }), p, parent, r); m.castShadow = false; m.renderOrder = 5; m.frustumCulled = !def;
  const o = { m, last: '', base, f: {} }; faces.push(o);
  o.draw = (f) => { const q = { ...base, ...f }, key = JSON.stringify(q, (k, v) => typeof v === 'number' ? Math.round(v * 40) / 40 : v); if (key === o.last) return; o.last = key; ct.g.clearRect(0, 0, w, h); drawFace(ct.g, w, h, q); ct.t.needsUpdate = true; };
  return o;
}
export const faces = [];
