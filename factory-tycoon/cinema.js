// Cutscene direction: every scene is shot by a randomly chosen "director" (a look, a caption voice, camera habits
// and transitions), may be crashed by a random gag (a UFO, a giant rubber duck, pigeons, a meteor…), and now and
// then the game cuts away to a random "Meanwhile…" scene somewhere else in town.
import * as THREE from './vendor/three.module.min.js';
import { launchAt } from './fireworks.js';
import { FP_BAYS } from './fp.js';
import { HOUSES } from './district.js';

const pick = a => a[Math.floor(Math.random() * a.length)];
const rnd = (a, b) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;

// ---------- directors ----------
// kick: lines that can replace the small text over a caption. trans: transitions between shots.
// cam: camera habits (hand-held wobble, dutch-angle roll, zoom punch, playback speed). gags: favourite gags.
export const STYLES = {
  blockbuster: { name: 'Blockbuster', sfx: 'braam', trans: ['flash', 'whip'], cam: { handheld: 0.03, roll: 0.1, punch: 0.6, speed: 1 },
    kick: ['IN A WORLD…', 'THIS DECEMBER', 'ONE FACTORY. ONE DESTINY.', 'FROM THE STUDIO THAT BROUGHT YOU “BENCHY 2”', 'RATED P FOR PRINTING', 'IN IMAX 3D(PRINTED)'],
    gags: ['meteor', 'ufo', 'fireworks', 'benchy', 'crack', 'meteor'] },
  anime: { name: 'Anime', sfx: 'impact', trans: ['impact', 'whip', 'speed'], cam: { roll: 0.22, punch: 1, speed: 1.05 },
    kick: ['EPISODE 37', 'NEXT TIME ON PRINT WORKS!', 'THE POWER OF FILAMENT!!', 'SENPAI NOTICED THE PRINTER', 'FINAL FORM ARC', 'OPENING THEME INTENSIFIES'],
    gags: ['pigeons', 'biscuit', 'confetti', 'disco', 'speedlines'] },
  noir: { name: 'Film noir', sfx: 'thunder', trans: ['fade', 'iris'], cam: { handheld: 0.008, roll: 0.16, speed: 0.95 },
    kick: ['CASE FILE No. 0451', 'The city never sleeps.', 'Rain. Always rain.', 'She walked in with a jammed nozzle…', 'Nobody prints in this town without my say-so.'],
    gags: ['lightning', 'pigeons', 'biscuit', 'lightning'] },
  vhs: { name: 'VHS tape', sfx: 'tape', trans: ['static', 'glitch'], cam: { handheld: 0.025 },
    kick: ['▶ PLAY   SP', 'HOME VIDEO · DO NOT TAPE OVER', 'TRACKING…', 'Xmas 1996 (Grandma’s)', 'Dad’s camcorder'],
    gags: ['ufo', 'duck', 'biscuit', 'thumb', 'pigeons'] },
  documentary: { name: 'Nature documentary', sfx: 'chime', trans: ['fade'], cam: { handheld: 0.02, speed: 0.9 },
    kick: ['PLANET PONTIAC', 'NATURE · EPISODE 12', 'A WILDLIFE DOCUMENTARY', 'NARRATED BY A VERY CALM MAN'],
    lines: ['Here we observe the printer in its natural habitat.', 'Remarkable. Truly remarkable.', 'The locals are wary of the camera crew.', 'Nature is beautiful. And it runs on PLA.', 'Shh. We mustn’t startle it.'],
    gags: ['pigeons', 'duck', 'biscuit', 'balloon'] },
  silent: { name: 'Silent film', sfx: 'piano', trans: ['iris'], cam: { speed: 1.2 },
    kick: ['~ ✦ ~', 'A MOTION PICTURE', 'IN THREE REELS', 'WITH LIVE PIANO'],
    gags: ['pigeons', 'biscuit', 'balloon', 'spider'] },
  found: { name: 'Found footage', sfx: 'tape', trans: ['glitch', 'static'], cam: { handheld: 0.09, roll: 0.05 },
    kick: ['REC ●  CAM 02', 'DAY 3', 'do NOT go in there', 'battery 4%', 'what was that noise'],
    gags: ['ufo', 'meteor', 'thumb', 'spider', 'pigeonlens'] },
  replay: { name: 'Sports replay', sfx: 'whoosh', trans: ['wipe'], cam: { punch: 0.4, speed: 0.7 },
    kick: ['INSTANT REPLAY', 'SLOW-MO REPLAY', 'PLAY OF THE DAY', 'LET’S SEE THAT AGAIN'],
    lines: ['WHAT A PLAY!', 'You love to see it.', 'Textbook. Absolutely textbook.', 'The crowd goes WILD!'],
    gags: ['fireworks', 'confetti', 'biscuit', 'balloon'] },
  telenovela: { name: 'Telenovela', sfx: 'dun', trans: ['zoom', 'flash'], cam: { punch: 1, roll: 0.08 },
    kick: ['PASIÓN DE FILAMENTO', 'Previously on…', '¡¿QUÉ?!', 'EL RETORNO DEL NOZZLE', 'Capítulo 214'],
    gags: ['disco', 'lightning', 'duck', 'notif'] },
  retro: { name: '8-bit', sfx: 'chime', trans: ['pixel'], cam: { speed: 1 }, pixel: 5,
    kick: ['PLAYER 1', 'LEVEL 2-1', 'INSERT COIN', 'HIGH SCORE', 'PRESS START'],
    gags: ['ufo', 'pigeons', 'fireworks', 'benchy'] },
};
const STYLE_IDS = Object.keys(STYLES);
let lastStyle = '';
export function pickStyle(pref) {
  if (pref && STYLES[pref]) return { id: pref, ...STYLES[pref] };
  if (pref === 'classic') return { id: 'classic', name: 'Classic', trans: ['fade'], cam: {}, kick: [], gags: [] };
  let id; do id = pick(STYLE_IDS); while (id === lastStyle);
  lastStyle = id;
  return { id, ...STYLES[id] };
}

