// Woodward Avenue: a wide four-lane boulevard south of the Foundry, with a tree-lined median, bus stop,
// storefronts, billboards and two-way traffic. Reached through the west park (gap in the old south wall).
import { sedan } from './town.js';
import { SHIFT } from './district.js';
import { lamp as lampModel, shopfrontGeo, bistroGeo, busShelterGeo, shopGlassMat, put } from './models.js';

export const BLVD = { x0: -27.5, x1: 46.5, z0: -38, z1: -20.5, road: [-32.6, -22.8], median: [-28.0, -27.4] };
const LANES = [{ z: -24.1, dir: 1 }, { z: -26.4, dir: 1 }, { z: -29.0, dir: -1 }, { z: -31.3, dir: -1 }];

export function buildBoulevard(f, signTexture) {
  const T = f.tex, B = BLVD, W = B.x1 - B.x0;
  // Sidewalks, the road, the median.
  f.box(B.x0, B.z0, W, B.z1 - B.z0, -0.05, 0.07, '#ffffff', { tex: T.pavers || T.concrete, tile: 1.4, shadow: false });
  f.box(B.x0, B.road[0], W, B.road[1] - B.road[0], -0.04, 0.1, '#ffffff', { tex: T.asphalt, tile: 4, shadow: false });
  const curb = '#b8bcc2';
  f.box(B.x0, B.road[1], W, 0.18, 0, 0.14, curb); f.box(B.x0, B.road[0] - 0.18, W, 0.18, 0, 0.14, curb);
  f.box(B.x0, B.median[0], W, B.median[1] - B.median[0], 0, 0.22, '#9aa1a8', { tex: T.concrete, tile: 1 });
  f.box(B.x0, B.median[0] + 0.08, W, 0.44, 0.22, 0.04, '#ffffff', { tex: T.grass, tile: 2, shadow: false });
  // Lane markings: dashed white between lanes, solid yellow by the median, crosswalks at both ends of the park gate.
  for (let x = B.x0 + 1; x < B.x1; x += 3.2) for (const z of [-25.3, -30.2]) f.box(x, z - 0.06, 1.6, 0.12, 0.07, 0.02, '#f4f0e4', { shadow: false });
  for (const z of [B.median[0] - 0.25, B.median[1] + 0.13]) f.box(B.x0, z, W, 0.12, 0.07, 0.02, '#eed198', { shadow: false });
  for (const cx of [-22.6, 20]) for (let i = 0; i < 16; i++) { const z = B.road[0] + 0.3 + i * 0.62; if (z > B.median[0] - 0.4 && z < B.median[1] + 0.3) continue; f.box(cx - 1.6, z, 3.2, 0.36, 0.07, 0.02, '#f4f0e4', { shadow: false }); }
  // Median trees and lamps along both sidewalks.
  for (let x = B.x0 + 3; x < B.x1 - 2; x += 7.5) if (Math.abs(x + 22.6) > 2.5 && Math.abs(x - 20) > 2.5) f.tree(x, -27.7, 0.95);
  const lamp = f.lampMat || f.mat('#fff1c6', '#ffdf9a', { glow: 2 });
  for (let x = B.x0 + 9; x < B.x1; x += 10) for (const [z, dz] of [[-22.2, -1], [-33.3, 1]]) lampModel(f, x, z, dz > 0 ? 0 : Math.PI, 'blvd', 5.4);
  // South side: a row of storefronts and towers you can't enter, with signs.
  const fronts = [['PONTIAC PIZZA', '#e04f5f'], ['GEAR & GRIND', '#5fc8e8'], ['WOODWARD HOTEL', '#ffd166'], ['ARCADE 248', '#bc9cfc'], ['TACO GARAGE', '#ff9b54'], ['RECORDS', '#5fd48f'], ['LAUNDROMAT', '#79bdff'], ['DINER', '#ff6b7a']];
  const walls = ['#c98d53', '#8b93a8', '#e6e2d8', '#a49c92', '#b5543c', '#7f8ba0', '#d9c8ff', '#f3e3c3'];
  const glass = shopGlassMat(f), shopGlow = f.nightMat('#4a3a2c', '#ffc27a', 0.1, 0.85);
  let x = B.x0 + 0.3, i = 0;
  while (x < B.x1 - 4) {
    // Leave a gap for the Pontiac Dome gate (x 17.6..22.4), opposite the east crosswalk.
    if (x + 7.6 + (i % 3) * 1.4 > 17.4 && x < 22.6) { x = 22.6; continue; }
    const w = 7.6 + (i % 3) * 1.4, h = 5 + ((i * 7) % 5) * 1.6, [name, col] = fronts[i % fronts.length];
    f.box(x, B.z0 + 0.2, w - 0.3, 2.4, 0, 3.4, walls[i % walls.length], { solid: true, tex: T.facade, tile: 6 });
    f.box(x, B.z0 + 0.2, w - 0.3, 3.0, 3.4, h - 3.4, walls[i % walls.length], { tex: T.facade, tile: 6 });
    const cx = x + (w - 0.3) / 2, fz = B.z0 + 3.2, S = shopfrontGeo(w - 0.3, col, walls[i % walls.length], { awning: i % 4 !== 2, seed: i + 1, h });
    put(f, S.frame, f.vcMat(0.6, 0.1), cx, fz);
    put(f, S.glass, glass, cx, fz, 0, 0, { shadow: false });
    put(f, S.back, shopGlow, cx, fz, 0, 0, { shadow: false });
    f.sign(cx, fz + 0.19, Math.min(w - 1.2, 6), 0.62, 3.6, signTexture(name, { bg: '#1d2a36', fg: col, h: 160 }), 'north');
    if (['PONTIAC PIZZA', 'GEAR & GRIND', 'DINER'].includes(name)) { const bx = cx - (w - 0.3) / 4; put(f, bistroGeo(col), f.vcMat(0.55, 0.2), bx, -33.75); f.solids.push({ x0: bx - 0.4, z0: -34.3, x1: bx + 0.4, z1: -33.2 }); }
    x += w; i++;
  }
  // Bus stop and a big billboard over the road.
  put(f, busShelterGeo(), f.vcMat(0.3, 0.3), 5.8, -33.9);
  f.solids.push({ x0: 4.0, z0: -34.5, x1: 7.6, z1: -34.2 });
  f.sign(3.6, -33.47, 0.84, 0.4, 2.85, signTexture('BUS 248', { bg: '#24456e', fg: '#fff', h: 160 }), 'north');
  for (const px of [-6, 6]) f.box(px - 0.2, -22.0, 0.4, 0.4, 0, 9, '#3a3f4a', { solid: true });
  f.box(-7, -22.2, 14, 0.4, 9, 3.2, '#1d2a36');
  const bb = signTexture('WOODWARD AVE · PRINTED IN PONTIAC', { bg: '#ff9b54', fg: '#1d2a36', w: 2048, h: 384 });
  f.sign(0, -22.42, 13.6, 2.8, 10.6, bb, 'south'); f.sign(0, -21.98, 13.6, 2.8, 10.6, bb, 'north');
  // Street name signs.
  for (const sx of [-22.6, 20]) { f.box(sx + 2, -21.4, 0.1, 0.1, 0, 3, '#33404c', { solid: true }); f.sign(sx + 2, -21.42, 1.8, 0.32, 3.05, signTexture('WOODWARD AVE', { bg: '#1f7a4a', fg: '#fff', h: 140 }), 'south'); }
  // Two-way traffic.
  const cols = ['#e04f5f', '#3f7fd6', '#f4f6f8', '#3fc4ad', '#f0a830', '#2b333a', '#bc9cfc', '#ff9b54'];
  f.blvdCars = [];
  LANES.forEach((L, li) => {
    for (let k = 0; k < 2; k++) {
      const g = sedan(f, cols[(li * 2 + k) % cols.length]); f.scene.add(g);
      g.rotation.y = L.dir > 0 ? -Math.PI / 2 : Math.PI / 2;
      f.blvdCars.push({ g, L, x: B.x0 + ((k * 0.5 + li * 0.17) % 1) * W, v: 7 + li * 1.1 + k * 0.8 });
    }
  });
}

export function updateBoulevard(f, dt) {
  const B = BLVD, W = B.x1 - B.x0 + 12, p = f.pose;
  // The cars can't be seen from inside the Foundry or from north of Pike Street: skip drawing them there.
  // (BLVD and LANES are in the layout the scenery is built in; the avenue now sits SHIFT metres further south.)
  const show = !!f.cine || (p.z < 3 && !(p.x > -12 && p.x < 12 && p.z > -28 && p.z < -8));
  for (const c of f.blvdCars || []) {
    c.g.visible = show && Math.abs(c.x - p.x) < 48;
    // Slow for the player at the crosswalks.
    const near = Math.abs(p.z - (c.L.z - SHIFT)) < 3 && (c.L.dir > 0 ? p.x - c.x : c.x - p.x) > 0 && Math.abs(p.x - c.x) < 6;
    c.cur = (c.cur ?? c.v) + ((near ? 0 : c.v) - (c.cur ?? c.v)) * Math.min(1, dt * 3);
    c.x += c.L.dir * c.cur * dt;
    if (c.x > B.x1 + 6) c.x -= W; if (c.x < B.x0 - 6) c.x += W;
    c.g.position.set(c.x, 0, -(c.L.z - SHIFT));
  }
}
