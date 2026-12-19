// The two stars, shared by every scene.
import { scene } from './engine.js'; import { FACES, K } from './lib.js';
export const tank = K.makeTank(scene), wind = K.makeWind(scene); FACES.tk.push(tank.f); FACES.wd.push(wind.f);
export const { ann, ref, sir, thief, mic } = K;
