// Cel-shaded 3D engine: one toon material family (writes colour + normal/id), then an ink pass
// (outlines, halftone, rays, speed lines, duotone, chroma) drawn from those buffers. Everything is a function of t.
import * as THREE from 'three';
import { TTFLoader } from './TTFLoader.local.js';
import { Font } from 'three/examples/jsm/loaders/FontLoader.js';
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import DELA from '../fonts/Dela4.ttf';
export { THREE };
export const W = 1920, H = 1080, SS = 1.5;
const M = window.MV;
export const { clamp, lerp, seg, ease } = M;
export const C = { ink: '#140f24', cream: '#fff3da', dead: '#3f7bff', live: '#ffd21f', wind: '#19d3f0', quake: '#ff2f4e', pink: '#ff4fa0', violet: '#6b3df5', green: '#2fd98b', conc: '#cfd2dc', concD: '#a9aebf', brick: '#d9603f', steel: '#7b8496', skin: '#ffe0c2', white: '#ffffff', wood: '#b77b4b', slab: '#ff5f93', slabD: '#d93a78', soffit: '#fff0dc', top3: '#ffe3d0', beam: '#7d95dc', beamD: '#5a70b8', col: '#ffa62b', colD: '#e08312', drop: '#2fd98b', head: '#9a6bff', wall: '#3d5aa8', wallD: '#2b4284', mid: '#25cfe0', up: '#ff3b4e', down: '#2f7bff' };
// ---- shared deformation of the building and all that stands in it
export const D = { bend: { value: 0 }, sway: { value: 0 }, base: { value: 0 }, tilt: { value: 0 }, toe: { value: 7.7 }, sq: { value: 0 }, knee: { value: 0 } };
const DEF = `
uniform float uBend,uSway,uBase,uTilt,uToe,uSq,uKnee;
vec3 deform(vec3 p){
  float y=max(p.y-1.,0.), h=y/13.;
  p.y = p.y>1. ? 1.+y*(1.-uSq) : p.y;  p.x *= 1.+uSq*.35*sin(3.1416*clamp(h,0.,1.));
  float k=clamp(y/3.,0.,1.); p.x += uKnee*(k*k*(3.-2.*k)); p.y -= abs(uKnee)*.18*k;
  p.x += uBend*h*h + uSway*sin(h*4.2) + uBase;
  float c=cos(uTilt), s=sin(uTilt); vec2 q=p.xy-vec2(uToe,0.);
  p.xy = vec2(uToe,0.)+vec2(c*q.x+s*q.y, -s*q.x+c*q.y);
  return p; }`;
export function deform(x, y, z) {
  let Y = Math.max(y - 1, 0), h = Y / 13, py = y > 1 ? 1 + Y * (1 - D.sq.value) : y, px = x * (1 + D.sq.value * .35 * Math.sin(Math.PI * clamp(h)));
  const k = clamp(Y / 3); px += D.knee.value * (k * k * (3 - 2 * k)); py -= Math.abs(D.knee.value) * .18 * k;
  px += D.bend.value * h * h + D.sway.value * Math.sin(h * 4.2) + D.base.value;
  const c = Math.cos(D.tilt.value), s = Math.sin(D.tilt.value), T = D.toe.value, qx = px - T;
  return new THREE.Vector3(T + c * qx + s * py, -s * qx + c * py, z);
}
export const Q = { o: { value: new THREE.Vector3() }, sag: { value: 0 }, sway: { value: 0 }, th: { value: 1 }, q: { value: 0 }, tilt: { value: 0 } };
export const PS = 3.3, PT = 1.2, PL = 4.8;
const DEF2 = `
uniform vec3 pO; uniform float pSag,pSway,pTh,pQ,pTilt;
vec3 deform(vec3 P){ vec3 p=P-pO; float y=p.y; float k=clamp(y/3.3,0.,1.);
  float y1 = y>3.3 ? 3.3*(1.+pQ)+min(y-3.3,1.2)*pTh+max(y-4.5,0.) : y*(1.+pQ);
  float a=sin(3.14159265*(p.x+2.4)/4.8), b=sin(3.14159265*(p.z+2.4)/4.8);
  y1 -= pSag*(a*a*.85+b*b*.4)*smoothstep(2.9,3.3,y);
  float x1 = p.x + pSway*k*k*(3.-2.*k); float c=cos(pTilt), s=sin(pTilt);
  return pO+vec3(c*x1+s*y1, -s*x1+c*y1, p.z); }`;
