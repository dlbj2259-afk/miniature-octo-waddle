// First-person 3D view of the Foundry and the Pike Street districts (three.js).
// World coordinates: x east, z north, metres. three.js uses (x, y, -z).
import * as THREE from './vendor/three.module.min.js';
import { EffectComposer } from './vendor/postprocessing/EffectComposer.js';
import { RenderPass } from './vendor/postprocessing/RenderPass.js';
import { UnrealBloomPass } from './vendor/postprocessing/UnrealBloomPass.js';
import { OutputPass } from './vendor/postprocessing/OutputPass.js';
import { ShaderPass } from './vendor/postprocessing/ShaderPass.js';
import { DISTRICTS, RELICS, districtAt, CHANNELS, WORLD, HOUSES, SHOPS, houseById, SEAM, SHIFT, sz, PROMENADE } from './district.js';
import { buildTown, buildDepot, buildDetails, buildTraffic, updateTown, sedan } from './town.js';
import { buildEggs, updateEggs } from './eggs.js';
import { buildChief, buildSerpent, buildKraken, updateBosses, bossAttack, bossHurt, ARENAS } from './bosses3d.js';
import { buildBoulevard, updateBoulevard } from './south.js';
import { buildDome, updateDome, DOME_SPOTS, inStore, cannonKick } from './dome3d.js';
import { buildSkyport, updateSkyport, SKY_SPOTS, launchRocket as fireRocket, rocketPos } from './skyport3d.js';
import { buildHoliday, updateHoliday, holidayOn } from './holiday.js';
import { startFireworks, updateFireworks, newYearOn } from './fireworks.js';
import { throwSnowball, updateSnowballs, buildSnowman, updateSnowmen } from './snowball.js';
import { plantTrees, WIND, clump, personGeos, lamp, bench, bushGeo, binGeo, hydrantGeo, put, tower, truckModel, stallGeo, displayGeo, toolChestGeo, tyreGeo, liftGeo, palletGeo, forkliftGeo, fountainGeo, containerGeo, mooringBollardGeo, boatGeo, dogGeos, gloveGeo, carModel, counterGeo, knitGeos, DETAIL } from './models.js';
import { buildSpots, initLife, stepLife, poseLife, lifeCtx, FOLK, LINES as LIFE_LINES } from './life.js';
import { WX, WEATHER_UNIFORMS, WEATHER_COLOR, WEATHER_ROUGH, buildWeather, updateWeather, weatherSky, setWeather } from './weather.js';
import { PRINTERS, UPGRADES, MAX_LVL, capacity, costOf, progress, product, money, FILAMENTS, filamentsInUse } from './model.js';

export const FP_BAYS = [
  [-5, -21.5], [-8.8, -21.5], [-5, -17], [-8.8, -17], [-5, -12.5], [-8.8, -12.5],
  [5.5, -19], [9, -19], [5.5, -14.8], [9, -14.8], [5.5, -10.8], [9, -10.8],
  // Upstairs in the Loft (the third number is the floor height).
  [-8.8, -22.5, 5.5], [-5, -22.5, 5.5], [5.5, -22.5, 5.5], [9, -22.5, 5.5], [-8.8, -14, 5.5], [-5, -14, 5.5],
];
// The Foundry Loft: a second floor over the whole Foundry, reached by a straight stair up the middle aisle.
export const LOFT = {
  y: 5.5, x0: -11.7, x1: 11.7, z0: -27.7, z1: -8.75,
  hole: { x0: -0.95, x1: 0.95, z0: -18.6, z1: -10.6 },
  stair: { x0: -0.7, x1: 0.7, bot: -10.8, top: -18.6 },
  foot: [0, -9.9], head: [0, -19.4],
};
export const bayLv = i => (FP_BAYS[i]?.[2] ? 1 : 0);
// The Foundry's back door (old-layout x range; walk points in the new layout).
export const BACK_DOOR = { x0: -1.4, x1: 1.4, in: [0, -26.6], out: [0, -29.7] };
const GATES = {
  foundry: { in: [0, -9.6], out: [0, 1.5] },
  market: { in: [-17, 4.6], out: [-17, 1.5] },
  garage: { in: [17, 4.6], out: [17, 1.5] },
  vault: { in: [0, 23.6], out: [0, 20.5] },
  harbor: { in: [37, 4.8], out: [37, 1.5] },
  town: { in: [27.5, 25.2], out: [27.5, 1.5] },
  blvd: { in: [-22.6, -28.95], out: [-22.6, 1.5] },
};
// Inside Oakwood, walk along Elm Street (x 27.5) and Maple Avenue (z 41.5) so paths never cut through houses.
function townLeg(a, b) {
  const anchor = ([x, z]) => (Math.abs(x - 27.5) <= Math.abs(z - 41.5) ? ['e', [27.5, z]] : ['m', [x, 41.5]]);
  const [ka, pa] = anchor(a), [kb, pb] = anchor(b);
  const pts = [pa];
  if (ka !== kb) pts.push([27.5, 41.5]);
  pts.push(pb, b);
  return pts;
}
const inLot = (x, z) => x > 12.4 && z < -8.6;              // east parking lot / depot
const onElm = (x, z) => z > 3.2 && z < 24 && x > 24 && x < 31;
const EYE = 1.62, R = 0.3, TAU = Math.PI * 2;
const DAY_LEN = 480;                               // real seconds per in-game day
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const escH = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const C = hex => new THREE.Color(hex);
const rng = seed => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

// Quality tiers: pixel ratio cap, shadow map size, bloom, extra point lights.
// Walking styles: cadence, stride, arm swing, hip sway, bounce and forward lean.
const GAITS = [
  { name: 'stroll', cad: 1, stride: 1, swing: 1, sway: 1, bounce: 1, lean: 0.4 },
  { name: 'bouncy', cad: 1.15, stride: 0.9, swing: 1.3, sway: 0.7, bounce: 2.6, lean: 0 },
  { name: 'swagger', cad: 0.85, stride: 1.1, swing: 1.4, sway: 2.4, bounce: 1.2, lean: -0.3 },
  { name: 'brisk', cad: 1.25, stride: 1.05, swing: 0.8, sway: 0.5, bounce: 0.7, lean: 1.8 },
  { name: 'shuffle', cad: 1.3, stride: 0.55, swing: 0.45, sway: 0.8, bounce: 0.4, lean: 1 },
];
export const TIERS = {
  high: { pr: 2, shadow: 2048, bloom: true, lights: true },
  medium: { pr: 1.5, shadow: 1024, bloom: false, lights: true },
  low: { pr: 1, shadow: 0, bloom: false, lights: false },
};

const IDLES = ['look', 'phone', 'stretch', 'look', 'watch', 'scratch', 'dance', 'jacks', 'yawn', 'sneeze', 'phone'];
const SMOKE_DAY = C('#dfe3ea'), SMOKE_NIGHT = C('#3a3f50');
const SKY = {
  day: { top: C('#2d6cc0'), hor: C('#b4d3ec'), bot: C('#7b8794') },
  night: { top: C('#050817'), hor: C('#1a2145'), bot: C('#0a0d18') },
  dusk: { top: C('#3d3a7c'), hor: C('#ff8f5e') },
};

function signTexture(text, { bg = '#1d2a36', fg = '#f5e7cf', w = 1024, h = 192, sub = '', stripe = '' } = {}) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const c = cv.getContext('2d');
  c.fillStyle = bg; c.fillRect(0, 0, w, h);
  if (stripe) { c.fillStyle = stripe; c.fillRect(0, 0, 18, h); }
  c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `900 ${sub ? h * 0.46 : h * 0.56}px Inter, system-ui, sans-serif`;
  c.fillText(text, w / 2, sub ? h * 0.4 : h / 2, w - 60);
  if (sub) { c.font = `700 ${h * 0.17}px ui-monospace, monospace`; c.globalAlpha = 0.7; c.fillText(sub, w / 2, h * 0.8, w - 60); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

function canvasTex(size, draw, { srgb = true, repeat = true } = {}) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  draw(cv.getContext('2d'), size);
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
function speckle(c, S, r, n, cols, a = 0.25, sz = 2) {
  for (let i = 0; i < n; i++) { c.globalAlpha = a * r(); c.fillStyle = cols[i % cols.length]; c.fillRect(r() * S, r() * S, 1 + r() * sz, 1 + r() * sz); }
  c.globalAlpha = 1;
}

// CPU particle pool drawn as one THREE.Points.
class Particles {
  constructor(n, { size = 0.08, additive = false, map = null, gravity = 0, drag = 0 } = {}) {
    Object.assign(this, { n, g: gravity, drag, fade: additive, next: 0, any: false });
    this.pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) this.pos[i * 3 + 1] = -999;
    this.col = new Float32Array(n * 3); this.base = new Float32Array(n * 3); this.vel = new Float32Array(n * 3);
    this.life = new Float32Array(n); this.max = new Float32Array(n).fill(1);
    const geo = new THREE.BufferGeometry();
    this.pa = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.ca = new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', this.pa); geo.setAttribute('color', this.ca);
    this.points = new THREE.Points(geo, new THREE.PointsMaterial({
      size, map, vertexColors: true, transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, alphaTest: map && !additive ? 0.3 : 0,
    }));
    this.points.frustumCulled = false;
    this.c = new THREE.Color();
  }
  emit(x, y, z, color, vx, vy, vz, life) {
    const i = this.next, j = i * 3; this.next = (i + 1) % this.n;
    this.pos[j] = x; this.pos[j + 1] = y; this.pos[j + 2] = -z;
    this.vel[j] = vx; this.vel[j + 1] = vy; this.vel[j + 2] = -vz;
    this.c.set(color);
    this.base[j] = this.col[j] = this.c.r; this.base[j + 1] = this.col[j + 1] = this.c.g; this.base[j + 2] = this.col[j + 2] = this.c.b;
    this.life[i] = this.max[i] = life;
    this.any = true;
  }
  burst(x, y, z, colors, n, speed, up, life) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, v = speed * (0.4 + Math.random() * 0.6);
      this.emit(x, y, z, colors[i % colors.length], Math.cos(a) * v, up * (0.6 + Math.random() * 0.6), Math.sin(a) * v, life * (0.7 + Math.random() * 0.5));
    }
  }
  update(dt) {
    if (!this.any) return;
    let any = false;
    const P = this.pos, V = this.vel;
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) continue;
      const l = (this.life[i] -= dt), j = i * 3;
      if (l <= 0) { P[j + 1] = -999; continue; }
      any = true;
      V[j + 1] -= this.g * dt;
      if (this.drag) { const k = Math.max(0, 1 - this.drag * dt); V[j] *= k; V[j + 1] *= k; V[j + 2] *= k; }
      P[j] += V[j] * dt; P[j + 1] += V[j + 1] * dt; P[j + 2] += V[j + 2] * dt;
      if (P[j + 1] < 0.03) { P[j + 1] = 0.03; V[j] *= 0.4; V[j + 1] *= -0.25; V[j + 2] *= 0.4; }
      if (this.fade) { const f = l / this.max[i]; this.col[j] = this.base[j] * f; this.col[j + 1] = this.base[j + 1] * f; this.col[j + 2] = this.base[j + 2] * f; }
    }
    this.pa.needsUpdate = true; this.ca.needsUpdate = true;
    this.any = any;
  }
}

// Merge static meshes that share a material into one draw call.
function mergeMeshes(meshes, colorize = false) {
  let vc = 0, ic = 0;
  for (const m of meshes) { const g = m.geometry; vc += g.attributes.position.count; ic += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(vc * 3), nor = new Float32Array(vc * 3), uv = new Float32Array(vc * 2), idx = new Uint32Array(ic);
  const hasVC = meshes.some(m => m.geometry.attributes.color);
  const col = colorize || hasVC ? new Float32Array(vc * 3) : null;
  const v = new THREE.Vector3(), nm = new THREE.Matrix3();
  let vo = 0, io = 0;
  for (const m of meshes) {
    m.updateMatrixWorld(true);
    const g = m.geometry, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
    nm.getNormalMatrix(m.matrixWorld);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); pos[(vo + i) * 3] = v.x; pos[(vo + i) * 3 + 1] = v.y; pos[(vo + i) * 3 + 2] = v.z;
      v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); nor[(vo + i) * 3] = v.x; nor[(vo + i) * 3 + 1] = v.y; nor[(vo + i) * 3 + 2] = v.z;
      if (u) { uv[(vo + i) * 2] = u.getX(i); uv[(vo + i) * 2 + 1] = u.getY(i); }
      if (col) {
        const c = colorize ? m.material.color : null, A = g.attributes.color;
        const r = (A ? A.getX(i) : 1) * (c ? c.r : 1), gg = (A ? A.getY(i) : 1) * (c ? c.g : 1), b = (A ? A.getZ(i) : 1) * (c ? c.b : 1);
        col[(vo + i) * 3] = r; col[(vo + i) * 3 + 1] = gg; col[(vo + i) * 3 + 2] = b;
      }
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx[io + i] = g.index.getX(i) + vo;
    else for (let i = 0; i < p.count; i++) idx[io + i] = vo + i;
    vo += p.count; io += g.index ? g.index.count : p.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (col) out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  out.computeBoundingSphere();
  return out;
}

const SHIRTS = ['#e04f5f', '#3fc4ad', '#f0a830', '#5b7cfa', '#b07cf0', '#ff8f6b', '#47a06a', '#e8e4dc'];
const PANTS = ['#2b3a55', '#3b3b44', '#5a4a3a', '#24304a', '#4a5560'];
const SKINS = ['#f1c7a5', '#d9a17a', '#a8704e', '#7a4a32', '#e8b48e'];
const HAIRS = ['#2b211c', '#5a3a22', '#c9a26b', '#1b1b1f', '#8a8f96'];
export const NPCS = [
  { name: 'Dana', role: 'jogger', lane: [[-25, 0.5], [25, 0.5]], speed: 1.9 },
  { name: 'Marcus', role: 'courier', lane: [[24, 2.5], [-24, 2.5]] },
  { name: 'Priya', role: 'artist', lane: [[-1.9, 3.8], [-1.9, 20.6]] },
  { name: 'Theo', role: 'mechanic', lane: [[1.9, 20.6], [1.9, 3.8]] },
  { name: 'Rosa', role: 'vendor', lane: [[-17, 6], [-17, 12.8], [-14.15, 12.8], [-14.15, 6]], loop: true },
  { name: 'Jamal', role: 'racer', lane: [[17, 6], [17, 12.6], [12.6, 12.6], [12.6, 6]], loop: true },
  { name: 'Coach Lee', role: 'coach', lane: [[-24, 1.4], [-12.5, 1.4]] },
  { name: 'Vic', role: 'guard', lane: [[-6, 24.6], [6, 24.6]] },
  { name: 'Nell', role: 'fisher', lane: [[33.5, 6.2], [39.5, 6.2]], hat: '#f2c94c' },
  { name: 'Ollie', role: 'kid', lane: [[28, 1.2], [44, 1.2]], kid: true },
  { name: 'Mayor June', role: 'mayor', lane: [[14.8, 25.9], [20.2, 25.9], [20.2, 31.4], [14.8, 31.4]], loop: true, hat: '#2b333a', speed: 0.9 },
  { name: 'Postie Ray', role: 'postie', lane: [[25.25, 24.6], [25.25, 39.3], [25.25, 44.0], [25.25, 57.0]], hat: '#24456e' },
  { name: 'Mrs. Kowalski', role: 'gardener', lane: [[12.9, 43.75], [24.2, 43.75]], hat: '#e8d9a8', speed: 0.8 },
  { name: 'Benny', role: 'kid', lane: [[30.6, 43.75], [45.6, 43.75]], kid: true },
];
const GREETS = { day: ['Hey there!', 'Morning, boss!', 'Oh hi!', '👋 Hiya!', 'Busy day?'], night: ['Evening!', 'Working late?', '👋 Night, boss!', 'Still printing?'] };
const SMALLTALK = [['Did you see the Foundry sign?', 'Hard to miss!'], ['Coffee later?', 'Always.'], ['Big game this weekend!', 'Go Pontiac! 🏈'], ['My printer jammed again.', 'Wiggle the nozzle!'],
  ['Nice jacket!', 'Silk-printed buttons 😎'], ['Heard the vault hum last night.', 'Creepy…'], ['How’s business?', 'Booming, thanks to the Foundry!'], ['Lovely day.', 'Perfect printing weather.']];
const CHEERS = ['🎉', 'Woo!', 'Nice one!', '👏', 'Yes!', '🙌', 'Go Foundry!'];

// Surface detail for every lit material: soft world-space wear so flat colours aren't flat, a little roughness
// variation so highlights break up, and contact shadow where walls and props meet the ground.
const NOISE_GLSL = `
varying vec3 vWP; varying vec3 vWN;
float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vnoise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`;
function enhanceShader(sh) {
  // Called with the material as `this`. Things held in the hand opt out of snow and wet streets.
  const wx = !this?.userData?.noWeather;
  if (wx) { sh.uniforms.uSnow = WX.snow; sh.uniforms.uWet = WX.wet; }
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
    .replace('#include <project_vertex>', '#include <project_vertex>\n\n#ifdef USE_INSTANCING\nvWP = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);\n#else\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);\n#endif\n');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE_GLSL + (wx ? WEATHER_UNIFORMS : ''))
    .replace('#include <color_fragment>', `#include <color_fragment>
      float gN = vnoise(vWP * 1.3) * 0.6 + vnoise(vWP * 5.1) * 0.4;
      float side = 1.0 - abs(normalize(vWN).y);
      float cAO = mix(1.0, 0.6 + 0.4 * smoothstep(0.0, 0.7, vWP.y), side);
      diffuseColor.rgb *= (0.9 + 0.18 * gN) * cAO;` + (wx ? WEATHER_COLOR : ''))
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor * (0.78 + 0.44 * gN), 0.04, 1.0);' + (wx ? WEATHER_ROUGH : ''));
}
// Rounded (bevelled) box geometry at real size: edges catch the light instead of looking like flat cardboard.
const RGEO = new Map();
export function roundedBox(w, h, d, r, seg = 1) {
  const key = [w, h, d, r, seg].map(v => +v.toFixed(3)).join('|');
  if (RGEO.has(key)) return RGEO.get(key);
  r = Math.max(0.001, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));
  const N = seg * 2 + 1, g = new THREE.BoxGeometry(w, h, d, N, N, N), P = g.attributes.position, Nm = g.attributes.normal;
  const half = [w / 2, h / 2, d / 2], c = [0, 0, 0];
  for (let i = 0; i < P.count; i++) {
    let nx = 0, ny = 0, nz = 0;
    for (let a = 0; a < 3; a++) {
      const hf = half[a], v = a === 0 ? P.getX(i) : a === 1 ? P.getY(i) : P.getZ(i);
      const k = Math.round((v + hf) / (2 * hf) * N);
      c[a] = k <= seg ? -hf + r * (k / seg) : hf - r * ((N - k) / seg);
    }
    const ix = Math.max(-half[0] + r, Math.min(half[0] - r, c[0])), iy = Math.max(-half[1] + r, Math.min(half[1] - r, c[1])), iz = Math.max(-half[2] + r, Math.min(half[2] - r, c[2]));
    nx = c[0] - ix; ny = c[1] - iy; nz = c[2] - iz;
    const L = Math.hypot(nx, ny, nz) || 1;
    P.setXYZ(i, ix + nx / L * r, iy + ny / L * r, iz + nz / L * r);
    Nm.setXYZ(i, nx / L, ny / L, nz / L);
  }
  RGEO.set(key, g);
  return g;
}