// Restyle a caption [kicker, title, sub] in the director's voice. The title and sub keep their meaning.
export function restyle(cap, st, i) {
  if (!cap || st.id === 'classic') return cap;
  let [k, t, sub] = cap;
  if (st.kick?.length && (!k || Math.random() < 0.55)) k = pick(st.kick);
  if (st.id === 'found' && t) t = t.toLowerCase().replace(/[.!]?$/, Math.random() < 0.5 ? '?!' : '…');
  if (st.id === 'anime' && t && !/[!?]$/.test(t)) t += '!!';
  if (st.id === 'telenovela' && t && Math.random() < 0.5) t = '¡' + t.replace(/[.!]?$/, '!');
  if ((st.id === 'documentary' || st.id === 'replay') && !sub && st.lines) sub = pick(st.lines);
  if (st.id === 'retro' && t) t = t.toUpperCase();
  if (st.id === 'noir' && sub && i === 0 && Math.random() < 0.5) sub = sub + ' Just another night in Pontiac.';
  return [k, t, sub];
}

// ---------- camera spice ----------
// Adds the director's camera habits to a list of shots (and the odd dolly zoom or orbit flourish).
export function spice(shots, st) {
  const C = st.cam || {};
  return shots.map((sh, i) => {
    const s = { ...sh };
    if (C.handheld && s.handheld == null) s.handheld = C.handheld * rnd(0.7, 1.3);
    if (C.roll && s.roll == null && Math.random() < 0.6) { const r = C.roll * rnd(0.5, 1.2) * (Math.random() < 0.5 ? -1 : 1); s.roll = Math.random() < 0.5 ? [r, -r * 0.3] : r; }
    if (C.punch && s.punch == null && Math.random() < 0.55) { s.punch = C.punch * rnd(0.7, 1.2); s.punchAt = rnd(0.05, 0.4); }
    if (C.speed && C.speed !== 1 && s.speed == null) s.speed = C.speed;
    // Now and then: a dolly zoom (the "vertigo" shot) on a move toward the subject.
    if (s.fov == null && !s.orbit && Math.random() < 0.18 && s.to && s.to !== 'eye' && s.from !== 'prev' && i > 0) s.fov = Math.random() < 0.5 ? [45, 78] : [78, 50];
    return s;
  });
}

// ---------- gags ----------
// 3D gags are built from primitives near whatever the camera is looking at; 2D gags are page overlays (main.js).
export const GAGS_2D = ['crack', 'thumb', 'spider', 'pigeonlens', 'notif', 'lightning', 'speedlines', 'note', 'mic', 'clapper', 'cat'];
const GAGS_3D = ['ufo', 'duck', 'pigeons', 'meteor', 'benchy', 'disco', 'balloon', 'biscuit', 'fireworks', 'confetti', 'dance'];
export const GAG_LINES = {
  ufo: ['…was that a UFO?', 'They took the cow. WHY the cow.', 'Unidentified Flying Object (not 3D printed)'],
  duck: ['A wild giant rubber duck appears', 'Quack.', 'Nobody ordered a 40-foot duck.'],
  pigeons: ['The pigeons are on the move', 'Coo.', 'Pigeon union meeting, apparently'],
  meteor: ['METEOR!!', 'That was close.', 'Insurance does not cover space rocks'],
  benchy: ['The legendary Sky Benchy', 'A benchmark boat sails the skies', 'Print quality: immaculate'],
  disco: ['Spontaneous dance party!', 'Who brought the disco ball?', 'The street can’t stop dancing'],
  balloon: ['Up, up and away', 'A hot-air balloon drifts by', 'Someone is late for their balloon tour'],
  biscuit: ['BISCUIT, NO! (Biscuit, yes.)', 'A good boy enters the shot', 'Biscuit wanted to be in the movie'],
  fireworks: ['Fireworks, because why not', 'Budget: all of it', 'Pyrotechnics department went rogue'],
  confetti: ['🎉', 'Confetti cannon: armed', 'Celebrate everything'],
  dance: ['Everybody dance now', 'The street breaks into a dance', 'Choreographed. Obviously.'],
};
export function planGags(shots, st, { force = null, chance = 0.7 } = {}) {
  const ok = shots.map((s, i) => i).filter(i => (shots[i].dur || 0) >= 2.2 && !shots[i].gag);
  if (!ok.length) return shots;
  const want = force ? 1 : Math.random() < chance ? (Math.random() < 0.3 ? 2 : 1) : 0;
  const pool = (st.gags?.length ? st.gags.concat(pick(GAGS_3D), pick(GAGS_3D), pick(GAGS_2D)) : GAGS_3D.concat(GAGS_2D));
  for (let n = 0; n < want && ok.length; n++) {
    const i = ok.splice(n === 0 && force ? 0 : Math.floor(Math.random() * ok.length), 1)[0];
    shots[i] = { ...shots[i], gag: n === 0 && force ? force : pick(pool), gagAt: rnd(0.05, 0.35) };
  }
  return shots;
}
export const is3D = g => GAGS_3D.includes(g);

