// Cel-shaded 3D engine, second generation. Order of work for one instant of time:
//  1 scene (toon colour + normal/id + depth)  2 ink pass (outlines, shade dots, contact shade, sky, fog, X-ray)
//  3 light pass (beams, haze, sparks: never outlined, fade where they touch things)  4 bloom and blur copies
//  5 look pass (focus blur, zoom, shake, arcade / manga / pencil / tape styles)  6 add up several instants = motion blur
// Everything is a function of t.
import * as THREE from 'three';
import { TTFLoader } from './TTFLoader.local.js';
import { Font } from 'three/examples/jsm/loaders/FontLoader.js';
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import DELA from '../fonts/Dela4.ttf';
export { THREE };
export const W = 1920, H = 1080, SS = 1.5; export const RW = W * SS, RH = H * SS;
const M = window.MV; export const { clamp, lerp, seg, ease } = M; export const TAU = Math.PI * 2;
export const C = { ink: '#140f24', cream: '#fff3da', leg: '#25cfe0', neck: '#2fd98b', head: '#ff4fa0', hat: '#ffd21f', wind: '#7d5cff', windL: '#b9a5ff', windD: '#4a2fb0', red: '#ff2f4e', blue: '#2f7bff', gold: '#ffc21f', orange: '#ff8a1f', tank: '#fff1dc', tankD: '#e9cfae', conc: '#cfd2dc', concD: '#a9aebf', white: '#ffffff', skin: '#ffe0c2', wood: '#b77b4b', steel: '#7b8496', green: '#2fd98b', pink: '#ff4fa0', live: '#ffd21f', violet: '#6b3df5', up: '#ff3b4e', beam: '#7d95dc', beamD: '#5a70b8', col: '#ffa62b', colD: '#e08312', slab: '#ff5f93', slabD: '#d93a78', quake: '#ff2f4e', drop: '#2fd98b', headC: '#9a6bff', wall: '#3d5aa8', wallD: '#2b4284', mid: '#25cfe0' };
// soft two-step ramp: shade, light, with a narrow blend between
const grad = (() => { const n = 128, a = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { const x = i / (n - 1), s = (p, q) => { const u = clamp((x - p) / (q - p)); return u * u * (3 - 2 * u); }; const v = Math.round(255 * (.3 + .42 * s(.46, .53) + .28 * s(.72, .8))); a.set([v, v, v, 255], i * 4); } const t = new THREE.DataTexture(a, n, 1); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })();
export const RIM = { col: { value: new THREE.Color('#ffffff') }, amt: { value: .6 }, dir: { value: new THREE.Vector3(.6, .55, -.3).normalize() }, key: { value: new THREE.Vector3(0, .5, 1) } };
let ID = 1;
function patch(m, id, gloss) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uId: { value: id }, uGloss: { value: gloss }, uRimC: RIM.col, uRimA: RIM.amt, uRimD: RIM.dir, uKey: RIM.key });
    s.fragmentShader = 'layout(location = 1) out highp vec4 gInfo;\nuniform float uId,uGloss,uRimA; uniform vec3 uRimC,uRimD,uKey;\n' + s.fragmentShader;
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
#ifdef TOON
 { vec3 N_=normalize(normal), V_=normalize(vViewPosition); float rf=1.-clamp(dot(N_,V_),0.,1.); rf=smoothstep(.56,.7,rf)*smoothstep(-.15,.4,dot(N_,uRimD)); outgoingLight+=uRimC*rf*uRimA*step(-.5,uGloss);
 if(uGloss>0.){ float sp=smoothstep(.96,.975,dot(N_,normalize(uKey+V_))); outgoingLight+=vec3(sp*uGloss); } }
#endif
#include <opaque_fragment>`).replace('#include <colorspace_fragment>', `
#ifdef TOON
 gInfo = vec4(normalize(vNormal)*.5+.5, uId);
#else
 gInfo = vec4(.5,.5,.5, uId);
