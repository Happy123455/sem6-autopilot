import { init, loadFont, snap } from './engine.js';
const cv = document.getElementById('c'); cv.width = 1920; cv.height = 1080; const g = cv.getContext('2d');
MV.W = 1920; MV.H = 1080; MV.duration = 227.2;
window.sceneReady = (async () => { for (const [n, u, d] of [['Dela', 'fonts/DelaFull.ttf', {}], ['Rubik', 'fonts/RubikFull.ttf', { weight: '300 900' }]]) { const f = new FontFace(n, `url(${u})`, d); await f.load(); document.fonts.add(f); } g.font = '10px Dela'; g.fillText('x', 0, 0); g.font = '800 10px Rubik'; g.fillText('x', 0, 0); loadFont(); init(); const m = await import('./show.js'); window.frame = m.frame; window.CUTS = m.CUTS; m.boot(); m.frame(0, g); return true; })();
window.renderAt = async (t, o) => { frame(t, g); return cv.toDataURL((o && o.format) || 'image/jpeg', .95); };