const live = [];
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: o.r ?? 0.5, metalness: o.m ?? 0, emissive: new THREE.Color(o.e || '#000000'), emissiveIntensity: o.ei ?? 1, transparent: o.t != null, opacity: o.t ?? 1, depthWrite: o.t == null, flatShading: !!o.flat });
const glow = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); return o; };
const ball = (r, m, x = 0, y = 0, z = 0, seg = 16) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(6, seg >> 1)), m); o.position.set(x, y, z); return o; };
// Game (x, y, z) to three.js space.
const V = (x, y, z) => new THREE.Vector3(x, y, -z);

// Where to stage a gag: the look target, the direction the camera faces, and its right-hand side (game coords).
function frame(f, sh) {
  const at = sh._lookTo || sh._look || [f.pose.x, 1.6, f.pose.z], from = sh._to || sh._from || [f.pose.x, 1.6, f.pose.z];
  const cx = from[0], cz = from[2];
  let dx = at[0] - cx, dz = at[2] - cz; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
  return { at, cam: [cx, from[1], cz], fwd: [dx, dz], right: [dz, -dx], dist: d };
}

const BUILD = {
  ufo(f, F) {
    const g = new THREE.Group();
    const hull = ball(1.7, mat('#a9b4c6', { m: 0.85, r: 0.25 }), 0, 0, 0, 28); hull.scale.y = 0.26; g.add(hull);
    g.add(ball(0.8, mat('#8ff0ff', { e: '#3fc8ff', ei: 0.9, t: 0.75 }), 0, 0.28, 0, 20));
    const lights = [];
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, l = ball(0.11, mat('#ffffff', { e: i % 2 ? '#ff4fd8' : '#4fffb0', ei: 3 }), Math.cos(a) * 1.55, -0.05, Math.sin(a) * 1.55, 8); g.add(l); lights.push(l); }
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 2.2, 10, 20, 1, true), glow('#9fffd0', 0.28)); beam.position.y = -5; beam.visible = false; g.add(beam);
    const cow = new THREE.Group(), white = mat('#f4f1ea', { r: 0.9 }), black = mat('#1d1d22', { r: 0.9 });
    cow.add(box(1.1, 0.55, 0.5, white), box(0.35, 0.36, 0.34, white, 0.66, 0.18, 0), box(0.3, 0.2, 0.52, black, -0.1, 0.1, 0), box(0.12, 0.1, 0.36, mat('#f0a0a8'), 0.86, 0.1, 0));
    for (const [x, z] of [[-0.4, -0.18], [-0.4, 0.18], [0.4, -0.18], [0.4, 0.18]]) cow.add(box(0.12, 0.45, 0.12, white, x, -0.45, z));
    f.scene.add(g, cow);
    const { at, right, fwd } = F, hover = [at[0] + fwd[0] * 3, at[2] + fwd[1] * 3];
    const start = V(hover[0] - right[0] * 30, 18, hover[1] - right[1] * 30), over = V(hover[0], 9, hover[1]), away = V(hover[0] + right[0] * 45, 30, hover[1] + right[1] * 45);
    cow.position.copy(V(hover[0], 0.7, hover[1]));
    return { objs: [g, cow], dur: 4.6, sfx: 'ufo', tick(t) {
      g.rotation.y = t * 3;
      lights.forEach((l, i) => { l.material.emissiveIntensity = (Math.sin(t * 12 + i) > 0 ? 4 : 0.5); });
      if (t < 1.3) g.position.lerpVectors(start, over, 1 - Math.pow(1 - t / 1.3, 3));
      else if (t < 3.5) {
        g.position.copy(over); g.position.y += Math.sin(t * 3) * 0.15;
        beam.visible = true; beam.material.opacity = 0.2 + Math.sin(t * 20) * 0.06;
        const q = Math.min(1, (t - 1.5) / 1.9);
        if (q > 0) { cow.position.y = 0.7 + q * 7.4; cow.rotation.z = q * 3; cow.rotation.y = q * 5; cow.scale.setScalar(1 - q * 0.7); }
      } else { beam.visible = false; cow.visible = false; const q = Math.min(1, (t - 3.5) / 0.9); g.position.lerpVectors(over, away, q * q); }
    } };
  },
  duck(f, F) {
    const g = new THREE.Group(), y = mat('#ffd21f', { r: 0.35 }), o = mat('#ff8a1a', { r: 0.4 });
    const body = ball(2, y, 0, 0, 0, 24); body.scale.set(1.25, 0.85, 1.6); g.add(body);
    const tail = ball(0.8, y, 0, 0.9, 2.6, 12); tail.scale.set(0.8, 1, 0.6); g.add(tail);
    g.add(ball(1.25, y, 0, 2.2, -1.6, 22));
    const beak = box(1, 0.3, 0.9, o, 0, 2.0, -2.8); g.add(beak);
    for (const x of [-0.5, 0.5]) { g.add(ball(0.2, mat('#111111', { r: 0.2 }), x, 2.55, -2.65, 10)); g.add(ball(0.07, mat('#ffffff', { e: '#ffffff', ei: 0.5 }), x + 0.06, 2.62, -2.82, 6)); }
    g.scale.setScalar(1.5); f.scene.add(g);
    const { at, right, fwd } = F, base = [at[0] + fwd[0] * 16, at[2] + fwd[1] * 16];
    return { objs: [g], dur: 7, sfx: 'quack', tick(t) {
      const rise = Math.min(1, t / 1.8);
      const s = t * 1.6 - 4;
      g.position.copy(V(base[0] + right[0] * s, -5 + rise * 13 + Math.sin(t * 2) * 0.6, base[1] + right[1] * s));
      g.rotation.y = Math.atan2(right[0], right[1]) + Math.PI / 2 + Math.sin(t * 1.4) * 0.25;
      g.rotation.z = Math.sin(t * 2.3) * 0.12;
      beak.scale.y = 1 + Math.max(0, Math.sin(t * 9)) * 0.8 * (t > 1.8 && t < 3 ? 1 : 0);
    } };
  },
  pigeons(f, F) {
    const birds = [], grey = mat('#7d8593', { r: 0.8 }), wingM = mat('#9aa2b0', { r: 0.8 }), objs = [];
    const { at, right, fwd } = F;
    for (let i = 0; i < 11; i++) {
      const b = new THREE.Group();
      const body = ball(0.22, grey, 0, 0, 0, 10); body.scale.set(0.8, 0.8, 1.5); b.add(body);
      b.add(ball(0.13, mat('#5d6b7f', { r: 0.6 }), 0, 0.12, -0.3, 8));
      const wings = [-1, 1].map(sx => { const p = new THREE.Group(); p.position.set(sx * 0.12, 0.05, 0); const w = box(0.5, 0.03, 0.26, wingM, sx * 0.25, 0, 0); p.add(w); b.add(p); return p; });
      f.scene.add(b); objs.push(b);
      birds.push({ b, wings, off: [rnd(-3, 3), rnd(-1.2, 1.8), rnd(-2, 2)], ph: rnd(0, 6), sp: rnd(0.9, 1.15) });
    }
    const mid = [at[0] - fwd[0] * 2, at[2] - fwd[1] * 2];
    return { objs, dur: 4.5, sfx: 'coo', tick(t) {
      for (const B of birds) {
        const s = (t * 5.5 * B.sp) - 12;
        B.b.position.copy(V(mid[0] + right[0] * (s + B.off[0]) + fwd[0] * B.off[2], 3.4 + B.off[1] + Math.sin(t * 2 + B.ph) * 0.3 + t * 0.3, mid[1] + right[1] * (s + B.off[0]) + fwd[1] * B.off[2]));
        B.b.rotation.y = Math.atan2(right[0], right[1]) + Math.PI;
        const flap = Math.sin(t * 22 + B.ph) * 0.9;
        B.wings[0].rotation.z = flap; B.wings[1].rotation.z = -flap;
      }
    } };
  },
  meteor(f, F) {
    const rock = ball(0.9, mat('#3a2a22', { e: '#ff6a1a', ei: 2.2, r: 0.9, flat: true }), 0, 0, 0, 8);
    const halo = ball(1.8, glow('#ff9a3a', 0.35), 0, 0, 0, 12); rock.add(halo);
    f.scene.add(rock);
    const { at, right, fwd } = F, hit = [at[0] + fwd[0] * 22, at[2] + fwd[1] * 22];
    const a = V(hit[0] - right[0] * 40 + fwd[0] * 20, 70, hit[1] - right[1] * 40 + fwd[1] * 20), b = V(hit[0], 0, hit[1]);
    let boom = false;
    return { objs: [rock], dur: 3.2, sfx: 'whoosh', tick(t) {
      const q = Math.min(1, t / 1.25);
      rock.position.lerpVectors(a, b, q * q); rock.rotation.x = t * 6;
      if (!boom) for (let k = 0; k < 6; k++) f.sparks.emit(rock.position.x, rock.position.y, -rock.position.z, Math.random() < 0.5 ? '#ffb347' : '#ff5a1a', rnd(-1, 1), rnd(-1, 1), rnd(-1, 1), 0.6);
      if (q >= 1 && !boom) {
        boom = true; rock.visible = false;
        f.sparks.burst(hit[0], 0.5, hit[1], ['#ffd27a', '#ff7a2a', '#ff3b1a', '#ffffff'], 160, 9, 9, 1.4);
        f.confetti.burst(hit[0], 0.3, hit[1], ['#5a4a3a', '#2a2420', '#7a6a5a'], 60, 6, 6, 1.6);
        f.cineShake = 1.2; f.game.onGagFx?.('boom');
      }
    } };
  },
  benchy(f, F) {
    const g = new THREE.Group(), o = mat('#ff7a1a', { r: 0.55 }), d = mat('#d95f10', { r: 0.6 });
    const hull = box(5, 1.5, 2.4, o); g.add(hull);
    const bow = box(1.6, 1.4, 1.6, o, -3, 0.05, 0); bow.rotation.y = Math.PI / 4; bow.scale.z = 1.05; g.add(bow);
    g.add(box(2, 1.6, 1.8, o, 0.6, 1.5, 0), box(2.3, 0.18, 2.1, d, 0.6, 2.4, 0));
    const chim = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.1, 14), d); chim.position.set(1.2, 3, 0); g.add(chim);
    for (const z of [-0.91, 0.91]) { const w = box(0.5, 0.5, 0.05, mat('#6fd0ff', { e: '#2aa6ff', ei: 0.6 }), 0.4, 1.6, z); g.add(w); }
    f.scene.add(g);
    const { at, right, fwd } = F, base = [at[0] + fwd[0] * 14, at[2] + fwd[1] * 14];
    return { objs: [g], dur: 7.5, sfx: 'horn', tick(t) {
      const s = t * 3 - 11;
      g.position.copy(V(base[0] + right[0] * s, 11 + Math.sin(t * 0.9) * 0.8, base[1] + right[1] * s));
      g.rotation.y = Math.atan2(right[0], right[1]) + Math.PI / 2;
      g.rotation.z = Math.sin(t * 1.3) * 0.08; g.rotation.x = Math.sin(t * 0.8) * 0.05;
      if (Math.random() < 0.3) { const c = chim.getWorldPosition(new THREE.Vector3()); f.confetti.emit(c.x, c.y + 0.6, -c.z, '#cfd6e0', rnd(-0.2, 0.2), 0.8, rnd(-0.2, 0.2), 1.2); }
    } };
  },
  disco(f, F) {
    const g = new THREE.Group();
    const ballM = mat('#d8dde6', { m: 1, r: 0.12, flat: true, e: '#334455', ei: 0.4 });
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 1), ballM); g.add(b);
    const cable = box(0.03, 8, 0.03, mat('#222222'), 0, 4.4, 0); g.add(cable);
    const beams = ['#ff3b9a', '#3bd5ff', '#ffe13b', '#7bff6b', '#b46bff', '#ff8a3b'].map((c, i) => {
      const p = new THREE.Group(); const cone = new THREE.Mesh(new THREE.ConeGeometry(0.9, 9, 14, 1, true), glow(c, 0.22)); cone.position.y = -4.5; p.add(cone); p.rotation.set(0.7, i / 6 * TAU, 0); g.add(p); return p; });
    f.scene.add(g);
    const { at } = F, top = V(at[0], 14, at[2]), low = V(at[0], 5.2, at[2]);
    for (const n of f.npcs || []) if (Math.hypot(n.x - at[0], n.z - at[2]) < 16 && n.talk <= 0) { n.wait = 7; n.idle = 'dance'; n.idleT = 0; n.idleSaid = false; n.chat = 0; }
    return { objs: [g], dur: 7, sfx: 'beat', tick(t) {
      g.position.lerpVectors(top, low, Math.min(1, t / 1.2));
      b.rotation.y = t * 2.5;
      beams.forEach((p, i) => { p.rotation.y = i / 6 * TAU + t * 1.6; p.rotation.x = 0.6 + Math.sin(t * 2 + i) * 0.25; });
      if (Math.random() < 0.5) f.sparks.emit(at[0] + rnd(-4, 4), rnd(0.5, 4), at[2] + rnd(-4, 4), pick(['#ff3b9a', '#3bd5ff', '#ffe13b']), 0, 0.2, 0, 0.5);
    } };
  },
  balloon(f, F) {
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 8;
    const c = cv.getContext('2d'), cols = ['#ff4f5e', '#ffd166', '#3fc4ad', '#2f7bd6'];
    for (let i = 0; i < 8; i++) { c.fillStyle = cols[i % 4]; c.fillRect(i * 16, 0, 16, 8); }
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const g = new THREE.Group(), env = new THREE.Mesh(new THREE.SphereGeometry(2.2, 24, 16), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }));
    env.scale.y = 1.2; env.position.y = 3.2; g.add(env);
    g.add(box(0.9, 0.7, 0.9, mat('#8a5a2b', { r: 0.9 }), 0, 0, 0));
    for (const [x, z] of [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]]) { const r = box(0.03, 1.6, 0.03, mat('#3a2a1a'), x, 1, z); g.add(r); }
    f.scene.add(g);
    const { at, right, fwd } = F, base = [at[0] + fwd[0] * 10 - right[0] * 4, at[2] + fwd[1] * 10 - right[1] * 4];
    return { objs: [g], dur: 8, sfx: 'sparkle', tick(t) {
      g.position.copy(V(base[0] + right[0] * t * 0.9, t * 2.2 - 1, base[1] + right[1] * t * 0.9));
      g.rotation.y = t * 0.3; g.rotation.z = Math.sin(t) * 0.05;
    }, done() { tex.dispose(); } };
  },
  biscuit(f, F) {
    const d = f.dog; if (!d) return null;
    const { at, right } = F, gx = at[0], gz = at[2];
    d.fetch = null; d.cineRun = { a: [gx - right[0] * 9, gz - right[1] * 9], b: [gx + right[0] * 9, gz + right[1] * 9], t: 0, dur: 1.8 };
    d.say = '🐾 ZOOOOM'; d.sayT = 2;
    return { objs: [], dur: 2, sfx: 'bark', tick() {} };
  },
  fireworks(f, F) {
    const { at, fwd } = F;
    let n = 0;
    return { objs: [], dur: 4, sfx: 'whoosh', tick(t) { while (n < Math.min(7, Math.floor(t * 2.2) + 1)) { n++; launchAt(f, at[0] + fwd[0] * 14 + rnd(-8, 8), at[2] + fwd[1] * 14 + rnd(-6, 6), rnd(10, 18)); } } };
  },
  confetti(f, F) {
    const { at } = F;
    f.confetti.burst(at[0], Math.max(1, at[1]), at[2], ['#ff4f5e', '#ffd166', '#3fc4ad', '#2f7bd6', '#b46bff'], 140, 4, 6, 2.4);
    f.sparks.burst(at[0], Math.max(1, at[1]), at[2], ['#fff4c2', '#ffd166'], 50, 3, 4, 0.8);
    return { objs: [], dur: 1, sfx: 'sparkle', tick() {} };
  },
  dance(f, F) {
    const { at } = F;
    for (const n of f.npcs || []) if (Math.hypot(n.x - at[0], n.z - at[2]) < 22 && n.talk <= 0) { n.wait = 6; n.idle = 'dance'; n.idleT = 0; n.idleSaid = false; n.chat = 0; }
    return { objs: [], dur: 1, sfx: 'beat', tick() {} };
  },
};