#endif`).replace('#include <tonemapping_fragment>', '');
  };
  m.customProgramCacheKey = () => `${m.type}|v2`;
  return m;
}
const cache = new Map(); export const uniqs = [];
// flat (unlit), map, side, tr (transparent picture), op, glow, gloss, noid (no line against neighbours), uniq
export function mat(color, o = {}) {
  const key = o.map || o.uniq ? null : `${color}|${!!o.flat}|${o.side || 0}|${o.op ?? 1}|${o.noid ? 1 : 0}|${o.glow || 0}|${o.gloss || 0}|${o.id || 0}`;
  if (key && cache.has(key)) return cache.get(key);
  const tr = !!o.tr || (o.op ?? 1) < 1; const p = { color, map: o.map || null, side: o.side ?? THREE.FrontSide, transparent: tr, opacity: o.op ?? 1, depthWrite: !tr, alphaTest: o.tr ? .02 : 0, vertexColors: !!o.vc };
  const m = o.flat ? new THREE.MeshBasicMaterial(p) : new THREE.MeshToonMaterial({ ...p, gradientMap: grad });
  ID = (ID * 7 + 3) % 251; patch(m, o.noid ? 0 : ((o.id ?? ID) + 4) / 256, o.gloss || 0); if (o.glow) m.color.multiplyScalar(o.glow); if (o.uniq) uniqs.push({ m, c: m.color.clone(), op: m.opacity });
  if (key) cache.set(key, m); return m;
}
export const flatM = (c, o = {}) => mat(c, { flat: 1, ...o });
const geo = new Map(); export const G = (k, f) => { if (!geo.has(k)) geo.set(k, f()); return geo.get(k); };
export function mesh(g, m, p, parent, r) { const o = new THREE.Mesh(g, m); if (p) o.position.set(...p); if (r) o.rotation.set(...r); o.castShadow = !m.transparent && !m.isShaderMaterial; o.receiveShadow = true; if (parent) parent.add(o); return o; }
export const box = (s, p, m, parent, r) => mesh(G('b' + s, () => new THREE.BoxGeometry(...s)), m, p, parent, r);
export const rbox = (s, p, m, parent, rad = .08, r) => mesh(G('r' + s + rad, () => new RoundedBoxGeometry(...s, 4, rad)), m, p, parent, r);
export function mbox(s, sg, cols, p, parent) { const g = G('m' + s + sg, () => new THREE.BoxGeometry(...s, ...sg)), q = (c) => typeof c === 'string' ? mat(c) : c; const [a, t, b, f] = cols; const o = new THREE.Mesh(g, [q(a), q(a), q(t), q(b), q(f || a), q(a)]); if (p) o.position.set(...p); o.castShadow = o.receiveShadow = true; if (parent) parent.add(o); return o; }
export function prism(pts, dep, cols, p, parent, o = {}) { const sh = new THREE.Shape(pts.map((q) => new THREE.Vector2(...q))); for (const h of o.holes || []) sh.holes.push(new THREE.Path(h.map((q) => new THREE.Vector2(...q)))); const g = new THREE.ExtrudeGeometry(sh, { depth: dep, bevelEnabled: false, steps: 1, curveSegments: 12 }); g.translate(0, 0, -dep); const q = (c) => typeof c === 'string' ? mat(c) : c; const m = new THREE.Mesh(g, [q(cols[0]), q(cols[1] || cols[0])]); if (p) m.position.set(...p); m.castShadow = m.receiveShadow = true; if (parent) parent.add(m); return m; }
export const cyl = (a, b, h, p, m, parent, n = 24, r) => mesh(G(`c${a},${b},${h},${n}`, () => new THREE.CylinderGeometry(a, b, h, n)), m, p, parent, r);
export const sph = (r, p, m, parent, sc) => { const o = mesh(G('s' + r, () => new THREE.SphereGeometry(r, 28, 20)), m, p, parent); if (sc) o.scale.set(...sc); return o; };
export const caps = (r, l, p, m, parent, rot) => mesh(G(`k${r},${l}`, () => new THREE.CapsuleGeometry(r, l, 6, 18)), m, p, parent, rot);
export const tor = (R, r, p, m, parent, rot, arc = TAU) => mesh(G(`o${R},${r},${arc}`, () => new THREE.TorusGeometry(R, r, 12, 56, arc)), m, p, parent, rot);
export const lathe = (pts, n, m, p, parent) => mesh(new THREE.LatheGeometry(pts.map((q) => new THREE.Vector2(...q)), n), m, p, parent);
export const grp = (p, parent) => { const g = new THREE.Group(); if (p) g.position.set(...p); if (parent) parent.add(g); return g; };
export const plane = (w, h, p, m, parent, r) => { const o = mesh(G(`p${w},${h}`, () => new THREE.PlaneGeometry(w, h)), m, p, parent, r); o.castShadow = false; return o; };
// a soft arm: tube through a quadratic curve, rebuilt in place. set([x,y,z] from, via, to)
export function noodle(r, m, parent, n = 16, k = 12) { const pos = new Float32Array((n + 1) * (k + 1) * 3), nor = new Float32Array(pos.length), idx = []; for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const a = i * (k + 1) + j, b = a + k + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(idx); const o = mesh(g, m, null, parent); o.frustumCulled = false; const T = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), U = new THREE.Vector3();
  o.set = (a, v, b, r1 = r, r2 = r) => { for (let i = 0; i <= n; i++) { const u = i / n, w = 1 - u, x = w * w * a[0] + 2 * w * u * v[0] + u * u * b[0], y = w * w * a[1] + 2 * w * u * v[1] + u * u * b[1], z = w * w * a[2] + 2 * w * u * v[2] + u * u * b[2]; T.set(w * (v[0] - a[0]) + u * (b[0] - v[0]), w * (v[1] - a[1]) + u * (b[1] - v[1]), w * (v[2] - a[2]) + u * (b[2] - v[2])).normalize(); U.set(Math.abs(T.z) > .9 ? 1 : 0, 0, Math.abs(T.z) > .9 ? 0 : 1); A.crossVectors(T, U).normalize(); B.crossVectors(T, A); const R_ = lerp(r1, r2, u); for (let j = 0; j <= k; j++) { const q = j / k * TAU, c = Math.cos(q), s = Math.sin(q), I = (i * (k + 1) + j) * 3, nx = A.x * c + B.x * s, ny = A.y * c + B.y * s, nz = A.z * c + B.z * s; pos[I] = x + nx * R_; pos[I + 1] = y + ny * R_; pos[I + 2] = z + nz * R_; nor[I] = nx; nor[I + 1] = ny; nor[I + 2] = nz; } } g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; }; o.set([0, 0, 0], [0, 1, 0], [0, 2, 0]); return o; }
