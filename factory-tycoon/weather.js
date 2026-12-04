// Weather for the first-person view: clear, cloudy, rain, snow, flurries and fog drift by on their own.
// Rain and snow are GPU particles that wrap around the camera; snow settles on anything facing up (and melts
// again), rain leaves the streets dark and shiny. The Foundry counts as covered, so nothing falls inside it.
import * as THREE from './vendor/three.module.min.js';

// Shared by every enhanced material (see enhanceShader in fp.js).
export const WX = { snow: { value: 0 }, wet: { value: 0 } };

// GLSL added to enhanced materials: settled snow on up-facing surfaces and wet, darker, glossier ground.
export const WEATHER_UNIFORMS = 'uniform float uSnow; uniform float uWet;';
export const WEATHER_COLOR = `
      float wxIn = step(-12.0, vWP.x) * step(vWP.x, 12.0) * step(0.0, vWP.z) * step(vWP.z, 20.0) * step(vWP.y, 5.2);
      float wxUp = smoothstep(0.55, 0.9, normalize(vWN).y) * (1.0 - wxIn);
      float wxSnow = uSnow * wxUp * smoothstep(0.3, 0.62, gN * 0.75 + uSnow * 0.45);
      float wxWet = uWet * wxUp * (1.0 - wxSnow);
      diffuseColor.rgb *= 1.0 - 0.38 * wxWet;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.93, 0.98) * (0.94 + 0.08 * gN), wxSnow);`;
export const WEATHER_ROUGH = 'roughnessFactor = mix(mix(roughnessFactor, 0.14, wxWet * 0.85), 0.92, wxSnow);';

// Kind → how cloudy, how much rain/snow, how foggy.
const KINDS = {
  clear: { cloud: 0.05, rain: 0, snow: 0, fog: 0, icon: '' },
  cloudy: { cloud: 0.7, rain: 0, snow: 0, fog: 0.1, icon: '☁️' },
  rain: { cloud: 0.92, rain: 1, snow: 0, fog: 0.3, icon: '🌧️' },
  drizzle: { cloud: 0.75, rain: 0.35, snow: 0, fog: 0.15, icon: '🌦️' },
  snow: { cloud: 0.8, rain: 0, snow: 1, fog: 0.35, icon: '❄️' },
  flurries: { cloud: 0.5, rain: 0, snow: 0.35, fog: 0.1, icon: '🌨️' },
  fog: { cloud: 0.55, rain: 0, snow: 0, fog: 1, icon: '🌫️' },
};
export const WEATHER_KINDS = Object.keys(KINDS);
const winter = () => [11, 0, 1, 2].includes(new Date().getMonth());
function pick() {
  const w = winter()
    ? [['clear', 26], ['cloudy', 18], ['snow', 26], ['flurries', 20], ['fog', 10]]
    : [['clear', 42], ['cloudy', 20], ['rain', 16], ['drizzle', 12], ['fog', 10]];
  let r = Math.random() * w.reduce((a, x) => a + x[1], 0);
  for (const [k, n] of w) if ((r -= n) < 0) return k;
  return 'clear';
}