// Final colour grade (high tier): gentle S-curve contrast, richer colour, cool shadows / warm highlights and a
// soft vignette, so the image reads like a graded game shot instead of flat, washed-out vertex colours.
const GRADE = {
  uniforms: { tDiffuse: { value: null }, uAmt: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uAmt; varying vec2 vUv;
    void main() {
      vec4 t = texture2D(tDiffuse, vUv); vec3 c = t.rgb;
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      vec3 g = mix(vec3(l), c, 1.14);                                     // saturation
      g = mix(g, g * g * (3.0 - 2.0 * g), 0.32);                         // S-curve contrast
      g += mix(vec3(-0.012, 0.0, 0.022), vec3(0.03, 0.012, -0.024), smoothstep(0.15, 0.85, l));   // split tone
      vec2 d = vUv - 0.5; float v = smoothstep(0.95, 0.32, length(d * vec2(1.05, 1.0)));
      g *= mix(0.74, 1.0, v);                                            // vignette
      gl_FragColor = vec4(mix(c, clamp(g, 0.0, 1.0), uAmt), t.a);
    }`,
};

export class FirstPerson {
  constructor(root, game) {
    this.root = root; this.game = game;   // game: { state, onUse, onHint, onEnter, blocked, guide, quality }
    this.canvas = root.querySelector('canvas');
    this.tagsEl = root.querySelector('.fp-tags');
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.localClippingEnabled = true;
    this.aniso = Math.min(8, r.capabilities.getMaxAnisotropy());
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(70, 1, 0.05, 400);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);
    this.mats = new Map();
    this.geo = new THREE.BoxGeometry(1, 1, 1);
    this.cyl = new THREE.CylinderGeometry(1, 1, 1, 20);
    this.solids = []; this.pickables = []; this.nightMats = []; this.points = [];
    this.keys = new Set(); this.axis = { x: 0, z: 0 };
    this.path = []; this.t = 0; this.focus = null; this.flashCh = -1; this.flashUntil = 0; this.zone = '';
    this.clock0 = performance.now(); this.night = 0; this.hours = 9;
    this.movers = []; this.smoke = []; this.smokeT = 0;
    const q0 = game.quality?.() || 'auto';
    this.roundOK = q0 !== 'low' && !(q0 === 'auto' && game.state.autoTier === 'low');
    DETAIL.lo = !this.roundOK;
    this.stdMats = new Set(); this.enhanceShader = enhanceShader; this.treeList = [];
    this.makeTextures();
    this.buildEnv();
    this.buildSky();
    // The static city is written in the original (compact) layout; shiftSouth then opens up the promenade.
    const n0 = this.scene.children.length;
    this.oldLayout(true);
    this.buildStatic();
    this.oldLayout(false);
    this.shiftSouth(n0);
    this.buildPromenade();
    this.bake();
    this.dyn = new THREE.Group(); this.scene.add(this.dyn);
    this.sig = '';
    this.buildFx();
    this.buildHand();
    this.buildBeacon();
    this.buildPeople();
    buildTraffic(this);
    buildEggs(this);
    buildWeather(this);
    buildHoliday(this); this.holidayOn = holidayOn();
    this.finishLook();
    this.coarse = !!window.matchMedia?.('(pointer: coarse)').matches;
    this.frameMs = 16; this.slowFor = 0;
    this.autoTier = TIERS[game.state.autoTier] ? game.state.autoTier : null;
    this.applyQuality();
    new ResizeObserver(() => this.resize()).observe(root);
    this.bind();
  }
  get s() { return this.game.state; }
  get pose() { return this.s.district.pose; }
  get active() { return this.s.district.view === 'first' && !this.game.blocked() && !this.cine; }

  // ---------- quality ----------
  get tierName() {
    const q = this.game.quality?.() || 'auto';
    if (TIERS[q]) return q;
    return this.autoTier || (this.coarse ? 'medium' : 'high');
  }
  applyQuality() {
    const name = this.tierName, T = TIERS[name];
    if (this.tier === name) return;
    this.tier = name;
    this.renderer.setPixelRatio(Math.min(T.pr, devicePixelRatio || 1));
    this.sun.castShadow = T.shadow > 0;
    if (T.shadow && this.sun.shadow.mapSize.x !== T.shadow) {
      this.sun.shadow.mapSize.set(T.shadow, T.shadow);
      if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
    }
    for (const l of this.points) l.visible = T.lights;
    if (T.bloom && !this.composer) {
      const rt = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: this.renderer.capabilities.isWebGL2 ? 4 : 0 });
      const c = new EffectComposer(this.renderer, rt);
      c.addPass(new RenderPass(this.scene, this.camera));
      this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.55, 0.88);
      c.addPass(this.bloom);
      c.addPass(new OutputPass());
      c.addPass(this.grade = new ShaderPass(GRADE));
      this.composer = c;
    }
    this.useBloom = T.bloom;
    this.resize();
  }
  perf(ms) {
    this.frameMs += (Math.min(ms, 200) - this.frameMs) * 0.05;
    if ((this.game.quality?.() || 'auto') !== 'auto' || this.tier === 'low' || document.hidden) { this.slowFor = 0; return; }
    if (this.frameMs > 42) this.slowFor += ms / 1000; else this.slowFor = Math.max(0, this.slowFor - ms / 2000);
    if (this.slowFor > 4) { this.autoTier = this.tier === 'high' ? 'medium' : 'low'; this.slowFor = 0; this.frameMs = 20; this.applyQuality(); this.game.onTier?.(this.autoTier); }
  }

  // ---------- materials + primitives ----------
  mat(color, emissive = null, o = {}) {
    const k = color + '|' + (emissive || '') + '|' + (o.rough ?? '') + (o.metal ?? '') + (o.glow ?? '');
    if (!this.mats.has(k)) {
      const m = new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.82, metalness: o.metal ?? 0.04 });
      if (emissive) { m.emissive = new THREE.Color(emissive); m.emissiveIntensity = o.glow ?? 1.5; }
      if ((o.metal ?? 0) > 0.3 || (o.rough ?? 1) < 0.35) m.userData.envBoost = 1.6;
      this.mats.set(k, m); this.enhance(m);
    }
    return this.mats.get(k);
  }
  enhance(m) {
    if (!m?.isMeshStandardMaterial || this.stdMats.has(m)) return;
    this.stdMats.add(m);
    m.envMapIntensity = (this.envK ?? 0.6) * (m.userData.envBoost || 1);
    if (m.onBeforeCompile === THREE.Material.prototype.onBeforeCompile) { m.onBeforeCompile = enhanceShader; m.customProgramCacheKey = () => (m.userData.noWeather ? 'enh0' : 'enh'); }
  }
  finishLook() {
    const visit = o => { if (o.material) for (const m of [].concat(o.material)) this.enhance(m); };
    this.camera.traverse(o => { if (o.material) for (const m of [].concat(o.material)) m.userData.noWeather = true; });
    this.scene.traverse(visit); this.camera.traverse(visit);
  }
  // A soft studio-and-sky environment so metal, glass, car paint and polished floors have something to reflect.
  buildEnv() {
    const pm = new THREE.PMREMGenerator(this.renderer), sc = new THREE.Scene();
    sc.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide,
      vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec3 vP; void main() { float h = normalize(vP).y; vec3 c = mix(vec3(0.22, 0.2, 0.18), vec3(0.62, 0.74, 0.95), smoothstep(-0.2, 0.3, h)); c = mix(c, vec3(1.25, 1.18, 1.05), smoothstep(0.6, 1.0, h)); gl_FragColor = vec4(c, 1.0); }' })));
    const panel = (x, y, z, w, h, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k * 0.97, k * 0.92), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); sc.add(m); };
    panel(0, 38, 0, 26, 26, 3.2); panel(36, 12, 12, 10, 22, 2.4); panel(-30, 9, -26, 18, 8, 1.6); panel(-20, 14, 30, 8, 14, 1.2);
    this.scene.environment = pm.fromScene(sc, 0.03).texture;
    pm.dispose();
    this.envK = 0.6;
  }
  texMat(tex, color = '#ffffff', o = {}) {
    const k = tex.uuid + color + (o.rough ?? '') + (o.metal ?? '');
    if (!this.mats.has(k)) { const m = new THREE.MeshStandardMaterial({ map: tex, color, roughness: o.rough ?? 0.9, metalness: o.metal ?? 0.02 }); this.mats.set(k, m); this.enhance(m); }
    return this.mats.get(k);
  }
  nightMat(color, emissive, lo, hi, o = {}) {
    const m = new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: lo, roughness: o.rough ?? 0.6, metalness: 0 });
    if (o.emap) m.emissiveMap = o.emap;
    if (o.map) m.map = o.map;
    this.nightMats.push({ m, lo, hi }); this.enhance(m);
    return m;
  }
  uvBox(w, h, d, tile) {
    const g = new THREE.BoxGeometry(1, 1, 1), uv = g.attributes.uv;
    const S = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * S[f][0] / tile, uv.getY(i) * S[f][1] / tile); }
    return g;
  }
  // Box with world-min-corner (x,z), size w×d, base y, height h.
  box(x, z, w, d, y, h, color, { solid = false, parent = this.scene, glow = null, station = null, mat = null, tex = null, tile = 1, keep = false, shadow = true, sharp = false, r = null, lv = 0 } = {}) {
    const lo = Math.min(w, h, d), round = !tex && !sharp && this.roundOK && lo > 0.02 && (r != null || Math.max(w, h, d) <= 4.6);
    const geo = tex ? this.uvBox(w, h, d, tile) : round ? roundedBox(w, h, d, r ?? Math.min(lo * 0.22, 0.07), r ? 2 : 1) : this.geo;
    const m = new THREE.Mesh(geo, mat || (tex ? this.texMat(tex, color) : this.mat(color, glow)));
    if (!round) m.scale.set(w, h, d);
    m.position.set(x + w / 2, y + h / 2, -(z + d / 2));
    m.castShadow = shadow && h > 0.05; m.receiveShadow = true;
    parent.add(m);
    if (solid) this.solids.push({ x0: x, z0: z, x1: x + w, z1: z + d, dyn: parent !== this.scene, lv });
    if (station) { m.userData.station = station; this.pickables.push(m); }
    else if (parent === this.scene && !keep) m.userData.bake = true;
    return m;
  }
  cylinder(x, z, r, y, h, mat, { parent = this.scene, axis = 'y', bake = true } = {}) {
    const m = new THREE.Mesh(this.cyl, mat);
    m.scale.set(r, h, r);
    if (axis === 'x') { m.rotation.z = Math.PI / 2; m.scale.set(r, h, r); }
    if (axis === 'z') m.rotation.x = Math.PI / 2;
    m.position.set(x, y + (axis === 'y' ? h / 2 : 0), -z);
    m.castShadow = true; m.receiveShadow = true;
    parent.add(m);
    if (bake && parent === this.scene) m.userData.bake = true;
    return m;
  }
  // A flat sign; 'south' faces -z world (toward a viewer standing south of it).
  sign(x, z, w, h, y, tex, facing = 'south', parent = this.scene) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    m.position.set(x, y, -z);
    if (facing === 'north') m.rotation.y = Math.PI;
    if (facing === 'east') m.rotation.y = Math.PI / 2;
    if (facing === 'west') m.rotation.y = -Math.PI / 2;
    parent.add(m);
    return m;
  }
  wallBox(x0, z0, x1, z1, h, color, o = {}) { this.box(Math.min(x0, x1), Math.min(z0, z1), Math.abs(x1 - x0) || 0.3, Math.abs(z1 - z0) || 0.3, 0, h, color, { solid: true, ...o }); }
  // Rectangle enclosure with a gate on one side.
  enclosure(a, gateSide, gx0, gx1, h, color, tex = null, tile = 1, back = null) {
    const { x, z, w, d } = a, t = 0.3, o = { solid: true, tex, tile };
    const side = (s, from, to) => {
      if (s === 'south') this.box(from, z, to - from, t, 0, h, color, o);
      if (s === 'north') this.box(from, z + d - t, to - from, t, 0, h, color, o);
    };
    for (const s of ['south', 'north']) {
      if (s === gateSide) { side(s, x, gx0); side(s, gx1, x + w); this.box(gx0, s === 'south' ? z : z + d - t, gx1 - gx0, t, h - 0.9, 0.9, color, { tex, tile }); }
      else if (s === 'south' && back) { const [b0, b1, bh] = back; side(s, x, b0); side(s, b1, x + w); this.box(b0, z, b1 - b0, t, bh, h - bh, color, { tex, tile }); }
      else side(s, x, x + w);
    }
    this.box(x, z, t, d, 0, h, color, o);
    this.box(x + w - t, z, t, d, 0, h, color, o);
    this.wallDress(a, gateSide, gx0, gx1, h, color, back);
    // Cap trim along the top of the walls
    this.box(x - 0.05, z - 0.05, w + 0.1, 0.4, h, 0.14, '#3a3f4a');
    this.box(x - 0.05, z + d - 0.35, w + 0.1, 0.4, h, 0.14, '#3a3f4a');
    this.box(x - 0.05, z, 0.4, d, h, 0.14, '#3a3f4a');
    this.box(x + w - 0.35, z, 0.4, d, h, 0.14, '#3a3f4a');
  }

  // Architecture for a district's walls, so they read as buildings rather than flat boards: a dark stone plinth,
  // pilasters every few metres, a string course two-thirds up, and lamps on the pilasters that come on at dusk.
  // All of it is decoration (not solid) and gets baked into the static chunks with the walls.
  wallDress(a, gateSide, gx0, gx1, h, color, back) {
    const { x, z, w, d } = a, t = 0.3;
    const pil = '#' + new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.28).getHexString();
    const lampM = this.wallLampMat ||= this.nightMat('#d8d2c4', '#ffd89a', 0.05, 2.4);
    const gaps = [];
    if (gateSide) gaps.push([gateSide, gx0, gx1]);
    if (back) gaps.push(['south', back[0], back[1]]);
    const open = (side, u) => gaps.some(([s2, a0, a1]) => s2 === side && u > a0 - 0.45 && u < a1 + 0.45);
    // Each side: [side, along-axis start, end, fixed coordinate, runs along x?]
    for (const [side, u0, u1, fixed, alongX] of [['south', x, x + w, z, true], ['north', x, x + w, z + d - t, true], ['west', z, z + d, x, false], ['east', z, z + d, x + w - t, false]]) {
      const seg = (b0, b1) => {
        if (b1 - b0 < 0.2) return;
        const bx = (lo, hi, y, hh, col, inflate, o = {}) => alongX ? this.box(lo, fixed - inflate, hi - lo, t + inflate * 2, y, hh, col, o) : this.box(fixed - inflate, lo, t + inflate * 2, hi - lo, y, hh, col, o);
        bx(b0, b1, 0, 0.5, '#363b45', 0.07, { sharp: true });
        bx(b0, b1, h * 0.64, 0.12, '#3d424d', 0.05, { sharp: true });
      };
      // Plinth and string course, broken at gates
      const cuts = gaps.filter(g => g[0] === side).map(g => [g[1], g[2]]).sort((p, q) => p[0] - q[0]);
      let from = u0;
      for (const [c0, c1] of cuts) { seg(from, c0); from = c1; }
      seg(from, u1);
      // Pilasters, with a lamp on every other one
      const n = Math.max(2, Math.round((u1 - u0) / 3.6)), step = (u1 - u0) / n;
      for (let i = 0; i <= n; i++) {
        const u = Math.min(u1 - 0.3, Math.max(u0 + 0.3, u0 + i * step));
        if (open(side, u)) continue;
        if (alongX) this.box(u - 0.27, fixed - 0.13, 0.54, t + 0.26, 0, h + 0.02, pil, { sharp: true });
        else this.box(fixed - 0.13, u - 0.27, t + 0.26, 0.54, 0, h + 0.02, pil, { sharp: true });
        if (i % 2 === 1 && h > 3) for (const sgn of [-1, 1]) {
          const off = sgn < 0 ? -0.13 - 0.16 : t + 0.13;
          if (alongX) this.box(u - 0.11, fixed + off, 0.22, 0.16, h - 1.25, 0.32, '#ffffff', { mat: lampM, sharp: true, shadow: false });
          else this.box(fixed + off, u - 0.11, 0.16, 0.22, h - 1.25, 0.32, '#ffffff', { mat: lampM, sharp: true, shadow: false });
        }
      }
    }
  }

  // ---------- procedural textures ----------
  makeTextures() {
    const T = this.tex = {};
    T.concrete = canvasTex(256, (c, S) => {
      const r = rng(3);
      c.fillStyle = '#a3a9a7'; c.fillRect(0, 0, S, S);
      for (let i = 0; i < 9; i++) { const g = c.createRadialGradient(r() * S, r() * S, 2, r() * S, r() * S, 30 + r() * 60); g.addColorStop(0, 'rgba(70,78,80,.16)'); g.addColorStop(1, 'rgba(70,78,80,0)'); c.fillStyle = g; c.fillRect(0, 0, S, S); }
      speckle(c, S, r, 2600, ['#7d8584', '#c4c9c6', '#8f9694'], 0.5, 2);
      c.fillStyle = 'rgba(55,60,62,.55)'; c.fillRect(0, 0, S, 2); c.fillRect(0, 0, 2, S);
    });
    T.wood = canvasTex(256, (c, S) => {
      // butcher-block worktop: glued maple/oak strips with grain lines
      const r = rng(21), n = 9, w = S / n;
      for (let i = 0; i < n; i++) {
        const l = r(); c.fillStyle = `rgb(${196 + l * 30 | 0},${146 + l * 26 | 0},${96 + l * 20 | 0})`; c.fillRect(i * w, 0, w, S);
        c.strokeStyle = 'rgba(120,76,40,.22)'; c.lineWidth = 1;
        for (let k = 0; k < 5; k++) { c.beginPath(); const x0 = i * w + r() * w; c.moveTo(x0, 0); for (let y = 0; y <= S; y += 16) c.lineTo(x0 + Math.sin(y * 0.05 + k) * 1.6, y); c.stroke(); }
        c.fillStyle = 'rgba(90,56,28,.35)'; c.fillRect(i * w, 0, 1, S);
      }
    });
    T.asphalt = canvasTex(256, (c, S) => {
      const r = rng(5);
      c.fillStyle = '#3b414c'; c.fillRect(0, 0, S, S);
      speckle(c, S, r, 5000, ['#2c3139', '#555d69', '#474e5a', '#6a717c'], 0.6, 2);
      c.strokeStyle = 'rgba(25,28,34,.6)'; c.lineWidth = 1.2;
      for (let i = 0; i < 4; i++) { c.beginPath(); let x = r() * S, y = r() * S; c.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 40; y += (r() - 0.5) * 40; c.lineTo(x, y); } c.stroke(); }
    });
    T.pavers = canvasTex(256, (c, S) => {
      const r = rng(9);
      c.fillStyle = '#4f5663'; c.fillRect(0, 0, S, S);
      const rows = 8, h = S / rows;
      for (let y = 0; y < rows; y++) {
        const off = y % 2 ? h : 0;
        for (let x = -1; x < 5; x++) {
          const l = 66 + r() * 14 | 0;
          c.fillStyle = `rgb(${l + 18},${l + 22},${l + 32})`;
          c.fillRect(x * h * 2 + off + 2, y * h + 2, h * 2 - 4, h - 4);
        }
      }
      speckle(c, S, r, 1600, ['#3a404b', '#9aa2ae'], 0.35, 2);
    });
    T.brick = canvasTex(256, (c, S) => {
      const r = rng(13);
      c.fillStyle = '#6f625c'; c.fillRect(0, 0, S, S);
      const rows = 16, h = S / rows, w = S / 4;
      for (let y = 0; y < rows; y++) {
        const off = y % 2 ? w / 2 : 0;
        for (let x = -1; x < 5; x++) {
          const k = r();
          c.fillStyle = k < 0.33 ? '#93584a' : k < 0.66 ? '#86503f' : '#a06352';
          c.fillRect(x * w + off + 2, y * h + 2, w - 3, h - 3);
        }
      }
      speckle(c, S, r, 1800, ['#5d3a30', '#b97a66'], 0.35, 2);
    });
    T.panel = canvasTex(128, (c, S) => {
      const g = c.createLinearGradient(0, 0, S / 8, 0);
      g.addColorStop(0, '#d8dcdf'); g.addColorStop(0.5, '#f5f7f8'); g.addColorStop(1, '#b9bec3');
      c.fillStyle = g; c.fillRect(0, 0, S, S);
      for (let x = 0; x < S; x += S / 8) { c.fillStyle = g; c.save(); c.translate(x, 0); c.fillRect(0, 0, S / 8, S); c.restore(); }
      c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(0, S - 3, S, 3);
    });
    T.tile = canvasTex(128, (c, S) => {
      const r = rng(21);
      c.fillStyle = '#2d2a3a'; c.fillRect(0, 0, S, S);
      for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { c.fillStyle = (x + y) % 2 ? '#4a4560' : '#433f58'; c.fillRect(x * S / 2 + 2, y * S / 2 + 2, S / 2 - 4, S / 2 - 4); }
      speckle(c, S, r, 400, ['#5d5878', '#2a2738'], 0.4, 2);
    });
    T.grass = canvasTex(128, (c, S) => {
      const r = rng(31);
      c.fillStyle = '#4c7a45'; c.fillRect(0, 0, S, S);
      speckle(c, S, r, 2500, ['#3d6a3a', '#5f9154', '#6ea561', '#35593a'], 0.7, 2);
    });
    T.belt = canvasTex(64, (c, S) => {
      c.fillStyle = '#1d2329'; c.fillRect(0, 0, S, S);
      c.fillStyle = '#2f3740'; for (let x = 0; x < S; x += 16) c.fillRect(x, 0, 6, S);
    });
    // Building facades: colour map + emissive map share one window grid.
    const lit = [], r2 = rng(41);
    for (let i = 0; i < 64; i++) lit.push(r2() < 0.42 ? (r2() < 0.75 ? '#ffd58a' : '#bfe0ff') : null);
    T.facade = canvasTex(256, (c, S) => {
      c.fillStyle = '#9097a6'; c.fillRect(0, 0, S, S);
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { c.fillStyle = '#2c3442'; c.fillRect(x * 32 + 7, y * 32 + 6, 18, 20); c.fillStyle = '#4a5568'; c.fillRect(x * 32 + 9, y * 32 + 8, 14, 16); }
    });
    T.facadeGlow = canvasTex(256, (c, S) => {
      c.fillStyle = '#000'; c.fillRect(0, 0, S, S);
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const k = lit[y * 8 + x]; if (k) { c.fillStyle = k; c.fillRect(x * 32 + 9, y * 32 + 8, 14, 16); } }
    });
    T.dot = canvasTex(64, (c, S) => {
      const g = c.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(0, 0, S, S);
    }, { repeat: false });
    T.puff = canvasTex(64, (c, S) => {
      const g = c.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
      g.addColorStop(0, 'rgba(255,255,255,.85)'); g.addColorStop(0.6, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(0, 0, S, S);
    }, { repeat: false });
    T.blob = canvasTex(64, (c, S) => {
      const g = c.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
      g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.fillRect(0, 0, S, S);
    }, { repeat: false });
    for (const t of Object.values(T)) t.anisotropy = this.aniso;
  }

  // ---------- sky, sun, day/night ----------
  buildSky() {
    this.skyU = {
      top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, bottom: { value: new THREE.Color() },
      sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() }, stars: { value: 0 }, time: { value: 0 },
    };
    const m = new THREE.ShaderMaterial({
      uniforms: this.skyU, side: THREE.BackSide, depthWrite: false, depthTest: false,
      vertexShader: `varying vec3 vDir;
        void main() { vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = vec4(p.xy, p.w * 0.9999, p.w); }`,
      fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 bottom; uniform vec3 sunDir; uniform vec3 sunCol; uniform float stars; uniform float time;
        varying vec3 vDir;
        float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        void main() {
          vec3 d = normalize(vDir);
          float h = d.y;
          vec3 col = h > 0.0 ? mix(horizon, top, pow(clamp(h, 0.0, 1.0), 0.5)) : mix(horizon, bottom, smoothstep(0.0, 0.2, -h));
          float sd = max(dot(d, sunDir), 0.0);
          col += sunCol * (pow(sd, 1400.0) * 40.0 + pow(sd, 12.0) * 0.3);
          float md = max(dot(d, -sunDir), 0.0);
          col += vec3(0.8, 0.86, 1.0) * stars * (smoothstep(0.99955, 0.9997, md) * 3.0 + pow(md, 80.0) * 0.1);
          float s = hash(floor(d * 320.0));
          col += vec3(step(0.9973, s) * (0.6 + 0.4 * sin(time * 2.0 + s * 90.0)) * stars * smoothstep(0.02, 0.25, h) * 1.6);
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(150, 32, 16), m);
    this.sky.renderOrder = -10; this.sky.frustumCulled = false;
    this.scene.add(this.sky);
    this.scene.fog = new THREE.Fog('#8a9fb8', 48, 175);
    this.hemi = new THREE.HemisphereLight('#dfe6ff', '#56506a', 1.4);
    this.scene.add(this.hemi);
    const sun = this.sun = new THREE.DirectionalLight('#fff1dc', 2.6);
    const sc = sun.shadow.camera;
    sc.left = -24; sc.right = 24; sc.top = 24; sc.bottom = -24; sc.near = 1; sc.far = 150;
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
    this.scene.add(sun, sun.target);
    this.sunDir = new THREE.Vector3(); this.tmpC = new THREE.Color();
  }
  // In-game time of day: 70% of each cycle is daylight (6am–6pm).
  clock() {
    const p = (((performance.now() - this.clock0) / 1000) / DAY_LEN + 0.12) % 1;
    const hours = p < 0.7 ? 6 + (p / 0.7) * 12 : (18 + ((p - 0.7) / 0.3) * 12) % 24;
    return { hours, night: this.night };
  }
  setWeather(kind, instant) { setWeather(this, kind, instant); }
  throwSnowball() { return throwSnowball(this); }
  buildSnowman() { const ok = buildSnowman(this); if (ok) this.game.onSnowman?.(); return ok; }
  // Jump the day/night clock to a given hour (0–24).
  setHour(h) {
    h = ((h % 24) + 24) % 24;
    const p = h >= 6 && h < 18 ? ((h - 6) / 12) * 0.7 : 0.7 + (((h - 18) + 24) % 24) / 12 * 0.3;
    this.clock0 = performance.now() - (((p - 0.12) % 1 + 1) % 1) * DAY_LEN * 1000;
  }
  updateSky() {
    const { hours } = this.clock();
    this.hours = hours;
    const th = ((hours - 6) / 12) * Math.PI;
    const dir = this.sunDir.set(Math.cos(th), Math.sin(th) * 0.86, 0.42).normalize();
    const e = dir.y, day = smooth(-0.1, 0.22, e), dusk = clamp(1 - Math.abs(e - 0.04) / 0.22, 0, 1);
    this.night = 1 - day;
    const U = this.skyU;
    U.top.value.lerpColors(SKY.night.top, SKY.day.top, day).lerp(SKY.dusk.top, dusk * 0.45);
    U.horizon.value.lerpColors(SKY.night.hor, SKY.day.hor, day).lerp(SKY.dusk.hor, dusk * 0.7);
    U.bottom.value.lerpColors(SKY.night.bot, SKY.day.bot, day);
    U.sunDir.value.copy(dir);
    U.sunCol.value.set('#fff3e0').lerp(SKY.dusk.hor, dusk).multiplyScalar(smooth(-0.12, 0.04, e));
    U.stars.value = smooth(0.4, 0.95, this.night);
    U.time.value = this.t;
    this.scene.fog.color.copy(U.horizon.value).lerp(U.bottom.value, 0.25);
    this.hemi.color.lerpColors(C('#3e4d86'), C('#dfe8ff'), day);
    this.hemi.groundColor.lerpColors(C('#191b28'), C('#6d665a'), day);
    this.hemi.intensity = 0.5 + 0.32 * day;
    const envK = 0.14 + 0.5 * day;
    if (Math.abs(envK - (this.envSet ?? -1)) > 0.01) { this.envSet = this.envK = envK; for (const m of this.stdMats) m.envMapIntensity = envK * (m.userData.envBoost || 1); }
    const p = this.pose, sun = this.sun;
    sun.target.position.set(Math.round(p.x), 0, -Math.round(p.z));
    if (e > 0) { sun.position.copy(sun.target.position).addScaledVector(dir, 60); sun.color.set('#fff1dc').lerp(C('#ffb07a'), dusk * 0.8); sun.intensity = 3.1 * smooth(0, 0.16, e); }
    else { sun.position.copy(sun.target.position).addScaledVector(dir, -60); sun.color.set('#9fb3ff'); sun.intensity = 0.5 * smooth(0, 0.16, -e); }
    for (const n of this.nightMats) n.m.emissiveIntensity = n.lo + (n.hi - n.lo) * this.night;
    if (this.poolMat) this.poolMat.opacity = 0.6 * this.night;
    for (const l of this.nightLights || []) l.intensity = l.userData.base * (0.15 + 0.85 * this.night);
    weatherSky(this);
  }

  // ---------- static world ----------
  buildStatic() {
    const T = this.tex;
    // Ground, sidewalks, roads, curbs
    this.box(-60, -90, 120, 170, -0.2, 0.2, '#b9c0cc', { tex: T.pavers, tile: 2.2, shadow: false });
    this.box(-27, 0, 73.5, 3, -0.15, 0.17, '#ffffff', { tex: T.asphalt, tile: 4, shadow: false });
    this.box(-2.5, 3, 5, 19, -0.15, 0.17, '#ffffff', { tex: T.asphalt, tile: 4, shadow: false });
    for (let x = -26; x < 46; x += 3) if (Math.abs(x + 0.7) > 3) this.box(x, 1.42, 1.4, 0.16, 0.02, 0.02, '#eed198', { shadow: false });
    for (let z = 4; z < 22; z += 3) this.box(-0.08, z, 0.16, 1.4, 0.02, 0.02, '#eed198', { shadow: false });
    for (let i = 0; i < 6; i++) this.box(-2.3 + i * 0.8, 3.2, 0.45, 1.6, 0.02, 0.02, '#f4f0e4', { shadow: false });   // crosswalk
    const curb = '#b8bcc2';
    this.box(-27, -0.16, 15, 0.16, 0, 0.12, curb); this.box(12, -0.16, 34.5, 0.16, 0, 0.12, curb);
    this.box(-27, 3, 24.5, 0.16, 0, 0.12, curb); this.box(2.5, 3, 23.5, 0.16, 0, 0.12, curb); this.box(29, 3, 17.5, 0.16, 0, 0.12, curb);
    this.box(-2.66, 3.16, 0.16, 18.8, 0, 0.12, curb); this.box(2.5, 3.16, 0.16, 18.8, 0, 0.12, curb);
    // Bounds walls + skyline
    const E = WORLD.x1;
    const N = WORLD.z1, W = WORLD.zWest, X = WORLD.xTown;
    const S = WORLD.z0;
    for (const [x0, z0, x1, z1] of [[-27.5, -20.5, -24.2, -20.2], [-21, -20.5, BACK_DOOR.x0 - 0.1, -20.2], [BACK_DOOR.x1 + 0.1, -20.5, E, -20.2], [-27.5, S, E, S + 0.3], [-27.5, W - 0.3, X, W], [X - 0.3, 43.2, X, N], [-27.5, N - 0.3, E, N], [-27.8, S, -27.5, N], [E, S, E + 0.3, N]]) this.wallBox(x0, z0, x1, z1, 1.2, '#c9ccd2', { tex: T.concrete, tile: 2 });
    // Oakwood's edges get a hedge on top of the wall.
    for (const [x0, z0, w, d] of [[X - 0.45, 43.2, 0.6, N - 43.2], [X, N - 0.45, E - X, 0.6], [E - 0.15, 22, 0.6, N - 22]]) this.box(x0, z0, w, d, 1.2, 0.7, '#3f7a3e', { mat: this.mat('#3f7a3e', null, { rough: 0.95 }) });
    this.buildSkyline();
    this.buildStreetFurniture();
    this.buildFoundry();
    this.buildMarket();
    this.buildGarage();
    this.buildVault();
    this.buildHarbor();
    buildSkyport(this, signTexture);
    buildBoulevard(this, signTexture);
    buildDome(this, signTexture);
    this.buildOutskirts();
    buildTown(this);
    buildDepot(this);
    buildDetails(this);
  }
  // While the static scenery is built, the districts south of Pike Street sit where they were before the promenade.
  oldLayout(on) {
    const k = on ? SHIFT : -SHIFT;
    for (const d of DISTRICTS) if (d.z < SEAM - (on ? SHIFT : 0)) { d.z += k; d.spawn.z += k; }
    WORLD.z0 += k;
  }
  // Move everything built south of Pike Street's curb SHIFT metres further south. Small street furniture by the
  // curb (lamps, hydrants, the bus stop, a signal) stays where it is; the ground and the long side walls stretch.
  shiftSouth(n0) {
    const box = new THREE.Box3(), c = new THREE.Vector3(), sz3 = new THREE.Vector3();
    const kerb = (x, z, w, d) => z > -1.9 && z < SEAM - 0.1 && w < 3 && d < 1.8 && (x < -12.3 || x > 12.3);
    for (const o of this.scene.children.slice(n0)) {
      if (o.userData.south) { o.position.z += SHIFT; o.updateMatrix(); continue; }
      o.updateMatrixWorld(true);
      box.setFromObject(o);
      if (box.isEmpty()) { o.getWorldPosition(c); box.set(c, c); }
      box.getCenter(c); box.getSize(sz3);
      const gz0 = -box.max.z, gz1 = -box.min.z, gz = -c.z;
      if (gz0 < SEAM - 1 && gz1 > SEAM + 1 && gz1 - gz0 > 20 && o.isMesh) {
        // Straddles the seam: keep the north edge, push the south edge.
        const k = (gz1 - gz0 + SHIFT) / (gz1 - gz0);
        o.scale.z *= k; o.position.z = -((gz1 + gz0 - SHIFT) / 2) + (o.position.z - c.z) * k;
      } else if (gz < SEAM - 0.1 && !kerb(c.x, gz, o.material === this.poolMat ? 1 : sz3.x, o.material === this.poolMat ? 1 : sz3.z)) o.position.z += SHIFT;
      else continue;
      o.updateMatrix(); o.updateMatrixWorld(true);
    }
    for (const b of this.solids) {
      const zc = (b.z0 + b.z1) / 2;
      if (b.z0 < SEAM - 1 && b.z1 > SEAM + 1 && b.z1 - b.z0 > 20) b.z0 -= SHIFT;
      else if (zc < SEAM - 0.1 && !kerb((b.x0 + b.x1) / 2, zc, b.x1 - b.x0, b.z1 - b.z0)) { b.z0 -= SHIFT; b.z1 -= SHIFT; }
    }
    for (const t of this.treeList) t.z = sz(t.z);
    for (const k of ['fountain', 'stack']) if (this[k]) this[k].z = sz(this[k].z);
  }
  // The promenade: a wide paved walk between Pike Street and the Foundry, the park, the depot and the waterfront.
  buildPromenade() {
    const T = this.tex, P = PROMENADE, x0 = WORLD.x0, x1 = WORLD.x1;
    this.box(x0, P.z0, x1 - x0, P.z1 - P.z0 - 0.16, -0.03, 0.06, '#ffffff', { tex: T.pavers, tile: 1.3, shadow: false });
    // A darker band of stone along the building line, and planted strips with trees and benches.
    this.box(x0, P.z0, x1 - x0, 0.6, -0.02, 0.06, '#9aa1a8', { tex: T.concrete, tile: 1.2, shadow: false });
    const gaps = [[-24.3, -20.9], [-3.4, 3.4], [12.6, 27.4]];   // park gate, Foundry gate, depot driveway
    const open = x => gaps.some(([a, b]) => x > a - 1 && x < b + 1);
    // The planted strip alternates tree, lamp, tree, bench every 3 m.
    let k = 0;
    for (let x = x0 + 2.4; x < x1 - 1.5; x += 3, k++) {
      if (open(x)) continue;
      if (k % 2 === 0) {
        this.box(x - 1.1, -5.4, 2.2, 1.4, -0.02, 0.2, '#7a8088', { tex: T.concrete, tile: 1 });
        this.box(x - 0.95, -5.25, 1.9, 1.1, 0.18, 0.04, '#ffffff', { tex: T.grass, tile: 1.5, shadow: false });
        this.tree(x, -4.7, 0.82 + ((k * 7) % 3) * 0.07);
        this.solids.push({ x0: x - 1.1, z0: -5.4, x1: x + 1.1, z1: -4.0 });
      } else if (k % 4 === 1) {
        const { hx, hz } = lamp(this, x, -4.7, 0, 'street', 4.2);
        const pool = new THREE.Mesh(this.poolGeo ||= new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.poolMat);
        pool.scale.set(6, 1, 6); pool.position.set(hx, 0.05, -hz); pool.renderOrder = 1; this.scene.add(pool);
      } else { bench(this, x, -4.7, Math.PI); (this.promBenches ||= []).push([x, -4.7, Math.PI]); }
    }
    // Crosswalk-style stripes across the walk at the Foundry gate, and a driveway for the vans.
    for (let i = 0; i < 6; i++) this.box(-2.3 + i * 0.8, P.z0 + 0.6, 0.45, P.z1 - P.z0 - 0.8, 0.03, 0.01, '#e8e2cf', { shadow: false });
    this.box(18.6, P.z0, 8.8, P.z1 - P.z0 - 0.16, -0.025, 0.065, '#ffffff', { tex: T.asphalt, tile: 4, shadow: false });
    this.box(13, -0.16, 5.6, 0.16, 0, 0.12, '#b8bcc2');
    this.box(27.4, -0.16, 1.6, 0.16, 0, 0.12, '#b8bcc2');
    // Signs pointing the way.
    this.sign(-1.2, -7.55, 2.2, 0.42, 2.95, signTexture('THE FOUNDRY ↓', { bg: '#1d2a36', fg: '#ffad63', h: 130 }), 'north');
    this.box(-2.45, -7.62, 0.1, 0.1, 0, 3.2, '#33404c', { solid: true });
    this.sign(-22.6, -7.55, 3.0, 0.42, 2.95, signTexture('PARK · WOODWARD ↓', { bg: '#1d2a36', fg: '#9fdc7c', h: 130 }), 'north');
    this.box(-24.25, -7.62, 0.1, 0.1, 0, 3.2, '#33404c', { solid: true });
  }
  buildSkyline() {
    const r = rng(11), T = this.tex;
    this.blink = this.mat('#ff3b3b', '#ff2020', { glow: 3 });
    for (let i = 0; i < 46; i++) {
      const ang = (i / 46) * TAU, w = 7 + r() * 10, h = 13 + r() * 38;
      let rad = 58 + r() * 20, bx = Math.cos(ang) * rad, bz = 10 + Math.sin(ang) * rad;
      // Push buildings out until they clear Oakwood and its tree line (x 4..62, z 14..78).
      while ((bx + w / 2 > 4 && bx - w / 2 < 62 && bz + w / 2 > 14 && bz - w / 2 < 78) || (bx + w / 2 > -34 && bx - w / 2 < 62 && bz + w / 2 > 36 && bz - w / 2 < 74) || (bx + w / 2 > -34 && bx - w / 2 < 54 && bz + w / 2 > -80 && bz - w / 2 < -18)) { rad += 2; bx = Math.cos(ang) * rad; bz = 10 + Math.sin(ang) * rad; }
      const top = tower(this, bx, bz, w, h, i);
      if (i % 7 === 3) {
        const ad = ['FILAMENT FRIDAYS', 'PONTIAC PRINTS', 'OAKWOOD DELIVERS', 'GO PANTHERS!', 'HARBOUR FISH FRY'][i % 5];
        const h = top - 0.5;
        for (const dx of [-w / 4, w / 4]) this.box(bx + dx - 0.12, bz - 0.12, 0.24, 0.24, h + 0.5, 3.0, '#3a3f4a');
        this.box(bx - w / 2.4, bz - 0.2, w / 1.2, 0.3, h + 3.2, w / 4.5, '#2a333d');
        const t = signTexture(ad, { bg: ['#ff9b54', '#5fc8e8', '#9fdc7c', '#e04f5f', '#ffd166'][i % 5], fg: '#1d2a36', h: 240, w: 1024 });
        this.sign(bx, bz - 0.36, w / 1.25, w / 4.8, h + 3.2 + w / 9, t, 'south'); this.sign(bx, bz + 0.12, w / 1.25, w / 4.8, h + 3.2 + w / 9, t, 'north');
      }
    }
  }
  buildStreetFurniture() {
    // Street lamps: pole, arm, glowing head and a pool of light on the ground at night.
    this.lampMat = this.nightMat('#fff1c6', '#ffdf9a', 0.2, 4.0);
    this.poolMat = new THREE.MeshBasicMaterial({ map: this.tex.dot, color: '#ffcf8a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const poolGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    for (const [x, z, ax] of [[-22, 3.4, 0], [-8, 3.4, 0], [8, 3.4, 0], [22, 3.4, 0], [-3, 9, 1], [3, 15, -1], [-3, 20, 1], [-14, -0.5, 0], [14, -0.5, 0]]) {
      const dz = ax ? 0 : (z > 1.5 ? -1 : 1), dx = ax;
      const { hx, hz } = lamp(this, x, z, Math.atan2(-dx, dz), 'street', 4.4);
      const pool = new THREE.Mesh(poolGeo, this.poolMat);
      pool.scale.set(7, 1, 7); pool.position.set(hx, 0.05, -hz); pool.renderOrder = 1;
      this.scene.add(pool);
    }
    // Trees along the avenue sidewalks
    this.leafMats = [this.mat('#4f8a4a', null, { rough: 0.9 }), this.mat('#5e9a4f', null, { rough: 0.9 }), this.mat('#447a46', null, { rough: 0.9 })];
    this.leafGeo = clump(7, 2, 0.24);
    for (const [x, z, s] of [[-5.5, 6, 1], [-5.5, 12, 1.1], [-5.5, 18, 0.95], [5.5, 6, 1.05], [5.5, 12, 0.95], [5.5, 18, 1.1]]) this.tree(x, z, s);
    // Benches, bins and a hydrant
    for (const [x, z] of [[-5.6, 9], [5.6, 15]]) bench(this, x, z, x < 0 ? -Math.PI / 2 : Math.PI / 2);
    for (const [x, z] of [[-6.8, 3.6], [6.8, 3.6]]) { put(this, binGeo('#2f6b5a'), this.vcMat(0.45, 0.35), x, z); this.solids.push({ x0: x - 0.3, z0: z - 0.3, x1: x + 0.3, z1: z + 0.3 }); }
    put(this, hydrantGeo(), this.vcMat(0.4, 0.2), 4.2, -0.6);
  }
  // Trees are collected here and planted as instanced meshes once the city is built (see models.js).
  tree(x, z, s = 1, kind = null) {
    this.treeList.push({ x, z, s, kind });
    this.solids.push({ x0: x - 0.2 * s, z0: z - 0.2 * s, x1: x + 0.2 * s, z1: z + 0.2 * s });
  }
  car(x, z, color, along = 'z') {
    const g = sedan(this, color);
    g.position.set(x, 0, -z); g.rotation.y = along === 'x' ? Math.PI / 2 : 0; this.scene.add(g); g.updateMatrixWorld(true);
    for (const m of [...g.children]) { this.scene.attach(m); m.userData.bake = true; }
    this.scene.remove(g);
    const w = along === 'x' ? 3.9 : 1.7, d = along === 'x' ? 1.7 : 3.9;
    this.solids.push({ x0: x - w / 2, z0: z - d / 2, x1: x + w / 2, z1: z + d / 2 });
  }
  buildOutskirts() {
    const T = this.tex;
    // West: a small park with trees, path and benches.
    this.box(-26.5, -19, 13.5, 17.5, -0.04, 0.06, '#ffffff', { tex: T.grass, tile: 2, shadow: false });
    this.box(-20.6, -19, 1.6, 17.5, -0.02, 0.06, '#d9d2c2', { tex: T.concrete, tile: 2, shadow: false });
    this.box(-23.4, -20.6, 1.6, 7.0, -0.02, 0.065, '#d9d2c2', { tex: T.concrete, tile: 2, shadow: false });
    this.box(-23.4, -14.2, 4.4, 1.4, -0.02, 0.065, '#d9d2c2', { tex: T.concrete, tile: 2, shadow: false });
    for (const gx of [-24.5, -21.0]) { this.box(gx, -20.6, 0.3, 0.5, 0, 3.4, '#6b7480', { solid: true }); }
    this.box(-24.5, -20.6, 3.8, 0.5, 3.4, 0.5, '#ff9b54');
    this.sign(-22.6, -20.04, 3.4, 0.42, 3.65, signTexture('WOODWARD AVE ↓', { bg: '#ff9b54', fg: '#1d2a36', h: 140 }), 'north');
    this.sign(-22.6, -20.66, 3.4, 0.42, 3.65, signTexture('PIKE ST ↑', { bg: '#ff9b54', fg: '#1d2a36', h: 140 }), 'south');
    for (const [x, z, s] of [[-24.5, -16, 1.2], [-16, -15.5, 1], [-24, -9, 1.05], [-15.5, -8.5, 1.15], [-24.5, -3.5, 0.9], [-16.5, -3, 1]]) this.tree(x, z, s);
    put(this, fountainGeo(), this.vcMat(0.8, 0), -19.8, -9.2);
    this.solids.push({ x0: -21.6, z0: -11, x1: -18, z1: -7.4 });
    const waterMat = this.mat('#4a8fc4', '#123a5a', { rough: 0.1, metal: 0.3, glow: 0.3 }).clone(); waterMat.userData = { envBoost: 1.6, noWeather: true }; this.enhance(waterMat);
    const pool = new THREE.Mesh(new THREE.CircleGeometry(1.64, 40).rotateX(-Math.PI / 2), waterMat); pool.position.set(-19.8, 0.46, 9.2); pool.userData.bake = true; this.scene.add(pool);
    this.fountainWater = { mat: waterMat, water: new THREE.Color('#4a8fc4'), ice: new THREE.Color('#d8ecf7'), em: waterMat.emissive.clone(), frozen: 0 };
    this.fountain = { x: -19.8, z: -9.2 };
    // Smokestack on the Foundry's west wall.
    this.cylinder(-13.4, -16, 0.75, 0, 13, this.texMat(T.brick, '#ffffff'));
    this.cylinder(-13.4, -16, 0.85, 12.6, 0.5, this.mat('#3a3f4a'));
    this.stack = { x: -13.4, y: 13.2, z: -16 };
    this.solids.push({ x0: -14.2, z0: -16.8, x1: -12.6, z1: -15.2 });
    // East: parking lot + delivery truck at the shipping dock.
    this.box(13, -19.6, 13.6, 18.6, -0.04, 0.06, '#ffffff', { tex: T.asphalt, tile: 4, shadow: false });
    for (let x = 14; x < 26; x += 2.6) this.box(x, -12.8, 0.1, 5, 0.02, 0.03, '#f4f0e4', { shadow: false });
    this.car(15.3, -10.2, '#e04f5f'); this.car(16.4, -4.6, '#f0a830', 'x');
    // Box truck backed up to the dock, nose east
    const truck = truckModel(this, '#ff9b54'); truck.position.set(15.0, 0, 18.4); truck.rotation.y = -Math.PI / 2; this.scene.add(truck); truck.updateMatrixWorld(true);
    for (const m of [...truck.children]) { this.scene.attach(m); m.userData.bake = true; }
    this.scene.remove(truck);
    this.solids.push({ x0: 11.2, z0: -19.7, x1: 18.9, z1: -17.1 });
    this.sign(13.7, -17.16, 3.8, 1.3, 2.3, signTexture('WOOGZMADEIT', { sub: 'FREIGHT  ·  PONTIAC, MI', bg: '#eef0f2', fg: '#26323a', stripe: '#ff9b54', h: 300, w: 900 }), 'north');
    // North-west: billboard above Maker Row.
    for (const x of [-21, -14]) this.box(x - 0.15, 29.85, 0.3, 0.3, 0, 7.5, '#3a3f4a');
    this.box(-22.2, 29.7, 9.4, 0.3, 7, 4, '#2a333d');
    this.sign(-17.5, 29.68, 9, 3.6, 9, signTexture('PRINTED IN PONTIAC', { sub: 'WOOGZMADEIT  ·  CUSTOM 3D PRINTS', bg: '#ff9b54', fg: '#1d2a36', h: 400, w: 1000 }), 'south');
    for (const [x, z, s] of [[-24, 26, 1.1], [-13, 25, 0.95], [-24, 36, 1]]) this.tree(x, z, s);
  }

  buildFoundry() {
    const a = DISTRICTS[0], T = this.tex;
    this.box(a.x, a.z, a.w, a.d, -0.05, 0.07, '#b4b6b8', { tex: T.concrete, mat: this.texMat(T.concrete, '#b4b6b8', { rough: 0.55, metal: 0.05 }), tile: 2, shadow: false });
    this.box(-2.1, -19.6, 0.14, 19.6, 0.03, 0.01, '#f2c14e', { shadow: false }); this.box(1.96, -19.6, 0.14, 19.6, 0.03, 0.01, '#f2c14e', { shadow: false });
    for (let z = -19; z < 0; z += 1.6) this.box(-0.12, z, 0.24, 0.8, 0.03, 0.01, '#f4f0d8', { shadow: false });
    this.enclosure(a, 'north', -3, 3, 5.2, '#ffffff', T.brick, 1.6, [BACK_DOOR.x0, BACK_DOOR.x1, 3.0]);
    // Back door: a roll-up shutter at the end of the centre aisle, straight out onto Woodward Avenue (and the Dome).
    {
      const [b0, b1] = [BACK_DOOR.x0, BACK_DOOR.x1], orange = '#ff9b54';
      for (const x of [b0 - 0.16, b1]) this.box(x, a.z - 0.06, 0.16, 0.42, 0, 3.05, orange);
      this.box(b0 - 0.16, a.z - 0.06, b1 - b0 + 0.32, 0.42, 2.9, 0.16, orange);
      this.box(b0, a.z + 0.02, b1 - b0, 0.26, 2.55, 0.34, '#8a96a1', { mat: this.mat('#8a96a1', null, { rough: 0.35, metal: 0.7 }) });
      for (let i = 0; i < 7; i++) this.box(b0 + i * (b1 - b0) / 7, a.z - 0.5, (b1 - b0) / 14, 1.0, 0, 0.012, i % 2 ? '#1d2a36' : '#f2c14e', { shadow: false });
      this.sign(0, a.z + 0.34, 2.9, 0.5, 3.4, signTexture('WOODWARD AVE · THE DOME ↓', { bg: orange, fg: '#1d2a36', h: 120, w: 700 }), 'north');
      this.sign(0, a.z - 0.04, 2.9, 0.5, 3.4, signTexture('WOOGZMADEIT · BACK DOOR', { bg: '#1d2a36', fg: '#ffb05c', h: 120, w: 700 }), 'south');
    }
    // Windows on side walls
    const glass = this.mat('#3a5566', '#1a3040', { rough: 0.05, metal: 0.8, glow: 0.35 }); glass.userData.envBoost = 2.2;
    for (let z = -18; z < -1; z += 4) {
      this.box(a.x + 0.31, z, 0.05, 2.6, 1.6, 1.8, '#fff', { mat: glass });
      this.box(a.x + a.w - 0.36, z, 0.05, 2.6, 1.6, 1.8, '#fff', { mat: glass });
      for (const wx of [a.x + 0.3, a.x + a.w - 0.38]) { this.box(wx, z + 1.27, 0.08, 0.06, 1.6, 1.8, '#3a3f4a'); this.box(wx, z, 0.08, 2.6, 2.47, 0.06, '#3a3f4a'); }
    }
    // Roof trusses + factory light panels (always on)
    const panel = this.mat('#fff3d0', '#ffe6b0', { glow: 2.2 });
    for (let z = -18; z < 0; z += 4.5) {
      this.box(a.x, z, a.w, 0.35, 5.0, 0.35, '#5c6873', { mat: this.mat('#5c6873', null, { rough: 0.5, metal: 0.6 }) });
      for (const x of [-7, 0, 7]) { this.box(x - 1.2, z - 0.2, 2.4, 0.6, 4.75, 0.12, '#fff', { mat: panel, shadow: false }); this.box(x - 0.03, z, 0.06, 0.06, 4.87, 0.15, '#2a333d'); }
    }
    this.box(-11.7, -10.2, 23.4, 0.3, 5.0, 0.35, '#5c6873', { mat: this.mat('#5c6873', null, { rough: 0.5, metal: 0.6 }) });
    for (const [x, z] of [[-6, -14], [-6, -5], [6, -9.5]]) {
      const l = new THREE.PointLight('#ffe2b4', 34, 16, 1.5);
      l.position.set(x, 4.4, -z); l.userData.base = 34;
      this.scene.add(l); this.points.push(l); (this.nightLights ||= []).push(l);
    }
    // Big sign above the gate, facing south (inside) and north (street)
    const brand = signTexture('WOOGZMADEIT', { sub: 'PONTIAC  /  PRINT WORKS', stripe: '#ffb05c' });
    this.box(-4.2, -0.6, 8.4, 0.3, 4.3, 1.4, '#1d2a36');
    this.sign(0, -0.62, 8, 1.3, 5.0, brand, 'south');
    this.sign(0, -0.28, 8, 1.3, 5.0, brand, 'north');
    // A sign every print shop has
    this.sign(-11.66, -12.6, 3.8, 0.7, 4.15, signTexture('0 DAYS WITHOUT SPAGHETTI', { bg: '#f2c14e', fg: '#26323a', h: 150 }), 'east');
    // Dispatch desk
    this.box(3, -18.2, 2.6, 1.1, 0, 0.95, '#3f6b77', { solid: true, station: { kind: 'desk' } });
    this.box(3.5, -18, 1.1, 0.12, 0.95, 0.7, '#253039');
    this.box(3.56, -18.08, 0.98, 0.05, 1.02, 0.56, '#58e3c8', { mat: this.mat('#58e3c8', '#2b8a78', { glow: 1.6 }) });
    this.box(4.9, -18, 0.5, 0.4, 0.95, 0.14, '#e7e1cf');
    // Filament rack (relic hides behind it)
    this.box(-8.6, -18.6, 4.2, 0.8, 0, 0.08, '#3b4652', { solid: true, station: { kind: 'shelf' } });
    const spoolCols = ['#ff9b54', '#6ee0c8', '#b7a1ff', '#ffd166', '#ed93c9', '#84ddf6'];
    for (const px of [-8.6, -4.5]) this.box(px, -18.6, 0.1, 0.8, 0, 2.6, '#3b4652');
    for (let lv = 0; lv < 3; lv++) {
      const y = 0.3 + lv * 0.85;
      this.box(-8.6, -18.6, 4.2, 0.8, y, 0.06, '#5a6772');
      for (let i = 0; i < 6; i++) {
        const sp = this.cylinder(-8.15 + i * 0.66, -18.2, 0.25, y + 0.31, 0.42, this.mat(spoolCols[(i + lv) % 6], null, { rough: 0.45 }), { axis: 'x', bake: false });
        sp.userData.station = { kind: 'shelf' }; this.pickables.push(sp);
      }
    }
    // Shipping belt / dock
    this.box(6.6, -18.9, 4.6, 1.0, 0, 0.75, '#2e3a44', { solid: true, station: { kind: 'belt' } });
    const beltTex = this.tex.belt.clone(); beltTex.needsUpdate = true; beltTex.repeat.set(9, 1);
    this.beltTex = beltTex;
    this.box(6.6, -18.85, 4.6, 0.9, 0.75, 0.03, '#ffffff', { mat: new THREE.MeshStandardMaterial({ map: beltTex, roughness: 0.7 }), keep: true });
    for (let x = 6.8; x < 11.2; x += 0.55) this.cylinder(x, -18.9, 0.05, 0.72, 1.0, this.mat('#9aa1a8', null, { metal: 0.8, rough: 0.3 }), { axis: 'z' });
    this.box(11.2, -19.1, 0.5, 1.4, 0, 1.4, '#e0a33a', { solid: true });
    for (let i = 0; i < 4; i++) this.box(11.18, -19.1 + i * 0.35, 0.02, 0.18, 0.05, 1.3, '#26323a');
    this.sign(8.9, -19.8, 3.2, 0.6, 2.3, signTexture('SHIPPING', { bg: '#163c36', fg: '#9ff3df' }), 'north');
    this.box(7.2, -19.9, 3.4, 0.05, 1.0, 2.6, '#5c6a74');
    // Pallets + forklift (decor)
    for (const [x, z, sd] of [[-11, -1.55, 1], [-9.6, -1.55, 2]]) { put(this, palletGeo('#c98d53', sd), this.vcMat(0.85, 0), x + 0.6, z + 0.6); this.solids.push({ x0: x, z0: z, x1: x + 1.2, z1: z + 1.2 }); }
    put(this, forkliftGeo('#f0a830'), this.vcMat(0.45, 0.3), -10.7, -4.4);
    this.solids.push({ x0: -11.35, z0: -5.5, x1: -10.05, z1: -3.4 });
  }

  buildMarket() {
    const a = DISTRICTS[1], T = this.tex;
    this.box(a.x, a.z, a.w, a.d, -0.05, 0.07, '#c8d8c4', { tex: T.pavers, tile: 1.6, shadow: false });
    this.enclosure(a, 'south', -20, -14, 4.2, '#7ec2b0', T.panel, 1);
    this.box(-21, 2.7, 8, 0.3, 4.3, 1.2, '#1e3b33');
    this.sign(-17, 2.68, 7.6, 1.1, 4.9, signTexture('MAKER ROW', { bg: '#1e3b33', fg: '#9ff3df' }), 'south');
    this.sign(-17, 3.02, 7.6, 1.1, 4.9, signTexture('MAKER ROW', { bg: '#1e3b33', fg: '#9ff3df' }), 'north');
    let sn = 0;
    const stall = (x, z, c1, c2) => {
      put(this, stallGeo(c1, c2, ++sn), this.vcMat(0.75, 0.02), x + 1.5, z + 0.8, 0, z > 13 ? Math.PI : 0);
      this.solids.push({ x0: x, z0: z, x1: x + 3, z1: z + 1.6 });
    };
    stall(-24.5, 16.6, '#e8e4dc', '#e04f5f');
    stall(-24.5, 9.5, '#e8e4dc', '#3fc4ad');
    stall(-12.5, 16.6, '#e8e4dc', '#f0a830');
    for (let i = 0; i < 2; i++) { put(this, displayGeo(i + 1), this.vcMat(0.6, 0.05), -14.6 + i * 2.4, 9.75); this.solids.push({ x0: -15.3 + i * 2.4, z0: 9.6, x1: -13.9 + i * 2.4, z1: 10.4 }); }
    // String lights across the market
    const bulbA = this.nightMat('#fff3c4', '#ffd27a', 0.6, 3.2), bulbB = this.nightMat('#ffe0e6', '#ff9bb0', 0.6, 3.0);
    const bulb = new THREE.SphereGeometry(0.07, 8, 6);
    for (const z of [7.5, 15.2]) {
      for (const x of [-25.6, -8.4]) this.box(x - 0.06, z - 0.06, 0.12, 0.12, 0, 3.6, '#3b4652');
      for (let i = 0; i <= 22; i++) {
        const f = i / 22, x = -25.6 + f * 17.2, y = 3.5 - Math.sin(f * Math.PI) * 0.6;
        const m = new THREE.Mesh(bulb, i % 2 ? bulbA : bulbB); m.position.set(x, y, -z); m.userData.bake = true; this.scene.add(m);
      }
    }
    this.counter(-18.4, 13.6, 'market', '#73e1c6');
    // Pop-up stall activity: the teal stall gets a till and a sign.
    this.box(-23.4, 10.55, 1.2, 0.5, 1.0, 0.35, '#2a333d', { station: { kind: 'stall' } });
    this.box(-23.3, 10.5, 1.0, 0.05, 1.12, 0.22, '#5be0c6', { mat: this.mat('#5be0c6', '#2fb79c', { glow: 1.6 }), station: { kind: 'stall' } });
    this.sign(-23, 11.47, 2.6, 0.5, 2.68, signTexture('POP-UP STALL', { bg: '#1e3b33', fg: '#9ff3df', h: 130 }), 'north');
    this.box(-14, 21.4, 5, 0.3, 1.6, 2.2, '#2a333d');
    this.sign(-11.5, 21.35, 4.6, 1.9, 2.7, signTexture('GO 248!', { bg: '#79d9a9', fg: '#163c2c', h: 380, w: 900 }), 'south');
  }
  buildGarage() {
    const a = DISTRICTS[2], T = this.tex;
    this.box(a.x, a.z, a.w, a.d, -0.05, 0.07, '#b9bfcc', { tex: T.concrete, tile: 2, shadow: false });
    this.enclosure(a, 'south', 14, 20, 4.6, '#86a6d4', T.panel, 1);
    this.box(13, 2.7, 8, 0.3, 4.7, 1.2, '#16324a');
    this.sign(17, 2.68, 7.6, 1.1, 5.3, signTexture('MOTOR WORKS', { bg: '#16324a', fg: '#9fd6ff' }), 'south');
    this.sign(17, 3.02, 7.6, 1.1, 5.3, signTexture('MOTOR WORKS', { bg: '#16324a', fg: '#9fd6ff' }), 'north');
    put(this, liftGeo('#2f7bd6'), this.vcMat(0.4, 0.45), 22.25, 16.5);
    const lc = carModel(this, '#e04f5f', 'sedan'); lc.position.set(22.25, 1.67, -16.5); lc.rotation.y = -Math.PI / 2; this.scene.add(lc); lc.updateMatrixWorld(true);
    for (const m of [...lc.children]) { this.scene.attach(m); m.userData.bake = true; }
    this.scene.remove(lc);
    for (const x of [20, 24.2]) for (const z of [14.5, 18.2]) this.solids.push({ x0: x, z0: z, x1: x + 0.4, z1: z + 0.4 });
    this.solids.push({ x0: 20.2, z0: 15.6, x1: 24.3, z1: 17.4 });
    for (let i = 0; i < 3; i++) { put(this, toolChestGeo(['#e04f5f', '#f0a830', '#2f7bd6'][i]), this.vcMat(0.35, 0.45), 10.6 + i * 1.3, 21.0, 0, Math.PI); this.solids.push({ x0: 10 + i * 1.3, z0: 20.6, x1: 11.2 + i * 1.3, z1: 21.4 }); }
    for (let i = 0; i < 5; i++) put(this, tyreGeo(), this.vcMat(0.9, 0), 9.4 + (i === 4 ? 0.05 : 0), [8.4, 8.4, 9.3, 9.3, 9.3][i], [0, 0.3, 0, 0.3, 0.6][i], i * 0.7);
    this.solids.push({ x0: 9, z0: 8, x1: 9.8, z1: 9.7 });
    this.counter(15.6, 13.6, 'garage', '#79bdff');
    // Race sim rig: seat, wheel and a five-light start gantry.
    this.box(10.2, 16.5, 2.2, 1.0, 0, 0.9, '#20262c', { solid: true, station: { kind: 'race' } });
    this.box(10.4, 16.6, 1.8, 0.1, 0.9, 1.2, '#1b2026', { station: { kind: 'race' } });
    this.box(10.5, 16.55, 1.6, 0.05, 1.0, 0.9, '#0d1a26', { mat: this.mat('#163a5a', '#1d6fd6', { glow: 1.4 }), station: { kind: 'race' } });
    for (let i = 0; i < 5; i++) this.box(10.45 + i * 0.32, 16.5, 0.2, 0.05, 2.25, 0.2, '#ff3b3b', { mat: this.mat('#ff4b4b', '#ff2020', { glow: 2.2 }), station: { kind: 'race' } });
    this.box(10.3, 16.55, 2.0, 0.08, 2.15, 0.4, '#1b2026', { station: { kind: 'race' } });
    this.sign(11.3, 16.45, 2.2, 0.45, 2.75, signTexture('DRAG RACE SIM', { bg: '#16324a', fg: '#9fd6ff', h: 120 }), 'south');
    for (let i = 0; i < 10; i++) for (let j = 0; j < 3; j++) this.box(14 + i * 0.4, 21.65, 0.4, 0.04, 2 + j * 0.4, 0.4, (i + j) % 2 ? '#f4f0d8' : '#1b2026');
    this.box(9, 21.6, 7.5, 0.06, 3.7, 0.1, '#fff', { mat: this.mat('#4fb6ff', '#3aa0ff', { glow: 2.6 }), shadow: false });
  }
  counter(x, z, id, color) {
    const cm = put(this, counterGeo(color), this.vcMat(0.45, 0.25), x + 1.4, z + 0.5, 0, Math.PI, { bake: false });
    cm.userData.station = { kind: 'scan', id }; this.pickables.push(cm);
    this.solids.push({ x0: x, z0: z, x1: x + 2.8, z1: z + 1.0 });
    this.box(x + 0.8, z + 0.36, 1.2, 0.08, 1.08, 0.52, '#20262c', { station: { kind: 'scan', id } });
    this.box(x + 0.86, z + 0.34, 1.08, 0.05, 1.1, 0.45, color, { mat: this.mat(color, color, { glow: 1.8 }), station: { kind: 'scan', id } });
    this.sign(x + 1.4, z - 0.01, 2.6, 0.38, 0.62, signTexture('BLUEPRINT COUNTER', { bg: '#20262c', fg: color, h: 120 }), 'south');
  }
  buildVault() {
    const a = DISTRICTS[3], T = this.tex;
    this.box(a.x, a.z, a.w, a.d, -0.05, 0.07, '#ffffff', { tex: T.tile, tile: 2, shadow: false });
    this.enclosure(a, 'south', -3, 3, 7, '#6f6890', T.panel, 1);
    this.box(-4.5, 21.6, 9, 0.4, 6.0, 1.4, '#2a2540');
    this.sign(0, 21.58, 8.4, 1.2, 6.7, signTexture('SIGNAL VAULT', { bg: '#2a2540', fg: '#efc4ff' }), 'south');
    this.sign(0, 22.02, 8.4, 1.2, 6.7, signTexture('SIGNAL VAULT', { bg: '#2a2540', fg: '#efc4ff' }), 'north');
    const pillar = this.mat('#e197f5', '#b45fd0', { glow: 1.8 });
    for (const x of [-9.4, 8.9]) for (let z = 24; z < 39; z += 4) this.box(x, z, 0.5, 0.5, 0, 6, '#fff', { mat: pillar });
    for (let i = 0; i < 3; i++) this.box(6.8, 32 + i * 1.3, 1.4, 1.2, 0, 2.4, '#2d2a3c', { solid: true });
    this.box(9.1, 31, 0.2, 7.6, 0.02, 0.12, '#fff', { mat: this.mat('#c77dff', '#a050e0', { glow: 2.2 }) });
    this.box(-7, 30.6, 14, 4.6, 0, 0.5, '#2b2a3d', { solid: true });
    const vl = new THREE.PointLight('#d38cff', 30, 20, 1.6);
    vl.position.set(0, 5, -31); this.scene.add(vl); this.points.push(vl);
    this.bossLight = vl;
    this.bossRig();
    this.relays = CHANNELS.map((ch, i) => this.box(-3.6 + i * 3, 30.0, 1.2, 0.6, 0.5, 0.5, ch.color, { keep: true, sharp: true, mat: new THREE.MeshStandardMaterial({ color: ch.color, emissive: new THREE.Color(ch.color), emissiveIntensity: 0.2, roughness: 0.4 }) }));
    this.box(-5, 29.1, 10, 0.25, 0, 1.0, '#20262c', { solid: true, station: { kind: 'boss' } });
    // The Spool Serpent's terminal and coiled body on the west side of the vault.
    this.box(-8.6, 25.2, 1.0, 1.6, 0, 1.1, '#1f2a26', { solid: true, station: { kind: 'serpent' } });
    this.box(-7.62, 25.4, 0.05, 1.2, 1.1, 0.5, '#7dffb0', { mat: this.mat('#7dffb0', '#2fd07a', { glow: 2 }), station: { kind: 'serpent' } });
    this.sign(-7.58, 26.0, 2.2, 0.45, 1.85, signTexture('SPOOL SERPENT', { bg: '#132a1f', fg: '#9dffc8', stripe: '#7dffb0', h: 120 }), 'east');
    this.serpentRig();
    this.sign(0, 29.08, 9.6, 0.9, 0.55, signTexture('CHIEF PONTIAC.EXE', { bg: '#20262c', fg: '#f5e7cf', stripe: '#ff6b7a', h: 160 }), 'south');
  }
  // ---------- Harbour Row: east along Pike Street, past Motor Works ----------
  buildHarbor() {
    const a = DISTRICTS.find(d => d.id === 'harbor'), T = this.tex;
    const water = this.waterMat = new THREE.MeshStandardMaterial({ color: '#1d5f86', emissive: new THREE.Color('#0b2e44'), roughness: 0.08, metalness: 0.4, transparent: true, opacity: 0.92 });
    this.box(a.x, a.z, a.w, a.d, -0.05, 0.07, '#c9b48f', { tex: T.pavers, tile: 1.4, shadow: false });
    this.enclosure(a, 'south', 34, 40, 4.4, '#7fb6cf', T.panel, 1);
    this.box(33, 3.7, 8, 0.3, 4.5, 1.2, '#123a4a');
    this.sign(37, 3.68, 7.6, 1.1, 5.1, signTexture('HARBOUR ROW', { bg: '#123a4a', fg: '#9fe6ff', stripe: '#5fc8e8' }), 'south');
    this.sign(37, 4.02, 7.6, 1.1, 5.1, signTexture('HARBOUR ROW', { bg: '#123a4a', fg: '#9fe6ff', stripe: '#5fc8e8' }), 'north');
    // The deep berth: a walled basin on the east side where the Kraken lives.
    this.box(38.5, 8, 6.2, 13.7, 0.0, 0.04, '#fff', { mat: water, shadow: false });
    const rim = '#6b7480';
    this.box(38.2, 7.7, 6.5, 0.3, 0, 0.6, rim, { solid: true, tex: T.concrete, tile: 1 });
    this.box(38.2, 7.7, 0.3, 14, 0, 0.6, rim, { solid: true, tex: T.concrete, tile: 1 });
    for (let z = 8.6; z < 21.5; z += 2.2) put(this, mooringBollardGeo(), this.vcMat(0.5, 0.5), 38.05, z, 0.6);
    // Gantry crane over the basin
    const steel = this.mat('#f0a830', null, { rough: 0.4, metal: 0.5 });
    for (const z of [9.0, 20.6]) this.box(37.2, z, 0.45, 0.45, 0, 7.6, '#fff', { mat: steel, solid: true });
    this.box(37.2, 9.0, 0.45, 12.05, 7.6, 0.45, '#fff', { mat: steel });
    this.box(37.2, 14.6, 7.3, 0.5, 7.4, 0.6, '#fff', { mat: steel });
    this.box(43.0, 14.45, 1.2, 0.8, 6.6, 0.8, '#fff', { mat: this.mat('#3a3f4a') });
    this.box(43.55, 14.8, 0.06, 0.06, 3.2, 3.4, '#20262c');
    this.box(43.25, 14.5, 0.7, 0.7, 2.6, 0.6, '#fff', { mat: this.mat('#e04f5f', null, { rough: 0.4, metal: 0.4 }) });
    // Shipping containers on the west side
    const cont = (x, z, y, col) => { put(this, containerGeo(col), this.vcMat(0.55, 0.35), x + 1.8, z + 0.75, y, Math.PI); if (y === 0) this.solids.push({ x0: x, z0: z, x1: x + 3.6, z1: z + 1.5 }); };
    cont(29.4, 20.2, 0, '#2f7bd6'); cont(29.4, 20.2, 1.5, '#e04f5f'); cont(29.4, 18.5, 0, '#3fc4ad'); cont(29.4, 16.8, 0, '#f0a830'); cont(29.4, 18.5, 1.5, '#8a96a3');
    // Blueprint counter + the Kraken horn terminal
    this.counter(31, 13.1, 'harbor', '#5fc8e8');
    this.box(36.4, 14.8, 1.0, 1.6, 0, 1.1, '#123a4a', { solid: true, station: { kind: 'kraken' } });
    this.box(36.38, 15.0, 0.05, 1.2, 1.1, 0.5, '#ff8fb8', { mat: this.mat('#ff8fb8', '#ff4f8f', { glow: 2 }), station: { kind: 'kraken' } });
    this.cylinder(36.9, 15.6, 0.22, 1.1, 0.9, this.mat('#c9a26b', null, { rough: 0.3, metal: 0.8 }));
    this.sign(36.36, 15.6, 2.2, 0.45, 1.85, signTexture('KRAKEN HORN', { bg: '#2a0f1f', fg: '#ffb3cf', stripe: '#ff8fb8', h: 120 }), 'west');
    const hl = new THREE.PointLight('#5fc8e8', 18, 16, 1.6); hl.position.set(41.5, 4, -15); this.scene.add(hl); this.points.push(hl); this.harborLight = hl;
    this.krakenRig();
    // Waterfront south of Pike Street: open water, a railing and a couple of moored boats.
    this.box(27.6, -19.8, 18.8, 18.9, 0.0, 0.03, '#fff', { mat: water, shadow: false });
    this.box(27.4, -0.9, 19.1, 0.2, 0, 1.0, '#9aa1a8', { solid: true, mat: this.mat('#9aa1a8', null, { rough: 0.4, metal: 0.6 }) });
    this.box(27.4, -20, 0.2, 19.1, 0, 1.0, '#9aa1a8', { solid: true, mat: this.mat('#9aa1a8', null, { rough: 0.4, metal: 0.6 }) });
    this.boats = [];
    for (const [x, z, col, ry, sd] of [[31, -8, '#e8e4dc', -Math.PI / 2, 1], [39, -14, '#e04f5f', Math.PI / 2 + 0.2, 2], [42, -5, '#2f7bd6', -Math.PI / 2 - 0.15, 3]]) {
      const b = put(this, boatGeo(col, sd), this.vcMat(0.4, 0.1), x + 2.1, z + 0.8, 0, ry, { bake: false });
      this.boats.push({ m: b, ph: sd * 1.7 });
    }
  }
  krakenRig() { buildKraken(this); }
  serpentRig() { buildSerpent(this); }
  bossRig() { buildChief(this); }
  // Merge static scene meshes that share a material.
  // Merge static meshes into a few big ones. Plain-coloured materials share one vertex-coloured material per
  // roughness/metalness, and everything is split into 24 m chunks so the camera and the sun's shadow camera can
  // skip whole chunks that are out of view. That keeps draw calls low across the much bigger map.
  bake() {
    const groups = new Map(), CH = 24, plainMats = new Set();
    for (const m of this.mats.values()) if (!m.map && !m.emissive?.getHex() && !m.transparent) plainMats.add(m);
    const vcMat = (r, mt) => this.vcMat(r, mt);
    for (const m of [...this.scene.children]) {
      if (!m.isMesh || !m.userData.bake) continue;
      const big = m.scale.x > CH * 1.5 || m.scale.z > CH * 1.5;
      const cell = big ? 'big' : Math.floor(m.position.x / CH) + ',' + Math.floor(-m.position.z / CH);
      const plain = plainMats.has(m.material);
      const k = (plain ? 'vc' + m.material.roughness.toFixed(1) + '|' + m.material.metalness.toFixed(1) : m.material.uuid) + (m.castShadow ? 's' : 'n') + '@' + cell;
      if (!groups.has(k)) groups.set(k, { plain, list: [] });
      groups.get(k).list.push(m);
    }
    for (const { plain, list } of groups.values()) {
      if (list.length < 2 && !plain) continue;
      const M0 = list[0].material;
      const merged = new THREE.Mesh(mergeMeshes(list, plain), plain ? vcMat(+M0.roughness.toFixed(1), +M0.metalness.toFixed(1)) : M0);
      merged.userData.merged = true;
      merged.castShadow = list[0].castShadow; merged.receiveShadow = true;
      for (const m of list) { this.scene.remove(m); if (m.geometry !== this.geo && m.geometry !== this.cyl && m.geometry !== this.leafGeo) m.geometry.dispose(); }
      this.scene.add(merged);
    }
    plantTrees(this, this.treeList);
  }

  buildFx() {
    this.sparks = new Particles(500, { size: 0.07, additive: true, map: this.tex.dot, gravity: 5 });
    this.confetti = new Particles(700, { size: 0.09, gravity: 2.6, drag: 1.3 });
    this.scene.add(this.sparks.points, this.confetti.points);
    // Fireworks: a big glowing pool, points sized for viewing from far away.
    this.fw = { p: new Particles(3000, { size: 0.55, additive: true, map: this.tex.dot, gravity: 2.2, drag: 1.1 }), shells: [], later: [], until: 0, next: 0, rate: 1, newYear: newYearOn() };
    this.fw.p.points.material.toneMapped = false; this.scene.add(this.fw.p.points);
    for (let i = 0; i < 18; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex.puff, transparent: true, depthWrite: false, opacity: 0 }));
      sp.visible = false; this.scene.add(sp);
      this.smoke.push({ sp, life: 0 });
    }
  }
  buildHand() {
    const h = new THREE.Group();
    const rb = (w, hh, d, r, mat, x, y, z) => { const m = new THREE.Mesh(roundedBox(w, hh, d, r, 3), mat); m.position.set(x, y, z); h.add(m); return m; };
    const shell = new THREE.MeshStandardMaterial({ color: '#23272e', roughness: 0.35, metalness: 0.5 });
    const bumper = new THREE.MeshStandardMaterial({ color: '#ff8a3d', roughness: 0.45, metalness: 0.05 });
    shell.userData.envBoost = bumper.userData.envBoost = 1.4;
    // Screen UI drawn once on a canvas: a header, a radar ring and signal bars.
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 160; const c = cv.getContext('2d');
    const gr = c.createLinearGradient(0, 0, 0, 160); gr.addColorStop(0, '#0d3b3a'); gr.addColorStop(1, '#082322'); c.fillStyle = gr; c.fillRect(0, 0, 128, 160);
    c.fillStyle = '#5be0c6'; c.fillRect(10, 10, 108, 16); c.fillStyle = '#082322'; c.font = 'bold 12px monospace'; c.fillText('FIELD SCAN', 22, 22);
    c.strokeStyle = '#5be0c6'; c.lineWidth = 2; for (const r of [14, 26, 38]) { c.beginPath(); c.arc(64, 78, r, 0, Math.PI * 2); c.stroke(); }
    c.beginPath(); c.moveTo(64, 78); c.lineTo(98, 58); c.stroke(); c.fillStyle = '#ffd166'; c.beginPath(); c.arc(86, 66, 4, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#5be0c6'; for (let i = 0; i < 6; i++) c.fillRect(14 + i * 17, 148 - (8 + i * 4), 11, 8 + i * 4);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    rb(0.17, 0.25, 0.05, 0.02, bumper, 0, 0, 0);
    rb(0.15, 0.23, 0.055, 0.016, shell, 0, 0, 0.002);
    this.scanScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.118, 0.17), new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 1.2, roughness: 0.15, metalness: 0 }));
    this.scanScreen.position.set(0, 0.012, 0.031); h.add(this.scanScreen);
    rb(0.04, 0.03, 0.03, 0.012, shell, 0, 0.14, -0.005);                         // sensor nub
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.012, 16, 8), new THREE.MeshStandardMaterial({ color: '#ff5a4f', emissive: new THREE.Color('#ff3b30'), emissiveIntensity: 2 }));
    lens.position.set(0, 0.155, -0.005); h.add(lens);
    // Gloved hand holding it from below
    const gm = new THREE.Mesh(gloveGeo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 })); h.add(gm);
    h.position.set(0.3, -0.27, -0.62); h.scale.setScalar(0.55); h.rotation.set(0.2, -0.4, 0.08);
    this.camera.add(h); this.hand = h;
    const box = new THREE.Group();
    const b = new THREE.Mesh(roundedBox(0.42, 0.3, 0.34, 0.02, 2), this.mat('#c98d53')); box.add(b);
    const tape = new THREE.Mesh(this.geo, this.mat('#ffd27a')); tape.scale.set(0.07, 0.305, 0.345); box.add(tape);
    box.position.set(0, -0.36, -0.75); box.scale.setScalar(0.8); box.visible = false;
    this.camera.add(box); this.carryBox = box;
  }
  buildBeacon() {
    const g = new THREE.Group();
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.34, 18, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#ffcf6a', transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    beam.position.y = 9; g.add(beam);
    const arrowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.7, 0.6), fog: false });
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.55, 4), arrowMat);
    arrow.rotation.x = Math.PI; g.add(arrow);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.7, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
    ring.position.y = 0.06; g.add(ring);
    g.visible = false; this.scene.add(g);
    this.beacon = { g, beam, arrow, ring };
  }

  // ---------- people: pedestrians, assistants, shipping clerk ----------
  person({ shirt, pants = '#2b3a55', skin = '#e8b48e', hair = '#2b211c', vest = null, hat = null, kid = false, gait = null, seed = null, style = null, hairStyle = null, glasses = false, beard = false }) {
    const g = new THREE.Group(); g.userData.person = true;
    this.personSeed = (this.personSeed || 0) + 1;
    const G = personGeos({ shirt, pants, skin, hair, vest, hat, seed: seed ?? this.personSeed * 7 + 3, hi: this.roundOK, style, hairStyle, glasses, beard });
    const M = this.vcMat(0.78, 0), EM = this.vcMat(0.25, 0);
    const mesh = (geo, parent, x, y, z, mat = M) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
    mesh(G.pelvis, g, 0, 0, 0);
    // Hips → knees and shoulders → elbows are separate pivots so walks bend at the knee and arms swing naturally.
    const knees = [], elbows = [];
    const legs = [-0.095, 0.095].map(x => { const hip = new THREE.Group(); hip.position.set(x, 0.9, 0); g.add(hip); mesh(G.thigh, hip, 0, 0, 0); const k = new THREE.Group(); k.position.y = -0.44; hip.add(k); mesh(G.shin, k, 0, 0, 0); knees.push(k); return hip; });
    const torso = mesh(G.torso, g, 0, 0.96, 0);
    const arms = [-1, 1].map(sx => { const sh = new THREE.Group(); sh.position.set(sx * 0.215, 1.42, 0); g.add(sh); mesh(G.upper, sh, 0, 0, 0); const el = new THREE.Group(); el.position.y = -0.29; el.rotation.x = 0.15; sh.add(el); mesh(sx < 0 ? G.foreL : G.fore, el, 0, 0, 0); elbows.push(el); return sh; });
    // The head sits on its own pivot so it can turn, nod and look down at a phone.
    const hg = new THREE.Group(); hg.position.set(0, 1.66, 0); g.add(hg);
    const head = mesh(G.head, hg, 0, 0, 0);
    // Face parts are kept so people can blink, raise their brows and move their mouths when they talk.
    const eyes = [-1, 1].map(x => mesh(G.eye, hg, x * 0.05, 0.025, -0.118, EM));
    const brows = [-1, 1].map(x => { const b = mesh(G.brow, hg, x * 0.05, 0.085, -0.127); b.rotation.z = x * 0.1; return b; });
    const mouth = mesh(G.mouth, hg, 0, -0.085, -0.121);
    for (const m of [...eyes, ...brows, mouth]) { m.castShadow = false; m.userData.base = m.scale.clone(); }
    if (hat) {
      const dome = new THREE.Mesh(this.hatGeo ||= new THREE.SphereGeometry(0.172, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), this.mat(hat, null, { rough: 0.45 }));
      dome.scale.y = 0.82; dome.position.y = 0.085; dome.castShadow = true; hg.add(dome);
      const brim = new THREE.Mesh(this.brimGeo ||= roundedBox(0.36, 0.022, 0.4, 0.01, 2), this.mat(hat, null, { rough: 0.45 })); brim.position.set(0, 0.088, -0.045); hg.add(brim);
    }
    const phone = new THREE.Mesh(this.phoneGeo ||= roundedBox(0.07, 0.13, 0.012, 0.006, 2), this.mat('#1b1f26', null, { rough: 0.3, metal: 0.4 })); phone.position.set(0, -0.34, -0.05); phone.visible = false; elbows[1].add(phone);
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9).rotateX(-Math.PI / 2), this.blobMat ||= new THREE.MeshBasicMaterial({ map: this.tex.blob, transparent: true, depthWrite: false }));
    blob.position.y = 0.04; g.add(blob);
    if (kid) { g.scale.setScalar(0.72); hg.scale.setScalar(1.18); }
    this.scene.add(g); this.cullable(g);
    return { g, legs, knees, arms, elbows, torso, head, hg, phone, eyes, brows, mouth, phase: Math.random() * 6, lift: 0, gait: gait || GAITS[Math.floor(Math.random() * GAITS.length)],
      blinkT: 1 + Math.random() * 4, speak: 0, open: 0, browUp: 0, walkAmt: 0 };
  }
  // People and vehicles are made of many small parts, so hide the ones far from the camera (the fog hides them
  // anyway). Groups whose visibility the game sets every frame (own) are only ever hidden here, never shown.
  cullable(g, own = false, o = {}) { (this.cullList ||= []).push({ g, own, ...o }); }
  cullFar(cam) {
    const R2 = (this.cine ? 70 : 46) ** 2, cx = cam.position.x, cz = cam.position.z;
    for (const c of this.cullList || []) {
      const near = ((c.x ?? c.g.position.x) - cx) ** 2 + ((c.z ?? c.g.position.z) - cz) ** 2 <= (c.r ? c.r * c.r : R2);
      if (c.own) { if (!near) c.g.visible = false; } else c.g.visible = near && !c.g.userData.away;
    }
  }
  pose3(p, x, z, yaw) { p.g.position.x = x; p.g.position.z = -z; p.g.rotation.y = -yaw; }
  // Walk cycle, idle sway, breathing, blinking and talking. Raising an arm forward is a positive x rotation.
  // Everything here is the default pose for the frame: updatePeople layers gestures on top afterwards.
  animate(p, dt, speed, work = 0) {
    const k = Math.min(1, dt * 10), G = p.gait, t = this.t;
    p.walkAmt += ((speed > 0.05 ? Math.min(1, speed / 1.3) : 0) - p.walkAmt) * Math.min(1, dt * 7);
    const W = p.walkAmt;
    if (speed > 0.05) p.phase += dt * speed * 5.2 * G.cad;
    const s = Math.sin(p.phase), c = Math.cos(p.phase);
    if (W > 0.02) {
      const a = s * W * 0.6 * G.stride;
      p.legs[0].rotation.x = a; p.legs[1].rotation.x = -a;
      p.arms[0].rotation.x = -a * 0.8 * G.swing; p.arms[1].rotation.x = a * 0.8 * G.swing;
      // The knee folds while that leg swings forward; elbows bend a little more on the forward swing.
      if (p.knees) { p.knees[0].rotation.x = -(0.08 + Math.max(0, c) * 0.85 * G.stride) * W; p.knees[1].rotation.x = -(0.08 + Math.max(0, -c) * 0.85 * G.stride) * W; }
      if (p.elbows) { p.elbows[0].rotation.x = 0.18 + Math.max(0, -a) * 0.5; p.elbows[1].rotation.x = 0.18 + Math.max(0, a) * 0.5; }
    } else {
      if (p.knees) for (const k of p.knees) k.rotation.x *= 0.85;
      if (p.elbows) for (const e of p.elbows) e.rotation.x += (0.15 - e.rotation.x) * 0.15;
      for (const l of p.legs) l.rotation.x *= 0.85;
      p.arms[0].rotation.x *= 0.85; p.arms[1].rotation.x *= 0.85;
    }
    if (work) { p.arms[1].rotation.x = 1.1 + Math.sin(t * 7 + p.phase) * 0.25 * work; p.arms[0].rotation.x = 0.9 + Math.cos(t * 6 + p.phase) * 0.2 * work; }
    for (const l of [...p.arms, ...p.legs]) l.rotation.z += (0 - l.rotation.z) * k;
    // Hips twist and the shoulders counter-swing; swaggering walkers roll a lot, brisk ones lean in.
    p.torso.rotation.y = s * 0.13 * G.sway * W;
    p.torso.rotation.z = c * 0.035 * G.sway * W;
    p.torso.rotation.x = -0.07 * G.lean * W;
    p.hg.rotation.z = -c * 0.05 * G.sway * W + Math.sin(t * 0.7 + p.phase) * 0.03 * (1 - W);
    // Standing still: a slow weight shift from foot to foot.
    p.g.rotation.x = 0; p.g.rotation.z = Math.sin(t * 0.9 + p.phase) * 0.022 * (1 - W);
    // Breathing, plus a little hop when someone celebrates.
    p.torso.scale.y = 1 + Math.sin(t * 2.2 + p.phase) * 0.014;
    p.g.position.y = Math.abs(s) * 0.05 * G.bounce * W + p.lift + (p.base || 0);
    // Face: blink every few seconds, chatter while speaking, brows up when surprised.
    p.blinkT -= dt;
    if (p.blinkT < -0.13) p.blinkT = 1.5 + Math.random() * 4.5 - (Math.random() < 0.15 ? 1.3 : 0);
    const shut = p.blinkT < 0 ? 0.12 : 1;
    for (const e of p.eyes) e.scale.y = e.userData.base.y * shut;
    p.speak = Math.max(0, p.speak - dt);
    const jaw = Math.max(p.open, p.speak > 0 ? Math.abs(Math.sin(t * 17 + p.phase)) * 0.6 + Math.abs(Math.sin(t * 7.3)) * 0.4 : 0);
    const mb = p.mouth.userData.base;
    p.mouth.scale.y = mb.y * (1 + jaw * 3.2); p.mouth.scale.x = mb.x * (1 - jaw * 0.25);
    p.mouth.position.y = -0.085 - jaw * 0.012;
    for (const b of p.brows) b.position.y = 0.085 + p.browUp * 0.025;
    p.open *= Math.max(0, 1 - dt * 4); p.browUp *= Math.max(0, 1 - dt * 3);
  }
  // Turn the head toward a world yaw (relative to the body), clamped to what a neck can do.
  lookYaw(p, bodyYaw, want, dt, pitch = 0) {
    const rel = clamp(Math.atan2(Math.sin(want - bodyYaw), Math.cos(want - bodyYaw)), -1.1, 1.1);
    const k = Math.min(1, dt * 5);
    p.hg.rotation.y += (-rel - p.hg.rotation.y) * k;
    p.hg.rotation.x += (pitch - p.hg.rotation.x) * k;
  }
  buildPeople() {
    const r = rng(77);
    const folk = FOLK.slice(0, this.game.quality === 'low' ? 4 : FOLK.length).map(f => ({ name: f.name, role: 'local', extra: true, lane: [f.at], look: f.look, speed: 1.0 }));
    this.npcs = [...NPCS, ...folk].map((n, i) => {
      const p = this.person({ shirt: n.look?.shirt || SHIRTS[i % SHIRTS.length], pants: n.look?.pants || PANTS[i % PANTS.length], skin: SKINS[Math.floor(r() * SKINS.length)], hair: HAIRS[Math.floor(r() * HAIRS.length)], hat: n.hat || (i % 3 === 1 ? ['#1d2a36', '#e04f5f', '#2f7bd6'][i % 3] : null), kid: n.kid, gait: GAITS[n.kid ? 1 : Math.floor(r() * GAITS.length)], seed: i * 13 + 5, glasses: i % 5 === 2, beard: i % 6 === 3, style: { jogger: 'tee', courier: 'jacket', mayor: 'jacket', guard: 'long', coach: 'hoodie', kid: 'hoodie', postie: 'long', mechanic: 'long', artist: 'tee' }[n.role] || null });
      for (const m of [p.torso, p.head]) { m.userData.station = { kind: 'npc', id: i }; this.pickables.push(m); }
      const [x, z] = n.lane[0];
      return { ...n, id: i, i: 1, dir: 1, x, z, yaw: 0, p, speed: n.speed || 1.05 + r() * 0.4, wait: r() * 2, talk: 0, say: '', sayT: 0, idle: '', idleT: 0, chat: 0, mate: -1, chatCd: 4 + r() * 10, cheer: 0, greetCd: 0, wave: 0, hit: 0, laugh: 0 };
    });
    // Umbrellas for wet days: most pedestrians carry one, opened when it rains (or snows hard).
    const UMB = ['#d8343f', '#2f6fb0', '#ffcc33', '#2a2f38', '#3fae6a', '#bc5cc9'];
    this.npcs.forEach((n, i) => {
      if (i % 4 === 3) return;
      const u = new THREE.Group(); u.position.set(0.2, 0, -0.06); u.visible = false; n.p.g.add(u);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.0, 6), this.mat('#2b2f36', null, { metal: 0.6, rough: 0.4 })); shaft.position.y = 1.72; u.add(shaft);
      const top = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.3, 8, 1, true), new THREE.MeshStandardMaterial({ color: UMB[i % UMB.length], roughness: 0.45, side: THREE.DoubleSide }));
      top.position.y = 2.28; top.castShadow = true; u.add(top); this.enhance(top.material);
      n.p.umb = u;
    });
    // Winter wear: knitted scarves for everyone, and a bobble beanie for anyone without a hat.
    const KNIT = ['#d8343f', '#2f7bd6', '#3fae6a', '#ffd24a', '#f4f4f4', '#bc5cc9', '#ff8a3d'];
    const KG = knitGeos();
    this.npcs.forEach((n, i) => {
      const a = KNIT[(i * 3) % KNIT.length], b = KNIT[(i * 5 + 2) % KNIT.length], w = [];
      const scarf = new THREE.Mesh(KG.wrap, this.mat(a, null, { rough: 0.95 })); scarf.rotation.x = Math.PI / 2; scarf.scale.set(1.25, 0.9, 1); scarf.position.y = 1.5; n.p.g.add(scarf); w.push(scarf);
      const tail = new THREE.Mesh(KG.tail, this.mat(a, null, { rough: 0.95 })); tail.position.set(0.09, 1.3, -0.16); tail.rotation.set(-0.12, 0, 0.08); n.p.g.add(tail); w.push(tail);
      if (!(n.hat || i % 3 === 1)) {
        const bn = new THREE.Mesh(KG.beanie, this.mat(b, null, { rough: 0.95 })); bn.position.y = 0.075; bn.scale.set(0.94, 0.98, 0.98); n.p.hg.add(bn); w.push(bn);
        const pom = new THREE.Mesh(KG.pom, this.mat(a, null, { rough: 1 })); pom.position.y = 0.345; pom.scale.setScalar(0.075); n.p.hg.add(pom); w.push(pom);
      }
      for (const m of w) m.visible = false;
      n.p.winter = w;
    });
    this.workers = [];
    this.clerk = { p: this.person({ shirt: '#3fc4ad', pants: '#24304a', skin: '#d9a17a', hat: '#ff9b54', style: 'tee', seed: 401 }), wave: 0 };
    this.cullList.at(-1).own = true;
    this.pose3(this.clerk.p, 4.3, -26.85, 0); this.santaHat(this.clerk.p);
    this.buildDog();
    this.chatterT = 6;
    // Town life: places to go and a routine for everyone (life.js).
    buildSpots(this, this.promBenches);
    initLife(this);
  }
  // Biscuit the dog trots along behind Dana; walk up and press E to pet him.
  buildDog() {
    const g = new THREE.Group(), D = dogGeos(), dm = this.vcMat(0.85, 0);
    const part = (geo, parent, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, dm); m.position.set(x, y, z); parent.add(m); m.castShadow = true; m.userData.station = { kind: 'dog' }; this.pickables.push(m); return m; };
    const body = part(D.body, g);
    const head = new THREE.Group(); head.position.set(0, 0.62, -0.36); g.add(head); part(D.head, head);
    const legs = [[-0.085, -0.17, 0], [0.085, -0.17, 0], [-0.085, 0.18, 1], [0.085, 0.18, 1]].map(([x, z, bk]) => { const hip = new THREE.Group(); hip.position.set(x, 0.32, z); g.add(hip); part(bk ? D.back : D.front, hip); return hip; });
    const tail = new THREE.Group(); tail.position.set(0, 0.5, 0.3); g.add(tail); part(D.tail, tail);
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.9).rotateX(-Math.PI / 2), this.blobMat); blob.position.y = 0.04; g.add(blob);
    this.scene.add(g);
    void body;
    this.cullable(g);
    this.dog = { g, head, legs, tail, x: -25, z: 1.2, yaw: 0, phase: 0, pet: 0, sit: 0, say: '', sayT: 0, barkCd: 0, zoom: 0, za: 0, zc: [0, 0], cineRun: null, name: 'Biscuit' };
  }
  petDog() { const d = this.dog; if (!d) return; d.pet = 2.4; d.say = '❤️ Woof!'; d.sayT = 2.2; this.sparks.burst(d.x, 1, d.z, ['#ff7aa8', '#ffd1e0'], 24, 1.2, 2, 0.8); }
  updateDog(dt) {
    const d = this.dog, o = this.npcs[0], P = this.pose; if (!d || !o) return;
    // Follow a spot just behind the owner; sit when she stops.
    const tx = o.x - Math.sin(o.yaw) * 1.1 + Math.cos(o.yaw) * 0.5, tz = o.z - Math.cos(o.yaw) * 1.1 - Math.sin(o.yaw) * 0.5;
    const dx = tx - d.x, dz = tz - d.z, dist = Math.hypot(dx, dz);
    let speed = 0;
    // Fetch: run to a snowball that landed nearby, then bring it back to the player.
    const F = d.fetch;
    if (F) {
      F.t += dt;
      const gx = F.phase === 'go' ? F.x : P.x - Math.sin(P.yaw) * -0.9, gz = F.phase === 'go' ? F.z : P.z - Math.cos(P.yaw) * -0.9;
      const fx = gx - d.x, fz = gz - d.z, fd = Math.hypot(fx, fz);
      if (F.t > 14) { d.fetch = null; if (d.ball) d.ball.visible = false; }
      else if (fd > (F.phase === 'go' ? 0.35 : 0.8)) {
        speed = Math.min(4.6, fd * 3); const st = Math.min(fd, speed * dt);
        d.x += fx / fd * st; d.z += fz / fd * st;
        const want = Math.atan2(fx, fz); d.yaw += Math.atan2(Math.sin(want - d.yaw), Math.cos(want - d.yaw)) * Math.min(1, dt * 10);
      } else if (F.phase === 'go') {
        F.phase = 'back'; F.t = 0;
        if (!d.ball) { d.ball = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), new THREE.MeshStandardMaterial({ color: '#f4f8ff', roughness: 0.9 })); this.scene.add(d.ball); }
        d.ball.visible = true;
      } else {
        d.fetch = null; d.ball.visible = false; d.pet = 1.6; d.fetches = (d.fetches || 0) + 1;
        d.say = ['🐾 Again! Again!', '🐾 Woof! Throw it!', '🐾 *drops snowball*', '🐾 Arf! Best game!'][d.fetches % 4]; d.sayT = 2;
        this.confetti.burst(d.x, 0.2, d.z, ['#ffffff', '#e6eefc'], 8, 1.2, 1.6, 0.4);
        this.game.onFetch?.(d.fetches);
      }
      if (d.ball?.visible) d.ball.position.set(d.x + Math.sin(d.yaw) * 0.42, 0.36 + (speed > 0.1 ? Math.abs(Math.sin(d.phase)) * 0.05 : 0), -(d.z + Math.cos(d.yaw) * 0.42));
    }
    if (F) { /* fetching: handled above */ }
    else if (d.pet > 0) { d.pet -= dt; const want = Math.atan2(P.x - d.x, P.z - d.z); d.yaw += Math.atan2(Math.sin(want - d.yaw), Math.cos(want - d.yaw)) * Math.min(1, dt * 6); }
    else if (d.zoom > 0 || d.cineRun) {
      // Zoomies: tear around in a tight loop (or, in a cutscene, sprint straight through the shot).
      let gx, gz;
      if (d.cineRun) { const R = d.cineRun; R.t += dt; const q = Math.min(1, R.t / R.dur); gx = R.a[0] + (R.b[0] - R.a[0]) * q; gz = R.a[1] + (R.b[1] - R.a[1]) * q; if (R.t === dt) { d.x = R.a[0]; d.z = R.a[1]; } if (q >= 1) d.cineRun = null; }
      else { d.zoom -= dt; d.za += dt * 4.4; gx = d.zc[0] + Math.cos(d.za) * 1.4; gz = d.zc[1] + Math.sin(d.za) * 1.4; }
      const zx = gx - d.x, zz = gz - d.z, zd = Math.hypot(zx, zz) || 1e-3;
      speed = Math.min(7, zd * 12); const st = Math.min(zd, speed * dt);
      d.x += zx / zd * st; d.z += zz / zd * st; speed = Math.max(speed, 5);
      const want = Math.atan2(zx, zz); d.yaw += Math.atan2(Math.sin(want - d.yaw), Math.cos(want - d.yaw)) * Math.min(1, dt * 14);
    }
    else if (dist > 0.25) {
      speed = Math.min(o.speed * 1.35, dist * 2.2); const st = Math.min(dist, speed * dt);
      d.x += dx / dist * st; d.z += dz / dist * st;
      const want = Math.atan2(dx, dz); d.yaw += Math.atan2(Math.sin(want - d.yaw), Math.cos(want - d.yaw)) * Math.min(1, dt * 8);
    }
    d.sit += ((speed < 0.1 && d.pet <= 0 ? 1 : 0) - d.sit) * Math.min(1, dt * 3);
    d.phase += dt * (speed * 9 + 0.0);
    const a = speed > 0.1 ? Math.sin(d.phase) * 0.6 : 0;
    d.legs[0].rotation.x = a; d.legs[3].rotation.x = a; d.legs[1].rotation.x = -a; d.legs[2].rotation.x = -a - d.sit * 1.2; d.legs[3].rotation.x -= d.sit * 1.2;
    d.g.rotation.x = 0; d.g.position.y = speed > 0.1 ? Math.abs(Math.sin(d.phase)) * 0.05 : 0;
    d.tail.rotation.y = Math.sin(this.t * (d.pet > 0 || d.zoom > 0 ? 22 : speed > 0.1 ? 10 : Math.hypot(P.x - d.x, P.z - d.z) < 3 ? 16 : 5)) * (d.pet > 0 ? 0.8 : 0.45);
    d.head.rotation.x = d.sit * 0.15 + (d.pet > 0 ? Math.sin(this.t * 8) * 0.12 : 0);
    // Head tilt when the player stands close; the odd burst of zoomies.
    const dPl = Math.hypot(P.x - d.x, P.z - d.z);
    d.head.rotation.z += ((d.sit > 0.6 && dPl < 4 ? Math.sin(this.t * 0.8) * 0.35 : 0) - d.head.rotation.z) * Math.min(1, dt * 4);
    if (!d.zoom && !F && d.sit > 0.8 && dPl < 8 && Math.random() < dt / 30) { d.zoom = 3.2; d.zc = [d.x, d.z]; d.za = 0; d.say = '🐾 ZOOMIES!!'; d.sayT = 2; }
    if (d.zoom < 0) d.zoom = 0;
    // Bark at the player now and then when close by.
    d.barkCd -= dt; d.sayT -= dt;
    if (d.barkCd <= 0 && Math.hypot(P.x - d.x, P.z - d.z) < 3.2) { d.barkCd = 14 + Math.random() * 10; d.say = Math.random() < 0.5 ? 'Woof!' : '🐾 Arf!'; d.sayT = 1.8; }
    d.g.position.x = d.x; d.g.position.z = -d.z; d.g.rotation.y = -d.yaw;
  }
  talk(id, line) { const n = this.npcs[id]; if (n) { n.talk = Math.max(4.5, line ? 2 + line.length * 0.05 : 0); n.wave = 1.1; if (line) { n.say = line; n.sayT = n.talk; } n.chat = 0; } }
  // Everyone nearby celebrates a shipment, level-up or boss win.
  cheer(x, z, r = 14) {
    for (const n of this.npcs || []) if (x == null || Math.hypot(n.x - x, n.z - z) < r) { n.cheer = 1.4 + Math.random() * 0.6; if (Math.random() < 0.6) { n.say = CHEERS[Math.floor(Math.random() * CHEERS.length)]; n.sayT = 1.8; } }
    for (const w of this.workers || []) if (x == null || Math.hypot(w.x - x, w.z - z) < r) w.cheer = 1.4;
    if (this.dog && (x == null || Math.hypot(this.dog.x - x, this.dog.z - z) < r)) { this.dog.pet = Math.max(this.dog.pet, 1.2); this.dog.say = 'Woof! Woof!'; this.dog.sayT = 1.5; }
  }
  // Holidays: a floppy Santa hat over whatever the crew normally wears.
  santaHat(p) {
    if (!holidayOn()) return;
    const red = this.santaRed ||= this.mat('#d8263a', null, { rough: 0.8 }), white = this.santaWhite ||= this.mat('#f6f4ef', null, { rough: 1 });
    const g = new THREE.Group(); g.position.y = 0.13; p.hg.add(g);
    const cone = new THREE.Mesh(this.santaCone ||= new THREE.ConeGeometry(0.2, 0.42, 14), red); cone.position.set(0, 0.2, 0.03); cone.rotation.x = 0.55; g.add(cone);
    const brim = new THREE.Mesh(this.santaBrim ||= new THREE.TorusGeometry(0.19, 0.055, 8, 18), white); brim.rotation.x = Math.PI / 2; g.add(brim);
    const pom = new THREE.Mesh(this.pomGeo ||= new THREE.SphereGeometry(0.06, 8, 6), white); pom.position.set(0, 0.33, 0.21); g.add(pom);
  }
  say(n, text, t = 4) { n.say = text; n.sayT = t; }
  updatePeople(dt) {
    const p = this.pose, night = (this.night || 0) > 0.5;
    const npcs = this.npcs;
    const wet = (this.wx?.rain || 0) > 0.3 || (this.wx?.snow || 0) > 0.75;
    for (const n of npcs) if (n.p.umb) n.p.umb.visible = wet;
    const cold = this.holidayOn || (this.wx?.snow || 0) > 0.2;
    if (cold !== this.dressedCold) { this.dressedCold = cold; for (const n of npcs) for (const m of n.p.winter || []) m.visible = cold; }
    // Pedestrians who cross paths sometimes stop for a quick chat.
    for (const n of npcs) n.chatCd -= dt;
    for (let i = 0; i < npcs.length; i++) for (let j = i + 1; j < npcs.length; j++) {
      const a = npcs[i], b = npcs[j];
      if (a.chat > 0 || b.chat > 0 || a.talk > 0 || b.talk > 0 || a.chatCd > 0 || b.chatCd > 0 || a.kid !== b.kid && Math.random() < 0.5) continue;
      if (Math.hypot(a.x - b.x, a.z - b.z) < 1.9) {
        a.chatCd = b.chatCd = 25 + Math.random() * 20;
        if (Math.random() < 0.55) {
          const lines = SMALLTALK[Math.floor(Math.random() * SMALLTALK.length)], dur = 5 + Math.random() * 2;
          a.chat = b.chat = dur; a.mate = j; b.mate = i;
          this.say(a, lines[0], 2.6); b.pending = { text: lines[1], at: dur - 2.6 };
        }
      }
    }
    // Ambient chatter: someone near the player comments on what is going on.
    this.chatterT -= dt;
    if (this.chatterT <= 0) {
      this.chatterT = 7 + Math.random() * 8;
      const near = npcs.filter(n => !n.sayT || n.sayT <= 0).filter(n => Math.hypot(n.x - p.x, n.z - p.z) < 13 && n.talk <= 0);
      const n = near[Math.floor(Math.random() * near.length)];
      const line = n && this.game.chatter?.(n);
      if (line) this.say(n, line, 2.5 + line.length * 0.045);
    }
    const show = this.fw && this.fw.until > this.t, cold2 = cold && (this.wx?.snow || 0) > 0.2;
    const ctx = lifeCtx(this), pv = this.vel ? Math.hypot(this.vel.x, this.vel.z) : 0;
    for (const n of npcs) {
      if (n.mode === 'away') { stepLife(this, n, dt, ctx); if (n.mode === 'away') continue; }
      let speed = 0, pitch = 0, lookAt = null;
      const P = n.p, t = this.t;
      const dP = Math.hypot(p.x - n.x, p.z - n.z), toP = Math.atan2(p.x - n.x, p.z - n.z);
      n.sayT -= dt; n.greetCd -= dt;
      // Sprinting into someone knocks them back a step; standing in their face for a while gets a look.
      if (dP < 0.7 && pv > 5 && !(n.hit > 0) && !n.seated) { n.hit = 0.8; n.talk = 0; this.say(n, LIFE_LINES.bump[Math.floor(Math.random() * LIFE_LINES.bump.length)], 1.8); n.mood = -1; }
      if (dP < 0.95 && pv < 0.4 && n.talk <= 0) { n.close = (n.close || 0) + dt; if (n.close > 3.5) { n.close = -12; P.browUp = 1; this.say(n, LIFE_LINES.space[Math.floor(Math.random() * LIFE_LINES.space.length)], 2); } }
      else if (n.close > 0) n.close = 0; else if (n.close < 0) n.close = Math.min(0, n.close + dt);
      if (n.sayT > 0 && n.say !== n.saidLast) { n.saidLast = n.say; P.speak = Math.min(2.4, 0.5 + n.say.length * 0.05); P.browUp = 0.6; }
      if (n.sayT <= 0) n.saidLast = '';
      if (n.pending && n.chat > 0 && n.chat <= n.pending.at) { this.say(n, n.pending.text, 2.6); n.pending = null; const m = npcs[n.mate]; if (m && Math.random() < 0.4) m.laugh = 1.3; }
      if (n.cheer > 0) {
        n.cheer -= dt;
        P.lift = Math.abs(Math.sin(n.cheer * 9)) * 0.22;
        lookAt = toP;
      } else P.lift *= 0.8;
      if (n.hit > 0) n.hit -= dt;
      if (n.laugh > 0) n.laugh -= dt;
      if (n.hit > 0) { /* staggering after a snowball: stays put */ }
      else if (n.talk > 0) {
        n.talk -= dt;
        if (!n.seated) n.yaw += Math.atan2(Math.sin(toP - n.yaw), Math.cos(toP - n.yaw)) * Math.min(1, dt * 6);
        lookAt = toP;
      } else if (n.chat > 0) {
        n.chat -= dt;
        const m = npcs[n.mate], want = Math.atan2(m.x - n.x, m.z - n.z);
        if (!n.seated) n.yaw += Math.atan2(Math.sin(want - n.yaw), Math.cos(want - n.yaw)) * Math.min(1, dt * 5);
        lookAt = want;
        if (n.sayT <= 0) pitch = Math.sin(t * 5 + n.id) * 0.09;   // listening: nod along
      } else if (n.wait > 0) {
        n.wait -= dt; n.idleT += dt;
        if (n.idle === 'look') lookAt = n.yaw + Math.sin(n.idleT * 1.3) * 1.0;
        if (n.idle === 'phone') pitch = -0.45;
        if (n.idle === 'watch') { pitch = -0.5; lookAt = n.yaw - 0.45; }
        if (n.idle === 'yawn') pitch = 0.35 * Math.sin(Math.min(1, n.idleT / 2.4) * Math.PI);
        if (n.idle === 'sneeze') pitch = n.idleT < 0.9 ? n.idleT * 0.4 : n.idleT < 1.3 ? -0.45 : 0;
        if (n.idle === 'sky') pitch = 0.6;
      } else if (stepLife(this, n, dt, ctx)) {
        speed = n.spd; if (n.look != null) lookAt = n.look; if (n.pitch) pitch = n.pitch;
      } else {
        const [tx, tz] = n.lane[n.i], dx = tx - n.x, dz = tz - n.z, d = Math.hypot(dx, dz);
        if (d < 0.15) {
          if (n.loop) n.i = (n.i + 1) % n.lane.length;
          else { if (n.i + n.dir >= n.lane.length || n.i + n.dir < 0) n.dir *= -1; n.i += n.dir; }
          if (Math.random() < 0.5) {
            const pool = cold2 ? IDLES.concat('shiver', 'shiver') : night ? IDLES.concat('sky') : IDLES;
            n.idle = pool[Math.floor(Math.random() * pool.length)]; n.idleT = 0; n.idleSaid = false;
            n.wait = { dance: 4.5, jacks: 3.6, yawn: 3, sneeze: 2.2 }[n.idle] || 2 + Math.random() * 4;
          }
        } else {
          const ahead = dP < 1.1 && (p.x - n.x) * dx + (p.z - n.z) * dz > 0;
          speed = ahead ? 0 : n.speed * (night ? 0.85 : 1);
          n.x += dx / d * speed * dt; n.z += dz / d * speed * dt;
          const want = Math.atan2(dx, dz);
          n.yaw += Math.atan2(Math.sin(want - n.yaw), Math.cos(want - n.yaw)) * Math.min(1, dt * 8);
          if (ahead && n.greetCd <= 0) { n.greetCd = 30; this.say(n, 'Pardon me!', 1.6); }
        }
      }
      // Fireworks overhead: stop and look up.
      if (show && lookAt == null && n.talk <= 0) { pitch = 0.55; speed *= 0.3; }
      // Friends call your name from farther away, and anyone with news shares it as you pass.
      if (dP < 8 && n.greetCd <= 0 && n.chat <= 0 && n.talk <= 0 && !(n.hit > 0) && !this.cine) {
        const line = this.game.greet?.(n, dP);
        if (line) { n.greetCd = 45 + Math.random() * 25; n.wave = 1.4; lookAt = toP; this.say(n, line, 2.2 + line.length * 0.03); }
      }
      // Notice the player walking up: look over, and wave hello now and then.
      if (lookAt == null && dP < 5 && Math.abs(Math.atan2(Math.sin(toP - n.yaw), Math.cos(toP - n.yaw))) < 1.9) {
        lookAt = toP;
        if (dP < 3.2 && n.greetCd <= 0 && n.chat <= 0) {
          n.greetCd = 35 + Math.random() * 20; n.wave = 1.2;
          const g = GREETS[night ? 'night' : 'day']; this.say(n, g[Math.floor(Math.random() * g.length)], 1.8);
        }
      }
      if (n.laugh > 0) pitch = 0.3;
      if (n.hit > 0) pitch = 0.25;
      this.animate(P, dt, speed);
      this.lookYaw(P, n.yaw, lookAt ?? n.yaw, dt, pitch);
      // Gestures on top of the walk cycle.
      const A = P.arms, L = P.legs, idling = n.wait > 0 && n.talk <= 0 && n.chat <= 0 && n.hit <= 0;
      P.phone.visible = idling && n.idle === 'phone';
      poseLife(this, n, P, t);
      if (P.phone.visible) { A[1].rotation.x = 1.25 + Math.sin(t * 3) * 0.04; A[1].rotation.z = -0.35; }
      if (idling) {
        const f = n.idleT;
        if (n.idle === 'stretch' && f < 1.6) { const q = Math.sin(Math.min(1, f / 1.6) * Math.PI); A[0].rotation.x = A[1].rotation.x = 3 * q; }
        else if (n.idle === 'watch') { A[0].rotation.x = 1.35; A[0].rotation.z = 0.55; if (f > 1.2 && !n.idleSaid && dP < 9) { n.idleSaid = true; if (Math.random() < 0.4) this.say(n, ['Is it that late already?', 'Running behind…', 'Hmm, five more minutes.'][Math.floor(Math.random() * 3)], 2); } }
        else if (n.idle === 'scratch') { A[1].rotation.x = 2.55 + Math.sin(t * 16) * 0.12; A[1].rotation.z = -0.55; P.hg.rotation.z += 0.18; }
        else if (n.idle === 'dance') {
          const b = t * 7.5 + n.id, beat = Math.floor(b / Math.PI) & 1;
          P.lift = Math.abs(Math.sin(b)) * 0.1;
          A[0].rotation.x = beat ? 2.8 : 0.4; A[0].rotation.z = beat ? -0.5 : -0.2;
          A[1].rotation.x = beat ? 0.4 : 2.8; A[1].rotation.z = beat ? 0.2 : 0.5;
          L[0].rotation.z = -Math.max(0, Math.sin(b)) * 0.3; L[1].rotation.z = Math.max(0, -Math.sin(b)) * 0.3;
          P.torso.rotation.y = Math.sin(b) * 0.25; P.g.rotation.z = Math.sin(b) * 0.06;
          if (!n.idleSaid && dP < 10) { n.idleSaid = true; if (Math.random() < 0.6) this.say(n, ['🎶 ♪♫', '🕺 Can’t stop, won’t stop', '💃 This song slaps', '🎵 dun dun dun'][Math.floor(Math.random() * 4)], 2.2); }
        }
        else if (n.idle === 'jacks') {
          const q = (1 - Math.cos(t * 8.5 + n.id)) / 2;
          A[0].rotation.z = -2.7 * q; A[1].rotation.z = 2.7 * q; A[0].rotation.x = A[1].rotation.x = 0;
          L[0].rotation.z = -0.28 * q; L[1].rotation.z = 0.28 * q; P.lift = Math.abs(Math.sin(t * 8.5 + n.id)) * 0.12;
          if (!n.idleSaid && dP < 10) { n.idleSaid = true; if (Math.random() < 0.5) this.say(n, ['One! Two! One! Two!', 'Gotta get my steps in 💪', 'Feel the burn!'][Math.floor(Math.random() * 3)], 2); }
        }
        else if (n.idle === 'yawn') { const q = Math.sin(Math.min(1, f / 2.4) * Math.PI); A[0].rotation.x = A[1].rotation.x = 2.9 * q; A[0].rotation.z = -0.4 * q; A[1].rotation.z = 0.4 * q; P.open = Math.max(P.open, q); P.blinkT = Math.min(P.blinkT, q > 0.5 ? -0.01 : P.blinkT); }
        else if (n.idle === 'shiver') { A[0].rotation.x = A[1].rotation.x = 1.15; A[0].rotation.z = 0.95; A[1].rotation.z = -0.95; P.g.rotation.z = Math.sin(t * 46) * 0.025; if (!n.idleSaid && dP < 9) { n.idleSaid = true; if (Math.random() < 0.5) this.say(n, ['Brrr! 🥶', 'Should’ve brought gloves…', 'My nose is an icicle.'][Math.floor(Math.random() * 3)], 2); } }
        else if (n.idle === 'sneeze') {
          if (f > 0.9 && f < 1.3) { P.browUp = 1; P.open = 1; P.g.rotation.x = -0.12; }
          else if (f < 0.9) { P.browUp = f; P.open = f * 0.6; P.g.rotation.x = f * 0.12; }
          if (f > 0.9 && !n.idleSaid) { n.idleSaid = true; if (dP < 12) this.say(n, ['AAH-CHOO! 🤧', 'Achoo!', '*sneezes* ’scuse me!'][Math.floor(Math.random() * 3)], 1.6); }
          A[1].rotation.x = Math.max(A[1].rotation.x, f < 1.4 ? 1.9 : 0); A[1].rotation.z = -0.4;
        }
        else if (n.idle === 'sky') { A[1].rotation.x = 2.4; }
      }
      if (show && n.talk <= 0 && n.hit <= 0 && speed < 0.5) {   // oohs and aahs: clap, or point at the sky
        if (n.id % 3) { const q = Math.abs(Math.sin(t * 9 + n.id)); A[0].rotation.x = A[1].rotation.x = 1.25; A[0].rotation.z = 0.55 - q * 0.5; A[1].rotation.z = -0.55 + q * 0.5; }
        else A[1].rotation.x = 2.5;
        P.open = Math.max(P.open, 0.45);
      }
      // Talking: hands move with the words.
      if (n.sayT > 0 && (n.talk > 0 || n.chat > 0)) { const g = n.id & 1; A[g].rotation.x = 0.7 + Math.sin(t * 5 + n.id) * 0.35; A[g].rotation.z = (g ? -1 : 1) * (0.15 + Math.sin(t * 3.1) * 0.12); }
      else if (n.chat > 0) A[(n.id & 1)].rotation.x = 0.25 + Math.sin(t * 2 + n.id) * 0.1;
      if (n.laugh > 0) { P.g.rotation.x = 0.08; P.open = 0.8; P.torso.rotation.z = Math.sin(t * 28) * 0.06; A[0].rotation.x = A[1].rotation.x = 0.9; A[0].rotation.z = 0.6; A[1].rotation.z = -0.6; if (!n.laughSaid) { n.laughSaid = true; if (Math.random() < 0.5) this.say(n, ['Hahaha! 😂', 'Ha! Classic.', 'LOL 🤣'][Math.floor(Math.random() * 3)], 1.4); } }
      else n.laughSaid = false;
      if (n.cheer > 0) { A[0].rotation.x = A[1].rotation.x = 2.85; A[0].rotation.z = -0.3 - Math.sin(t * 18) * 0.15; A[1].rotation.z = 0.3 + Math.sin(t * 18) * 0.15; P.open = 0.7; }
      if (n.hit > 0) {   // knocked back a step, arms flailing
        const q = Math.min(1, n.hit / 0.9);
        P.g.rotation.x = 0.28 * Math.sin(q * Math.PI); P.browUp = 1; P.open = 0.9;
        A[0].rotation.x = 1.6 + Math.sin(t * 30) * 0.5; A[1].rotation.x = 1.6 - Math.sin(t * 30) * 0.5; A[0].rotation.z = -0.8; A[1].rotation.z = 0.8;
      }
      if (n.throw > 0) { n.throw -= dt; const q = 1 - n.throw / 0.6; n.yaw += Math.atan2(Math.sin(toP - n.yaw), Math.cos(toP - n.yaw)) * Math.min(1, dt * 12); A[1].rotation.x = q < 0.5 ? -1.4 * q * 2 : 2.6 - (q - 0.5) * 3; A[1].rotation.z = 0.2; P.g.rotation.x = q < 0.5 ? 0.08 : -0.1; }
      if (n.wave > 0) { n.wave -= dt; A[1].rotation.x = 2.7; A[1].rotation.z = 0.3 + Math.sin(t * 14) * 0.35; }
      this.pose3(P, n.x, n.z, n.yaw);
    }
    this.updateDog(dt);
    // Assistants: one per hire, each tending its own block of four bays.
    const s = this.s;
    while (this.workers.length < s.staff) {
      const k = this.workers.length;
      this.workers.push({ p: this.person({ shirt: '#3b4652', pants: '#24304a', skin: SKINS[(k + 1) % SKINS.length], vest: '#d8ff3c', hat: '#ffcc33', style: 'long', seed: 300 + k }), x: k >= 3 ? 2.2 + (k - 3) * 0.8 : 2 + k * 0.8, z: k >= 3 ? -17 : -23.5, yaw: Math.PI, path: [], wait: 0.5 + k, bay: -1, name: ['Sam', 'Ana', 'Kofi'][k] || 'Crew', say: '', sayT: 0, cheer: 0 });
      this.santaHat(this.workers.at(-1).p);
      if (k >= 3) this.workers.at(-1).p.base = LOFT.y;   // assistants 4 and 5 work upstairs
    }
    while (this.workers.length > s.staff) this.scene.remove(this.workers.pop().p.g);
    this.workers.forEach((w, k) => {
      let speed = 0, work = 0;
      w.sayT -= dt;
      if (w.wait > 0) { w.wait -= dt; work = w.bay >= 0 && s.machines[w.bay]?.job ? 1 : 0.3; if (w.face != null) w.yaw += Math.atan2(Math.sin(w.face - w.yaw), Math.cos(w.face - w.yaw)) * Math.min(1, dt * 6); }
      else if (!w.path.length) this.planWorker(w, k);
      else {
        const [tx, tz] = w.path[0], dx = tx - w.x, dz = tz - w.z, d = Math.hypot(dx, dz);
        if (d < 0.12) {
          w.path.shift();
          if (!w.path.length) {
            w.wait = 2.5 + Math.random() * 3.5;
            const ready = s.orders.some(o => o.bay === w.bay && o.status === 'Ready'), m = s.machines[w.bay];
            if (Math.hypot(p.x - w.x, p.z - w.z) < 12 && Math.random() < 0.45) this.say(w, ready ? `Bay ${String(w.bay + 1).padStart(2, '0')}’s box is ready to ship!` : m?.jam > Date.now() ? 'This one’s jammed, boss!' : m?.job ? ['Looking good.', 'Nice layers 👌', 'Nozzle’s nice and hot.', 'Almost there…'][Math.floor(Math.random() * 4)] : 'This bay needs a job.', 2.6);
          }
        } else {
          speed = 1.7; const st = Math.min(d, speed * dt);
          w.x += dx / d * st; w.z += dz / d * st;
          const want = Math.atan2(dx, dz);
          w.yaw += Math.atan2(Math.sin(want - w.yaw), Math.cos(want - w.yaw)) * Math.min(1, dt * 9);
        }
      }
      this.animate(w.p, dt, speed, w.cheer > 0 ? 0 : work);
      if (w.cheer > 0) { w.cheer -= dt; w.p.lift = Math.abs(Math.sin(w.cheer * 9)) * 0.2; w.p.arms[0].rotation.x = w.p.arms[1].rotation.x = 2.85; w.p.open = 0.7; } else w.p.lift *= 0.8;
      if (w.sayT > 0 && w.say !== w.saidLast) { w.saidLast = w.say; w.p.speak = 0.5 + w.say.length * 0.05; }
      this.lookYaw(w.p, w.yaw, w.yaw, dt, work > 0.5 ? -0.25 : 0);
      this.pose3(w.p, w.x, w.z, w.yaw);
    });
    const c = this.clerk;
    c.p.g.visible = !!s.clerk;
    if (c.p.g.visible) {
      this.animate(c.p, dt, 0, 0);
      this.lookYaw(c.p, 0, Math.hypot(p.x - 4.3, p.z + 26.85) < 6 ? Math.atan2(p.x - 4.3, p.z + 26.85) : Math.sin(this.t * 0.4) * 0.6, dt);
      if (c.wave > 0) { c.wave -= dt; c.p.arms[1].rotation.x = 2.6; c.p.arms[1].rotation.z = 0.3 + Math.sin(this.t * 14) * 0.35; c.p.speak = Math.max(c.p.speak, 0.3); }
      else { const q = Math.sin(this.t * 0.5) > 0.3; c.p.arms[0].rotation.x = c.p.arms[1].rotation.x = q ? 0.75 + Math.sin(this.t * 13) * 0.08 : c.p.arms[1].rotation.x; if (q) c.p.hg.rotation.x = -0.35; }   // tapping away at the shipping terminal
    }
  }
  planWorker(w, k) {
    const s = this.s, bays = [];
    for (let b = 4 * k; b < Math.min(s.machines.length, 4 * k + 4); b++) bays.push(b);
    let tx, tz, face;
    if (bays.length) {
      const opts = bays.length > 1 ? bays.filter(b => b !== w.bay) : bays;
      const busy = opts.filter(b => s.machines[b].job);
      const pool = busy.length && Math.random() < 0.7 ? busy : opts;
      const b = pool[Math.floor(Math.random() * pool.length)];
      const [bx, bz] = FP_BAYS[b];
      tx = bx + (k % 2 ? 0.6 : -0.6); tz = bz + 1.15; face = Math.PI; w.bay = b;
    } else {
      const spots = k >= 3 ? [[-3, -25.5, Math.PI], [3, -16.5, Math.PI / 2], [6.2, -12.4, 0]] : [[-6.5, -24.9, Math.PI], [1.6, -24.2, Math.PI / 2], [-8.6, -11.6, 0]];
      const sp = spots[Math.floor(Math.random() * spots.length)];
      [tx, tz, face] = sp; w.bay = -1;
    }
    const aisle = x => (x < 0 ? -3.0 : 3.0);
    const pts = [[aisle(w.x), w.z], [aisle(tx), w.z], [aisle(tx), tz], [tx, tz]];
    w.path = pts.filter((q, i) => i === pts.length - 1 || Math.hypot(q[0] - (i ? pts[i - 1][0] : w.x), q[1] - (i ? pts[i - 1][1] : w.z)) > 0.1);
    w.face = face;
  }

  // ---------- dynamic: printers, pad, relics ----------
  refresh() {
    const s = this.s;
    const sig = [s.machines.map(m => m.type + m.lvl).join('/'), s.expanded, s.district.relics.join('/'), s.district.patterns.join('/'), s.district.bossWon, s.supply, s.clerk, s.boost, s.staff, s.loft].join('|');
    if (sig === this.sig) return;
    this.sig = sig;
    this.dyn.clear();
    if (this.cullList) this.cullList = this.cullList.filter(c => !c.dyn);
    this.solids = this.solids.filter(b => !b.dyn);
    this.pickables = this.pickables.filter(m => !m.userData.dyn);
    this.bays = [];
    const D = (x, z, w, d, y, h, col, o = {}) => { const m = this.box(x, z, w, d, y, h, col, { ...o, parent: this.dyn }); if (o.station) m.userData.dyn = true; return m; };
    const shell = c => this.mat(c, null, { rough: 0.45, metal: 0.35 });
    s.machines.forEach((m, i) => this.bays.push(this.buildPrinter(m, i)));
    if (s.machines.length < capacity(s)) {
      const [cx, cz, cy = 0] = FP_BAYS[s.machines.length];
      const st = { kind: 'pad' };
      D(cx - 1.1, cz - 0.9, 2.2, 1.8, cy, 0.06, '#55c77c', { mat: this.mat('#6be895', '#2f8f52', { glow: 0.8 }), station: st, shadow: false });
      D(cx - 0.35, cz - 0.08, 0.7, 0.16, cy + 0.06, 0.04, '#1f4d32'); D(cx - 0.08, cz - 0.35, 0.16, 0.7, cy + 0.06, 0.04, '#1f4d32');
      const sg = this.sign(cx, cz - 0.9, 2.2, 0.5, cy + 2.2, signTexture('BUILD ' + money(costOf(s, 'a1')), { bg: '#163c2a', fg: '#9ff7bf', h: 150, stripe: '#5fd48f' }), 'north', this.dyn);
      sg.userData.station = st; sg.userData.dyn = true; this.pickables.push(sg);
    }
    if (!s.expanded) {
      const st = { kind: 'annex' };
      D(3.6, -21.5, 0.12, 12.6, 0, 1.1, '#e0a33a', { solid: true, station: st });
      for (let z = -21; z < -9; z += 1.2) D(3.55, z, 0.22, 0.6, 0.3, 0.5, '#2b333a');
      const sg = this.sign(3.5, -15, 3.2, 0.6, 1.6, signTexture('ANNEX · ' + money(UPGRADES.expand.cost), { bg: '#2a2540', fg: '#d9c4ff', h: 150, stripe: '#bc9cfc' }), 'west', this.dyn);
      sg.userData.station = st; sg.userData.dyn = true; this.pickables.push(sg);
    }
    if (s.loft) this.buildLoft(D);
    else if (s.expanded) {
      // The Loft for sale: a taped-off stairwell with a sign in the middle aisle.
      const st = { kind: 'loft' };
      for (const [x, z, w, d] of [[-0.95, -18.6, 1.9, 0.08], [-0.95, -10.68, 1.9, 0.08], [-0.95, -18.6, 0.08, 8], [0.87, -18.6, 0.08, 8]]) D(x, z, w, d, 0.02, 0.012, '#f2c14e', { shadow: false });
      D(-0.06, -15.06, 0.12, 0.12, 0, 1.5, '#3a3f4a', { solid: true });
      const sg = this.sign(0, -15.12, 2.6, 0.62, 1.7, signTexture('LOFT · ' + money(UPGRADES.loft.cost), { bg: '#2a2540', fg: '#d9c4ff', h: 150, stripe: '#bc9cfc' }), 'north', this.dyn);
      sg.userData.station = st; sg.userData.dyn = true; this.pickables.push(sg);
      const sg2 = this.sign(0, -15.0, 2.6, 0.62, 1.7, signTexture('LOFT · COMING SOON', { bg: '#2a2540', fg: '#d9c4ff', h: 150, stripe: '#bc9cfc' }), 'south', this.dyn);
      sg2.userData.station = st; sg2.userData.dyn = true; this.pickables.push(sg2);
    }
    this.buildAutomation(D);
    this.relicMeshes = [];
    for (const r of RELICS) {
      if (s.district.relics.includes(r.id)) continue;
      const col = { spool: '#ffd166', tape: '#e04f5f', car: '#ffb05c', token: '#c77dff' }[r.id];
      const m = D(r.x - 0.18, r.z - 0.18, 0.36, 0.36, 0.05, 0.28, col, { mat: this.mat(col, col, { glow: 1.2 }), station: { kind: 'relic', id: r.id } });
      this.relicMeshes.push(m);
    }
  }

  // ---------- the Foundry Loft ----------
  buildLoft(D) {
    const T = this.tex, L = LOFT, Y = L.y, H = L.hole, S = L.stair;
    const steel = this.mat('#5c6873', null, { rough: 0.5, metal: 0.6 }), rail = this.mat('#2b333a', null, { rough: 0.4, metal: 0.6 });
    const floor = this.texMat(T.concrete, '#c4c2bc', { rough: 0.6, metal: 0.05 });
    const lv1 = { lv: 1 };
    // Floor slab (with the stairwell left open) and a steel edge under it.
    for (const [x0, z0, x1, z1] of [[-12, -28, H.x0, L.z1], [H.x1, -28, 12, L.z1], [H.x0, -28, H.x1, H.z0], [H.x0, H.z1, H.x1, L.z1]]) {
      D(x0, z0, x1 - x0, z1 - z0, Y - 0.15, 0.15, '#c4c2bc', { mat: floor, shadow: true });
    }
    D(-12, L.z1 - 0.05, 24, 0.1, Y - 0.4, 0.3, '#5c6873', { mat: steel });
    for (const [x, z, w, d] of [[H.x0 - 0.05, H.z0, 0.1, H.z1 - H.z0], [H.x1 - 0.05, H.z0, 0.1, H.z1 - H.z0], [H.x0, H.z1 - 0.05, H.x1 - H.x0, 0.1]]) D(x, z, w, d, Y - 0.4, 0.3, '#5c6873', { mat: steel });
    // Painted walkway lines upstairs.
    for (const x of [-3.1, 2.96]) D(x, -27.4, 0.14, 18.4, Y + 0.005, 0.01, '#f2c14e', { shadow: false });
    // Upper walls, with a row of windows, up to 9 m; trusses and light panels under the open top.
    const wallM = this.texMat(T.brick, '#ffffff');
    for (const [x, z, w, d] of [[-12, -28, 0.3, 20], [11.7, -28, 0.3, 20], [-12, -28, 24, 0.3], [-12, -8.3, 24, 0.3]]) D(x, z, w, d, 5.2, 3.8, '#ffffff', { tex: T.brick, tile: 1.6, mat: wallM });
    const glass = this.mat('#3a5566', '#1a3040', { rough: 0.05, metal: 0.8, glow: 0.35 }); glass.userData.envBoost = 2.2;
    for (let z = -26; z < -9; z += 4) for (const x of [-11.69, 11.64]) D(x, z, 0.05, 2.4, 6.4, 1.5, '#fff', { mat: glass });
    for (let x = -9; x < 10; x += 6) D(x, -8.33, 2.4, 0.05, 6.4, 1.5, '#fff', { mat: glass });
    const panel = this.mat('#fff3d0', '#ffe6b0', { glow: 2.2 });
    for (let z = -26; z < -9; z += 4.5) {
      D(-12, z, 24, 0.3, 8.75, 0.3, '#5c6873', { mat: steel });
      for (const x of [-7, 7]) D(x - 1.2, z - 0.2, 2.4, 0.6, 8.4, 0.1, '#fff', { mat: panel, shadow: false });
    }
    // Railings: around the stairwell and along the open edge by the north wall.
    const railRun = (x0, z0, x1, z1) => {
      const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 1.2));
      for (let i = 0; i <= n; i++) D(x0 + (x1 - x0) * i / n - 0.03, z0 + (z1 - z0) * i / n - 0.03, 0.06, 0.06, Y, 1.0, '#2b333a', { mat: rail, shadow: false });
      D(Math.min(x0, x1) - 0.04, Math.min(z0, z1) - 0.04, Math.abs(x1 - x0) + 0.08, Math.abs(z1 - z0) + 0.08, Y + 1.0, 0.05, '#ffad63', { mat: this.mat('#ffad63', null, { rough: 0.4, metal: 0.3 }), shadow: false });
    };
    railRun(H.x0 - 0.04, H.z0, H.x0 - 0.04, H.z1); railRun(H.x1 + 0.04, H.z0, H.x1 + 0.04, H.z1); railRun(H.x0, H.z1 + 0.04, H.x1, H.z1 + 0.04);
    railRun(-11.7, L.z1 + 0.02, 11.7, L.z1 + 0.02);
    // The stair: open treads on two steel stringers, with handrails.
    const N = 28, run = (S.bot - S.top) / N, rise = Y / N, tread = this.mat('#8a8f96', null, { rough: 0.45, metal: 0.5 });
    for (let i = 0; i < N; i++) D(S.x0, S.bot - (i + 1) * run, S.x1 - S.x0, run + 0.02, (i + 1) * rise - 0.05, 0.05, '#8a8f96', { mat: tread });
    const ang = Math.atan2(Y, S.bot - S.top), len = Math.hypot(Y, S.bot - S.top);
    for (const x of [S.x0 - 0.05, S.x1 + 0.05]) {
      for (const [h, yOff, m] of [[0.28, -0.12, steel], [0.05, 0.95, this.mat('#ffad63', null, { rough: 0.4, metal: 0.3 })]]) {
        const q = new THREE.Mesh(this.geo, m); q.scale.set(0.08, h, len); q.rotation.x = -ang;
        q.position.set(x, Y / 2 + yOff, -(S.bot + S.top) / 2); q.castShadow = true; this.dyn.add(q);
      }
    }
    D(S.x0 - 0.1, S.top - 0.3, S.x1 - S.x0 + 0.2, 0.3, 0, Y - 0.15, '#5c6873', { mat: steel });
    // Collision: rails along the stair at ground level, the stair's back wall, and the stairwell railings upstairs.
    this.solids.push(
      { x0: H.x0, z0: S.top, x1: S.x0, z1: S.bot, dyn: true }, { x0: S.x1, z0: S.top, x1: H.x1, z1: S.bot, dyn: true },
      { x0: H.x0, z0: S.top - 0.3, x1: H.x1, z1: S.top, dyn: true },
      { x0: H.x0, z0: S.top, x1: S.x0, z1: H.z1, dyn: true, ...lv1 }, { x0: S.x1, z0: S.top, x1: H.x1, z1: H.z1, dyn: true, ...lv1 },
      { x0: H.x0, z0: S.bot, x1: H.x1, z1: H.z1, dyn: true, ...lv1 },
      // The planners must not route under the stair or through the stairwell: they use it only on purpose.
      { x0: H.x0, z0: S.top - 0.3, x1: H.x1, z1: S.bot, dyn: true, grid: true },
      { x0: H.x0, z0: S.top, x1: H.x1, z1: H.z1, dyn: true, grid: true, ...lv1 },
    );
    // A lounge in the east half: sofa, a coffee table, plants and a neon sign.
    const sofa = this.mat('#3f6b77', null, { rough: 0.85 }), wood = this.texMat(T.wood || T.concrete, '#c98d53', { rough: 0.5 });
    D(8.2, -11.4, 3.2, 0.9, Y, 0.45, '#3f6b77', { mat: sofa, solid: true, ...lv1 });
    D(8.2, -10.62, 3.2, 0.22, Y + 0.45, 0.5, '#3f6b77', { mat: sofa });
    for (const x of [8.2, 11.2]) D(x, -11.4, 0.2, 1.0, Y + 0.45, 0.25, '#3f6b77', { mat: sofa });
    D(8.9, -13.4, 1.8, 0.9, Y, 0.42, '#c98d53', { mat: wood, solid: true, ...lv1 });
    for (const [x, z] of [[4.6, -9.6], [11.1, -15.6]]) { put(this, bushGeo(Math.abs(Math.round(x * 3)) % 3 + 1), this.vcMat(0.8, 0), x, z, Y, 0, { bake: false, parent: this.dyn }); this.solids.push({ x0: x - 0.4, z0: z - 0.4, x1: x + 0.4, z1: z + 0.4, dyn: true, ...lv1 }); }
    this.sign(11.66, -12.6, 3.4, 0.9, Y + 2.2, signTexture('THE LOFT', { sub: 'WOOGZMADEIT · UPSTAIRS', bg: '#2a2540', fg: '#ffd166', stripe: '#bc9cfc', h: 260 }), 'west', this.dyn);
    // Street side: the Loft gets its own sign above the gate.
    this.sign(0, -7.96, 9, 1.4, 7.4, signTexture('WOOGZMADEIT · THE LOFT', { sub: 'PRINT WORKS · SECOND FLOOR', bg: '#1d2a36', fg: '#ffad63', stripe: '#bc9cfc' }), 'north', this.dyn);
  }

  // ---------- printers ----------
  // A detailed printer on a steel workbench. Static parts are merged per material so each bay costs only a few
  // draw calls; the bed, gantry, toolhead, spools and the print itself stay separate so they can move.
  buildPrinter(m, i) {
    const [cx, cz, cy = 0] = FP_BAYS[i], t = PRINTERS[m.type], st = { kind: 'bay', bay: i }, type = m.type;
    const root = new THREE.Group(); root.position.set(cx, cy, -cz); this.dyn.add(root);
    const statics = [];
    const mk = (geoW, geoH, geoD, r, mat, seg = 1) => this.roundOK && r > 0 ? new THREE.Mesh(roundedBox(geoW, geoH, geoD, r, seg), mat) : (() => { const q = new THREE.Mesh(this.geo, mat); q.scale.set(geoW, geoH, geoD); return q; })();
    // P: a part centred at local (x, z), bottom at y (game-style coords: +z is the front of the bay)
    const P = (x, y, z, w, h, d, mat, r = 0.02, parent = null, seg = 1) => {
      const q = mk(w, h, d, r, mat, seg); q.position.set(x, y + h / 2, -z); q.castShadow = q.receiveShadow = true;
      (parent || root).add(q); if (!parent) statics.push(q); return q;
    };
    const C = (x, y, z, rad, len, mat, axis = 'y', parent = null, segs = 20) => {
      const q = new THREE.Mesh(this.cylGeo(segs), mat); q.scale.set(rad, len, rad);
      if (axis === 'x') q.rotation.z = Math.PI / 2; if (axis === 'z') q.rotation.x = Math.PI / 2;
      q.position.set(x, y, -z); q.castShadow = true; (parent || root).add(q); if (!parent) statics.push(q); return q;
    };
    const M = (c, o = {}) => this.mat(c, o.glow ? c : null, { rough: o.rough ?? 0.5, metal: o.metal ?? 0.1, glow: o.glow });
    const steel = M('#d3d8de', { rough: 0.48, metal: 0.25 }), steelDk = M('#bcc3cb', { rough: 0.42, metal: 0.3 }), chrome = M('#d6dbe0', { rough: 0.18, metal: 0.9 });
    const rubber = M('#1c2024', { rough: 0.9 }), alu = M('#b9c0c7', { rough: 0.3, metal: 0.8 }), black = M('#16191d', { rough: 0.55 });
    const accent = M(t.color, { rough: 0.4, metal: 0.15 });
    // --- workbench cabinet
    P(0, 0.005, 1.1, 1.7, 0.012, 0.62, M('#2a2e33', { rough: 0.95 }), 0.006);                 // anti-fatigue mat
    for (const x of [-0.82, 0.82]) for (const z of [-0.6, 0.6]) C(x, 0.03, z, 0.05, 0.06, rubber);
    P(0, 0.06, 0, 1.8, 0.8, 1.4, steel, 0.05, null, 2);
    for (const [x, w] of [[-0.45, 0.82], [0.45, 0.82]]) for (const [y, h] of [[0.12, 0.3], [0.46, 0.24]]) {
      P(x, y, 0.7, w, h, 0.02, steelDk, 0.015);
      P(x, y + h - 0.07, 0.72, 0.3, 0.025, 0.025, chrome, 0.01);
    }
    for (const side of [-1, 1]) for (let k = 0; k < 5; k++) P(side * 0.905, 0.42 + k * 0.06, -0.3, 0.01, 0.02, 0.5, black, 0);
    P(0, 0.06, 0.66, 1.72, 0.05, 0.08, M('#2a3038', { rough: 0.6 }), 0.01);                    // toe kick
    P(0, 0.84, 0, 1.86, 0.07, 1.46, this.texMat(this.tex.wood, '#ffffff', { rough: 0.55 }), 0.02);   // butcher-block worktop
    // status strip + level pips on the worktop edge
    const lightMat = new THREE.MeshStandardMaterial({ color: '#2a3138', emissive: new THREE.Color('#000'), emissiveIntensity: 2.4, roughness: 0.3 });
    const light = P(-0.2, 0.795, 0.712, 1.3, 0.03, 0.012, lightMat, 0.006, root);
    const lvl = m.lvl || 1;
    for (let j = 0; j < MAX_LVL; j++) P(0.6 + j * 0.055, 0.79, 0.712, 0.035, 0.04, 0.012, j < lvl ? this.mat(lvl >= MAX_LVL ? '#ffd166' : '#5fe39a', lvl >= MAX_LVL ? '#ffb020' : '#2fd070', { glow: 2 }) : this.mat('#2b333a'), 0.006);
    // small tool tray and a scraper on the worktop
    P(-0.68, 0.91, 0.5, 0.34, 0.05, 0.22, M('#ff9b54', { rough: 0.6 }), 0.015);
    P(-0.7, 0.96, 0.5, 0.2, 0.012, 0.04, chrome, 0.004);
    const y0 = 0.91, plate = this.plateMat(), screen = this.printerScreenMat(t.color);
    const b = { type, root, x: cx - 0.9, z: cz - 0.7, cx, cz, light, lightMat, spools: [], ph: 0.42 };
    if (type === 'a1') {
      // --- Bambu A1-style open bed-slinger
      P(0, y0, -0.05, 1.12, 0.13, 0.96, M('#e9ecef', { rough: 0.35 }), 0.05, null, 2);
      P(0, y0 + 0.13, -0.05, 0.14, 0.012, 0.92, black, 0.004);
      const scr = P(-0.36, y0 + 0.02, 0.43, 0.24, 0.13, 0.03, black, 0.012); scr.rotation.x = -0.35;
      const face = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.1), screen); face.position.set(0, 0, 0.017); scr.add(face);
      P(0.5, y0, -0.06, 0.11, 1.08, 0.13, alu, 0.02);                                         // Z column
      P(0.5, y0 + 1.08, -0.06, 0.15, 0.06, 0.17, M('#e9ecef', { rough: 0.35 }), 0.02);
      // spool on top of the column, with a PTFE tube into the toolhead
      const spool = new THREE.Group(); spool.position.set(0.5, y0 + 1.25, 0.04); root.add(spool);
      C(0, 0, 0, 0.13, 0.07, M('#2d333a', { rough: 0.5 }), 'z', spool, 28); C(0, 0, 0, 0.115, 0.075, M('#ff9b54', { rough: 0.35 }), 'z', spool, 28); C(0, 0, 0, 0.04, 0.085, chrome, 'z', spool, 16);
      b.spools.push(spool);
      // moving bed (slides front to back)
      const bed = new THREE.Group(); bed.position.set(0, y0 + 0.14, 0.05); root.add(bed);
      P(0, 0, 0, 0.72, 0.035, 0.72, M('#2b3138', { rough: 0.4, metal: 0.4 }), 0.01, bed);
      P(0, 0.035, 0, 0.7, 0.006, 0.7, plate, 0.003, bed);
      // gantry arm (rises with the print) with a sliding toolhead
      const arm = new THREE.Group(); arm.position.set(0, y0 + 0.5, -0.06); root.add(arm);
      P(-0.03, 0, 0, 0.98, 0.08, 0.09, M('#e9ecef', { rough: 0.35 }), 0.025, arm);
      P(-0.03, 0.02, 0.05, 0.94, 0.02, 0.012, black, 0.004, arm);
      const head = this.toolhead(arm, accent, black, chrome, 0.13);
      Object.assign(b, { bed, arm, head, armY0: y0 + 0.24, bedY: 0.04 });
      this.ptfe(root, [[0.5, y0 + 1.3, 0.12], [0.42, y0 + 1.35, 0.35], [0.1, y0 + 1.0, 0.3], [0, y0 + 0.75, 0.1]]);
    } else {
      // --- enclosed CoreXY (X1C / X2D)
      const big = type === 'x2', W = big ? 1.26 : 1.12, D = big ? 1.08 : 0.98, H = big ? 1.12 : 0.98;
      const shell = M(big ? '#3a3548' : '#353c46', { rough: 0.32, metal: 0.4 });
      P(0, y0, -0.05, W, 0.14, D, shell, 0.04, null, 2);                                      // base
      // side walls are framed glass so the lit chamber shows from the aisle as well as the front
      for (const side of [-1, 1]) {
        const sx = side * (W / 2 - 0.03);
        P(sx, y0 + 0.14, -0.05, 0.06, 0.08, D, shell, 0.02);
        for (const sz of [-1, 1]) P(sx, y0 + 0.14, -0.05 + sz * (D / 2 - 0.05), 0.06, H - 0.14, 0.1, shell, 0.02);
      }
      P(0, y0 + 0.14, -0.05 - D / 2 + 0.03, W, H - 0.14, 0.06, shell, 0.025);                // back
      P(0, y0 + H - 0.05, -0.05, W, 0.05, D, shell, 0.02);                                    // top frame
      // brushed-aluminium corner pillars outline the cabinet, and a softly lit chamber liner makes the inside glow
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) P(sx * (W / 2 - 0.012), y0 + 0.02, -0.05 + sz * (D / 2 - 0.012), 0.03, H - 0.02, 0.03, alu, 0.012);
      P(0, y0 + 0.16, -0.05 - D / 2 + 0.065, W - 0.14, H - 0.3, 0.01, this.chamberMat ||= this.mat('#dfe8f2', '#cfe2ff', { glow: 0.55 }), 0.004);
      P(0, y0 + 0.14, -0.05 + D / 2 - 0.02, W, 0.06, 0.05, shell, 0.02);                      // door sill
      for (const side of [-1, 1]) P(side * (W / 2 - 0.05), y0 + 0.2, -0.05 + D / 2, 0.035, H - 0.26, 0.04, black, 0.012);   // door frame
      P(0, y0 + H - 0.1, -0.05 + D / 2, W - 0.06, 0.04, 0.04, black, 0.012);
      P(W / 2 - 0.11, y0 + 0.4, -0.05 + D / 2 + 0.03, 0.03, 0.3, 0.03, chrome, 0.012);      // handle
      const glass = this.glassMat ||= new THREE.MeshStandardMaterial({ color: '#9fc6d4', transparent: true, opacity: 0.16, roughness: 0.04, metalness: 0.3, depthWrite: false });
      const pane = P(0, y0 + 0.2, -0.05 + D / 2 - 0.005, W - 0.12, H - 0.3, 0.012, glass, 0, null); pane.castShadow = false; statics.splice(statics.indexOf(pane), 1);
      const lid = P(0, y0 + H - 0.02, -0.05, W - 0.1, 0.012, D - 0.1, glass, 0, null); lid.castShadow = false; statics.splice(statics.indexOf(lid), 1);
      for (const side of [-1, 1]) { const sp = P(side * (W / 2 - 0.03), y0 + 0.22, -0.05, 0.012, H - 0.3, D - 0.2, glass, 0, null); sp.castShadow = false; statics.splice(statics.indexOf(sp), 1); }
      // accent stripe and screen on the base
      P(0, y0 + 0.03, -0.05 + D / 2 + 0.002, W - 0.1, 0.012, 0.01, this.mat(t.color, t.color, { glow: 1.4 }), 0.004);
      const scr = P(-W / 2 + 0.2, y0 + 0.05, -0.05 + D / 2 + 0.01, 0.24, 0.08, 0.012, black, 0.008);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.065), screen); face.position.set(0, 0, 0.007); scr.add(face);
      // chamber LED bar and side exhaust fan
      for (const zz of [-D / 2 + 0.09, D / 2 - 0.1]) P(0, y0 + H - 0.1, -0.05 + zz, W - 0.2, 0.02, 0.03, this.mat('#ffffff', '#eaf6ff', { glow: 2.6 }), 0.008);
      if (big) { C(-W / 2 - 0.005, y0 + 0.55, -0.15, 0.14, 0.02, black, 'x', null, 24); for (let k = 0; k < 3; k++) C(-W / 2 - 0.012, y0 + 0.55, -0.15, 0.13 - k * 0.04, 0.012, chrome, 'x', null, 24); }
      // CoreXY gantry: two side rails, a cross rod that moves in Y and a toolhead that moves in X
      for (const side of [-1, 1]) P(side * (W / 2 - 0.12), y0 + H - 0.2, -0.05, 0.04, 0.04, D - 0.16, alu, 0.01);
      const arm = new THREE.Group(); arm.position.set(0, y0 + H - 0.2, 0.05); root.add(arm);
      P(0, 0, 0, W - 0.24, 0.035, 0.035, chrome, 0.012, arm);
      const head = this.toolhead(arm, accent, black, chrome, 0.12);
      // bed lowers as the print grows
      const bed = new THREE.Group(); bed.position.set(0, y0 + H - 0.52, 0.0); root.add(bed);
      P(0, 0, 0, W - 0.3, 0.04, D - 0.32, M('#2b3138', { rough: 0.4, metal: 0.4 }), 0.01, bed);
      P(0, 0.04, 0, W - 0.32, 0.006, D - 0.34, plate, 0.003, bed);
      for (const side of [-1, 1]) P(side * 0.25, -0.5, -0.25, 0.025, 0.5, 0.025, chrome, 0.008, bed);   // Z screws ride with the bed
      // AMS on top with four spools behind a smoked lid
      const amsY = y0 + H + 0.005;
      P(0, amsY, -0.05, W - 0.08, 0.22, 0.62, M('#1f2329', { rough: 0.45 }), 0.035, null, 2);
      const smoke = this.smokeMat ||= new THREE.MeshStandardMaterial({ color: '#4a5563', transparent: true, opacity: 0.35, roughness: 0.08, metalness: 0.3, depthWrite: false });
      const amsLid = P(0, amsY + 0.22, -0.05, W - 0.1, 0.12, 0.6, smoke, 0.05, null, 2); amsLid.castShadow = false; statics.splice(statics.indexOf(amsLid), 1);
      const cols = ['#ff9b54', '#6ee0c8', '#b7a1ff', '#ffd166'];
      for (let k = 0; k < 4; k++) {
        const sp = new THREE.Group(); sp.position.set(-0.36 * (W / 1.12) + k * 0.24 * (W / 1.12), amsY + 0.2, 0.05); root.add(sp);
        C(0, 0, 0, 0.11, 0.11, M('#2d333a'), 'z', sp, 24); C(0, 0, 0, 0.095, 0.115, M(cols[k], { rough: 0.35 }), 'z', sp, 24); C(0, 0, 0, 0.035, 0.12, chrome, 'z', sp, 12);
        b.spools.push(sp);
      }
      P(0, amsY + 0.03, 0.27, W - 0.4, 0.03, 0.01, this.mat(t.color, t.color, { glow: 1.2 }), 0.005);
      this.ptfe(root, [[0.3, amsY + 0.1, -0.3], [0.45, amsY + 0.2, -0.5], [0.4, y0 + H + 0.02, -0.4], [0.2, y0 + H - 0.1, -0.1]]);
      Object.assign(b, { bed, arm, head, bedY0: y0 + H - 0.52, armY: y0 + H - 0.2, bedY: 0.046, ph: 0.4 });
    }
    // The print: a real shape for the product, revealed layer by layer with a clipping plane.
    b.clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
    b.printMat = new THREE.MeshStandardMaterial({ color: '#ff9b54', roughness: 0.55, clippingPlanes: [b.clip], clipShadows: true });
    b.printMat.onBeforeCompile = sh => { enhanceShader(sh); sh.fragmentShader = sh.fragmentShader.replace('diffuseColor.rgb *= (0.9', 'diffuseColor.rgb *= (0.9 + 0.1 * sin(vWP.y * 520.0)) * (0.9'); };
    b.printMat.customProgramCacheKey = () => 'enhLayers';
    this.stdMats.add(b.printMat);
    b.shapes = {}; b.shapeKey = '';
    // A finished, boxed order floats above the printer
    const top = type === 'a1' ? 2.25 : type === 'x2' ? 2.45 : 2.3;
    const box = new THREE.Group(); box.position.set(0, top, 0); root.add(box);
    P(0, -0.15, 0, 0.6, 0.3, 0.46, this.mat('#c98d53', null, { rough: 0.8 }), 0.02, box);
    P(0, -0.15, 0, 0.09, 0.305, 0.465, this.mat('#ffd27a', null, { rough: 0.6 }), 0.01, box);
    box.visible = false; b.box = box; b.boxY = top;
    // Merge static parts per material; tag them as the bay's station so tapping any part uses the bay.
    root.updateMatrixWorld(true);
    const groups = new Map();
    for (const q of statics) { const plain = !q.material.map && !q.material.transparent && !q.material.emissive?.getHex() && this.stdMats.has(q.material); const k = plain ? 'vc' + q.material.roughness.toFixed(1) + q.material.metalness.toFixed(1) : q.material.uuid; if (!groups.has(k)) groups.set(k, { plain, list: [] }); groups.get(k).list.push(q); }
    for (const { plain, list } of groups.values()) {
      const merged = new THREE.Mesh(mergeMeshes(list, plain), plain ? this.vcMat(+list[0].material.roughness.toFixed(1), +list[0].material.metalness.toFixed(1)) : list[0].material);
      merged.castShadow = !list[0].material.transparent; merged.receiveShadow = true;
      merged.userData.station = st; merged.userData.dyn = true; this.pickables.push(merged);
      for (const q of list) q.parent.remove(q);
      this.dyn.add(merged); this.cullable(merged, false, { x: cx, z: -cz, r: 30, dyn: true });
    }
    for (const q of [b.bed, b.arm]) q.traverse(o => { if (o.isMesh) { o.userData.station = st; o.userData.dyn = true; this.pickables.push(o); } });
    this.solids.push({ x0: cx - 0.9, z0: cz - 0.7, x1: cx + 0.9, z1: cz + 0.7, dyn: true, lv: cy ? 1 : 0 });
    this.cullable(root, false, { r: 30, dyn: true });
    b.print = { visible: false };   // kept for older callers
    return b;
  }
  cylGeo(segs) { return (this.cylGeos ||= {})[segs] ||= new THREE.CylinderGeometry(1, 1, 1, segs); }
  vcMat(r, mt) {
    const k = r + '|' + mt; this.vcMats ||= new Map();
    if (!this.vcMats.has(k)) { const vm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: r, metalness: mt }); if (mt > 0.3 || r < 0.35) vm.userData.envBoost = 1.6; this.vcMats.set(k, vm); this.enhance(vm); }
    return this.vcMats.get(k);
  }
  toolhead(arm, accent, black, chrome, z) {
    const head = new THREE.Group(); head.position.set(0, 0, -z * 0.4); arm.add(head);
    const add = (x, y, zz, w, h, d, mat, r) => { const q = new THREE.Mesh(this.roundOK ? roundedBox(w, h, d, r, 2) : this.geo, mat); if (!this.roundOK) q.scale.set(w, h, d); q.position.set(x, y, -zz); q.castShadow = true; head.add(q); return q; };
    add(0, -0.07, 0.02, 0.17, 0.2, 0.15, this.mat('#eef0f2', null, { rough: 0.35 }), 0.04);
    add(0, -0.06, 0.1, 0.13, 0.13, 0.015, accent, 0.006);
    const fan = new THREE.Mesh(this.cylGeo(20), black); fan.scale.set(0.045, 0.01, 0.045); fan.rotation.x = Math.PI / 2; fan.position.set(0, -0.06, -0.11); head.add(fan);
    add(0, -0.19, 0.02, 0.07, 0.05, 0.07, this.mat('#3a3f46', null, { rough: 0.5, metal: 0.4 }), 0.015);
    const noz = new THREE.Mesh(this.nozzleGeo ||= new THREE.ConeGeometry(0.02, 0.05, 12).rotateX(Math.PI), this.nozzleMat ||= new THREE.MeshStandardMaterial({ color: '#d8a24a', emissive: new THREE.Color('#ff7a1a'), emissiveIntensity: 0.6, metalness: 0.8, roughness: 0.3 }));
    noz.position.set(0, -0.24, -0.02); head.add(noz);
    head.userData.nozzle = noz;
    return head;
  }
  // A white PTFE feed tube following a few control points (game-style local coords).
  ptfe(root, pts) {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, -z)));
    const q = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.008, 6), this.mat('#f2f4f6', null, { rough: 0.3 }));
    root.add(q);
  }
  plateMat() {
    if (this.plateM) return this.plateM;
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d');
    const g = c.createLinearGradient(0, 0, 256, 256); g.addColorStop(0, '#c9a24a'); g.addColorStop(0.5, '#e0bd62'); g.addColorStop(1, '#b8903c'); c.fillStyle = g; c.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 2600; k++) { c.fillStyle = `rgba(${Math.random() < 0.5 ? '255,240,190' : '90,60,20'},${0.08 + Math.random() * 0.12})`; c.fillRect(Math.random() * 256, Math.random() * 256, 1.5, 1.5); }
    c.strokeStyle = 'rgba(40,30,10,.35)'; c.lineWidth = 1; for (let k = 32; k < 256; k += 32) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k, 256); c.moveTo(0, k); c.lineTo(256, k); c.stroke(); }
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = this.aniso;
    return this.plateM = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: 0.55 });
  }
  printerScreenMat(color) {
    const k = 'scr' + color; (this.scrMats ||= {});
    if (this.scrMats[k]) return this.scrMats[k];
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const c = cv.getContext('2d');
    c.fillStyle = '#0d1117'; c.fillRect(0, 0, 256, 128);
    c.fillStyle = color; c.fillRect(0, 0, 256, 18); c.fillStyle = '#0d1117'; c.font = 'bold 13px monospace'; c.fillText('PRINTING', 10, 14);
    c.fillStyle = '#1f2a33'; c.fillRect(12, 36, 92, 76); c.strokeStyle = color; c.lineWidth = 2; c.strokeRect(12, 36, 92, 76);
    c.fillStyle = color; c.beginPath(); c.moveTo(40, 100); c.lineTo(58, 52); c.lineTo(76, 100); c.fill();
    c.fillStyle = '#cfd8e0'; c.font = '12px monospace'; c.fillText('Nozzle 220°', 116, 52); c.fillText('Bed     65°', 116, 72); c.fillText('Speed  100%', 116, 92);
    c.fillStyle = '#2b3640'; c.fillRect(116, 104, 128, 8); c.fillStyle = color; c.fillRect(116, 104, 84, 8);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    return this.scrMats[k] = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  }
  // Product shapes for the print (sized for a ~0.4 m build volume), keyed by what's being printed.
  printShape(b, key) {
    const kind = ['keys', 'nfc', 'city', 'jersey', 'pitpass'].includes(key) ? 'tags' : ['sign', 'office', 'stadium'].includes(key) ? 'sign'
      : ['mold', 'wholesale'].includes(key) ? 'block' : ['roadster', 'shipkit'].includes(key) ? 'car' : ['automaton', 'kraken', 'bobble', 'mascot'].includes(key) ? 'figure' : ['scoreboard', 'foamfinger'].includes(key) ? 'sign' : 'lamp';
    if (b.shapes[kind]) return b.shapes[kind];
    const g = new THREE.Group(), mat = b.printMat;
    const R = (x, y, z, w, h, d, r = 0.01) => { const q = new THREE.Mesh(roundedBox(w, h, d, r, 1), mat); q.position.set(x, y + h / 2, -z); q.castShadow = true; g.add(q); return q; };
    const Cy = (x, y, z, rad, h, axis = 'y') => { const q = new THREE.Mesh(this.cylGeo(20), mat); q.scale.set(rad, h, rad); if (axis === 'x') q.rotation.z = Math.PI / 2; q.position.set(x, y + (axis === 'y' ? h / 2 : 0), -z); q.castShadow = true; g.add(q); return q; };
    if (kind === 'tags') for (let k = 0; k < 6; k++) { const x = -0.2 + (k % 3) * 0.2, z = k < 3 ? -0.08 : 0.1; R(x, 0, z, 0.13, 0.2, 0.025, 0.02); const ring = new THREE.Mesh(this.ringGeo ||= new THREE.TorusGeometry(0.03, 0.008, 8, 20), mat); ring.position.set(x, 0.23, -z); g.add(ring); }
    else if (kind === 'sign') { R(0, 0, 0, 0.52, 0.04, 0.16, 0.01); R(0, 0.04, 0, 0.5, 0.3, 0.04, 0.012); for (let k = 0; k < 5; k++) R(-0.18 + k * 0.09, 0.12, 0.03, 0.06, 0.12, 0.02, 0.005); R(0, 0.32, 0, 0.5, 0.03, 0.05, 0.01); }
    else if (kind === 'block') { R(0, 0, 0, 0.44, 0.18, 0.34, 0.03); for (let k = 0; k < 3; k++) R(-0.13 + k * 0.13, 0.18, 0, 0.09, 0.06, 0.24, 0.02); }
    else if (kind === 'car') { R(0, 0.05, 0, 0.18, 0.08, 0.42, 0.03); R(0, 0.13, -0.03, 0.15, 0.08, 0.2, 0.03); for (const x of [-0.1, 0.1]) for (const z of [-0.13, 0.13]) Cy(x, 0.05, z, 0.045, 0.04, 'x'); R(0, 0.2, -0.16, 0.2, 0.015, 0.05, 0.005); }
    else if (kind === 'figure') { Cy(0, 0, 0, 0.14, 0.04); R(0, 0.04, 0, 0.16, 0.18, 0.11, 0.04); const hd = new THREE.Mesh(this.headGeo ||= new THREE.SphereGeometry(0.075, 18, 12), mat); hd.position.set(0, 0.3, 0); g.add(hd); for (const x of [-0.11, 0.11]) R(x, 0.08, 0, 0.04, 0.13, 0.05, 0.018); R(0, 0.37, 0, 0.05, 0.05, 0.05, 0.02); }
    else { const pts = []; for (let k = 0; k <= 14; k++) { const v = k / 14; pts.push(new THREE.Vector2(0.06 + 0.1 * Math.sin(v * Math.PI * 0.9 + 0.3) + (k === 0 ? 0 : 0.01), v * 0.36)); } pts.unshift(new THREE.Vector2(0, 0)); const q = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), mat); q.castShadow = true; g.add(q); }
    g.visible = false; b.bed.add(g); g.position.y = b.bedY;
    return b.shapes[kind] = g;
  }

  // ---------- visible automation: conveyors, robot arms, coolant lines ----------
  buildAutomation(D) {
    const s = this.s, metal = c => this.mat(c, null, { rough: 0.35, metal: 0.7 });
    this.auto = { carriers: [], boxes: [], arms: [], beltArm: null };
    const rail = (x, z0, z1, col) => {
      D(x - 0.1, Math.min(z0, z1), 0.2, Math.abs(z1 - z0), 3.45, 0.12, col, { mat: metal(col), shadow: false });
      for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z += 3) D(x - 0.04, z, 0.08, 0.08, 3.57, 1.45, '#3a3f4a', { shadow: false });
    };
    // Supply contract: an overhead monorail carries spools from the rack up the west bay row.
    if (s.supply) {
      rail(-6.9, -26.0, -11.2, '#5fd48f');
      const cols = [...filamentsInUse(s)].map(f => FILAMENTS[f].color);
      for (let i = 0; i < 6; i++) {
        const g = new THREE.Group(); this.dyn.add(g);
        const trolley = new THREE.Mesh(this.geo, metal('#2b333a')); trolley.scale.set(0.3, 0.16, 0.36); trolley.position.y = 3.37; g.add(trolley);
        const hang = new THREE.Mesh(this.geo, metal('#9aa1a8')); hang.scale.set(0.04, 0.5, 0.04); hang.position.y = 3.05; g.add(hang);
        const sp = new THREE.Mesh(this.cyl, this.mat(cols[i % cols.length], null, { rough: 0.4 })); sp.scale.set(0.22, 0.16, 0.22); sp.rotation.z = Math.PI / 2; sp.position.y = 2.7; g.add(sp);
        this.auto.carriers.push({ g, u: i / 6 });
      }
    }
    // Shipping clerk: boxes ride an overhead line down the east row to a robot arm at the belt.
    if (s.clerk) {
      rail(7.25, -25.2, -10.4, '#ffd166');
      D(7.0, -25.6, 0.5, 0.5, 1.1, 2.4, '#3a3f4a', { mat: metal('#3a3f4a'), shadow: false });
      for (let i = 0; i < 4; i++) {
        const b = new THREE.Mesh(this.geo, this.mat('#c98d53', null, { rough: 0.8 })); b.scale.set(0.45, 0.32, 0.4); this.dyn.add(b);
        this.auto.boxes.push({ m: b, u: i / 4 });
      }
      this.auto.beltArm = this.robotArm(6.2, -26.55, 0.0, '#ffd166', 1.15);
    }
    // Bays at level 4+ get a pick-and-place arm on the base; level 5 arms are gold.
    s.machines.forEach((m, i) => {
      if ((m.lvl || 1) < 4) return;
      const [cx, cz, cy = 0] = FP_BAYS[i];
      const arm = this.robotArm(cx + 0.78, cz + 0.52, 0.9 + cy, m.lvl >= MAX_LVL ? '#ffd166' : '#79bdff', 0.55);
      arm.bay = i; this.auto.arms.push(arm);
    });
    // High-flow kit: glowing coolant lines over every occupied bay row.
    if (s.boost > 1) {
      const glow = this.mat('#5be0c6', '#2fd0b0', { glow: 1.6 });
      const rows = new Set(s.machines.map((_, i) => FP_BAYS[i][1] + ':' + (FP_BAYS[i][0] < 0 ? 'w' : 'e') + ':' + (FP_BAYS[i][2] || 0)));
      for (const r of rows) { const [z, side, y] = r.split(':'); D(side === 'w' ? -10 : 4.2, +z - 0.9, 6.4, 0.1, 3.1 + +y, 0.1, '#5be0c6', { mat: glow, shadow: false }); }
    }
  }
  robotArm(x, z, y, col, size = 1) {
    const base = new THREE.Group(); base.position.set(x, y, -z); this.dyn.add(base);
    const metal = this.mat(col, null, { rough: 0.35, metal: 0.6 }), dark = this.mat('#2b333a', null, { rough: 0.4, metal: 0.6 });
    const foot = new THREE.Mesh(this.cyl, dark); foot.scale.set(0.2 * size, 0.12 * size, 0.2 * size); foot.position.y = 0.06 * size; base.add(foot);
    const turn = new THREE.Group(); turn.position.y = 0.12 * size; base.add(turn);
    const upper = new THREE.Group(); turn.add(upper);
    const u = new THREE.Mesh(this.geo, metal); u.scale.set(0.12 * size, 0.7 * size, 0.12 * size); u.position.y = 0.35 * size; upper.add(u);
    const fore = new THREE.Group(); fore.position.y = 0.7 * size; upper.add(fore);
    const f = new THREE.Mesh(this.geo, metal); f.scale.set(0.1 * size, 0.1 * size, 0.6 * size); f.position.z = 0.3 * size; fore.add(f);
    const claw = new THREE.Mesh(this.geo, dark); claw.scale.set(0.16 * size, 0.12 * size, 0.08 * size); claw.position.set(0, -0.06 * size, 0.62 * size); fore.add(claw);
    return { base, turn, upper, fore, phase: Math.random() * TAU };
  }
  updateAutomation(dt) {
    const A = this.auto; if (!A) return;
    const s = this.s, busy = s.machines.some(m => m.job);
    for (const c of A.carriers) {
      c.u = (c.u + dt * (busy ? 0.07 : 0.025)) % 1;
      c.g.position.set(-6.9, 0, -(-26.0 + c.u * 14.8));
      c.g.children[2].rotation.x += dt * 2;
    }
    const ready = s.orders.some(o => o.status === 'Ready');
    for (const b of A.boxes) {
      b.u = (b.u + dt * (ready ? 0.12 : 0.04)) % 1;
      const z = -10.4 - b.u * 14.8;
      b.m.position.set(7.25, 3.12, -z);
      b.m.visible = b.u < 0.97;
    }
    const t = this.t;
    if (A.beltArm) { const a = A.beltArm; a.turn.rotation.y = -0.9 + Math.sin(t * 1.6) * 0.9; a.upper.rotation.x = -0.2 + Math.sin(t * 3.2) * 0.25; a.fore.rotation.x = 0.4 + Math.sin(t * 3.2 + 1) * 0.3; }
    for (const a of A.arms) {
      const on = !!s.machines[a.bay]?.job, sp = on ? 2.4 : 0.5;
      a.turn.rotation.y = Math.PI + Math.sin(t * sp + a.phase) * (on ? 1.1 : 0.25);
      a.upper.rotation.x = -0.35 + Math.sin(t * sp * 1.7 + a.phase) * (on ? 0.35 : 0.08);
      a.fore.rotation.x = 0.6 + Math.sin(t * sp * 1.7 + a.phase + 1.2) * (on ? 0.3 : 0.05);
    }
  }

  // ---------- stations ----------
  stations() {
    const s = this.s, out = [];
    const add = (st, x, z, ax, az, label, reach = 2.2) => out.push({ ...st, x, z, ax, az, label, reach });
    add({ kind: 'desk' }, 4.3, -25.7, 4.3, -24.4, 'Dispatch desk');
    add({ kind: 'shelf' }, -6.5, -26.2, -6.5, -25.0, 'Filament rack');
    add({ kind: 'belt' }, 8.9, -26.4, 8.9, -25.2, 'Shipping belt');
    s.machines.forEach((m, i) => { const [x, z] = FP_BAYS[i]; add({ kind: 'bay', bay: i, lv: bayLv(i) }, x, z, x, z + 1.85, PRINTERS[m.type].name); });
    if (s.machines.length < capacity(s)) { const [x, z] = FP_BAYS[s.machines.length]; add({ kind: 'pad', lv: bayLv(s.machines.length) }, x, z, x, z + 1.4, 'Build pad'); }
    if (s.expanded && !s.loft) add({ kind: 'loft' }, 0, -15.1, 0, -13.6, 'Foundry Loft');
    if (!s.expanded) add({ kind: 'annex' }, 3.6, -15, 2.6, -15, 'Foundry annex');
    add({ kind: 'scan', id: 'market' }, -17, 14.1, -17, 12.6, 'Maker Row blueprints');
    add({ kind: 'scan', id: 'garage' }, 17, 14.1, 17, 12.6, 'Motor Works blueprints');
    add({ kind: 'boss' }, 0, 29.2, 0, 27.9, 'Chief Pontiac.EXE', 2.6);
    add({ kind: 'serpent' }, -8.1, 26, -6.6, 26, 'Spool Serpent', 2.4);
    add({ kind: 'race' }, 11.3, 17, 11.3, 15.4, 'Drag race sim');
    add({ kind: 'scan', id: 'harbor' }, 32.4, 13.6, 32.4, 12.1, 'Harbour Row blueprints');
    add({ kind: 'kraken' }, 36.9, 15.6, 35.5, 15.6, 'Kraken horn', 2.4);
    add({ kind: 'stall' }, -22.9, 11.2, -22.9, 12.6, 'Pop-up stall');
    { const S = SKY_SPOTS; add({ kind: 'scan', id: 'sky' }, S.scan.x, S.scan.z, S.scan.ax, S.scan.az, 'Skyport blueprints'); add({ kind: 'lab' }, S.lab.x, S.lab.z, S.lab.ax, S.lab.az, 'R&D lab', 2.3); add({ kind: 'launch' }, S.launch.x, S.launch.z, S.launch.ax, S.launch.az, 'Launch control', 2.4); }
    { const S = DOME_SPOTS; add({ kind: 'scan', id: 'dome' }, S.scan.x, S.scan.z, S.scan.ax, S.scan.az, 'Dome box office'); add({ kind: 'store' }, S.store.x, S.store.z, S.store.ax, S.store.az, 'Woogz Store', 2.3); add({ kind: 'halftime' }, S.half.x, S.half.z, S.half.ax, S.half.az, 'T-shirt cannon', 2.4); }
    for (const r of RELICS) if (!s.district.relics.includes(r.id)) add({ kind: 'relic', id: r.id }, r.x, r.z, r.x, r.z, 'Odd object', 1.6);
    (this.npcs || []).forEach((n, i) => add({ kind: 'npc', id: i }, n.x, n.z, n.x, n.z, n.name, 1.9));
    for (const h of HOUSES) add({ kind: 'house', id: h.id }, h.door[0], h.door[1], h.ax, h.az, h.addr, 2.0);
    for (const sh of SHOPS) add({ kind: 'shop', id: sh.id }, sh.x, sh.z + sh.d / 2, sh.x - 0.95, sh.z + sh.d / 2, sh.name, 2.0);
    add({ kind: 'depot' }, 18.75, -22.0, 18.75, -20.9, 'Delivery depot', 2.0);
    if (this.dog) add({ kind: 'dog' }, this.dog.x, this.dog.z, this.dog.x, this.dog.z, 'Biscuit the dog', 1.7);
    for (const e of this.eggSpots || []) add({ kind: 'egg', id: e.id }, e.x, e.z, e.ax, e.az, 'Something odd…', e.reach);
    return out;
  }
  same(a, b) { return a && b && a.kind === b.kind && a.bay === b.bay && a.id === b.id; }
  stationFor(st) { return st && this.stations().find(x => this.same(x, st)); }

  // Waypoints from the player to a point, routed through district gates.
  route(tx, tz, p = this.pose) {
    const from = districtAt(p.x, p.z).id, to = districtAt(tx, tz).id;
    // The Skyport hangs off the west end of Maple Avenue: route through Oakwood and the gate.
    // The Dome hangs off Woodward Avenue: along the north sidewalk, over the east crosswalk, through the gate.
    // Between the Foundry and anything south of it (Woodward Avenue, the Dome): the back door.
    const B = BACK_DOOR, south = z => z < -28.3;
    if (from === 'foundry' && south(tz)) return [B.in, B.out, ...this.route(tx, tz, { x: B.out[0], z: B.out[1] })];
    if (to === 'foundry' && south(p.z)) return [...this.route(B.out[0], B.out[1], p), B.in, [tx, tz]];
    if (from === 'dome' && to === 'dome') {
      const a = inStore(p.x, p.z), b = inStore(tx, tz);
      return a === b ? [[tx, tz]] : [[-10, -51.8], [tx, tz]];
    }
    if (to === 'dome') return [...this.route(20, -28.95, p), [20, -44.5], [20, -48.4], ...(inStore(tx, tz) ? [[-10, -51.8]] : []), [tx, tz]];
    if (from === 'dome') return [...(inStore(p.x, p.z) ? [[-10, -51.8]] : []), [20, -48.4], [20, -44.5], [20, -28.95], ...this.route(tx, tz, { x: 20, z: -28.95 })];
    if (from === 'sky' && to === 'sky') return [[tx, tz]];
    if (to === 'sky') return [...this.route(12.9, 41.5, p), [10.4, 41.6], [tx, tz]];
    if (from === 'sky') return [[10.4, 41.6], [12.9, 41.5], ...this.route(tx, tz, { x: 12.9, z: 41.5 })];
    if (from === 'town' && to === 'town') return townLeg([p.x, p.z], [tx, tz]);
    if (from === to && from !== 'street') return [[tx, tz]];
    const pts = [];
    let cx = p.x, cz = p.z;
    if (from === 'town') { pts.push(...townLeg([p.x, p.z], GATES.town.in).slice(0, -1)); }
    if (GATES[from]) { pts.push(GATES[from].in, GATES[from].out); [cx, cz] = GATES[from].out; }
    // Out of the parking lot or off Elm Street: step onto Pike Street first.
    if (from === 'street' && (inLot(cx, cz) || onElm(cx, cz))) { pts.push([clamp(cx, 13.5, 27.5), 1.5]); [cx, cz] = [clamp(cx, 13.5, 27.5), 1.5]; }
    const entry = GATES[to] ? GATES[to].out : [tx, tz];
    if (to === 'street' && (inLot(tx, tz) || onElm(tx, tz))) {
      const st = [clamp(tx, 13.5, 27.5), 1.5];
      if ((cz > 3.2) && !onElm(cx, cz)) pts.push([clamp(cx, -7.5, 7.5), 1.5]);
      pts.push(st, [tx, tz]); return pts;
    }
    // Between the avenue side (z > 3.2) and Pike Street, go straight along the open sidewalk first.
    if ((cz > 3.2) !== (entry[1] > 3.2)) pts.push([clamp(cz > 3.2 ? cx : entry[0], -7.5, 7.5), 1.5]);
    if (GATES[to]) pts.push(GATES[to].out, GATES[to].in);
    if (to === 'town') { pts.push(...townLeg(GATES.town.in, [tx, tz])); return pts; }
    pts.push([tx, tz]);
    return pts;
  }
  // A 0.4 m walkability grid over the whole map: every solid is stamped in, grown by a player's radius plus a little
  // elbow room. Rebuilt whenever the solids change (printers, the annex wall, …).
  // A tighter grid (just the radius) is used to squeeze out of tight spots, like the gap behind the filament rack.
  walkGrid(tight = false, lv = 0) {
    const key = this.solids.length + ':' + this.sig, G = (this.wGrids ||= {}), k = (tight ? 't' : 'n') + lv;
    if (G[k]?.key === key) return G[k];
    const C = 0.4, X0 = WORLD.x0, Z0 = WORLD.z0, W = Math.ceil((WORLD.x1 - X0) / C), H = Math.ceil((WORLD.z1 - Z0) / C), r = R + (tight ? 0.02 : 0.12);
    const free = new Uint8Array(W * H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const x = X0 + (i + 0.5) * C, z = Z0 + (j + 0.5) * C;
      free[j * W + i] = x - r < -27.2 || x + r > WORLD.x1 - 0.3 || z - r < WORLD.z0 + 0.6 || z + r > WORLD.z1 - 0.6 || (lv && (x - r < LOFT.x0 || x + r > LOFT.x1 || z - r < LOFT.z0 || z + r > LOFT.z1)) ? 0 : 1;
    }
    for (const b of this.solids) {
      if ((b.lv || 0) !== lv) continue;
      const i0 = Math.max(0, Math.ceil((b.x0 - r - X0) / C - 0.5)), i1 = Math.min(W - 1, Math.floor((b.x1 + r - X0) / C - 0.5));
      const j0 = Math.max(0, Math.ceil((b.z0 - r - Z0) / C - 0.5)), j1 = Math.min(H - 1, Math.floor((b.z1 + r - Z0) / C - 0.5));
      for (let j = j0; j <= j1; j++) free.fill(0, j * W + i0, j * W + i1 + 1);
    }
    return (G[k] = { key, X0, Z0, C, W, H, free, tight });
  }
  // True when a player-sized body (plus a little elbow room) can walk the straight line from a to b.
  clearLine(ax, az, bx, bz, lv = this.pose.lv || 0) {
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.2);
    for (let i = 1; i <= n; i++) if (this.collide(ax + (bx - ax) * i / n, az + (bz - az) * i / n, R + 0.12, lv)) return false;
    return true;
  }
  // Benches, walls, trees and fountains can stand between two waypoints, so a straight line between them may be
  // blocked. Any blocked leg is re-planned on the walkability grid (breadth-first), then pulled taut so it stays smooth.
  planPath(ax, az, bx, bz, tight = false, lv = 0) {
    const G = this.walkGrid(tight, lv), { X0, Z0, C, W, H, free } = G;
    const cell = (x, z) => {   // nearest walkable cell to a point (the point itself may sit against a bench)
      const ci = Math.floor((x - X0) / C), cj = Math.floor((z - Z0) / C);
      const near = [];
      for (let dj = -4; dj <= 4; dj++) for (let di = -4; di <= 4; di++) {
        const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= W || j >= H || !free[j * W + i]) continue;
        near.push([di * di + dj * dj, j * W + i, X0 + (i + 0.5) * C, Z0 + (j + 0.5) * C]);
      }
      near.sort((a, b) => a[0] - b[0]);
      // Prefer the nearest cell a body can actually step to (not one on the far side of a shelf).
      const reach = ([, , cx, cz]) => { const n = Math.ceil(Math.hypot(cx - x, cz - z) / 0.1); for (let k = 1; k <= n; k++) if (this.collide(x + (cx - x) * k / n, z + (cz - z) * k / n, R - 0.04, lv)) return false; return true; };
      return (near.find(reach) || [0, -1])[1];
    };
    const s0 = cell(ax, az), s1 = cell(bx, bz);
    if (s0 < 0 || s1 < 0) return tight ? null : this.planPath(ax, az, bx, bz, true, lv);
    const prev = (this.wPrev && this.wPrev.length === W * H) ? this.wPrev.fill(-1) : (this.wPrev = new Int32Array(W * H).fill(-1));
    const q = this.wQ && this.wQ.length === W * H ? this.wQ : (this.wQ = new Int32Array(W * H));
    let qh = 0, qt = 0; q[qt++] = s0; prev[s0] = s0;
    const N8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    while (qh < qt && prev[s1] < 0) {
      const c = q[qh++], i = c % W, j = (c / W) | 0;
      for (const [di, dj] of N8) {
        const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= W || nj >= H) continue;
        const n = nj * W + ni;
        if (!free[n] || prev[n] >= 0 || (di && dj && (!free[j * W + ni] || !free[nj * W + i]))) continue;
        prev[n] = c; q[qt++] = n;
      }
    }
    if (prev[s1] < 0) return tight ? null : this.planPath(ax, az, bx, bz, true, lv);
    const cells = []; for (let c = s1; ; c = prev[c]) { cells.push([X0 + (c % W + 0.5) * C, Z0 + (((c / W) | 0) + 0.5) * C]); if (c === s0) break; }
    cells.reverse(); cells.push([bx, bz]);
    // String-pull: from each kept point, jump to the furthest point still in straight-line reach.
    const out = []; let cx = ax, cz = az, k = 0;
    while (k < cells.length - 1) {
      let far = k + 1;
      for (let m = cells.length - 1; m > k + 1; m--) if (this.gridClear(cx, cz, cells[m][0], cells[m][1], tight, lv) && (tight || this.clearLine(cx, cz, cells[m][0], cells[m][1], lv))) { far = m; break; }
      [cx, cz] = cells[far]; out.push(cells[far]); k = far;
    }
    return out;
  }
  // Straight-line check on the walkability grid (cheap). The first and last half metre are not checked: walk
  // targets often sit right against a counter or a bench.
  gridClear(ax, az, bx, bz, tight = false, lv = 0) {
    const { X0, Z0, C, W, H, free } = this.walkGrid(tight, lv), L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 0.2);
    for (let i = 1; i < n; i++) {
      const d = i * 0.2; if (d < 0.5 || L - d < 0.5) continue;
      const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n, ci = Math.floor((x - X0) / C), cj = Math.floor((z - Z0) / C);
      if (ci < 0 || cj < 0 || ci >= W || cj >= H || !free[cj * W + ci]) return false;
    }
    return true;
  }
  // Waypoints to a station on either floor: via the stair when it is on the other one. A waypoint may carry the
  // floor it is on as a third number: the leg to it is the stair itself and is walked straight.
  levelRoute(full) {
    const p = this.pose, want = full.lv || 0, cur = p.lv || 0, [fx, fz] = LOFT.foot, [hx, hz] = LOFT.head;
    if (want === cur || !this.s.loft) return this.route(full.ax, full.az);
    if (want === 1) return [...this.route(fx, fz), [hx, hz, 1], [full.ax, full.az]];
    return [[hx, hz], [fx, fz, 0], ...this.route(full.ax, full.az, { x: fx, z: fz })];
  }
  unblock(pts, p = this.pose) {
    const out = [];
    let cx = p.x, cz = p.z, lv = p.lv || 0;
    for (const [x, z, to] of pts) {
      if (to != null && to !== lv) { out.push([x, z]); cx = x; cz = z; lv = to; continue; }
      const plan = !(this.gridClear(cx, cz, x, z, false, lv) && this.clearLine(cx, cz, x, z, lv)) && this.planPath(cx, cz, x, z, false, lv);
      if (plan) out.push(...plan); else out.push([x, z]);
      cx = x; cz = z;
    }
    return out;
  }
  goTo(st) {
    const full = this.stationFor(st); if (!full) return false;
    this.path = this.unblock(this.levelRoute(full)).map(([x, z]) => ({ x, z }));
    this.pathStation = full; this.stuck = 0; this.prog = null;
    return true;
  }
  // Direction (relative to view, radians, 0 = straight ahead) and distance to a station.
  compass(st) {
    const full = this.stationFor(st); if (!full) return null;
    const p = this.pose, key = full.kind + full.bay + full.id, C = this.cmpCache;
    // Re-plan the guide arrow's route a few times a second, not every frame.
    const pts = C && C.key === key && this.t - C.t < 0.4 ? C.pts : (this.cmpCache = { key, t: this.t, pts: this.unblock(this.levelRoute(full)) }).pts;
    const head = pts.find(([x, z]) => Math.hypot(x - p.x, z - p.z) > 1.2) || pts[pts.length - 1];
    const ang = Math.atan2(head[0] - p.x, head[1] - p.z) - p.yaw;
    return { angle: Math.atan2(Math.sin(ang), Math.cos(ang)), dist: Math.hypot(full.x - p.x, full.z - p.z), full };
  }
  launchRocket() { return fireRocket(this); }
  cannonKick() { cannonKick(this); }
  rocketPos() { return rocketPos(this); }
  teleport(id) {
    const d = DISTRICTS.find(a => a.id === id);
    Object.assign(this.pose, { x: d.spawn.x, z: d.spawn.z, yaw: d.spawn.yaw, pitch: 0, lv: 0 });
    this.path = [];
  }
  // Screen position (client px) of a world point, or null when off-screen.
  screenPos(x, y, z) {
    const v = new THREE.Vector3(x, y, -z).project(this.camera);
    if (v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) return null;
    const r = this.root.getBoundingClientRect();
    return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height];
  }

  // ---------- effects ----------
  shipAnim(byClerk = false) {
    const g = new THREE.Group();
    const b = new THREE.Mesh(this.geo, this.mat('#c98d53')); b.scale.set(0.5, 0.36, 0.42); b.castShadow = true; g.add(b);
    const tape = new THREE.Mesh(this.geo, this.mat('#ffd27a')); tape.scale.set(0.08, 0.365, 0.425); g.add(tape);
    g.position.set(6.9, 0.97, 26.4); this.scene.add(g);
    this.movers.push({ g, t: 0 });
    if (byClerk) this.clerk.wave = 1.2;
  }
  fireworks(seconds = 20, rate = 1) { startFireworks(this, seconds, rate); }
  celebrate(kind, x, z, y = 0) {
    const P = this.pose;
    if ((kind === 'boss' || kind === 'franchise') && (this.night || 0) > 0.4) startFireworks(this, 25, 1.4);
    if (kind === 'level' || kind === 'boss') this.cheer(kind === 'boss' ? null : P.x, kind === 'boss' ? null : P.z, 16);
    else if (kind === 'ship' && Math.random() < 0.35) this.cheer(x ?? 11, z ?? -26.4, 12);
    else if (kind === 'relic') this.cheer(P.x, P.z, 10);
    if (kind === 'ship') this.confetti.burst(x ?? 11, 1.4, z ?? -26.4, ['#ffd166', '#5fe39a', '#ff9b54', '#79bdff', '#ed93c9'], 50, 2.2, 3.4, 2.2);
    if (kind === 'level') for (let i = 0; i < 4; i++) this.confetti.burst(P.x + Math.sin(P.yaw) * 2.2 + (i - 1.5) * 0.7, 2.6, P.z + Math.cos(P.yaw) * 2.2, ['#ffd166', '#5fe39a', '#ff9b54', '#79bdff', '#ed93c9', '#ffffff'], 60, 2.6, 2.6, 3);
    if (kind === 'ready' || kind === 'buy') this.sparks.burst(x, 1.9 + y, z, kind === 'buy' ? ['#ffb05c', '#ffe1a8'] : ['#ffd166', '#ffb05c'], 50, 2.4, 3.2, 0.9);
    if (kind === 'relic' || kind === 'boss') this.sparks.burst(x ?? P.x, kind === 'boss' ? 6 : 0.6, z ?? P.z, ['#c77dff', '#ffd166', '#79e7db'], 120, 3.5, 4.5, 1.4);
  }
  flash(ch, ms = 380) { this.flashCh = ch; this.flashUntil = performance.now() + ms; }
  // Boss fights: rage drives camera shake, eye flicker and light pulses.
  // arena: a real fight (not a cutscene) - also move the player into the arena.
  setBossMode(which, arena = false) {
    this.bossMode = which || null; this.rage = which ? 0.4 : 0; this.batk = null; this.bossNext = 2.2;
    // Stand in the arena, facing the boss, so its attacks come straight at you.
    const A = arena && ARENAS[which];
    if (A) { const [lx, ly, lz] = A.look; this.path = []; Object.assign(this.pose, { lv: 0, x: A.x, z: A.z, yaw: Math.atan2(lx - A.x, lz - A.z), pitch: Math.atan2(ly - 1.62, Math.hypot(lx - A.x, lz - A.z)) - 0.26 }); if (this.vel) this.vel.x = this.vel.z = 0; }
  }
  bossAttack(kind) { bossAttack(this, kind); }
  bossHurt(power) { bossHurt(this, power); }
  bossHit(power = 1) { this.rage = Math.min(1.6, (this.rage || 0) + 0.7 * power); }

  // ---------- input ----------
  bind() {
    const root = this.root, stick = root.querySelector('.fp-stick'), nub = stick.querySelector('i');
    let sid = null, drag = null;
    const sMove = e => {
      if (e.pointerId !== sid) return;
      const r = stick.getBoundingClientRect();
      let dx = (e.clientX - r.left - r.width / 2) / (r.width * 0.36), dz = -(e.clientY - r.top - r.height / 2) / (r.width * 0.36);
      const l = Math.hypot(dx, dz); if (l > 1) { dx /= l; dz /= l; }
      this.axis = { x: dx, z: dz }; nub.style.transform = `translate(${dx * r.width * 0.3}px, ${-dz * r.width * 0.3}px)`; this.path = [];
    };
    stick.addEventListener('pointerdown', e => { e.stopPropagation(); if (!this.active) return; sid = e.pointerId; stick.setPointerCapture(sid); sMove(e); });
    stick.addEventListener('pointermove', sMove);
    const sEnd = () => { sid = null; this.axis = { x: 0, z: 0 }; nub.style.transform = ''; };
    stick.addEventListener('pointerup', sEnd); stick.addEventListener('pointercancel', sEnd);
    this.canvas.addEventListener('pointerdown', e => {
      if (!this.active || e.button !== 0) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, moved: false };
      this.canvas.setPointerCapture(e.pointerId);
    });
    this.canvas.addEventListener('pointermove', e => {
      if (!drag || drag.id !== e.pointerId) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
      if (Math.hypot(drag.x - drag.x0, drag.y - drag.y0) > 6) drag.moved = true;
      if (drag.moved) { const k = e.pointerType === 'mouse' ? 0.005 : 0.0065; this.pose.yaw = (this.pose.yaw + dx * k) % TAU; this.pose.pitch = clamp(this.pose.pitch - dy * 0.0045, -0.56, 0.56); }
    });
    this.canvas.addEventListener('pointerup', e => {
      if (!drag || drag.id !== e.pointerId) return;
      const tap = !drag.moved; drag = null;
      if (!tap || !this.active) return;
      const r = this.canvas.getBoundingClientRect();
      const hit = this.pick((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      if (hit) this.activate(hit);
    });
    addEventListener('keydown', e => {
      if (!this.active || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input,textarea,select')) return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift', 'pageup', 'pagedown'].includes(k)) {
        this.keys.add(k); this.path = []; if (k.startsWith('arrow') || k.startsWith('page')) e.preventDefault();
      }
      if (k === 'e' && !e.repeat && this.focus) { e.preventDefault(); this.activate(this.focus); }
      if (k === ' ' && !e.repeat && !this.photo) { e.preventDefault(); this.jump(); }
    });
    addEventListener('keyup', e => this.keys.delete(e.key.toLowerCase()));
    addEventListener('blur', () => this.keys.clear());
  }
  pick(nx, ny) {
    this.ray = this.ray || new THREE.Raycaster();
    this.ray.setFromCamera({ x: nx, y: ny }, this.camera);
    const hits = this.ray.intersectObjects(this.pickables, false);
    for (const h of hits) { if (h.distance > 40) break; const st = this.stationFor(h.object.userData.station); if (st && (st.lv || 0) !== (this.pose.lv || 0)) return null; return st; }
    return null;
  }
  // A little hop on Space: purely for fun (and for peeking over market stalls).
  jump() {
    if (this.airY || !this.active) return false;
    this.airV = 4.3; this.airY = 0.001; this.game.onJump?.();
    return true;
  }
  updateJump(dt) {
    if (this.airY) {
      this.airV -= 13 * dt; this.airY += this.airV * dt;
      if (this.airY <= 0) { this.land = Math.min(1, -this.airV / 6); this.airY = 0; this.airV = 0; this.game.onLand?.(this.land); }
    }
    this.land = Math.max(0, (this.land || 0) - dt * 3.2);
  }
  activate(st) {
    this.reachT = 0.32;
    const p = this.pose, d = Math.hypot(st.x - p.x, st.z - p.z), da = Math.hypot(st.ax - p.x, st.az - p.z);
    if ((st.lv || 0) === (p.lv || 0) && (d < st.reach + 0.6 || da < 0.6)) { this.path = []; this.game.onUse(st); }
    else this.goTo(st);
  }

  // ---------- update ----------
  // Solids belong to a floor: lv 0 is the street and the Foundry's ground floor, lv 1 the Loft (which also has walls
  // all round its edge). Solids marked grid only steer the route planners.
  collide(x, z, r = R, lv = this.pose.lv || 0) {
    if (x < -27.2 || x > WORLD.x1 - 0.3 || z < WORLD.z0 + 0.6 || z > WORLD.z1 - 0.6) return true;
    if (lv && (x - r < LOFT.x0 || x + r > LOFT.x1 || z - r < LOFT.z0 || z + r > LOFT.z1)) return true;
    for (const b of this.solids) if ((b.lv || 0) === lv && !b.grid && x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1) return true;
    return false;
  }
  // Height of the floor under a point: the stair ramps between the two floors.
  floorY(x, z, lv = this.pose.lv || 0) {
    if (!this.s.loft) return 0;
    const S = LOFT.stair;
    if (x > S.x0 - 0.05 && x < S.x1 + 0.05 && z < S.bot && z > S.top) return clamp((S.bot - z) / (S.bot - S.top), 0, 1) * LOFT.y;
    return lv ? LOFT.y : 0;
  }
  update(dt) {
    this.t += dt; WIND.value = this.t;
    if (this.boats) for (const b of this.boats) { const p = this.t * 0.9 + b.ph; b.m.position.y = Math.sin(p) * 0.04 - 0.02; b.m.rotation.z = Math.sin(p * 0.8) * 0.025; b.m.rotation.x = Math.cos(p * 0.7) * 0.015; }
    this.refresh();
    updateEggs(this, dt);
    updateWeather(this, dt);
    updateHoliday(this, dt);
    updateSnowballs(this, dt); updateSnowmen(this, dt);
    updateSkyport(this, dt, this.t);
    updateBoulevard(this, dt);
    updateDome(this, dt, this.t);
    const p = this.pose, k = this.keys;
    // Belt and braces: an auto-walk that makes no headway for 4 s of real time is dropped, whatever the cause.
    if (this.path.length) {
      const W = this.walkWd, nowR = performance.now();
      if (!W || Math.hypot(p.x - W.x, p.z - W.z) > 0.3) this.walkWd = { x: p.x, z: p.z, t: nowR };
      else if (nowR - W.t > 4000 && this.active) { this.path = []; this.pathStation = null; this.prog = null; this.walkWd = null; }
    } else this.walkWd = null;
    if (this.active) {
      const turn = (k.has('arrowleft') ? -1 : 0) + (k.has('arrowright') ? 1 : 0);
      p.yaw += turn * 2.2 * dt;
      if (k.has('pageup')) p.pitch = clamp(p.pitch + dt, -0.56, 0.56);
      if (k.has('pagedown')) p.pitch = clamp(p.pitch - dt, -0.56, 0.56);
      const f = (k.has('w') || k.has('arrowup') ? 1 : 0) - (k.has('s') || k.has('arrowdown') ? 1 : 0) + this.axis.z;
      const r = (k.has('d') ? 1 : 0) - (k.has('a') ? 1 : 0) + this.axis.x;
      let mx = 0, mz = 0;
      const sin = Math.sin(p.yaw), cos = Math.cos(p.yaw);
      if (f || r) { mx = sin * f + cos * r; mz = cos * f - sin * r; }
      else if (this.path.length) {
        const tgt = this.path[0], dx = tgt.x - p.x, dz = tgt.z - p.z, dist = Math.hypot(dx, dz);
        // Watchdog: if the next waypoint gets no closer for 1.5 s (wedged on a bench, sliding along a wall), give up the walk.
        const P = this.prog;
        if (!P || P.n !== this.path.length || dist < P.d - 0.2) this.prog = { n: this.path.length, d: dist, t: 0 };
        else if ((P.t += dt) > 1.5) {
          this.path = []; this.prog = null;
          const st = this.pathStation; this.pathStation = null;
          if (st && Math.hypot(st.x - p.x, st.z - p.z) < st.reach + 1) this.game.onUse(st);
        }
        if (!this.path.length) { /* the watchdog just ended the walk */ }
        else if (dist < 0.25) {
          this.path.shift();
          if (!this.path.length && this.pathStation) { const st = this.pathStation; this.pathStation = null; this.faceTo(st.x, st.z); this.game.onUse(st); }
        } else {
          mx = dx / dist; mz = dz / dist;
          const want = Math.atan2(dx, dz), diff = Math.atan2(Math.sin(want - p.yaw), Math.cos(want - p.yaw));
          p.yaw += diff * Math.min(1, dt * 6);
        }
      }
      const len = Math.hypot(mx, mz);
      // Momentum: speed builds up over a few frames and bleeds off when you let go, so moving feels weighty.
      const sprint = k.has('shift') && len > 0.01;
      const top = (sprint ? 6.4 : 4.2) * (this.coffeeUntil > Date.now() ? 1.3 : 1) / Math.max(1, len);
      const V = this.vel ||= { x: 0, z: 0 }, acc = Math.min(1, dt * (len > 0.01 ? 11 : 13));
      V.x += (mx * top - V.x) * acc; V.z += (mz * top - V.z) * acc;
      if (Math.hypot(V.x, V.z) < 0.03) V.x = V.z = 0;
      this.sprint = sprint && this.path.length === 0;
      this.moving = Math.hypot(V.x, V.z) > 0.25;
      if (V.x || V.z) {
        const ox = p.x, oz = p.z;
        if (!this.collide(p.x + V.x * dt, p.z)) p.x += V.x * dt; else V.x *= 0.2;
        if (!this.collide(p.x, p.z + V.z * dt)) p.z += V.z * dt; else V.z *= 0.2;
        // Footsteps land at the bottom of each head-bob dip: one every ~0.8 m, sounding like whatever is underfoot.
        const moved = Math.hypot(p.x - ox, p.z - oz);
        this.stepDist = (this.stepDist || 0) + moved;
        const step = Math.floor(this.stepDist / 0.8);
        if (step !== this.stepN && !this.airY) {
          this.stepN = step;
          const inside = p.x > -12 && p.x < 12 && p.z > -28 && p.z < -8;
          this.game.onStep?.(inside ? 'floor' : WX.snow.value > 0.3 ? 'snow' : WX.wet.value > 0.3 ? 'wet' : 'street');
        }
        if (this.path.length && moved < top * dt * 0.15) {
          this.stuck += dt;
          if (this.stuck > 0.6) { this.path = []; const st = this.pathStation; this.pathStation = null; if (st && Math.hypot(st.x - p.x, st.z - p.z) < st.reach + 1) this.game.onUse(st); }
        } else this.stuck = 0;
      }
    } else { this.moving = false; this.sprint = false; if (this.vel) this.vel.x = this.vel.z = 0; }
    // Which floor: on the stair, past halfway counts as upstairs.
    if (!this.s.loft) p.lv = 0;
    else { const S = LOFT.stair; if (p.x > S.x0 - 0.05 && p.x < S.x1 + 0.05 && p.z < S.bot && p.z > S.top) p.lv = (S.bot - p.z) / (S.bot - S.top) > 0.5 ? 1 : 0; }
    this.floorH = this.floorY(p.x, p.z, p.lv);
    this.updateJump(dt);
    this.updateScene();
    const zone = districtAt(p.x, p.z).id;
    if (zone !== this.zone) { this.zone = zone; this.game.onEnter(zone); }
    this.updatePeople(dt);
    this.updateFx(dt);
    this.updateAutomation(dt);
    updateTown(this, this.s, Date.now(), dt);
    // Focus: what the crosshair points at, else the nearest station in reach.
    let focus = null;
    const aim = this.pick(0, 0);
    if (aim && Math.hypot(aim.x - p.x, aim.z - p.z) < 14) focus = aim;
    if (!focus || Math.hypot(focus.x - p.x, focus.z - p.z) > focus.reach + 0.6) {
      let best = null, bd = 1e9;
      for (const st of this.stations()) { if ((st.lv || 0) !== (p.lv || 0)) continue; const d = Math.hypot(st.ax - p.x, st.az - p.z); if (d < st.reach && d < bd) { bd = d; best = st; } }
      if (best) focus = best;
    }
    const near = focus ? Math.hypot(focus.x - p.x, focus.z - p.z) < focus.reach + 0.6 : false;
    const key = focus ? focus.kind + focus.bay + focus.id + near : '';
    if (key !== this.focusKey) { this.focusKey = key; this.game.onHint(focus, near); }
    this.focus = focus;
  }
  updateFx(dt) {
    const s = this.s, now = Date.now();
    // Sparks at active print heads
    (this.bays || []).forEach((b, i) => {
      const m = s.machines[i];
      if (m?.job && b.head && Math.random() < dt * 6) {
        const nw = b.head.userData.nozzle.getWorldPosition(this._vs || (this._vs = new THREE.Vector3())), hx = nw.x, hy = nw.y - 0.03, hz = -nw.z;
        this.sparks.emit(hx, hy, hz, Math.random() < 0.5 ? '#ffd27a' : '#ff9b54', (Math.random() - 0.5) * 0.5, 0.3 + Math.random() * 0.4, (Math.random() - 0.5) * 0.5, 0.18 + Math.random() * 0.12);
      }
    });
    // Fountain spray
    const FW = this.fountainWater;
    if (FW) { const want = WX.snow.value > 0.5 ? 1 : 0; if (Math.abs(want - FW.frozen) > 0.001) { FW.frozen += Math.sign(want - FW.frozen) * Math.min(Math.abs(want - FW.frozen), dt / 6); FW.mat.color.copy(FW.water).lerp(FW.ice, FW.frozen); FW.mat.emissive.copy(FW.em).multiplyScalar(1 - FW.frozen); FW.mat.roughness = 0.1 + FW.frozen * 0.25; } }
    if (this.fountain && (!FW || FW.frozen < 0.5) && Math.random() < dt * 30) this.sparks.emit(this.fountain.x, 1.6, this.fountain.z, '#9fd6ff', (Math.random() - 0.5) * 1.4, 2 + Math.random(), (Math.random() - 0.5) * 1.4, 0.9);
    this.sparks.update(dt); this.confetti.update(dt); updateFireworks(this, dt);
    // Smokestack puffs while anything is printing
    const busy = s.machines.some(m => m.job);
    this.smokeT -= dt;
    if (busy && this.smokeT <= 0) {
      this.smokeT = 0.55;
      const pf = this.smoke.find(q => q.life <= 0);
      if (pf) { pf.life = pf.max = 6 + Math.random() * 2; pf.x = this.stack.x; pf.y = this.stack.y; pf.z = this.stack.z; pf.vx = 0.35 + Math.random() * 0.3; pf.sp.visible = true; }
    }
    const tint = this.tmpC.copy(SMOKE_NIGHT).lerp(SMOKE_DAY, 1 - this.night);
    for (const q of this.smoke) {
      if (q.life <= 0) continue;
      q.life -= dt;
      if (q.life <= 0) { q.sp.visible = false; continue; }
      const f = 1 - q.life / q.max;
      q.y += dt * (1.1 - f * 0.5); q.x += q.vx * dt;
      q.sp.position.set(q.x, q.y, -q.z);
      q.sp.scale.setScalar(1.2 + f * 4);
      q.sp.material.opacity = 0.5 * Math.min(1, f * 5) * (1 - f);
      q.sp.material.color.copy(tint);
    }
    // Boxes riding the shipping belt
    this.beltTex.offset.x -= dt * (this.movers.length ? 1.6 : 0.25);
    for (const mv of this.movers) {
      mv.t += dt;
      const f = Math.min(1, mv.t / 1.5);
      mv.g.position.x = 6.9 + f * 4.1;
      if (mv.t > 1.5) { const k = Math.max(0, 1 - (mv.t - 1.5) / 0.35); mv.g.scale.setScalar(k); mv.g.position.y = 0.97 - (1 - k) * 0.3; }
      if (mv.t > 1.85 && !mv.done) { mv.done = true; this.scene.remove(mv.g); this.celebrate('ship'); }
    }
    this.movers = this.movers.filter(m => !m.done);
    void now;
  }
  faceTo(x, z) { this.pose.yaw = Math.atan2(x - this.pose.x, z - this.pose.z); }

  // ---------- cutscenes ----------
  // A shot glides the camera from `from` to `to` while looking from `look` to `lookTo` (world x, y, z).
  // 'eye' means the player's own eye position and view. Optional: start(), tick(f, dt), end(), shake, cap.
  playScene(shots, done) {
    const list = shots.slice();
    const last = list[list.length - 1];
    if (!last.noReturn) list.push({ from: 'prev', to: 'eye', look: 'prev', lookTo: 'eye', dur: 1.1, ease: 'inout' });
    this.cine = { shots: list, i: -1, t: 0, done, prevPos: null, prevLook: null };
    this.keys.clear(); this.axis.x = this.axis.z = 0;
    this.nextShot();
  }
  eyeLook() { const p = this.pose; return [p.x + Math.sin(p.yaw) * Math.cos(p.pitch) * 5, EYE + (this.floorH || 0) + Math.sin(p.pitch) * 5, p.z + Math.cos(p.yaw) * Math.cos(p.pitch) * 5]; }
  nextShot() {
    const c = this.cine;
    const cur = c.shots[c.i];
    if (cur) { cur.end?.(); c.prevPos = cur._to; c.prevLook = cur._lookTo; }
    c.i++; c.t = 0;
    const sh = c.shots[c.i];
    if (!sh) return this.endScene();
    const eye = [this.pose.x, EYE + (this.floorH || 0), this.pose.z], el = this.eyeLook();
    const res = (v, prev, e) => v === 'prev' ? (prev || e) : v === 'eye' ? e : v;
    if (sh.orbit) {   // circle around a point: from/to are worked out from the orbit
      const O = sh.orbit, at = a => [O.c[0] + Math.sin(a) * O.r, O.c[1] + (O.h ?? 1.5), O.c[2] + Math.cos(a) * O.r];
      sh._from = at(O.a0); sh._to = at(O.a1); sh._look = sh._lookTo = O.look || O.c;
    } else {
      sh._from = res(sh.from, c.prevPos, eye); sh._to = res(sh.to || sh.from, c.prevPos, eye);
      sh._look = res(sh.look, c.prevLook, el); sh._lookTo = res(sh.lookTo || sh.look, c.prevLook, el);
    }
    sh.start?.();
    this.game.onShot?.(sh, c.i, c.shots.length);
  }
  skipScene() {
    const c = this.cine; if (!c) return;
    for (let i = Math.max(0, c.i); i < c.shots.length; i++) { const sh = c.shots[i]; if (i > c.i) sh.start?.(); sh.end?.(); }
    c.i = c.shots.length; c.shots.length = 0;
    this.endScene();
  }
  endScene() { const c = this.cine; if (!c) return; this.cine = null; this.cineFov = null; this.cineShake = 0; this.tagsHTML = null; c.done?.(); }
  updateScene() {
    const c = this.cine; if (!c) return;
    const sh = c.shots[c.i]; if (!sh) return;
    // Wall-clock timing, so a slow device doesn't drag the scene out.
    const now = performance.now(), dt = Math.min(0.25, (now - (c.last || now)) / 1000); c.last = now;
    c.wall = (c.wall || 0) + dt;
    c.t += dt * (sh.speed ?? 1);
    sh.tick?.(Math.min(1, c.t / sh.dur), dt);
    if (c.t >= sh.dur) this.nextShot();
  }
  // Camera moves with extras: orbits, dutch-angle roll, FOV (zoom punches, dolly zooms), hand-held wobble
  // and impact shake. Reduce-motion keeps only the plain glide.
  sceneCamera(cam, calm) {
    const c = this.cine, sh = c?.shots[c.i]; if (!sh) { this.cineFov = null; return false; }
    const f0 = Math.min(1, c.t / sh.dur);
    let f = sh.ease === 'inout' ? f0 * f0 * (3 - 2 * f0) : sh.ease === 'snap' ? 1 - Math.pow(1 - f0, 5) : sh.ease === 'linear' ? f0 : 1 - Math.pow(1 - f0, 2.2) * 0.85 - 0.15 * (1 - f0);
    if (calm && sh.from !== 'prev') f = 1;
    const L = (a, b) => a + (b - a) * f, LV = v => Array.isArray(v) ? L(v[0], v[1]) : v;
    let P;
    if (sh.orbit && !calm) { const O = sh.orbit, a = L(O.a0, O.a1); P = [O.c[0] + Math.sin(a) * O.r, O.c[1] + (O.h ?? 1.5) + (O.dh || 0) * f, O.c[2] + Math.cos(a) * O.r]; }
    else P = sh._from.map((v, i) => L(v, sh._to[i]));
    const K = sh._look.map((v, i) => L(v, sh._lookTo[i]));
    this.cineShake = Math.max(0, (this.cineShake || 0) - 1.6 / 60);
    const sk = calm ? 0 : (sh.shake || 0) * (1 - f * 0.5) + this.cineShake * 0.5;
    const hh = calm ? 0 : sh.handheld || 0, w = c.wall || 0;
    const n1 = Math.sin(w * 1.9) + Math.sin(w * 3.7 + 1.3) * 0.5, n2 = Math.sin(w * 1.3 + 2) + Math.sin(w * 4.3) * 0.4, n3 = Math.sin(w * 2.3 + 4);
    cam.position.set(P[0] + (Math.random() - 0.5) * sk + n1 * hh, P[1] + (Math.random() - 0.5) * sk + n2 * hh, -P[2] + n3 * hh);
    cam.lookAt(K[0] + n2 * hh * 2, K[1] + n1 * hh * 2, -K[2]);
    const roll = calm ? 0 : (LV(sh.roll) || 0) + n3 * hh * 0.6;
    if (roll) cam.rotateZ(roll);
    let fov = LV(sh.fov) ?? 70;
    if (sh.punch && !calm) { const q = c.t - (sh.punchAt ?? 0.15) * sh.dur; if (q > 0) fov -= sh.punch * 24 * Math.exp(-q * 4) * Math.min(1, q / 0.05); }
    this.cineFov = calm ? 70 : clamp(fov, 18, 110);
    return true;
  }
  // Chunky pixels for the 8-bit cutscene look (n = pixel size; 0 restores the normal resolution).
  setPixelate(n) {
    if ((this.pixelN || 0) === n) return;
    this.pixelN = n;
    if (n) this.renderer.setPixelRatio(1 / n); else { this.tier = null; this.applyQuality(); }
    this.canvas.style.imageRendering = n ? 'pixelated' : '';
    this.resize();
  }

  // ---------- render ----------
  resize() {
    const r = this.root.getBoundingClientRect();
    if (!r.width || !r.height) return;
    this.renderer.setSize(r.width, r.height, false);
    this.camera.aspect = r.width / r.height;
    this.camera.updateProjectionMatrix();
    if (this.composer) { this.composer.setPixelRatio(this.renderer.getPixelRatio()); this.composer.setSize(r.width, r.height); }
  }
  // A satellite view of the whole world for the district map: the real scene from straight above at midday,
  // with no people, cars or weather, drawn tile by tile (one canvas-sized tile at a time) into a 2D canvas.
  // K is pixels per metre. The map draws live markers on top, so it always matches the 3D world.
  mapShot(K = 16) {
    const r = this.renderer, x0 = WORLD.x0, x1 = WORLD.x1, z0 = WORLD.z0, z1 = WORLD.z1;
    const W = Math.round((x1 - x0) * K), H = Math.round((z1 - z0) * K);
    const out = document.createElement('canvas'); out.width = W; out.height = H;
    const c = out.getContext('2d');
    const cam = new THREE.OrthographicCamera(-(x1 - x0) / 2, (x1 - x0) / 2, (z1 - z0) / 2, -(z1 - z0) / 2, 1, 400);
    cam.position.set((x0 + x1) / 2, 200, -(z0 + z1) / 2); cam.up.set(0, 0, -1); cam.lookAt((x0 + x1) / 2, 0, -(z0 + z1) / 2);
    // Midday light, the sun's shadow camera stretched over the whole map, and nothing that moves.
    const keep = { clock0: this.clock0, fog: this.scene.fog, exp: r.toneMappingExposure, sc: { ...this.sun.shadow.camera }, vis: [] };
    const hide = o => { if (o) { keep.vis.push([o, o.visible]); o.visible = false; } };
    for (const cl of this.cullList || []) { keep.vis.push([cl.g, cl.g.visible]); cl.g.visible = !!cl.dyn; }
    hide(this.sky); hide(this.wx?.rainMesh); hide(this.wx?.snowMesh); hide(this.fwGroup);
    for (const v of this.blvdCars || []) hide(v.g);
    this.setHour(12.6); this.updateSky(); this.scene.fog = null; r.toneMappingExposure = 1.05;
    const sun = this.sun, S = sun.shadow.camera, ctr = new THREE.Vector3((x0 + x1) / 2, 0, -(z0 + z1) / 2);
    sun.target.position.copy(ctr); sun.position.copy(ctr).addScaledVector(this.sunDir, 160); sun.target.updateMatrixWorld();
    S.left = -80; S.right = 80; S.top = 80; S.bottom = -80; S.near = 1; S.far = 400; S.updateProjectionMatrix();
    const tw = r.domElement.width, th = r.domElement.height;
    try {
      for (let ty = 0; ty < H; ty += th) for (let tx = 0; tx < W; tx += tw) {
        cam.setViewOffset(W, H, tx, ty, tw, th);
        r.render(this.scene, cam);
        c.drawImage(r.domElement, 0, 0, tw, th, tx, ty, tw, th);
      }
    } finally {
      for (const [o, v] of keep.vis) o.visible = v;
      this.clock0 = keep.clock0; this.scene.fog = keep.fog; r.toneMappingExposure = keep.exp;
      Object.assign(S, { left: keep.sc.left, right: keep.sc.right, top: keep.sc.top, bottom: keep.sc.bottom, near: keep.sc.near, far: keep.sc.far }); S.updateProjectionMatrix();
      this.updateSky();
    }
    return { canvas: out, K, x0, z1 };
  }
  // The photo is taken at the start of a frame, before the normal view is drawn over it, so it never flashes on screen.
  requestMapShot(K, cb) {
    if (this.s.district.view === 'first') { this.shotQ = { K, cb }; return; }
    setTimeout(() => { let r = null; try { r = this.mapShot(K); } catch (e) { console.warn(e); } cb(r); }, 0);
  }
  render(now) {
    if (this.shotQ) { const q = this.shotQ; this.shotQ = null; let r = null; try { r = this.mapShot(q.K); } catch (e) { console.warn(e); } q.cb(r); }
    const t0 = performance.now();
    if (this.lastFrame) this.perf(t0 - this.lastFrame);
    this.lastFrame = t0;
    const s = this.s, p = this.pose, cam = this.camera;
    const fdt = Math.min(0.1, (t0 - (this.prevT || t0)) / 1000); this.prevT = t0;
    const calm = !!this.game.calm?.();
    if (this.warpUntil > t0) this.clock0 -= fdt * 1000 * 40;
    this.updateSky();
    // Camera feel: the head bob follows the footsteps (a dip per step, a sway per stride), sprinting widens the
    // view, strafing and turning lean into the move, and jumps land with a soft dip. Reduce-motion turns it all off.
    const V = this.vel || { x: 0, z: 0 }, spd = Math.hypot(V.x, V.z), amp = calm ? 0 : Math.min(1, spd / 4.2) * (this.airY ? 0.2 : 1);
    this.bobAmp = (this.bobAmp || 0) + (amp - (this.bobAmp || 0)) * Math.min(1, fdt * 8);
    const ph = (this.stepDist || 0) / 0.8 * Math.PI, A = this.bobAmp;
    const bob = (-Math.abs(Math.sin(ph)) + 0.5) * 0.05 * A, sway = Math.sin(ph) * 0.022 * A;
    const right = V.x * Math.cos(p.yaw) - V.z * Math.sin(p.yaw);
    let yawV = (p.yaw - (this.lastYaw ?? p.yaw)); yawV = Math.atan2(Math.sin(yawV), Math.cos(yawV)) / Math.max(1e-3, fdt); this.lastYaw = p.yaw;
    this.yawV = (this.yawV || 0) + (clamp(yawV, -6, 6) - (this.yawV || 0)) * Math.min(1, fdt * 10);
    const lean = calm ? 0 : clamp(-right * 0.006 - this.yawV * 0.006, -0.05, 0.05);
    this.lean = (this.lean || 0) + (lean - (this.lean || 0)) * Math.min(1, fdt * 6);
    const air = this.airY || 0, dip = calm ? 0 : -Math.sin(Math.min(1, this.land || 0) * Math.PI) * 0.09 * (this.land > 0 ? 1 : 0);
    this.rage = Math.max(this.bossMode ? 0.15 : 0, (this.rage || 0) - fdt * 1.2);
    const shake = calm ? 0 : this.rage * 0.07;
    cam.position.set(p.x + Math.cos(p.yaw) * sway + (Math.random() - 0.5) * shake, EYE + (this.floorH || 0) + bob + air + dip + (Math.random() - 0.5) * shake, -(p.z - Math.sin(p.yaw) * sway));
    const powerOut = s.power > Date.now();
    this.renderer.toneMappingExposure = powerOut ? 0.5 : 1.0;
    this.rollT = Math.max(0, (this.rollT || 0) - fdt);
    cam.rotation.set(p.pitch + (calm ? 0 : bob * 0.15), -p.yaw, (this.rollT > 0 ? (1 - this.rollT / 1.2) * Math.PI * 2 : 0) + this.lean);
    const inScene = this.sceneCamera(cam, calm);
    // Field of view: a kick when sprinting; cutscenes set their own.
    const fovWant = this.cineFov ?? (70 + (this.sprint && spd > 4.6 && !calm ? 8 : 0));
    this.fovNow = this.cineFov != null ? this.cineFov : (this.fovNow || 70) + (fovWant - (this.fovNow || 70)) * Math.min(1, fdt * 6);
    if (Math.abs(cam.fov - this.fovNow) > 0.01) { cam.fov = this.fovNow; cam.updateProjectionMatrix(); }
    this.sky.position.copy(cam.position);
    // The scanner hand: lags behind turns, bobs in a figure-eight with the steps, breathes when idle,
    // drops and tilts when sprinting, and jabs forward when you use something.
    const H = this.hand, sp = this.sprint && spd > 4.6 ? 1 : 0;
    this.handSp = (this.handSp || 0) + (sp - (this.handSp || 0)) * Math.min(1, fdt * 6);
    this.reachT = Math.max(0, (this.reachT || 0) - fdt);
    const reach = this.reachT > 0 ? Math.sin((1 - this.reachT / 0.32) * Math.PI) : 0, breathe = calm ? 0 : Math.sin(this.t * 1.7) * 0.004;
    const lagX = calm ? 0 : clamp(-this.yawV * 0.018, -0.06, 0.06);
    H.position.set(0.3 + Math.sin(ph) * 0.014 * A + lagX, -0.27 - Math.abs(Math.cos(ph)) * 0.012 * A + breathe - this.handSp * 0.05 - air * 0.05 + dip * 0.4, -0.62 - reach * 0.09);
    H.rotation.set(0.2 + this.handSp * 0.35 + reach * 0.3, -0.4 + lagX * 2, 0.08 + Math.sin(ph) * 0.03 * A);
    this.carryBox.position.set(Math.sin(ph) * 0.012 * A + lagX * 0.6, -0.36 + (-Math.abs(Math.sin(ph)) + 0.5) * 0.02 * A - air * 0.06 + dip * 0.5 + breathe, -0.75);
    this.carryBox.visible = s.carrying !== null && !inScene && !this.photo;
    this.hand.visible = s.carrying === null && !inScene && !this.photo;
    (this.bays || []).forEach((b, i) => {
      const m = s.machines[i]; if (!m || !b.root) return;
      const o = m.job ? s.orders.find(o => o.id === m.job.id) : null;
      const ready = s.orders.find(o => o.bay === i && o.status === 'Ready' && s.carrying !== o.id);
      const jammed = m.jam > Date.now(), shown = o || ready;
      const pr = o ? progress(m.job, now) : ready ? 1 : 0, tt = this.t * 4.2 + i * 1.7, run = !!o && !jammed && !powerOut;
      // Which product is on the bed, and how much of it exists yet
      const key = shown ? shown.key : '';
      if (key !== b.shapeKey) { for (const g of Object.values(b.shapes)) g.visible = false; b.shapeKey = key; if (key) { b.cur = this.printShape(b, key); b.printMat.color.set(product(shown).hue); } else b.cur = null; }
      if (b.cur) b.cur.visible = pr > 0.01;
      const wob = run ? 1 : 0;
      if (b.type === 'a1') {
        b.bed.position.z = -(0.05 + Math.sin(tt * 1.15) * 0.17 * wob);
        b.arm.position.y = b.armY0 + 0.05 + b.ph * pr;
        b.head.position.x = Math.sin(tt * 1.6) * 0.24 * wob + (jammed ? Math.sin(this.t * 40) * 0.015 : 0);
      } else {
        b.bed.position.y = b.bedY0 - b.ph * pr;
        b.arm.position.z = -(Math.sin(tt * 1.3) * 0.22 * wob);
        b.head.position.x = Math.sin(tt * 1.9) * 0.28 * wob + (jammed ? Math.sin(this.t * 40) * 0.015 : 0);
      }
      // Clip the print at the current layer height (world space)
      b.bed.updateMatrixWorld(); const by = b.bed.getWorldPosition(this._v || (this._v = new THREE.Vector3())).y + b.bedY;
      b.clip.constant = by + 0.42 * pr;
      for (const sp of b.spools) if (run) sp.rotation.z += fdt * 0.8;
      if (this.nozzleMat) this.nozzleMat.emissiveIntensity = 0.6 + (s.machines.some(q => q.job) ? Math.sin(this.t * 9) * 0.3 + 0.6 : 0);
      b.lightMat.emissive.set(jammed || powerOut ? (Math.sin(this.t * 10) > 0 ? '#ff2020' : '#400000') : ready ? '#ff9b2f' : m.job ? (Math.sin(this.t * 6) > 0 ? '#2fe08a' : '#0f6a3c') : '#1a2a3a');
      b.box.visible = !!ready;
      if (ready) { b.box.position.y = b.boxY + Math.abs(Math.sin(this.t * 3)) * 0.15; b.box.rotation.y = this.t; }
    });
    for (const m of this.relicMeshes || []) { m.rotation.y = this.t * 1.5; m.position.y = 0.2 + Math.sin(this.t * 2) * 0.05; }
    const won = s.district.bossWon, chief = this.bossMode === 'chief';
    updateBosses(this, fdt, s, calm);
    if (this.bossLight) this.bossLight.intensity = 30 + (this.bossMode ? 25 + Math.sin(this.t * 9) * 15 + this.rage * 60 : 0);
    const fl = performance.now() < this.flashUntil ? this.flashCh : -1;
    this.relays.forEach((r, i) => { r.material.emissiveIntensity = fl === i ? 3.5 : 0.2; r.scale.y = fl === i ? 0.8 : 0.5; });
    if (this.bossLight) this.bossLight.color.set(fl >= 0 ? CHANNELS[fl].color : this.bossMode === 'serpent' ? '#7dffb0' : chief ? (this.rage > 0.5 ? '#ff2f4f' : '#ff6b9a') : won ? '#7be0a6' : '#d38cff');
    this.blink.emissiveIntensity = Math.sin(this.t * 2.4) > 0.6 ? 4 : 0.2;
    this.scanScreen.material.emissiveIntensity = 1.2 + Math.sin(this.t * 4) * 0.4;
    this.drawBeacon(now);
    this.cullFar(cam);
    if (this.useBloom && this.composer) this.composer.render();
    else this.renderer.render(this.scene, cam);
    // Photo mode: read the frame straight after drawing it, while the drawing buffer still holds it.
    if (this.snapPending) { const cb = this.snapPending; this.snapPending = null; cb(this.canvas.toDataURL('image/jpeg', 0.92)); }
    this.drawTags(now);
  }
  drawBeacon() {
    const B = this.beacon, g = this.game.guide?.();
    const st = g?.st && this.stationFor(g.st);
    const p = this.pose;
    if (this.cine || this.photo || !st || Math.hypot(st.x - p.x, st.z - p.z) < 2.2) { B.g.visible = false; return; }
    B.g.visible = true;
    B.g.position.set(st.x, 0, -st.z);
    const top = st.kind === 'boss' ? 10.2 : st.kind === 'serpent' ? 6.4 : st.kind === 'bay' ? 3.4 : 2.6;
    B.arrow.position.y = top + Math.sin(this.t * 3) * 0.18;
    B.arrow.rotation.y = this.t * 1.5;
    B.beam.material.opacity = 0.14 + Math.sin(this.t * 2.5) * 0.06;
    B.ring.scale.setScalar(1 + (this.t * 0.8 % 1) * 0.8);
    B.ring.material.opacity = 0.7 * (1 - (this.t * 0.8 % 1));
  }
  drawTags(now) {
    if (this.cine) { if (this.tagsHTML !== '') { this.tagsEl.innerHTML = ''; this.tagsHTML = ''; } return; }
    const s = this.s, out = [], v = new THREE.Vector3(), w = this.root.clientWidth, h = this.root.clientHeight;
    const push0 = (x, y, z, text, cls = '') => {
      v.set(x, y, -z).project(this.camera);
      if (v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1) return;
      const dist = Math.hypot(x - this.pose.x, z - this.pose.z); if (dist > (w < 600 ? 9 : 22)) return;
      out.push(`<span class="fp-tag ${cls}" style="transform:translate(${((v.x + 1) / 2 * w).toFixed(0)}px,${((1 - v.y) / 2 * h).toFixed(0)}px) translate(-50%,-100%)">${text}</span>`);
    };
    const push = push0;
    const inFoundry = districtAt(this.pose.x, this.pose.z).id === 'foundry';
    s.machines.forEach((m, i) => {
      if (!inFoundry) return;   // bay labels would otherwise float through the Foundry's walls
      if (bayLv(i) !== (this.pose.lv || 0)) return;   // the other floor's bays are hidden by the slab
      const [x, z, y0 = 0] = FP_BAYS[i], name = PRINTERS[m.type].name, lv = `<em>Lv ${m.lvl || 1}</em>`;
      const push = (x, y, z, ...r) => push0(x, y + y0, z, ...r);
      const ready = s.orders.find(o => o.bay === i && o.status === 'Ready' && s.carrying !== o.id);
      const o = m.job && s.orders.find(o => o.id === m.job.id);
      if (m.jam > now) push(x, 3.0, z, `🔧 JAMMED · Bay ${String(i + 1).padStart(2, '0')}`, 'alert');
      else if (s.power > now && m.job) push(x, 3.0, z, '⚡ POWER OUT', 'alert');
      else if (ready) push(x, 3.2, z, `${ready.mult > 1 ? '🔥 ' : ''}Ready · Bay ${String(i + 1).padStart(2, '0')}`, 'ready');
      else if (!m.job && this.game.stalled?.()) push(x, 2.6, z, '🧵 NO FILAMENT', 'alert');
      else if (m.job) push(x, 2.7, z, `${o?.crit && !o.tune ? '⚠️ ' : ''}${o?.mult > 1 ? '🔥 ' : ''}${name} ${lv} · ${Math.max(0, Math.ceil((m.job.endAt - now) / 1000))}s<i style="width:${(progress(m.job, now) * 100).toFixed(0)}%"></i>`, 'busy');
      else if (Math.hypot(x - this.pose.x, z - this.pose.z) < 9) push(x, 2.4, z, `${name} ${lv}`);
    });
    push(0, 10, 32.6, 'Chief Pontiac.EXE', s.district.bossWon ? 'ok' : 'boss');
    if (s.district.bossWon) push(-6.6, 5.6, 36.2, 'Spool Serpent', s.district.boss2Won ? 'ok' : 'boss');
    push(11.3, 3.0, 16.5, this.game.activityTag?.('race') || 'Drag race', 'scan');
    push(-22.9, 3.4, 11.2, this.game.activityTag?.('stall') || 'Pop-up stall', 'scan');
    if (!s.district.patterns.includes('market')) push(-17, 2.4, 14.1, 'Scan blueprints', 'scan');
    if (!s.district.patterns.includes('garage')) push(17, 2.4, 14.1, 'Scan blueprints', 'scan');
    const carried = s.carrying !== null && s.orders.find(o => o.id === s.carrying);
    if (carried && !carried.town) push(8.9, 2.2, -26.4, 'Drop box here · +10%', 'ready');
    // Oakwood: who is waiting for what, vans on the road, and the door to drop a carried box at.
    for (const o of s.orders) {
      if (!o.town) continue;
      const h = houseById(o.town); if (!h) continue;
      const late = o.due && now > o.due;
      if (carried && carried.id === o.id) push(h.door[0], 2.9, h.door[1], `🚪 Deliver here · +25%`, 'ready');
      else push(h.door[0], 3.6, h.door[1], `📦 ${escH(h.addr)} · ${o.status === 'Ready' ? 'ready to send' : o.status === 'Printing' ? 'printing' : 'queued'}${late ? ' · late' : ` · ${Math.max(0, Math.ceil((o.due - now) / 1000))}s`}`, late ? 'alert' : 'scan');
    }
    for (const v of this.vans || []) if (v.where) {
      const d = v.where.d, t = Math.max(0, Math.ceil(((v.where.going ? d.arrive : d.back) - now) / 1000));
      push(v.where.x, 3.0, v.where.z, `🚐 Van ${v.i + 1} · ${v.where.going ? escH(v.where.h.addr) + ' · ' + t + 's' : 'heading back'}`, 'busy');
    }
    if (s.delivery && s.townOffers?.length) push(30.4, 4.0, 36.3, `📮 ${s.townOffers.length} town order${s.townOffers.length > 1 ? 's' : ''} waiting`, 'scan');
    for (const n of this.npcs) {
      if (n.sayT > 0 && n.say) push(n.x, n.kid ? 1.75 : 2.3, n.z, `<b>${escH(n.name)}</b>${escH(n.say)}`, 'say' + (n.talk > 0 ? ' talk' : ''));
      else if (n.talk > 0) push(n.x, 2.25, n.z, '💬 ' + n.name, 'npc');
      else if (this.game.npcNews?.(n)) push(n.x, n.kid ? 1.7 : 2.25, n.z, '❗', 'news');
    }
    for (const w of this.workers) if (w.sayT > 0 && w.say) push(w.x, 2.3, w.z, `<b>${w.name}</b>${escH(w.say)}`, 'say crew');
    const d = this.dog; if (d && d.sayT > 0) push(d.x, 1.15, d.z, `<b>Biscuit</b>${escH(d.say)}`, 'say dog');
    const html = out.join('');
    if (html !== this.tagsHTML) { this.tagsEl.innerHTML = html; this.tagsHTML = html; }
  }
}