let font; export function loadFont() { const u8 = DELA; font = new Font(new TTFLoader().parse(u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength))); }
export function text3(str, size, color, parent, p, o = {}) {
  const g = G(`t${str}|${size}|${o.d || .25}`, () => { const q = new TextGeometry(str, { font, size, depth: size * (o.d || .25), curveSegments: 6, bevelEnabled: false }); q.computeBoundingBox(); const b = q.boundingBox; q.translate(-(b.min.x + b.max.x) / 2, -(b.min.y + b.max.y) / 2, -(b.min.z + b.max.z) / 2); return q; });
  const side = o.side || new THREE.Color(color).multiplyScalar(.42).getStyle(); const m = new THREE.Mesh(g, [mat(color, { flat: !o.lit, glow: o.glow, gloss: o.gloss }), mat(side, { flat: !o.lit, glow: o.glow ? o.glow * .5 : 0 })]);
  m.castShadow = !o.glow; m.frustumCulled = false; if (p) m.position.set(...p); if (parent) parent.add(m); const b = g.boundingBox; m.userData.w = b.max.x - b.min.x; m.userData.h = b.max.y - b.min.y; return m;
}
export function canvasTex(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { c, g: c.getContext('2d'), t, w, h }; }
// ---- every object returns to how it was built at the start of every frame, so a frame depends on t only
let SN = []; export function snap() { SN = []; scene.traverse((o) => { if (o !== scene) SN.push([o, o.position.clone(), o.quaternion.clone(), o.scale.clone(), o.visible, o.material]); }); }
export function restore() { for (const [o, p, q, s, v, m] of SN) { o.position.copy(p); o.quaternion.copy(q); o.scale.copy(s); o.visible = v; if (m) o.material = m; } for (const u of uniqs) { u.m.color.copy(u.c); u.m.opacity = u.op; } }
// ---- scene, lights
export const scene = new THREE.Scene(); export const camera = new THREE.PerspectiveCamera(35, W / H, .3, 1600);
export const sun = new THREE.DirectionalLight('#fff', 2.6), amb = new THREE.HemisphereLight('#ffffff', '#8a80b8', 1.5), fillL = new THREE.DirectionalLight('#ff3060', 0), fillR = new THREE.DirectionalLight('#3080ff', 0);
scene.add(sun, sun.target, amb, fillL, fillR); fillL.position.set(-30, 12, 14); fillR.position.set(30, 12, 14); sun.castShadow = true; sun.shadow.mapSize.set(3072, 3072); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04;
// ---- light pass material: beams, haze, sparks. On layer 1.
const tDepth = { value: null }, VP = { value: new THREE.Vector2(RW, RH) }; const LIN = `float lin(float d){float z=d*2.-1.;return 2.*.3*1600./(1600.3-z*(1599.7));}`;
export function fxMat(color, o = {}) { const m = new THREE.ShaderMaterial({ uniforms: { col: { value: new THREE.Color(color).multiplyScalar(o.glow || 1) }, op: { value: o.op ?? 1 }, soft: { value: o.soft ?? 1 }, fres: { value: o.fres || 0 }, len: { value: o.len || 0 }, map: { value: o.map || null }, hasMap: { value: o.map ? 1 : 0 }, tD: tDepth, VP, scr: { value: new THREE.Vector2() } }, transparent: true, depthTest: false, depthWrite: false, side: o.side ?? THREE.DoubleSide, blending: o.add === false ? THREE.NormalBlending : THREE.AdditiveBlending,
  vertexShader: `varying vec2 v; varying vec3 n,p_; varying vec3 ic; void main(){ v=uv; vec4 p=vec4(position,1.); ic=vec3(1.);
#ifdef USE_INSTANCING
 p=instanceMatrix*p;
#endif
#ifdef USE_INSTANCING_COLOR
 ic=instanceColor;
#endif
 vec4 q=modelViewMatrix*p; p_=-q.xyz; n=normalMatrix*normal; gl_Position=projectionMatrix*q; }`,
  fragmentShader: `varying vec2 v; varying vec3 n,p_,ic; uniform vec3 col; uniform float op,soft,fres,len,hasMap; uniform sampler2D map,tD; uniform vec2 VP,scr; ${LIN}
 void main(){ float zb=lin(texture2D(tD,gl_FragCoord.xy/VP).x), z=lin(gl_FragCoord.z); if(z>zb) discard; float a=op*clamp((zb-z)/soft,0.,1.); vec4 m=hasMap>.5?texture2D(map,v+scr):vec4(1.); if(fres>0.) a*=pow(abs(dot(normalize(n),normalize(p_))),fres); if(len>0.) a*=pow(clamp(v.y,0.,1.),len); gl_FragColor=vec4(col*ic*m.rgb,a*m.a); }` }); m.toneMapped = false; m.u = m.uniforms; return m; }