export function startGag(f, name, sh) {
  const make = BUILD[name]; if (!make) return null;
  const G = make(f, frame(f, sh)); if (!G) return null;
  G.t = 0; G.name = name; live.push(G);
  return G;
}
export function updateGags(f, dt) {
  for (let i = live.length - 1; i >= 0; i--) {
    const G = live[i]; G.t += dt;
    G.tick(G.t, dt);
    if (G.t > G.dur) { dispose(f, G); live.splice(i, 1); }
  }
}
export function clearGags(f) { while (live.length) dispose(f, live.pop()); if (f.dog) f.dog.cineRun = null; }
function dispose(f, G) {
  for (const o of G.objs) {
    f.scene.remove(o);
    o.traverse(m => { if (m.geometry) m.geometry.dispose(); if (m.material) m.material.dispose(); });
  }
  G.done?.();
}
export const gagsLive = () => live.length;

// ---------- "Meanwhile…" ----------
// Short cut-aways to something happening elsewhere in town, built from where everyone is right now.
const DRAMA = [
  ['I know what you did with the 0.2 mm nozzle.', '…You weren’t supposed to find out.'],
  ['Your print… it has stringing.', 'How DARE you.'],
  ['I’m leaving you. For a resin printer.', 'NOOOOO!'],
  ['The benchy… it was mine all along.', '*gasp*'],
  ['We need to talk about the filament budget.', 'Not in front of the printers!'],
  ['You never calibrated your bed for me.', 'I… I was going to!'],
  ['That keychain was a gift from my mother.', 'Then why was it printed in PLA+?!'],
];
const DOCO = ['The young printer stirs.', 'A rare sight: a perfect first layer.', 'Observe: the nozzle, ever patient.', 'Here the extruder rests… before the hunt.'];
export function meanwhile(f, s) {
  const cand = [];
  const npcs = (f.npcs || []).filter(n => n.mode !== 'away');
  const pairs = [];
  for (let i = 0; i < npcs.length; i++) for (let j = i + 1; j < npcs.length; j++) if (Math.hypot(npcs[i].x - npcs[j].x, npcs[i].z - npcs[j].z) < 6 && !npcs[i].kid && !npcs[j].kid) pairs.push([npcs[i], npcs[j]]);
  cand.push('drama', 'biscuit', 'pigeons', 'sky', 'dance', 'printer', 'printer');
  if (!s.district.bossWon) cand.push('chief'); else cand.push('chiefwon');
  if ((s.franchises || 0) >= 1) cand.push('kraken');
  if (s.district.visited.includes('town')) cand.push('oakwood', 'oakwood');
  if (s.district.visited.includes('sky')) cand.push('drones', 'rocket');
  const kind = pick(cand);
  const MW = ['Meanwhile…', 'Meanwhile, elsewhere…', 'Meanwhile, across town…', 'At that very moment…', 'Little did they know…'];
  switch (kind) {
    case 'drama': {
      const [a, b] = pairs.length ? pick(pairs) : [npcs[0], npcs[1]];
      const L = pick(DRAMA);
      a.talk = 0; b.talk = 0; a.wait = b.wait = 0;
      a.chat = b.chat = 6.5; a.mate = b.id; b.mate = a.id; a.chatCd = b.chatCd = 40;
      f.say(a, L[0], 3); b.pending = { text: L[1], at: 6.5 - 2.6 };
      const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, yaw = Math.atan2(b.x - a.x, b.z - a.z);
      const side = [Math.cos(yaw), -Math.sin(yaw)];
      return { style: Math.random() < 0.6 ? 'telenovela' : null, shots: [
        { orbit: { c: [mx, 1.5, mz], r: 3.6, h: 0.3, a0: yaw + 1.3, a1: yaw + 1.9 }, dur: 2.8, cap: [pick(MW), `${a.name} has something to say`, 'And it’s not about the weather.'] },
        { from: [a.x + side[0] * 1.6 - Math.sin(yaw) * 0.5, 1.6, a.z + side[1] * 1.6 - Math.cos(yaw) * 0.5], to: [a.x + side[0] * 1.2, 1.65, a.z + side[1] * 1.2], look: [b.x, 1.62, b.z], dur: 2.4, punch: 1.2, punchAt: 0.1, sfx: 'dun', cap: ['', `${b.name}…`, null] },
        { from: [b.x + side[0] * 1.4, 1.62, b.z + side[1] * 1.4], to: [b.x + side[0] * 1.0, 1.66, b.z + side[1] * 1.0], look: [b.x, 1.65, b.z], dur: 2.4, punch: 1.4, punchAt: 0.3, roll: [0, 0.18], cap: ['', '¡¿QUÉ?!', null] },
      ] };
    }
    case 'drones': {
      const P = [-1.5, 3.2, 45.2];
      return { style: Math.random() < 0.5 ? 'anime' : null, shots: [
        { orbit: { c: P, r: 5, h: 0.6, a0: 0.4, a1: 2.0 }, dur: 3.6, cap: [pick(MW), 'The Skyport drone league is practising', 'Three drones. One trophy. Zero chill.'] },
        { from: [P[0] + 2, 4.4, P[2] - 3], to: [P[0] - 1, 3.6, P[2] - 2], look: P, dur: 2.6, punch: 1, punchAt: 0.4, cap: ['', 'The yellow one is cheating', 'Allegedly.'] },
      ] };
    }
    case 'rocket': {
      if (!f.rocket || f.rocket.mode !== 'idle') break;
      const R = [-20.5, 0, 52.5];
      return { style: Math.random() < 0.5 ? 'documentary' : null, shots: [
        { from: [-12, 1.2, 46], to: [-13, 2.2, 47], look: [R[0], 3, R[2]], lookTo: [R[0], 11, R[2]], dur: 3.4, cap: [pick(MW), 'Launch pad 1', 'The rocket is having a quiet moment.'] },
        { orbit: { c: [R[0], 9, R[2]], r: 6, h: 3, a0: 2.4, a1: 3.4, look: [R[0], 10, R[2]] }, dur: 3.0, cap: ['', 'It dreams of orbit', 'Fly Launch Day at launch control to make that happen.'] },
      ] };
    }
    case 'biscuit': {
      const d = f.dog; if (!d) break;
      d.zoom = 4.5; d.zc = [d.x, d.z]; d.za = 0; d.fetch = null; d.say = '🐾 ZOOMIES!!'; d.sayT = 3;
      return { shots: [
        { orbit: { c: [d.x, 0.4, d.z], r: 3.2, h: 0.4, a0: 0, a1: 1.6 }, dur: 3.4, cap: [pick(MW), 'Biscuit has the zoomies', 'Scientists remain baffled.'] },
        { from: [d.x + 4, 6, d.z + 4], to: [d.x + 2, 3, d.z + 2], look: [d.x, 0.3, d.z], dur: 2.4, ease: 'inout', cap: ['', 'He is going SO fast', 'Top speed: 1 good boy per second.'] },
      ] };
    }
    case 'pigeons': {
      const n = pick(npcs), c = [n.x, 1.6, n.z];
      return { gag: 'pigeons', shots: [
        { from: [c[0] - 6, 1.2, c[2] - 6], to: [c[0] - 4, 1.4, c[2] - 3], look: [c[0], 4, c[2]], dur: 4, cap: [pick(MW), 'The pigeons are holding a meeting', 'Agenda item 1: crumbs. Agenda item 2: also crumbs.'] },
        { orbit: { c: [c[0], 1.7, c[2]], r: 2.6, h: 0, a0: n.yaw + 0.6, a1: n.yaw - 0.2 }, dur: 2.6, punch: 0.8, punchAt: 0.2, cap: ['', `${n.name} was not invited`, 'Typical.'] },
      ] };
    }
    case 'sky': {
      const P = f.pose, g = pick(['ufo', 'ufo', 'duck', 'benchy', 'meteor', 'balloon']);
      const x = P.x + Math.sin(P.yaw) * 4, z = P.z + Math.cos(P.yaw) * 4;
      return { gag: g, shots: [
        { from: [x, 1.4, z], to: [x, 1.2, z], look: [x + Math.sin(P.yaw) * 10, 9, z + Math.cos(P.yaw) * 10], lookTo: [x + Math.sin(P.yaw) * 14, 7, z + Math.cos(P.yaw) * 14], dur: 5.5, ease: 'linear',
          cap: [pick(MW), 'Something is up there', { ufo: 'Probably nothing. Definitely nothing.', duck: 'It is, unmistakably, a duck.', benchy: 'The legend was true.', meteor: 'Everybody stay calm.', balloon: 'A lovely day for it.' }[g]] },
        ...(() => { const n = npcs.slice().sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0]; if (!n) return []; n.wait = 4; n.idle = 'sky'; n.idleT = 0; n.talk = 0; n.chat = 0; f.say(n, pick(['…what.', 'Is anyone else seeing this?', 'I need a nap.', 'Called it.']), 2.5);
          return [{ from: [n.x + Math.sin(n.yaw) * 1.6, 1.4, n.z + Math.cos(n.yaw) * 1.6], to: [n.x + Math.sin(n.yaw) * 1.2, 1.5, n.z + Math.cos(n.yaw) * 1.2], look: [n.x, 1.75, n.z], dur: 2.4, punch: 1, punchAt: 0.15, cap: ['', `${n.name} has questions`, null] }]; })(),
      ] };
    }
    case 'dance': {
      const n = pick(npcs);
      return { gag: 'disco', style: Math.random() < 0.5 ? 'anime' : null, shots: [
        { orbit: { c: [n.x, 1.2, n.z], r: 6.5, h: 1.2, a0: 0, a1: 1.2 }, dur: 4.4, cap: [pick(MW), 'Spontaneous dance party', 'No one knows who started it. No one wants it to stop.'] },
        { orbit: { c: [n.x, 1.0, n.z], r: 2.2, h: -0.5, a0: 2, a1: 3.4, look: [n.x, 1.6, n.z] }, dur: 2.8, roll: [-0.2, 0.2], cap: ['', `${n.name} has the moves`, pick(['Nobody taught them this.', 'Certified groovy.', 'Their knees will regret it tomorrow.'])] },
      ] };
    }
    case 'printer': {
      const busy = s.machines.map((m, i) => i).filter(i => s.machines[i].job), i = busy.length ? pick(busy) : Math.floor(Math.random() * s.machines.length), [bx, bz, by = 0] = FP_BAYS[i] || [0, -18];
      return { style: Math.random() < 0.6 ? 'documentary' : null, shots: [
        { orbit: { c: [bx, 1.1 + by, bz], r: 2.4, h: 0.5, a0: Math.PI - 0.9, a1: Math.PI + 0.9 }, dur: 4.4, cap: [pick(['Meanwhile, on the factory floor…', ...MW]), `Bay ${String(i + 1).padStart(2, '0')} ${s.machines[i]?.job ? 'is printing its heart out' : 'is waiting patiently'}`, pick(DOCO)] },
        { from: [bx, 1.3 + by, bz + 1.4], to: [bx, 1.05 + by, bz + 0.8], look: [bx, 1.0 + by, bz], dur: 2.2, fov: [60, 28], cap: ['', 'Layer by layer.', 'Dream by dream.'] },
      ] };
    }
    case 'chief': return { shots: [
      { from: [0, 1.2, 24], to: [0, 1.6, 26], look: [0, 7.4, 32], dur: 3.4, shake: 0.03, sfx: 'roar', fov: [55, 75], start: () => f.setBossMode('chief'), tick: () => { f.rage = Math.max(f.rage, 0.9); }, end: () => f.setBossMode(null),
        cap: ['Meanwhile, in the Signal Vault…', 'Chief Pontiac.EXE is plotting', pick(['“ONE DAY… I WILL PRINT… MY OWN SEQUEL.”', '“MY RELAYS… WILL BE… VERY TIDY.”', '“MUAHAHA. *cough* MUAHAHA.”'])] },
      { from: [1.5, 7.2, 28.6], to: [0.6, 7.4, 29.6], look: [0, 7.4, 32], dur: 2.4, shake: 0.05, punch: 1.2, punchAt: 0.1, roll: [0.12, -0.12], sfx: 'impact', start: () => f.setBossMode('chief'), tick: () => { f.rage = Math.max(f.rage, 1.4); }, end: () => f.setBossMode(null),
        cap: ['', pick(['“…WHO TURNED ON THE CAMERA.”', '“THIS IS A PRIVATE VAULT.”', '“DELETE THIS FOOTAGE.”']), null] },
    ] };
    case 'chiefwon': return { shots: [
      { from: [-3, 4, 25], to: [3, 5, 26], look: [0, 6.8, 32], dur: 4, cap: ['Meanwhile, in the Signal Vault…', 'Chief Pontiac.EXE is practising his comeback', pick(['“Beep boop. I mean… I’m fine.”', '“Next time. NEXT TIME.”', '“Is it too late to apologise?”'])] },
    ] };
    case 'kraken': return { shots: [
      { from: [35, 2.4, 8], to: [37.5, 3.2, 10.5], look: [41.6, 2, 14.8], lookTo: [41.6, 4.5, 14.8], dur: 4, sfx: 'roar', start: () => f.setBossMode('kraken'), tick: () => { f.rage = Math.max(f.rage, 0.6); }, end: () => f.setBossMode(null),
        cap: ['Meanwhile, at Harbour Row…', 'The Kraken waves hello', 'It has eight arms. It waves with all of them.'] },
      { orbit: { c: [41.6, 2, 14.8], r: 9, h: 3, a0: -2.4, a1: -1.4 }, dur: 3, start: () => f.setBossMode('kraken'), tick: () => { f.rage = Math.max(f.rage, 1); }, end: () => f.setBossMode(null), cap: ['', 'Wave back. It gets lonely.', null] },
    ] };
    case 'oakwood': {
      const h = pick(HOUSES), [x, z] = h.door;
      return { shots: [
        { orbit: { c: [x, 1.4, z], r: 7.5, h: 1.4, a0: Math.atan2(h.ax - x, h.az - z) - 0.55, a1: 0 }, dur: 4.2, cap: ['Meanwhile, in Oakwood…', `${h.addr} is waiting for a parcel`, pick(['They have refreshed the tracking page 41 times.', 'They have been staring at the door for an hour.', 'They told everyone it’s coming today.'])] },
        { from: [h.ax, 1.6, h.az], to: [x + (h.ax - x) * 0.55, 1.6, z + (h.az - z) * 0.55], look: [x, 1.4, z], dur: 2.4, fov: [70, 40], cap: ['', pick(['*refreshes tracking page*', '“Is that the van? …No.”', '“Any minute now…”']), null] },
      ].map(sh => { if (sh.orbit) sh.orbit.a1 = sh.orbit.a0 + 1.1; return sh; }) };
    }
  }
  return meanwhile(f, s);
}