const VERT_RAIN = `
uniform float uT, uI; uniform vec3 uCam; uniform vec2 uWind;
attribute float aEnd; attribute float aRand;
varying float vA;
void main() {
  float H = 12.0, S = 22.0;
  float y = mod(position.y - uT * (15.0 + aRand * 5.0), H);
  vec3 dir = normalize(vec3(uWind.x, 15.0, uWind.y));
  vec3 wp = vec3(uCam.x + mod(position.x - uCam.x, S) - S * 0.5, uCam.y - 4.0 + y, uCam.z + mod(position.z - uCam.z, S) - S * 0.5);
  wp += dir * aEnd * (0.6 + aRand * 0.4);
  float inF = step(-12.4, wp.x) * step(wp.x, 12.4) * step(-0.4, wp.z) * step(wp.z, 20.4) * step(wp.y, 6.0);
  vA = step(aRand, uI) * (1.0 - inF) * step(0.0, wp.y) * (0.35 + 0.65 * aEnd);
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`;
const FRAG_RAIN = `
uniform vec3 uCol; varying float vA;
void main() { if (vA < 0.01) discard; gl_FragColor = vec4(uCol, vA * 0.7); }`;
const VERT_SNOW = `
uniform float uT, uI, uScale; uniform vec3 uCam; uniform vec2 uWind;
attribute float aRand;
varying float vA;
void main() {
  float H = 11.0, S = 22.0;
  float y = mod(position.y - uT * (0.9 + aRand * 0.7), H);
  vec3 wp = vec3(position.x + sin(uT * 0.7 + aRand * 40.0) * 0.5 + uWind.x * uT * 0.08, 0.0, position.z + cos(uT * 0.5 + aRand * 25.0) * 0.4 + uWind.y * uT * 0.08);
  wp = vec3(uCam.x + mod(wp.x - uCam.x, S) - S * 0.5, uCam.y - 3.0 + y, uCam.z + mod(wp.z - uCam.z, S) - S * 0.5);
  float inF = step(-12.4, wp.x) * step(wp.x, 12.4) * step(-0.4, wp.z) * step(wp.z, 20.4) * step(wp.y, 6.0);
  vA = step(aRand, uI) * (1.0 - inF) * step(0.0, wp.y);
  vec4 mv = viewMatrix * vec4(wp, 1.0);
  gl_PointSize = max(2.5, uScale * (0.6 + aRand) / max(0.5, -mv.z));
  gl_Position = projectionMatrix * mv;
}`;
const FRAG_SNOW = `
uniform vec3 uCol; varying float vA;
void main() { if (vA < 0.01) discard; float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.05, d); if (a < 0.02) discard; gl_FragColor = vec4(uCol, a * vA); }`;