export function fxMesh(g, m, p, parent, r) { const o = mesh(g, m, p, parent, r); o.layers.set(1); o.castShadow = o.receiveShadow = false; return o; }
// ---- renderer and passes
let R, rt, rA, acc, bl, fq, fs, fc, glc, mInk, mPost, mFin, mBlur;
export const POST0 = { top: '#8fd8ff', bot: '#ffe9c4', rayCol: '#ffffff', rays: 0, rayN: 18, rayRot: 0, rayC: [.5, .45], half: .22, flash: 0, flashCol: '#ffffff', chroma: 0, zoom: 0, zoomC: [.5, .5], speed: 0, speedCol: '#ffffff', speedIn: .55, duo: 0, duoA: '#10205c', duoB: '#ffffff', duoT: .42, vig: .32, edge: 1, inkCol: C.ink, shx: 0, shy: 0, rot: 0, wave: 0, dim: 0, invert: 0, dots: .4, stars: 0, clouds: 0, moon: 0, moonP: [.78, .8], glow: 0, glowCol: '#ff8a5c', glowP: [.5, .12], aur: 0, seed: 0, t: 0, bloom: .5, bth: 1, sat: 1, con: 0, ao: .5, fog: 0, fogCol: '#20105a', fogN: 60, fogD: .006, dof: 0, dofZ: 30, dofR: .22, blue: 0, blueY: 1, pix: 0, manga: 0, accent: 1, pencil: 0, vhs: 0, crt: 0, grain: .035, warm: '#ffffff', cool: '#ffffff', tint: 0, snow: 0, colN: 0, wipe: 9, spZ: 0 };
const U = {}; for (const k in POST0) { const v = POST0[k]; U['u_' + k] = { value: typeof v === 'string' ? new THREE.Color(v) : Array.isArray(v) ? new THREE.Vector2(...v) : v }; }
const DECL = Object.entries(POST0).map(([k, v]) => `uniform ${typeof v === 'string' ? 'vec3' : Array.isArray(v) ? 'vec2' : 'float'} u_${k};`).join('\n');
const COMMON = `varying vec2 v; ${DECL}
const vec2 RES=vec2(${RW.toFixed(1)},${RH.toFixed(1)}); const float ASP=${(W / H).toFixed(5)}; ${LIN}
float h1(float n){return fract(sin(n*127.1+u_seed*3.7)*43758.5453);} float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n2(p);p=p*2.1+3.1;a*=.5;}return s;}
float halft(vec2 uv,float d,float sz){vec2 p=uv*RES/sz; float a=.6; p=mat2(cos(a),-sin(a),sin(a),cos(a))*p; vec2 c=fract(p)-.5; float r=sqrt(clamp(d,0.,1.))*.62; return 1.-smoothstep(r-.09,r+.09,length(c));}
const vec3 LUM=vec3(.3,.59,.11);`;
const VS = 'varying vec2 v; void main(){v=uv; gl_Position=vec4(position.xy,0.,1.);}';
const INK = `uniform sampler2D tC,tI,tD; ${COMMON}
vec3 sky(vec2 uv){ vec3 c=mix(u_bot,u_top,smoothstep(.05,.95,uv.y)); if(u_glow>0.){ vec2 g=(uv-u_glowP)*vec2(ASP*.55,1.); c+=u_glowCol*u_glow*exp(-dot(g,g)*7.); } vec2 q=(uv-u_rayC)*vec2(ASP,1.); float an=atan(q.y,q.x)+u_rayRot; float r=step(.5,fract(an/6.28318*u_rayN)); c=mix(c,u_rayCol,r*u_rays);
 if(u_moon>0.){ vec2 m=(uv-u_moonP)*vec2(ASP,1.); float l=length(m); c=mix(c,vec3(1.05,1.02,.9)-.12*step(.62,n2(m*38.+9.)),u_moon*(1.-smoothstep(.066,.069,l))); c+=u_moon*vec3(.5,.55,.9)*.35*exp(-l*9.); }
 if(u_aur>0.){ float a=fbm(vec2(uv.x*3.+u_t*.06,u_t*.05)); float y=uv.y-.55-.25*a; c+=u_aur*mix(vec3(.1,.9,.6),vec3(.6,.2,1.),a)*exp(-y*y*40.)*(.5+.5*n2(vec2(uv.x*40.,u_t*.4))); }
 if(u_clouds>0.){ float f=fbm(uv*vec2(4.6,8.)+vec2(u_t*.07,0.)); f+=.25*smoothstep(.75,.2,uv.y)-.1; float e=smoothstep(.54,.57,f); c=mix(c,mix(vec3(1.),c,.16),e*u_clouds); float e2=smoothstep(.62,.66,fbm(uv*vec2(4.6,8.)+vec2(u_t*.07,.2))); c=mix(c,mix(c,u_top,.35),e*e2*u_clouds*.8);}
 if(u_stars>0.){ vec2 g=uv*vec2(ASP,1.)*44.; vec2 i=floor(g); float s=h2(i+7.); vec2 o=fract(g)-.5-(vec2(h2(i),h2(i+3.))-.5)*.7; c+=u_stars*step(.88,s)*smoothstep(.1*s,.02,length(o))*(.6+.4*sin(u_t*3.+s*90.))*smoothstep(.2,.6,uv.y); }
 c=mix(c,c*.88,halft(uv,u_dots*smoothstep(.9,.0,uv.y)*.5,13.)); return c; }
void main(){ vec2 uv=v; float d0=texture2D(tD,uv).x; vec3 c=d0>=.99999?sky(uv):texture2D(tC,uv).rgb; vec4 i0=texture2D(tI,uv); float z0=lin(d0); bool bg=d0>=.99999;
 if(!bg&&u_ao>0.){ float o=0., r=clamp(150./z0,3.,30.)*${SS.toFixed(1)}; float a0=h2(floor(uv*RES*.5))*6.283; for(int k=0;k<8;k++){ float a=a0+float(k)*.7854, q=(.35+.65*fract(float(k)*.618)); vec2 w=uv+vec2(cos(a),sin(a))*r*q/RES; float df=(z0-lin(texture2D(tD,w).x)); o+=smoothstep(.05,.5,df)*(1.-smoothstep(1.2,3.5,df)); } c*=1.-u_ao*.75*smoothstep(.25,1.,o/8.*1.4); }
 if(!bg){ float l=dot(c,LUM); float dk=clamp((.34-l)*1.6,0.,.5)*u_half; c=mix(c,u_inkCol*.6+c*.3,halft(uv,dk,8.)*u_half); }
 float th=clamp(34./max(z0,1.),.72,1.95)*${SS.toFixed(1)}*.82; float e=0.;
 for(int k=0;k<8;k++){ float a=float(k)*.7854; vec2 w=uv+vec2(cos(a),sin(a))*th/RES; float dd=texture2D(tD,w).x; vec4 ii=texture2D(tI,w); float z=lin(dd);
  float ed=smoothstep(.03,.08,(z-z0)/z0); float en=step(.5,distance(ii.xyz,i0.xyz))*step(.001,ii.w)*step(.001,i0.w)*step(abs(z-z0)/z0,.04); float eid=step(.003,abs(ii.w-i0.w))*step(.001,ii.w)*step(.001,i0.w); if(bg){ed=0.;en=0.;eid=0.;} e=max(e,max(max(ed,en*.7),eid)); }
 e*=u_edge*(1.-smoothstep(260.,700.,z0)); float l0=dot(c,LUM); c=mix(c,u_inkCol,e);
 if(u_blue>0.&&uv.y>1.-u_blueY){ vec2 gp=uv*vec2(ASP,1.); vec2 g1=abs(fract(gp*18.)-.5), g2=abs(fract(gp*3.6)-.5); float gl=max(smoothstep(.47,.5,max(g1.x,g1.y))*.25,smoothstep(.492,.5,max(g2.x,g2.y))*.55); vec3 b=mix(vec3(.008,.035,.17),vec3(.03,.16,.5),smoothstep(.0,.9,l0)); float hot=smoothstep(1.,1.6,max(c.r,max(c.g,c.b))); b=bg?vec3(.01,.045,.2)+gl*vec3(.1,.3,.6):b+gl*vec3(.03,.1,.2); b=mix(b,vec3(.72,.93,1.1),e); b=mix(b,c,hot); float sc=exp(-abs(uv.y-1.+u_blueY)*90.); b+=sc*vec3(.4,1.2,1.6)*step(u_blueY,.999); c=mix(c,b,u_blue); }
 if(!bg&&u_fog>0.) c=mix(c,u_fogCol,u_fog*(1.-exp(-max(z0-u_fogN,0.)*u_fogD)));
 gl_FragColor=vec4(c,1.); }`;