export function deform2(x, y, z) { const o = Q.o.value; x -= o.x; y -= o.y; z -= o.z; const k = clamp(y / PS), q = Q.q.value; let y1 = y > PS ? PS * (1 + q) + Math.min(y - PS, PT) * Q.th.value + Math.max(y - PS - PT, 0) : y * (1 + q);
  const a = Math.sin(Math.PI * (x + 2.4) / PL), b = Math.sin(Math.PI * (z + 2.4) / PL), s0 = clamp((y - 2.9) / .4); y1 -= Q.sag.value * (a * a * .85 + b * b * .4) * s0 * s0 * (3 - 2 * s0);
  const x1 = x + Q.sway.value * k * k * (3 - 2 * k), c = Math.cos(Q.tilt.value), s = Math.sin(Q.tilt.value); return new THREE.Vector3(o.x + c * x1 + s * y1, o.y - s * x1 + c * y1, o.z + z); }
const grad = (() => { const t = new THREE.DataTexture(new Uint8Array([105, 105, 105, 255, 200, 200, 200, 255, 255, 255, 255, 255, 255, 255, 255, 255]), 4, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
let ID = 1;
function patch(m, def, id, depthOnly) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, def === 2 ? { pO: Q.o, pSag: Q.sag, pSway: Q.sway, pTh: Q.th, pQ: Q.q, pTilt: Q.tilt, uId: { value: id } } : { uBend: D.bend, uSway: D.sway, uBase: D.base, uTilt: D.tilt, uToe: D.toe, uSq: D.sq, uKnee: D.knee, uId: { value: id } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + (def === 2 ? DEF2 : def ? DEF : 'vec3 deform(vec3 p){return p;}'))
      .replace('#include <project_vertex>', `vec4 wP = vec4(transformed,1.0);
#ifdef USE_INSTANCING
 wP = instanceMatrix * wP;
#endif
 wP = modelMatrix * wP; wP.xyz = deform(wP.xyz);
 vec4 mvPosition = viewMatrix * wP; gl_Position = projectionMatrix * mvPosition;`)
      .replace('#include <worldpos_vertex>', 'vec4 worldPosition = wP;');
    if (!depthOnly) {
      s.fragmentShader = 'layout(location = 1) out highp vec4 gInfo;\nuniform float uId;\n' + s.fragmentShader;
      s.fragmentShader = s.fragmentShader.replace('#include <colorspace_fragment>', `
#ifdef TOON
 gInfo = vec4(normalize(vNormal)*.5+.5, uId);
#else
 gInfo = vec4(.5,.5,.5, uId);
#endif`).replace('#include <tonemapping_fragment>', '');
    }
  };
  m.customProgramCacheKey = () => `${m.type}|${def}|${depthOnly}`;
  return m;
}
const depthMat = [0, 1, 2].map((d) => patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), d, 0, true));
const cache = new Map(); export const uniqs = [];
// o: def (moves with the building), flat (unlit), map, side, tr (transparent), op
export function mat(color, o = {}) {
  const key = o.map || o.uniq ? null : `${color}|${+(o.def || 0)}|${!!o.flat}|${o.side || 0}|${o.op ?? 1}|${o.noid ? 1 : 0}|${o.glow || 0}`;
  if (key && cache.has(key)) return cache.get(key);
  const p = { color, map: o.map || null, side: o.side ?? THREE.FrontSide, transparent: !!o.tr || (o.op ?? 1) < 1, opacity: o.op ?? 1, depthWrite: !(o.tr || (o.op ?? 1) < 1), alphaTest: o.tr ? 0.02 : 0 };
  const m = o.flat ? new THREE.MeshBasicMaterial(p) : new THREE.MeshToonMaterial({ ...p, gradientMap: grad });
  ID = (ID * 7 + 3) % 251; patch(m, +(o.def || 0), o.noid ? 0 : (ID + 4) / 256, false); m.userData.def = +(o.def || 0); if (o.glow) m.color.multiplyScalar(o.glow); if (o.uniq) uniqs.push({ m, c: m.color.clone(), op: m.opacity });
  if (key) cache.set(key, m); return m;
}
const geo = new Map(); const G = (k, f) => { if (!geo.has(k)) geo.set(k, f()); return geo.get(k); };
export function mesh(g, m, p, parent, r) {
  const o = new THREE.Mesh(g, m); if (p) o.position.set(...p); if (r) o.rotation.set(...r);
  o.castShadow = !m.transparent; o.receiveShadow = true; o.customDepthMaterial = depthMat[m.userData.def || 0]; o.frustumCulled = !m.userData.def;
  if (parent) parent.add(o); return o;
}
export const box = (s, p, m, parent, r) => mesh(G('b' + s, () => new THREE.BoxGeometry(s[0], s[1], s[2], ...(s[1] > 2 && m.userData.def ? [1, Math.ceil(s[1] * 2), 1] : []))), m, p, parent, r);
export const rbox = (s, p, m, parent, rad = .08, r) => mesh(G('r' + s + rad, () => new RoundedBoxGeometry(...s, 3, rad)), m, p, parent, r);
// box with its own side / top / bottom colours, cut into enough pieces to bend
export function mbox(s, seg, cols, p, parent, def = 0) { const g = G('m' + s + seg, () => new THREE.BoxGeometry(...s, ...seg)), q = (c) => typeof c === 'string' ? mat(c, { def }) : c; const [a, t, b, f] = cols; const o = new THREE.Mesh(g, [q(a), q(a), q(t), q(b), q(f || a), q(a)]); if (p) o.position.set(...p); o.castShadow = o.receiveShadow = true; o.customDepthMaterial = depthMat[def]; o.frustumCulled = !def; if (parent) parent.add(o); return o; }
// flat outline pushed back into depth: cols [cut face, sides]
export function prism(pts, dep, cols, p, parent, o = {}) { const sh = new THREE.Shape(pts.map((q) => new THREE.Vector2(...q))); for (const h of o.holes || []) sh.holes.push(new THREE.Path(h.map((q) => new THREE.Vector2(...q)))); const g = new THREE.ExtrudeGeometry(sh, { depth: dep, bevelEnabled: false, steps: o.steps || 1, curveSegments: 12 }); g.translate(0, 0, -dep); const q = (c) => typeof c === 'string' ? mat(c, { def: o.def || 0 }) : c; const m = new THREE.Mesh(g, [q(cols[0]), q(cols[1] || cols[0])]); if (p) m.position.set(...p); m.castShadow = m.receiveShadow = true; m.customDepthMaterial = depthMat[o.def || 0]; m.frustumCulled = !o.def; if (parent) parent.add(m); return m; }
export function tube(curve, n, r, m, parent, closed = false) { const g = new THREE.TubeGeometry(curve, n, r, 10, closed); const o = mesh(g, m, null, parent); o.n = g.index.count; o.grow = (u) => { g.setDrawRange(0, Math.floor(clamp(u) * n) * 60); o.visible = u > .001; }; return o; }
export const cyl = (a, b, h, p, m, parent, n = 20, r) => mesh(G(`c${a},${b},${h},${n}`, () => new THREE.CylinderGeometry(a, b, h, n)), m, p, parent, r);
export const sph = (r, p, m, parent, sc) => { const o = mesh(G('s' + r, () => new THREE.SphereGeometry(r, 24, 16)), m, p, parent); if (sc) o.scale.set(...sc); return o; };
export const caps = (r, l, p, m, parent, rot) => mesh(G(`k${r},${l}`, () => new THREE.CapsuleGeometry(r, l, 6, 18)), m, p, parent, rot);
export const grp = (p, parent) => { const g = new THREE.Group(); if (p) g.position.set(...p); if (parent) parent.add(g); return g; };
let font;
export function loadFont() { const u8 = DELA; font = new Font(new TTFLoader().parse(u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength))); }
export function text3(str, size, color, parent, p, o = {}) {
  const g = G(`t${str}|${size}|${o.d || .25}`, () => { const q = new TextGeometry(str, { font, size, depth: size * (o.d || .25), curveSegments: 5, bevelEnabled: false }); q.computeBoundingBox(); const b = q.boundingBox; q.translate(-(b.min.x + b.max.x) / 2, -(b.min.y + b.max.y) / 2, -(b.min.z + b.max.z) / 2); return q; });
  const side = new THREE.Color(color).multiplyScalar(.45).getStyle();
  const m = new THREE.Mesh(g, [mat(color, { flat: true, def: o.def, glow: o.glow }), mat(side, { flat: true, def: o.def, glow: o.glow ? o.glow * .5 : 0 })]);
  m.castShadow = !o.glow; m.customDepthMaterial = depthMat[+(o.def || 0)]; m.frustumCulled = false; if (p) m.position.set(...p); if (parent) parent.add(m);
  const b = g.boundingBox; m.userData.w = b.max.x - b.min.x; return m;
}
export function canvasTex(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { c, g: c.getContext('2d'), t }; }