export function buildWeather(f) {
  const wx = f.wx = { kind: 'clear', cloud: 0.05, rain: 0, snow: 0, fog: 0, next: 0, wind: new THREE.Vector2(1.2, 0.4) };
  setWeather(f, Math.random() < 0.55 ? 'clear' : pick(), true);
  wx.next = 120 + Math.random() * 120;
  const U = () => ({ uT: { value: 0 }, uI: { value: 0 }, uCam: { value: new THREE.Vector3() }, uWind: { value: wx.wind }, uCol: { value: new THREE.Color('#cfd9e6') }, uScale: { value: 30 } });
  // Rain: line segments, two vertices per drop
  { const N = 4200, pos = new Float32Array(N * 6), end = new Float32Array(N * 2), rnd = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) { const x = Math.random() * 22, y = Math.random() * 12, z = Math.random() * 22, r = Math.random();
      for (let k = 0; k < 2; k++) { pos.set([x, y, z], (i * 2 + k) * 3); end[i * 2 + k] = k; rnd[i * 2 + k] = r; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aEnd', new THREE.BufferAttribute(end, 1)); g.setAttribute('aRand', new THREE.BufferAttribute(rnd, 1));
    const m = new THREE.ShaderMaterial({ uniforms: U(), vertexShader: VERT_RAIN, fragmentShader: FRAG_RAIN, transparent: true, depthWrite: false });
    const l = new THREE.LineSegments(g, m); l.frustumCulled = false; l.visible = false; l.renderOrder = 5; f.scene.add(l); wx.rainMesh = l; }
  // Snow: soft round points
  { const N = 7000, pos = new Float32Array(N * 3), rnd = new Float32Array(N);
    for (let i = 0; i < N; i++) { pos.set([Math.random() * 22, Math.random() * 11, Math.random() * 22], i * 3); rnd[i] = Math.random(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aRand', new THREE.BufferAttribute(rnd, 1));
    const m = new THREE.ShaderMaterial({ uniforms: U(), vertexShader: VERT_SNOW, fragmentShader: FRAG_SNOW, transparent: true, depthWrite: false });
    const p = new THREE.Points(g, m); p.frustumCulled = false; p.visible = false; p.renderOrder = 5; f.scene.add(p); wx.snowMesh = p; }
}

export function setWeather(f, kind, instant = false) {
  const wx = f.wx; if (!wx || !KINDS[kind]) return;
  wx.kind = kind; wx.next = 150 + Math.random() * 150;
  const a = Math.random() * Math.PI * 2, s = kind === 'rain' ? 2.6 : 1.2; wx.wind.set(Math.cos(a) * s, Math.sin(a) * s);
  if (instant) Object.assign(wx, { cloud: KINDS[kind].cloud, rain: KINDS[kind].rain, snow: KINDS[kind].snow, fog: KINDS[kind].fog });
}
export const weatherIcon = f => KINDS[f?.wx?.kind]?.icon || '';
export const weatherName = k => ({ clear: 'Clear skies', cloudy: 'Cloudy', rain: 'Rain', drizzle: 'Drizzle', snow: 'Snow', flurries: 'Flurries', fog: 'Fog' })[k] || k;

// Called every frame from FirstPerson.update.
export function updateWeather(f, dt) {
  const wx = f.wx; if (!wx) return;
  wx.next -= dt;
  if (wx.next <= 0 && !f.lockWeather) { const k = pick(); setWeather(f, k === wx.kind ? 'clear' : k); f.game.onWeather?.(wx.kind); }
  const T = KINDS[wx.kind], k = Math.min(1, dt * 0.22);
  for (const key of ['cloud', 'rain', 'snow', 'fog']) wx[key] += (T[key] - wx[key]) * k;
  const day = 1 - (f.night || 0);
  // Snow settles while it snows, and melts (faster by day) once it stops. Rain wets the streets, which then dry.
  if (wx.snow > 0.2) WX.snow.value = Math.min(1, WX.snow.value + dt * 0.012 * wx.snow);
  else WX.snow.value = Math.max(0, WX.snow.value - dt * (0.003 + 0.006 * day));
  const melting = wx.snow < 0.2 && WX.snow.value > 0.05;
  if (wx.rain > 0.15) WX.wet.value = Math.min(1, WX.wet.value + dt * 0.06 * wx.rain);
  else WX.wet.value = Math.max(melting ? 0.4 : 0, WX.wet.value - dt * 0.008);
  const tierK = f.tier === 'low' ? 0.35 : f.tier === 'medium' ? 0.65 : 1;
  const cam = f.camera.position, t = f.t;
  const bright = 0.55 + 0.45 * day;
  for (const [mesh, amt] of [[wx.rainMesh, wx.rain], [wx.snowMesh, wx.snow]]) {
    if (!mesh) continue;
    mesh.visible = amt > 0.02;
    if (!mesh.visible) continue;
    const u = mesh.material.uniforms;
    u.uT.value = t; u.uI.value = amt * tierK; u.uCam.value.copy(cam);
    u.uCol.value.setRGB(0.85 * bright + 0.15, 0.9 * bright + 0.15, 0.97 * bright + 0.15);
  }
  if (wx.snowMesh?.visible) wx.snowMesh.material.uniforms.uScale.value = f.renderer.domElement.height / (2 * Math.tan(f.camera.fov * Math.PI / 360)) * 0.11;
}

// Called at the end of FirstPerson.updateSky: overcast sky, dimmer sun, hidden stars, closer fog.
const GREY_DAY = new THREE.Color('#a7b0bb'), GREY_NIGHT = new THREE.Color('#1a1f29'), tmp = new THREE.Color();
export function weatherSky(f) {
  const wx = f.wx; if (!wx) return;
  const U = f.skyU, c = wx.cloud, day = 1 - (f.night || 0);
  tmp.lerpColors(GREY_NIGHT, GREY_DAY, day);
  U.top.value.lerp(tmp, c * 0.85); U.horizon.value.lerp(tmp, c * 0.7); U.bottom.value.lerp(tmp, c * 0.4);
  U.sunCol.value.multiplyScalar(1 - c * 0.9); U.stars.value *= 1 - c;
  f.sun.intensity *= 1 - 0.72 * c;
  f.hemi.intensity *= 1 + 0.12 * c;
  const fogK = Math.max(wx.fog, wx.snow * 0.55, wx.rain * 0.4);
  f.scene.fog.near = 48 - 40 * fogK; f.scene.fog.far = 175 - 137 * fogK;
  f.scene.fog.color.copy(U.horizon.value).lerp(U.bottom.value, 0.25);
}