const POST = `uniform sampler2D tA,tI,tD,tB1,tB2,tS,tL; uniform float wt; ${COMMON}
float bay(vec2 p){ p=mod(floor(p),4.); float x=p.x,y=p.y; float b=mod(x+y*2.,4.)*4.+mod(x*2.+y,4.); return b/16.; }
vec3 smp(vec2 uv){ return texture2D(tA,clamp(uv,.0008,.9992)).rgb; }
void main(){ vec2 uv=v-.5; float cr=cos(u_rot),sr=sin(u_rot); uv*=vec2(ASP,1.); uv=mat2(cr,-sr,sr,cr)*uv; uv/=vec2(ASP,1.); uv+=.5+vec2(u_shx,u_shy);
 if(u_crt>0.){ vec2 q=uv-.5; uv=.5+q*(1.+u_crt*.055*dot(q,q)*4.); }
 if(u_wave>0.) uv.x+=u_wave*sin(uv.y*26.+u_t*17.)*.012;
 float vb=0.; if(u_vhs>0.){ float ln=floor(uv.y*270.); float j=(h1(ln*.37+floor(u_t*24.))-.5); vb=smoothstep(.93,1.,sin(uv.y*3.1+u_t*1.7)); uv.x+=u_vhs*(j*.0022+vb*(h1(ln)-.5)*.05)+u_vhs*.004*smoothstep(.06,0.,uv.y)*sin(uv.y*90.+u_t*30.)*4.; }
 if(u_pencil>0.){ float b=floor(u_t*8.); uv+=u_pencil*.0016*(vec2(n2(uv*vec2(22.,14.)+b*7.3),n2(uv*vec2(19.,17.)+b*3.1+40.))-.5); }
 vec2 ub=uv; if(u_pix>0.){ vec2 N=vec2(1920.,1080.)/u_pix; ub=(floor(uv*N)+.5)/N; uv=ub; }
 uv=clamp(uv,.0008,.9992); vec3 c; vec2 dr=uv-u_zoomC;
 if(u_zoom>.002){ c=vec3(0.); for(int i=0;i<14;i++) c+=smp(u_zoomC+dr*(1.-u_zoom*float(i)/14.)); c/=14.; }
 else if(u_pix>0.){ vec2 q=.25*u_pix/vec2(1920.,1080.); c=.25*(smp(uv+q)+smp(uv-q)+smp(uv+q*vec2(1.,-1.))+smp(uv-q*vec2(1.,-1.))); } else c=smp(uv);
 float z=lin(texture2D(tD,uv).x);
 if(u_dof>0.){ float k=u_dof*smoothstep(u_dofR,u_dofR*3.2,abs(z-u_dofZ)/max(min(z,u_dofZ),1.)); c=mix(c,mix(texture2D(tS,uv).rgb,texture2D(tL,uv).rgb,smoothstep(.45,1.,k)),smoothstep(.0,.5,k)); }
 float ch=u_chroma+u_vhs*.5; if(ch>.02&&u_zoom<=.002){ vec2 o=(uv-.5)*ch*.03+vec2(ch*.0035,0.); c.r=mix(c.r,smp(uv+o).r,.95); c.b=mix(c.b,smp(uv-o).b,.95); }
 if(u_bloom>0.) c+=u_bloom*(texture2D(tB1,uv).rgb*.7+texture2D(tB2,uv).rgb*.9);
 if(u_sat!=1.){ float l=dot(c,LUM); c=max(mix(vec3(l),c,u_sat),0.); }
 if(u_tint>0.){ float l=clamp(dot(c,LUM),0.,1.); c*=mix(vec3(1.),mix(u_cool,u_warm,smoothstep(.08,.6,l)),u_tint); }
 if(u_con>0.){ c=mix(c,c*c*(3.-2.*min(c,1.)),u_con*step(c,vec3(1.))); }
 if(u_pix>0.){ vec3 g=pow(clamp(c,0.,1.),vec3(.4545)); g=floor(g*7.+.5+(bay(uv*vec2(1920.,1080.)/u_pix)-.5)*.8)/7.; c=pow(clamp(g,0.,1.),vec3(2.2)); }
 if(u_manga>0.){ float l=pow(clamp(dot(c,LUM),0.,1.),.4545); float mx=max(c.r,max(c.g,c.b)), mn=min(c.r,min(c.g,c.b)); float st=(mx-mn)/max(mx,.001); float pk=u_accent*smoothstep(.68,.82,st)*step(c.g,c.r*.5)*step(c.b,c.r*.72)*step(.12,c.r); float g=l>.74?1.:l>.3?1.-halft(uv,(1.-(l-.3)/.44)*.72+.06,7.5)*.97:.03; vec3 m=vec3(g); m=mix(m,vec3(1.,.07,.28)*(l>.36?1.:.45),pk); c=mix(c,m,u_manga*step(u_colN,z)*step(v.x+.22*v.y,u_wipe)); }
 if(u_duo>0.){ float l=pow(clamp(dot(c,LUM),0.,1.),.4545); c=mix(c,mix(u_duoA,u_duoB,smoothstep(u_duoT-.04,u_duoT+.04,l)),u_duo); }
 if(u_speed>0.){ vec2 q=(v-u_zoomC)*vec2(ASP,1.); float an=atan(q.y,q.x)/6.28318+.5, r=length(q); float n=0.; for(int k=0;k<3;k++){ float N=90.+50.*float(k); float id=floor(an*N); float s=h1(id+float(k)*77.); float w=abs(fract(an*N)-.5); float st=u_speedIn+.45*h1(id*1.7+9.); if(s>.45) n=max(n,smoothstep(.5*smoothstep(st,st+.7,r),0.,w)*step(st,r)); } c=mix(c,u_speedCol,clamp(n*2.,0.,1.)*u_speed*step(u_spZ,z)); }
 if(u_pencil>0.){ float l=pow(clamp(dot(c,LUM),0.,1.),.4545); vec2 p=v*vec2(1920.,1080.); float w=n2(p*.09)*3.; float s1=smoothstep(.55,.2,abs(fract((p.x+p.y+w)/9.)-.5)*2.), s2=smoothstep(.55,.2,abs(fract((p.x-p.y*1.1+w)/8.)-.5)*2.); float k=0.; if(l<.62) k+=.28*s1; if(l<.42) k+=.3*s2; if(l<.2) k+=.34; k*=.75+.5*n2(p*.6); vec4 i0=texture2D(tI,uv); float eg=0., wd=1.7+1.4*n2(p*.035); for(int q=0;q<8;q++){ float a=float(q)*.7854; vec2 w2=uv+vec2(cos(a),sin(a))*wd/vec2(1920.,1080.); vec4 ii=texture2D(tI,w2); float zz=lin(texture2D(tD,w2).x); eg=max(eg,max(step(.003,abs(ii.w-i0.w)),step(.07,abs(zz-z)/min(z,zz)))); } k=max(k,eg*(.7+.3*n2(p*.45))*step(z,900.)); vec3 pap=vec3(.965,.955,.92)-.03*n2(p*.4); vec3 tn=mix(vec3(1.),c/max(max(c.r,max(c.g,c.b)),.05),.16); vec3 o=pap*mix(vec3(1.),tn,.8); o=mix(o,vec3(.16,.15,.2),clamp(k,0.,.9)); c=mix(c,o,u_pencil*step(u_colN,z)*step(v.x+.22*v.y,u_wipe)); }
 if(u_vhs>0.){ c=mix(c,vec3(dot(c,LUM)),.18*u_vhs); c*=1.-u_vhs*.16*step(.5,fract(v.y*270.)); c+=u_vhs*(vb*.35*step(.72,h2(vec2(floor(v.x*160.),floor(v.y*270.)+u_seed)))); }
 if(u_crt>0.){ c*=1.-u_crt*.2*step(.5,fract(v.y*270.)); vec2 q=abs(v-.5)*2.; c*=1.-u_crt*smoothstep(.93,1.03,max(pow(q.x,1.),pow(q.y,1.)))*.9; }
 c=mix(c,u_flashCol,u_flash); c=mix(c,1.-clamp(c,0.,1.),u_invert); float vg=length((v-.5)*vec2(1.15,1.)); c*=1.-u_vig*smoothstep(.36,.86,vg); c*=1.-u_dim;
 c=mix(c,.8+.22*(1.-exp(-(c-.8)/.22)),step(.8,c)); gl_FragColor=vec4(c*wt,1.); }`;