// ---- every object returns to how it was built at the start of every frame, so a frame depends on t only
let SN = []; export function snap() { SN = []; scene.traverse((o) => { if (o !== scene) SN.push([o, o.position.clone(), o.quaternion.clone(), o.scale.clone(), o.visible, o.material]); }); }
export function restore() { for (const [o, p, q, s, v, m] of SN) { o.position.copy(p); o.quaternion.copy(q); o.scale.copy(s); o.visible = v; if (m) o.material = m; } for (const u of uniqs) { u.m.color.copy(u.c); u.m.opacity = u.op; } }
// ---- renderer
export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(35, W / H, .1, 900);
export const sun = new THREE.DirectionalLight('#fff', 2.6), amb = new THREE.HemisphereLight('#ffffff', '#8a80b8', 1.5);
scene.add(sun, sun.target, amb); sun.castShadow = true; sun.shadow.mapSize.set(3072, 3072); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
let R, rt, quad, qs, qc, glc, bl, bq, bs;
export const P = {}; // post uniforms
export const POST0 = { top: '#8fd8ff', bot: '#ffe9c4', rayCol: '#ffffff', rays: 0, rayN: 18, rayRot: 0, rayC: [.5, .45], half: .35, flash: 0, flashCol: '#ffffff', chroma: 0, zoom: 0, speed: 0, speedCol: '#ffffff', speedIn: .55, duo: 0, duoA: '#10205c', duoB: '#ffffff', vig: .25, edge: 1, inkCol: C.ink, shx: 0, shy: 0, rot: 0, wave: 0, dim: 0, invert: 0, dots: .5, stars: 0, clouds: 0, seed: 0, t: 0, bloom: 0, bth: 1, sat: 1 };
export function init() {
  glc = document.createElement('canvas'); R = new THREE.WebGLRenderer({ canvas: glc, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  R.setPixelRatio(1); R.setSize(W * SS, H * SS, false); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.outputColorSpace = THREE.LinearSRGBColorSpace;
  rt = new THREE.WebGLRenderTarget(W * SS, H * SS, { count: 2, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  rt.textures[1].minFilter = rt.textures[1].magFilter = THREE.NearestFilter; rt.depthTexture = new THREE.DepthTexture(W * SS, H * SS, THREE.FloatType);
  const bt = (k) => new THREE.WebGLRenderTarget(Math.round(W * SS / k), Math.round(H * SS / k), { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }); bl = [bt(4), bt(4), bt(10), bt(10)];
  bq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { t: { value: null }, d: { value: new THREE.Vector2() }, th: { value: 0 }, m: { value: 0 } }, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v; void main(){v=uv; gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 v; uniform sampler2D t; uniform vec2 d; uniform float th,m; void main(){ if(m<.5){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec2 o=vec2(i<2?-1.:1., (i==0||i==2)?-1.:1.)*d; c+=max(texture2D(t,v+o).rgb-th,0.); } gl_FragColor=vec4(min(c*.25,vec3(4.)),1.); } else { vec3 c=vec3(0.); float s=0.; for(int i=-7;i<=7;i++){ float w=exp(-float(i*i)/18.); c+=w*texture2D(t,v+d*float(i)).rgb; s+=w; } gl_FragColor=vec4(c/s,1.); } }' })); bq.frustumCulled = false; bs = new THREE.Scene(); bs.add(bq);
  const u = { tB1: { value: bl[0].texture }, tB2: { value: bl[2].texture }, tC: { value: rt.textures[0] }, tI: { value: rt.textures[1] }, tD: { value: rt.depthTexture }, near: { value: .1 }, far: { value: 900 } };
  for (const k in POST0) { const v = POST0[k]; P[k] = u['u_' + k] = { value: typeof v === 'string' ? new THREE.Color(v) : Array.isArray(v) ? new THREE.Vector2(...v) : v }; }
  const decl = Object.entries(POST0).map(([k, v]) => `uniform ${typeof v === 'string' ? 'vec3' : Array.isArray(v) ? 'vec2' : 'float'} u_${k};`).join('\n');
  quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v; void main(){v=uv; gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `
varying vec2 v; uniform sampler2D tC,tI,tD,tB1,tB2; uniform float near,far; ${decl}
const vec2 RES=vec2(${(W * SS).toFixed(1)},${(H * SS).toFixed(1)}); const float ASP=${(W / H).toFixed(5)};
float h1(float n){return fract(sin(n*127.1+u_seed*3.7)*43758.5453);} float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n2(p);p=p*2.1+3.1;a*=.5;}return s;}
float lin(float d){float z=d*2.-1.;return 2.*near*far/(far+near-z*(far-near));}
float halft(vec2 uv,float d,float sz){vec2 p=uv*RES/sz; float a=.6; p=mat2(cos(a),-sin(a),sin(a),cos(a))*p; vec2 c=fract(p)-.5; float r=sqrt(clamp(d,0.,1.))*.62; return 1.-smoothstep(r-.09,r+.09,length(c));}
vec3 sky(vec2 uv){ vec3 c=mix(u_bot,u_top,smoothstep(.1,.95,uv.y)); vec2 q=(uv-u_rayC)*vec2(ASP,1.); float an=atan(q.y,q.x)+u_rayRot;
 float r=step(.5,fract(an/6.28318*u_rayN)); c=mix(c,u_rayCol,r*u_rays);
 if(u_clouds>0.){ float f=fbm(uv*vec2(5.,9.)+vec2(u_t*.12,0.)); f+=.25*smoothstep(.7,.2,uv.y)-.1; float e=smoothstep(.56,.57,f); c=mix(c,mix(vec3(1.),c,.12),e*u_clouds); float e2=smoothstep(.66,.67,fbm(uv*vec2(5.,9.)+vec2(u_t*.12,.18))); c=mix(c,mix(c,u_top,.25),e*e2*u_clouds*.8);}
 if(u_stars>0.){ vec2 g=uv*vec2(ASP,1.)*38.; vec2 i=floor(g); float s=h2(i+7.); vec2 o=fract(g)-.5-(vec2(h2(i),h2(i+3.))-.5)*.7; c+=u_stars*step(.9,s)*smoothstep(.1*s,.02,length(o))*(.6+.4*sin(u_t*3.+s*90.)); }
 c=mix(c,c*.86,halft(uv,u_dots*smoothstep(.9,.0,uv.y)*.55,15.)); return c; }
vec3 scn(vec2 uv){ float d=texture2D(tD,uv).x; return d>=.99999? sky(uv): texture2D(tC,uv).rgb; }
void main(){
 vec2 uv=v-.5; float cr=cos(u_rot),sr=sin(u_rot); uv*=vec2(ASP,1.); uv=mat2(cr,-sr,sr,cr)*uv; uv/=vec2(ASP,1.); uv+=.5+vec2(u_shx,u_shy);
 if(u_wave>0.) uv.x+=u_wave*sin(uv.y*26.+u_t*17.)*.012;
 uv=clamp(uv,.001,.999);
 vec3 c; vec2 dr=(uv-.5);
 if(u_zoom>.002){ c=vec3(0.); for(int i=0;i<12;i++){ c+=scn(.5+dr*(1.-u_zoom*float(i)/12.)); } c/=12.; } else c=scn(uv);
 if(u_chroma>.02 && u_zoom<=0.){ vec2 o=dr*u_chroma*.03+vec2(u_chroma*.0035,0.); c.r=scn(uv+o).r; c.b=scn(uv-o).b; }
 float d0=texture2D(tD,uv).x; vec4 i0=texture2D(tI,uv); float z0=lin(d0);
 if(d0<.99999){ float l=dot(c,vec3(.3,.59,.11)); float dk=clamp((.30-l)*1.6,0.,.55)*u_half; c=mix(c,u_inkCol*.6+c*.25,halft(uv,dk,9.)*u_half); }
 float th=clamp(26./max(z0,1.),.75,1.9)*${SS.toFixed(1)}*.8; float e=0.;
 for(int k=0;k<8;k++){ float a=float(k)*.7854; vec2 o=vec2(cos(a),sin(a))*th/RES; vec2 w=uv+o; float dd=texture2D(tD,w).x; vec4 ii=texture2D(tI,w); float z=lin(dd);
  float ed=smoothstep(.035,.09,(z-z0)/z0); float en=step(.45,distance(ii.xyz,i0.xyz))*step(.001,ii.w)*step(.001,i0.w)*step(abs(z-z0)/z0,.05); float eid=step(.003,abs(ii.w-i0.w))*step(.001,ii.w)*step(.001,i0.w);
  if(d0>=.99999){ed=0.;en=0.;eid=0.;} e=max(e,max(max(ed,en*.75),eid)); }
 e*=u_edge*(1.-smoothstep(120.,300.,z0)); c=mix(c,u_inkCol,e);
 if(u_bloom>0.) c+=u_bloom*(texture2D(tB1,uv).rgb*.75+texture2D(tB2,uv).rgb*.9);
 if(u_sat!=1.){ float l=dot(c,vec3(.3,.59,.11)); c=max(mix(vec3(l),c,u_sat),0.); }
 if(u_duo>0.){ float l=pow(clamp(dot(c,vec3(.3,.59,.11)),0.,1.),.6); c=mix(c,mix(u_duoA,u_duoB,smoothstep(.12,.8,l)),u_duo); }
 if(u_speed>0.){ vec2 q=(v-.5)*vec2(ASP,1.); float an=atan(q.y,q.x)/6.28318+.5, r=length(q); float n=0.; for(int k=0;k<3;k++){ float N=90.+50.*float(k); float id=floor(an*N); float s=h1(id+float(k)*77.); float w=abs(fract(an*N)-.5); float st=u_speedIn+.45*h1(id*1.7+9.); if(s>.45) n=max(n,smoothstep(.5*smoothstep(st,st+.7,r),0.,w)*step(st,r)); } c=mix(c,u_speedCol,clamp(n*2.,0.,1.)*u_speed); }
 c=mix(c,u_flashCol,u_flash); c=mix(c,1.-c,u_invert);
 float vg=length((v-.5)*vec2(1.1,1.)); c*=1.-u_vig*smoothstep(.35,.85,vg); c*=1.-u_dim;
 c=clamp(c,0.,1.); c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); gl_FragColor=vec4(c,1.);
}` }));
  quad.frustumCulled = false; qs = new THREE.Scene(); qs.add(quad); qc = new THREE.Camera(); return glc;
}
export function setPost(o) { for (const k in POST0) { const v = o[k] ?? POST0[k], u = P[k]; if (typeof POST0[k] === 'string') u.value.set(v); else if (Array.isArray(POST0[k])) u.value.set(...v); else u.value = v; } }
export function draw() { R.setRenderTarget(rt); R.setClearColor(0, 0); R.clear(); R.render(scene, camera); if (P.bloom.value > 0) { const q = bq.material.uniforms, go = (src, dst, dx, dy, m) => { q.t.value = src; q.d.value.set(dx, dy); q.m.value = m; q.th.value = P.bth.value; R.setRenderTarget(dst); R.render(bs, qc); }; const a = bl[0], b = bl[1], c = bl[2], e = bl[3]; go(rt.textures[0], a, 1 / (W * SS), 1 / (H * SS), 0); go(a.texture, b, 1.2 / a.width, 0, 1); go(b.texture, a, 0, 1.2 / a.height, 1); go(a.texture, e, 1.6 / c.width, 0, 1); go(e.texture, c, 0, 1.6 / c.height, 1); } R.setRenderTarget(null); R.render(qs, qc); return glc; }
const _v = new THREE.Vector3();
export const project = (v) => { _v.copy(v).project(camera); return [(_v.x * .5 + .5) * W, (-_v.y * .5 + .5) * H, _v.z]; };