const FIN = `uniform sampler2D tA; uniform float gr,sd; varying vec2 v; float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+sd*1.37)*43758.5453);} void main(){ vec3 c=clamp(texture2D(tA,v).rgb,0.,1.); c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); float g=h(floor(v*vec2(1280.,720.)))-.5; c+=g*gr*(1.-.6*dot(c,vec3(.333))); gl_FragColor=vec4(clamp(c,0.,1.),1.); }`;
const BLUR = 'varying vec2 v; uniform sampler2D t; uniform vec2 d; uniform float th,m; void main(){ if(m<.5){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.)*d; c+=max(texture2D(t,v+o).rgb-th,0.); } gl_FragColor=vec4(min(c*.25,vec3(5.)),1.); } else { vec3 c=vec3(0.); float s=0.; for(int i=-7;i<=7;i++){ float w=exp(-float(i*i)/18.); c+=w*texture2D(t,v+d*float(i)).rgb; s+=w; } gl_FragColor=vec4(c/s,1.); } }';
export function init() {
  glc = document.createElement('canvas'); R = new THREE.WebGLRenderer({ canvas: glc, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); R.setPixelRatio(1); R.setSize(RW, RH, false); R.autoClear = false; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.outputColorSpace = THREE.LinearSRGBColorSpace;
  const HF = THREE.HalfFloatType, LF = THREE.LinearFilter, NF = THREE.NearestFilter; rt = new THREE.WebGLRenderTarget(RW, RH, { count: 2, type: HF, minFilter: LF, magFilter: LF }); rt.textures[1].minFilter = rt.textures[1].magFilter = NF; rt.depthTexture = new THREE.DepthTexture(RW, RH, THREE.FloatType); tDepth.value = rt.depthTexture;
  const mk = (k, dpt = false) => new THREE.WebGLRenderTarget(Math.round(RW / k), Math.round(RH / k), { type: HF, minFilter: LF, magFilter: LF, depthBuffer: dpt }); rA = mk(1); acc = mk(1); bl = [mk(4), mk(4), mk(10), mk(10), mk(3), mk(3), mk(8), mk(8)];
  const sm = (fragmentShader, u, o = {}) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader, depthTest: false, depthWrite: false, ...o }); const T = (x) => ({ value: x });
  mInk = sm(INK, { ...U, tC: T(rt.textures[0]), tI: T(rt.textures[1]), tD: tDepth }); mPost = sm(POST, { ...U, tA: T(rA.texture), tI: T(rt.textures[1]), tD: tDepth, tB1: T(bl[0].texture), tB2: T(bl[2].texture), tS: T(bl[4].texture), tL: T(bl[6].texture), wt: T(1) }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true }); mFin = sm(FIN, { tA: T(acc.texture), gr: T(0), sd: T(0) }); mBlur = sm(BLUR, { t: T(null), d: T(new THREE.Vector2()), th: T(0), m: T(0) });
  fq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mInk); fq.frustumCulled = false; fs = new THREE.Scene(); fs.add(fq); fc = new THREE.Camera(); return glc;
}
export function setPost(o) { for (const k in POST0) { const v = o[k] ?? POST0[k], u = U['u_' + k]; if (typeof POST0[k] === 'string') u.value.set(v); else if (Array.isArray(POST0[k])) u.value.set(...v); else u.value = v; } }
const pass = (m, dst) => { fq.material = m; R.setRenderTarget(dst); R.render(fs, fc); };
const blur = (src, dst, dx, dy, m, th = 0) => { const q = mBlur.uniforms; q.t.value = src; q.d.value.set(dx, dy); q.m.value = m; q.th.value = th; pass(mBlur, dst); };
const _k = new THREE.Vector3(); let hasFx = true; export const setFx = (b) => { hasFx = b; };
export function drawSub(i, n) { // one instant, added into the frame with weight 1/n
  _k.copy(sun.position).sub(sun.target.position).normalize().transformDirection(camera.matrixWorldInverse); RIM.key.value.copy(_k);
  camera.layers.set(0); R.setRenderTarget(rt); R.setClearColor(0, 0); R.clear(); R.render(scene, camera); pass(mInk, rA);
  if (hasFx) { camera.layers.set(1); const s = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false; R.setRenderTarget(rA); R.render(scene, camera); R.shadowMap.autoUpdate = s; camera.layers.set(0); }
  const A = rA.texture; if (U.u_bloom.value > 0) { const [a, b, c, e] = bl; blur(A, a, 1 / RW, 1 / RH, 0, U.u_bth.value); blur(a.texture, b, 1.2 / a.width, 0, 1); blur(b.texture, a, 0, 1.2 / a.height, 1); blur(a.texture, e, 1.6 / c.width, 0, 1); blur(e.texture, c, 0, 1.6 / c.height, 1); }
  if (U.u_dof.value > 0) { const a = bl[4], b = bl[5], c = bl[6], e = bl[7]; blur(A, a, 1 / RW, 1 / RH, 0); blur(a.texture, b, .8 / a.width, 0, 1); blur(b.texture, a, 0, .8 / a.height, 1); blur(a.texture, e, 1.1 / c.width, 0, 1); blur(e.texture, c, 0, 1.1 / c.height, 1); }
  if (i === 0) { R.setRenderTarget(acc); R.clear(); } mPost.uniforms.wt.value = 1 / n; pass(mPost, acc);
}
export function finish() { mFin.uniforms.gr.value = U.u_grain.value; mFin.uniforms.sd.value = U.u_seed.value % 97; pass(mFin, null); return glc; }
const _v = new THREE.Vector3(); export const project = (v) => { _v.copy(v).project(camera); return [(_v.x * .5 + .5) * W, (-_v.y * .5 + .5) * H, _v.z]; };
