// Procedural voxel-style product and item icons, cached as data URLs.
const cache = new Map();

const shade = (hex, f) => {
  const n = parseInt(hex.slice(1), 16);
  const ch = s => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * f)));
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
};

// Extruded slab: draws a path at an offset for depth, then the face.
function slab(c, path, color, depth = 10) {
  c.save();
  for (let i = depth; i > 0; i--) { c.save(); c.translate(0, i); path(c); c.fillStyle = shade(color, 0.62); c.fill(); c.restore(); }
  path(c); c.fillStyle = color; c.fill();
  c.lineWidth = 2; c.strokeStyle = shade(color, 1.18); c.stroke();
  c.restore();
}
const rr = (x, y, w, h, r) => c => { c.beginPath(); c.roundRect(x, y, w, h, r); };
const W = (c, x, y, s, color = '#26323a') => {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.beginPath(); c.moveTo(3, 12); c.lineTo(10, 12); c.lineTo(13, 24); c.lineTo(18, 16); c.lineTo(23, 16); c.lineTo(25, 24); c.lineTo(31, 12); c.lineTo(38, 12);
  c.lineTo(27, 31); c.lineTo(21, 31); c.lineTo(19, 23); c.lineTo(14, 31); c.lineTo(8, 31); c.closePath();
  c.fillStyle = color; c.fill(); c.restore();
};
function ring(c, x, y, r) {
  c.lineWidth = 6; c.strokeStyle = '#8a96a3'; c.beginPath(); c.arc(x, y + 3, r, 0, 7); c.stroke();
  c.strokeStyle = '#d7dee5'; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke();
}
function shadow(c, x, y, w) { c.fillStyle = 'rgba(15,25,40,.28)'; c.beginPath(); c.ellipse(x, y, w, w * 0.22, 0, 0, 7); c.fill(); }

const DRAW = {
  patch(c, hue) {
    shadow(c, 64, 106, 40);
    slab(c, c => { c.beginPath(); c.ellipse(64, 64, 40, 34, 0, 0, 7); }, hue, 8);
    c.fillStyle = '#1d2a36'; c.beginPath(); c.ellipse(64, 64, 31, 25, 0, 0, 7); c.fill();
    c.fillStyle = '#f4f0e4'; c.beginPath(); c.moveTo(64, 44); c.lineTo(72, 66); c.lineTo(64, 62); c.lineTo(56, 66); c.closePath(); c.fill();
    c.fillStyle = '#ff6b7a'; c.fillRect(60, 66, 8, 10);
    for (const [x, y] of [[46, 54], [82, 52], [78, 76], [48, 76]]) { c.fillStyle = '#ffe7a8'; c.fillRect(x, y, 3, 3); }
  },
  dronefr(c, hue) {
    shadow(c, 64, 104, 46);
    c.strokeStyle = shade(hue, 0.7); c.lineWidth = 10; c.beginPath(); c.moveTo(30, 40); c.lineTo(98, 88); c.moveTo(98, 40); c.lineTo(30, 88); c.stroke();
    c.strokeStyle = hue; c.lineWidth = 8; c.beginPath(); c.moveTo(30, 36); c.lineTo(98, 84); c.moveTo(98, 36); c.lineTo(30, 84); c.stroke();
    for (const [x, y] of [[30, 36], [98, 36], [30, 84], [98, 84]]) { c.fillStyle = '#2b333a'; c.beginPath(); c.ellipse(x, y, 18, 6, 0, 0, 7); c.fill(); c.fillStyle = '#5fc8e8'; c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill(); }
    slab(c, rr(50, 50, 28, 22, 6), '#2b333a', 6);
  },
  balloon(c, hue) {
    shadow(c, 64, 110, 22);
    c.strokeStyle = '#d7dee5'; c.lineWidth = 2; c.beginPath(); c.moveTo(64, 70); c.lineTo(64, 92); c.stroke();
    c.fillStyle = hue; c.beginPath(); c.arc(64, 44, 30, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(54, 34, 9, 0, 7); c.fill();
    slab(c, rr(52, 90, 24, 16, 4), '#f4f0e4', 5);
  },
  fins(c, hue) {
    shadow(c, 64, 108, 44);
    for (const [x, f] of [[26, 1], [70, -1]]) slab(c, c => { c.beginPath(); c.moveTo(x + (f > 0 ? 0 : 32), 30); c.lineTo(x + (f > 0 ? 32 : 0), 70); c.lineTo(x + (f > 0 ? 32 : 0), 96); c.lineTo(x + (f > 0 ? 0 : 32), 96); c.closePath(); }, hue, 7);
    c.fillStyle = '#f4f0e4'; c.fillRect(28, 84, 28, 5); c.fillRect(72, 84, 28, 5);
  },
  satellite(c, hue) {
    shadow(c, 64, 108, 46);
    for (const x of [12, 86]) { slab(c, rr(x, 52, 30, 22, 3), '#2f6fd6', 4); c.strokeStyle = '#9fd6ff'; c.lineWidth = 1; for (let i = 1; i < 3; i++) { c.beginPath(); c.moveTo(x + i * 10, 52); c.lineTo(x + i * 10, 74); c.stroke(); } }
    c.fillStyle = '#8a96a3'; c.fillRect(40, 61, 48, 4);
    slab(c, rr(48, 44, 32, 38, 6), hue, 8);
    c.fillStyle = '#f4f6f8'; c.beginPath(); c.ellipse(64, 34, 14, 6, 0, 0, 7); c.fill(); c.fillRect(62, 34, 4, 12);
  },
  payload(c, hue) {
    shadow(c, 64, 108, 40);
    slab(c, c => { c.beginPath(); c.moveTo(64, 20); c.quadraticCurveTo(98, 50, 98, 96); c.lineTo(30, 96); c.quadraticCurveTo(30, 50, 64, 20); c.closePath(); }, hue, 9);
    c.fillStyle = '#2b333a'; c.fillRect(30, 88, 68, 8);
    c.fillStyle = '#7fd0ff'; c.beginPath(); c.arc(64, 58, 9, 0, 7); c.fill();
    c.fillStyle = '#e04f5f'; c.fillRect(44, 74, 40, 6);
  },
  foamfinger(c, hue) {
    shadow(c, 64, 110, 34);
    slab(c, c => { c.beginPath(); c.moveTo(40, 100); c.lineTo(40, 58); c.quadraticCurveTo(40, 48, 50, 48); c.lineTo(56, 48); c.lineTo(56, 18); c.quadraticCurveTo(56, 10, 64, 10); c.quadraticCurveTo(72, 10, 72, 18); c.lineTo(72, 48); c.quadraticCurveTo(90, 48, 90, 62); c.lineTo(90, 100); c.closePath(); }, hue, 9);
    c.fillStyle = '#1d2a36'; c.font = '900 22px Inter, sans-serif'; c.textAlign = 'center'; c.fillText('#1', 65, 82);
  },
  bobble(c, hue) {
    shadow(c, 64, 110, 30);
    slab(c, rr(44, 92, 40, 12, 3), '#2b333a', 4);
    slab(c, rr(52, 60, 24, 34, 8), hue, 6);
    c.fillStyle = '#f4f6f8'; c.font = '900 14px Inter, sans-serif'; c.textAlign = 'center'; c.fillText('23', 64, 82);
    slab(c, c => { c.beginPath(); c.arc(64, 38, 24, 0, 7); }, '#f1c7a5', 6);
    c.fillStyle = '#1d2a36'; c.beginPath(); c.arc(56, 36, 3, 0, 7); c.arc(72, 36, 3, 0, 7); c.fill();
    c.strokeStyle = '#1d2a36'; c.lineWidth = 2.5; c.beginPath(); c.arc(64, 42, 8, 0.3, Math.PI - 0.3); c.stroke();
    c.fillStyle = hue; c.beginPath(); c.arc(64, 26, 22, Math.PI, 0); c.fill(); c.fillRect(40, 24, 32, 4);
  },
  mascot(c, hue) {
    shadow(c, 64, 110, 38);
    slab(c, c => { c.beginPath(); c.moveTo(30, 36); c.lineTo(38, 12); c.lineTo(52, 30); c.lineTo(76, 30); c.lineTo(90, 12); c.lineTo(98, 36); c.quadraticCurveTo(104, 96, 64, 100); c.quadraticCurveTo(24, 96, 30, 36); c.closePath(); }, hue, 8);
    c.fillStyle = '#fff4e4'; c.beginPath(); c.ellipse(64, 78, 20, 16, 0, 0, 7); c.fill();
    c.fillStyle = '#1d2a36'; c.beginPath(); c.ellipse(50, 54, 7, 9, 0, 0, 7); c.ellipse(78, 54, 7, 9, 0, 0, 7); c.fill();
    c.beginPath(); c.ellipse(64, 72, 6, 4, 0, 0, 7); c.fill();
  },
  trophy(c, hue) {
    shadow(c, 64, 110, 34);
    slab(c, rr(40, 92, 48, 12, 3), '#5a4a3a', 4);
    slab(c, rr(58, 70, 12, 24, 2), hue, 4);
    for (const s of [-1, 1]) { c.strokeStyle = hue; c.lineWidth = 6; c.beginPath(); c.arc(64 + s * 30, 40, 11, s > 0 ? -1.6 : 1.6, s > 0 ? 1.6 : 4.7); c.stroke(); }
    slab(c, c => { c.beginPath(); c.moveTo(38, 20); c.lineTo(90, 20); c.quadraticCurveTo(88, 66, 64, 72); c.quadraticCurveTo(40, 66, 38, 20); c.closePath(); }, hue, 7);
    c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(48, 26, 6, 30);
  },
  scoreboard(c, hue) {
    shadow(c, 64, 108, 46);
    slab(c, rr(52, 78, 24, 22, 2), '#2b333a', 4);
    slab(c, rr(16, 26, 96, 56, 6), '#1d2a36', 8);
    c.fillStyle = hue; c.font = '900 26px Inter, sans-serif'; c.textAlign = 'center'; c.fillText('21', 40, 64); c.fillText('17', 88, 64);
    c.fillStyle = '#ffd166'; c.fillRect(60, 46, 8, 8); c.fillRect(60, 60, 8, 8);
    c.fillStyle = '#7dffb0'; c.font = '800 9px Inter, sans-serif'; c.fillText('HOME', 40, 38); c.fillText('AWAY', 88, 38);
  },
  ring(c, hue) {
    shadow(c, 64, 108, 34);
    c.lineWidth = 14; c.strokeStyle = shade(hue, 0.6); c.beginPath(); c.ellipse(64, 78, 30, 22, 0, 0, 7); c.stroke();
    c.strokeStyle = hue; c.beginPath(); c.ellipse(64, 74, 30, 22, 0, 0, 7); c.stroke();
    slab(c, rr(42, 26, 44, 34, 8), hue, 7);
    c.fillStyle = '#e04f5f'; c.beginPath(); c.moveTo(64, 30); c.lineTo(78, 43); c.lineTo(64, 56); c.lineTo(50, 43); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(56, 38, 4, 6);
  },
  buoy(c, hue) {
    shadow(c, 64, 108, 40);
    c.fillStyle = '#2a6f9a'; c.beginPath(); c.ellipse(64, 98, 44, 9, 0, 0, 7); c.fill();
    slab(c, c => { c.beginPath(); c.moveTo(40, 92); c.lineTo(50, 40); c.lineTo(78, 40); c.lineTo(88, 92); c.closePath(); }, hue, 8);
    c.fillStyle = '#f4f0e4'; c.fillRect(46, 58, 36, 10); c.fillRect(42, 76, 44, 8);
    c.fillStyle = '#3a3f4a'; c.fillRect(60, 22, 8, 20);
    c.shadowColor = '#ffe27a'; c.shadowBlur = 16; c.fillStyle = '#ffe27a'; c.beginPath(); c.arc(64, 22, 9, 0, 7); c.fill(); c.shadowBlur = 0;
  },
  shipkit(c, hue) {
    shadow(c, 64, 106, 48);
    c.fillStyle = 'rgba(190,235,255,.35)'; c.strokeStyle = '#d7f1ff'; c.lineWidth = 3;
    c.beginPath(); c.roundRect(18, 44, 82, 46, 22); c.fill(); c.stroke();
    c.fillStyle = '#8a5a3a'; c.fillRect(98, 56, 14, 22);
    c.fillStyle = '#7b4b2c'; c.beginPath(); c.moveTo(34, 76); c.lineTo(86, 76); c.lineTo(78, 84); c.lineTo(42, 84); c.closePath(); c.fill();
    c.fillStyle = '#f4f0e4'; c.beginPath(); c.moveTo(60, 50); c.lineTo(60, 74); c.lineTo(44, 74); c.closePath(); c.fill();
    c.fillStyle = hue; c.beginPath(); c.moveTo(64, 54); c.lineTo(64, 74); c.lineTo(80, 74); c.closePath(); c.fill();
  },
  kraken(c, hue) {
    shadow(c, 64, 108, 44);
    slab(c, rr(30, 90, 68, 12, 4), '#3a3f4a', 6);
    c.strokeStyle = hue; c.lineWidth = 9; c.lineCap = 'round';
    for (const [x, d] of [[40, -1], [54, -0.5], [74, 0.5], [88, 1]]) { c.beginPath(); c.moveTo(x, 90); c.quadraticCurveTo(x + d * 22, 70, x + d * 8, 58); c.stroke(); }
    c.fillStyle = hue; c.beginPath(); c.ellipse(64, 46, 24, 28, 0, 0, 7); c.fill();
    c.fillStyle = shade(hue, 0.6); c.beginPath(); c.ellipse(64, 40, 16, 12, 0, 0, 7); c.fill();
    c.fillStyle = '#fff'; for (const x of [55, 73]) { c.beginPath(); c.arc(x, 52, 5, 0, 7); c.fill(); }
    c.fillStyle = '#1b1f26'; for (const x of [56, 74]) { c.beginPath(); c.arc(x, 53, 2.5, 0, 7); c.fill(); }
  },
  part(c, hue) {
    shadow(c, 64, 104, 40);
    slab(c, c => { c.beginPath(); c.moveTo(64, 26); c.lineTo(100, 46); c.lineTo(100, 84); c.lineTo(64, 104); c.lineTo(28, 84); c.lineTo(28, 46); c.closePath(); }, hue, 8);
    c.strokeStyle = shade(hue, 0.55); c.lineWidth = 3; c.beginPath(); c.moveTo(28, 46); c.lineTo(64, 66); c.lineTo(100, 46); c.moveTo(64, 66); c.lineTo(64, 104); c.stroke();
  },
  ornament(c, hue) {
    shadow(c, 64, 108, 34);
    c.fillStyle = '#c9a84a'; c.fillRect(56, 20, 16, 12); c.strokeStyle = '#c9a84a'; c.lineWidth = 3; c.beginPath(); c.arc(64, 16, 6, 0, 7); c.stroke();
    const g = c.createRadialGradient(52, 50, 4, 64, 66, 38); g.addColorStop(0, '#fff'); g.addColorStop(0.25, hue); g.addColorStop(1, shade(hue, 0.45));
    c.fillStyle = g; c.beginPath(); c.arc(64, 66, 36, 0, 7); c.fill();
    c.strokeStyle = '#ffd166'; c.lineWidth = 5; c.beginPath(); c.moveTo(30, 62); c.quadraticCurveTo(64, 78, 98, 62); c.stroke();
    W(c, 45, 72, 0.95, '#fff4d6');
  },
  cutter(c, hue) {
    shadow(c, 64, 108, 48);
    const star = c => { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? 13 : 28; c.lineTo(40 + Math.cos(a) * q, 66 + Math.sin(a) * q); } c.closePath(); };
    const man = c => { c.beginPath(); c.arc(86, 38, 11, 2.2, 0.94 + Math.PI * 2 - 2 * Math.PI); c.lineTo(104, 54); c.lineTo(104, 64); c.lineTo(96, 64); c.lineTo(100, 96); c.lineTo(88, 96); c.lineTo(86, 80); c.lineTo(84, 96); c.lineTo(72, 96); c.lineTo(76, 64); c.lineTo(68, 64); c.lineTo(68, 54); c.closePath(); };
    const outline = (path, col) => { c.lineJoin = 'round'; for (let i = 7; i > 0; i--) { c.save(); c.translate(0, i); path(c); c.lineWidth = 6; c.strokeStyle = shade(col, 0.6); c.stroke(); c.restore(); } path(c); c.lineWidth = 6; c.strokeStyle = col; c.stroke(); };
    outline(man, shade(hue, 0.85)); outline(star, hue);
  },
  menorah(c, hue) {
    shadow(c, 64, 108, 46);
    slab(c, rr(46, 92, 36, 10, 3), hue, 6); slab(c, rr(60, 50, 8, 44, 2), hue, 4);
    c.strokeStyle = hue; c.lineWidth = 5; c.lineCap = 'round';
    for (let i = 1; i <= 4; i++) { c.beginPath(); c.moveTo(64 - i * 11, 46); c.quadraticCurveTo(64 - i * 11, 76, 64, 76); c.quadraticCurveTo(64 + i * 11, 76, 64 + i * 11, 46); c.stroke(); }
    c.shadowColor = '#ffb81a'; c.shadowBlur = 10; c.fillStyle = '#ffe27a';
    for (let i = -4; i <= 4; i++) { c.beginPath(); c.ellipse(64 + i * 11, i ? 38 : 32, 3.5, 6, 0, 0, 7); c.fill(); }
    c.shadowBlur = 0;
  },
  keys(c, hue) {
    shadow(c, 64, 104, 42);
    c.save(); c.translate(64, 64); c.rotate(-0.25); c.translate(-64, -64);
    slab(c, rr(30, 44, 70, 46, 10), hue, 12);
    W(c, 44, 46, 1.1);
    c.restore();
    ring(c, 36, 34, 14);
  },
  sign(c, hue) {
    shadow(c, 64, 108, 46);
    slab(c, rr(18, 34, 92, 58, 8), '#3a3f4a', 10);
    c.fillStyle = '#1b1f26'; c.beginPath(); c.roundRect(24, 40, 80, 46, 5); c.fill();
    c.shadowColor = hue; c.shadowBlur = 12;
    c.font = '900 26px Inter, system-ui, sans-serif'; c.fillStyle = hue; c.textAlign = 'center';
    c.fillText('OPEN', 64, 72); c.shadowBlur = 0;
    c.fillStyle = '#8a96a3'; c.fillRect(30, 18, 3, 18); c.fillRect(95, 18, 3, 18);
  },
  mold(c, hue) {
    shadow(c, 64, 106, 46);
    slab(c, rr(18, 42, 92, 50, 12), hue, 12);
    c.fillStyle = shade(hue, 0.6);
    for (const [x, y] of [[40, 56], [64, 56], [88, 56], [40, 76], [64, 76], [88, 76]]) { c.beginPath(); c.ellipse(x, y, 8, 6, 0, 0, 7); c.fill(); }
  },
  nfc(c, hue) {
    shadow(c, 64, 104, 40);
    c.save(); c.translate(64, 64); c.rotate(-0.25); c.translate(-64, -64);
    slab(c, rr(32, 46, 66, 44, 10), hue, 12);
    c.strokeStyle = '#2b2440'; c.lineWidth = 4; c.lineCap = 'round';
    for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(56, 70, 8 + i * 8, -0.8, 0.8); c.stroke(); }
    c.restore();
    ring(c, 38, 36, 13);
  },
  city(c, hue) {
    shadow(c, 64, 108, 46);
    for (let i = 2; i >= 0; i--) {
      c.save(); c.translate(i * 9 - 9, -i * 10 + 6);
      slab(c, rr(30, 50, 66, 40, 9), i === 0 ? hue : shade(hue, 0.85 - i * 0.05), 8);
      c.restore();
    }
    c.font = '900 13px Inter, system-ui, sans-serif'; c.fillStyle = '#1e3b46'; c.textAlign = 'center';
    c.fillText('PONTIAC', 54, 79);
    c.fillText('×300', 54, 92);
  },
  office(c, hue) {
    shadow(c, 64, 108, 46);
    slab(c, rr(16, 36, 96, 56, 6), '#e8e4dc', 10);
    c.fillStyle = hue; c.fillRect(16, 36, 12, 56);
    c.fillStyle = '#3a3f4a';
    c.fillRect(38, 50, 58, 7); c.fillRect(38, 63, 44, 5); c.fillRect(38, 73, 50, 5);
  },
  wholesale(c, hue) {
    shadow(c, 64, 110, 50);
    const box = (x, y, s, col) => {
      c.fillStyle = shade(col, 0.68); c.beginPath(); c.moveTo(x + s, y + s * 0.5); c.lineTo(x + 2 * s, y); c.lineTo(x + 2 * s, y + s); c.lineTo(x + s, y + 1.5 * s); c.fill();
      c.fillStyle = shade(col, 0.85); c.beginPath(); c.moveTo(x, y); c.lineTo(x + s, y + s * 0.5); c.lineTo(x + s, y + 1.5 * s); c.lineTo(x, y + s); c.fill();
      c.fillStyle = col; c.beginPath(); c.moveTo(x, y); c.lineTo(x + s, y - s * 0.5); c.lineTo(x + 2 * s, y); c.lineTo(x + s, y + s * 0.5); c.fill();
    };
    box(20, 70, 22, '#c98d53'); box(64, 70, 22, '#c98d53'); box(42, 50, 22, '#d9a066');
    c.fillStyle = hue; c.fillRect(56, 50, 16, 6);
  },
  jersey(c, hue) {
    shadow(c, 64, 106, 40);
    slab(c, c => { c.beginPath(); c.moveTo(34, 30); c.lineTo(50, 24); c.quadraticCurveTo(64, 34, 78, 24); c.lineTo(94, 30); c.lineTo(102, 48); c.lineTo(88, 54); c.lineTo(88, 96); c.lineTo(40, 96); c.lineTo(40, 54); c.lineTo(26, 48); c.closePath(); }, hue, 8);
    c.font = '900 34px Inter, system-ui, sans-serif'; c.fillStyle = '#1e3b33'; c.textAlign = 'center'; c.fillText('24', 64, 82);
  },
  stadium(c, hue) {
    shadow(c, 64, 108, 46);
    slab(c, rr(16, 30, 96, 62, 6), '#2a333d', 10);
    c.shadowColor = hue; c.shadowBlur = 14; c.fillStyle = hue; c.fillRect(24, 38, 80, 46); c.shadowBlur = 0;
    c.fillStyle = '#1e4a37'; c.fillRect(24, 64, 80, 20);
    c.fillStyle = '#ffffff'; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(36 + i * 19, 46, 4, 0, 7); c.fill(); }
  },
  pitpass(c, hue) {
    shadow(c, 64, 108, 34);
    c.strokeStyle = '#e04f5f'; c.lineWidth = 6; c.beginPath(); c.moveTo(46, 8); c.lineTo(58, 40); c.moveTo(82, 8); c.lineTo(70, 40); c.stroke();
    slab(c, rr(38, 38, 52, 64, 8), hue, 8);
    c.fillStyle = '#16324a'; c.fillRect(46, 48, 36, 8);
    c.strokeStyle = '#16324a'; c.lineWidth = 3; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(56, 82, 5 + i * 6, -0.8, 0.8); c.stroke(); }
  },
  roadster(c, hue) {
    shadow(c, 64, 100, 50);
    slab(c, c => { c.beginPath(); c.moveTo(14, 78); c.lineTo(22, 62); c.lineTo(46, 58); c.lineTo(58, 44); c.lineTo(84, 44); c.lineTo(98, 58); c.lineTo(114, 64); c.lineTo(114, 80); c.closePath(); }, hue, 8);
    c.fillStyle = '#bfe6ff'; c.beginPath(); c.moveTo(60, 48); c.lineTo(82, 48); c.lineTo(92, 58); c.lineTo(52, 58); c.closePath(); c.fill();
    c.fillStyle = '#1b2026'; for (const x of [34, 94]) { c.beginPath(); c.arc(x, 84, 12, 0, 7); c.fill(); c.fillStyle = '#8a96a3'; c.beginPath(); c.arc(x, 84, 5, 0, 7); c.fill(); c.fillStyle = '#1b2026'; }
    c.fillStyle = '#fff'; c.fillRect(60, 64, 16, 8);
  },
  corelamp(c, hue) {
    shadow(c, 64, 110, 34);
    slab(c, rr(40, 86, 48, 16, 4), '#3a3450', 6);
    c.shadowColor = hue; c.shadowBlur = 26; c.fillStyle = hue; c.beginPath(); c.arc(64, 54, 28, 0, 7); c.fill(); c.shadowBlur = 0;
    c.fillStyle = '#fff3ff'; c.beginPath(); c.arc(64, 54, 11, 0, 7); c.fill();
    c.strokeStyle = '#3a3450'; c.lineWidth = 4; c.beginPath(); c.ellipse(64, 54, 34, 10, 0.3, 0, 7); c.stroke();
  },
  automaton(c, hue) {
    shadow(c, 64, 112, 30);
    c.fillStyle = '#4a5661'; c.fillRect(48, 86, 12, 22); c.fillRect(68, 86, 12, 22);
    slab(c, rr(40, 50, 48, 40, 6), hue, 6);
    slab(c, rr(46, 18, 36, 30, 6), '#5c6873', 6);
    c.fillStyle = '#ff6b7a'; c.fillRect(52, 28, 9, 6); c.fillRect(67, 28, 9, 6);
    c.fillStyle = '#26323a'; W(c, 47, 50, 0.85);
  },
  serpent(c, hue) {
    shadow(c, 64, 112, 34);
    slab(c, rr(40, 92, 48, 14, 4), '#24323a', 6);
    c.shadowColor = hue; c.shadowBlur = 22; c.lineCap = 'round';
    c.strokeStyle = hue; c.lineWidth = 13; c.beginPath();
    c.moveTo(44, 90); c.bezierCurveTo(20, 70, 100, 66, 74, 48); c.bezierCurveTo(56, 36, 50, 28, 66, 20); c.stroke();
    c.shadowBlur = 0; c.strokeStyle = '#eafff2'; c.lineWidth = 4; c.stroke();
    c.fillStyle = '#ff6b7a'; c.beginPath(); c.arc(70, 18, 4, 0, 7); c.fill();
  },
  perk(c, hue) {
    shadow(c, 64, 110, 34);
    slab(c, c2 => { c2.beginPath(); c2.moveTo(64, 18); c2.lineTo(100, 38); c2.lineTo(100, 74); c2.lineTo(64, 98); c2.lineTo(28, 74); c2.lineTo(28, 38); c2.closePath(); }, hue, 8);
    c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.arc(64, 58, 14, 0, 7); c.fill();
    c.fillStyle = shade(hue, 0.55); c.beginPath(); c.arc(64, 58, 7, 0, 7); c.fill();
  },
  // Shop items
  a1(c) { printerIcon(c, '#ff9855', false); },
  x1(c) { printerIcon(c, '#62e1cf', true); },
  x2(c) { printerIcon(c, '#bc9cfc', true, true); },
  forge(c) {
    printerIcon(c, '#f7c948', true, true);
    c.shadowColor = '#ff6b2a'; c.shadowBlur = 14; c.fillStyle = '#ff9b54';
    c.beginPath(); c.moveTo(98, 30); c.quadraticCurveTo(112, 14, 104, 2); c.quadraticCurveTo(122, 16, 114, 36); c.closePath(); c.fill();
    c.fillStyle = '#ffe27a'; c.beginPath(); c.moveTo(102, 32); c.quadraticCurveTo(110, 22, 107, 14); c.quadraticCurveTo(116, 24, 111, 34); c.closePath(); c.fill(); c.shadowBlur = 0;
  },
  spool(c) {
    shadow(c, 64, 104, 36);
    c.fillStyle = '#4a5661'; c.beginPath(); c.ellipse(64, 84, 34, 14, 0, 0, 7); c.fill();
    c.fillStyle = '#ff9b54'; c.fillRect(34, 46, 60, 38);
    c.fillStyle = '#ffb57a'; c.beginPath(); c.ellipse(64, 46, 30, 12, 0, 0, 7); c.fill();
    c.fillStyle = '#5c6873'; c.beginPath(); c.ellipse(64, 44, 34, 14, 0, 0, 7); c.lineWidth = 4; c.strokeStyle = '#5c6873'; c.stroke();
    c.fillStyle = '#2b333a'; c.beginPath(); c.ellipse(64, 44, 9, 4, 0, 0, 7); c.fill();
  },
  bulk(c) {
    for (const [dx, dy, col] of [[-22, 10, '#6ee0c8'], [22, 10, '#b7a1ff'], [0, -6, '#ff9b54']]) {
      c.save(); c.translate(dx, dy); c.scale(0.7, 0.7); c.translate(28, 24);
      c.fillStyle = '#4a5661'; c.beginPath(); c.ellipse(64, 84, 34, 14, 0, 0, 7); c.fill();
      c.fillStyle = col; c.fillRect(34, 46, 60, 38);
      c.fillStyle = shade(col, 1.15); c.beginPath(); c.ellipse(64, 46, 32, 13, 0, 0, 7); c.fill();
      c.fillStyle = '#2b333a'; c.beginPath(); c.ellipse(64, 46, 9, 4, 0, 0, 7); c.fill();
      c.restore();
    }
  },
  staff(c) {
    shadow(c, 64, 112, 26);
    c.fillStyle = '#36475a'; c.fillRect(50, 82, 11, 28); c.fillRect(67, 82, 11, 28);
    c.fillStyle = '#3fc4ad'; c.beginPath(); c.roundRect(44, 52, 40, 34, 5); c.fill();
    c.fillStyle = '#f4f0d8'; c.fillRect(44, 64, 40, 4);
    c.fillStyle = '#c88a62'; c.beginPath(); c.roundRect(50, 28, 28, 26, 5); c.fill();
    c.fillStyle = '#f4d35e'; c.beginPath(); c.roundRect(46, 20, 36, 12, 5); c.fill();
    c.fillStyle = '#20262c'; c.fillRect(57, 39, 4, 5); c.fillRect(67, 39, 4, 5);
  },
  clerk(c) {
    shadow(c, 64, 112, 40);
    slab(c, rr(18, 70, 56, 36, 5), '#c98d53', 8);
    c.fillStyle = '#ffd27a'; c.fillRect(42, 70, 8, 36);
    c.fillStyle = '#36475a'; c.fillRect(78, 84, 10, 24); c.fillRect(94, 84, 10, 24);
    c.fillStyle = '#ff9b54'; c.beginPath(); c.roundRect(74, 54, 34, 34, 5); c.fill();
    c.fillStyle = '#c88a62'; c.beginPath(); c.roundRect(78, 30, 26, 24, 5); c.fill();
    c.fillStyle = '#3fc4ad'; c.beginPath(); c.roundRect(75, 22, 32, 11, 5); c.fill();
    c.fillStyle = '#20262c'; c.fillRect(84, 40, 4, 5); c.fillRect(94, 40, 4, 5);
    c.strokeStyle = '#5fe39a'; c.lineWidth = 6; c.lineCap = 'round';
    c.beginPath(); c.moveTo(24, 50); c.lineTo(36, 60); c.lineTo(56, 36); c.stroke();
  },
  supply(c) {
    shadow(c, 64, 110, 48);
    slab(c, rr(14, 58, 72, 34, 6), '#3f6b77', 8);
    c.fillStyle = '#2a333d'; c.fillRect(86, 66, 26, 26);
    c.fillStyle = '#9cc3d6'; c.fillRect(92, 70, 14, 10);
    for (const x of [30, 70, 100]) { c.fillStyle = '#1b1f24'; c.beginPath(); c.arc(x, 96, 9, 0, 7); c.fill(); c.fillStyle = '#8a96a3'; c.beginPath(); c.arc(x, 96, 3.5, 0, 7); c.fill(); }
    ['#ff9b54', '#6ee0c8', '#b7a1ff'].forEach((col, i) => { c.fillStyle = col; c.beginPath(); c.arc(30 + i * 22, 46, 11, 0, 7); c.fill(); c.fillStyle = shade(col, 0.6); c.beginPath(); c.arc(30 + i * 22, 46, 4, 0, 7); c.fill(); });
    c.fillStyle = '#ffd166'; c.font = '900 18px Inter, system-ui, sans-serif'; c.fillText('AUTO', 26, 82);
  },
  delivery(c) {
    shadow(c, 64, 108, 50);
    slab(c, rr(12, 44, 70, 50, 6), '#f4f6f8', 8);
    c.fillStyle = '#24456e'; c.fillRect(12, 64, 70, 12);
    slab(c, rr(82, 58, 34, 36, 7), '#f4f6f8', 8);
    c.fillStyle = '#22303a'; c.beginPath(); c.roundRect(90, 62, 22, 14, 3); c.fill();
    c.fillStyle = '#ffad5a'; c.fillRect(40, 38, 22, 6);
    for (const x of [32, 96]) { c.fillStyle = '#1b1f24'; c.beginPath(); c.arc(x, 98, 11, 0, 7); c.fill(); c.fillStyle = '#c9ccd2'; c.beginPath(); c.arc(x, 98, 4.5, 0, 7); c.fill(); }
    c.fillStyle = '#c99b62'; c.fillRect(22, 18, 22, 18); c.fillStyle = '#a77a45'; c.fillRect(31, 18, 4, 18);
  },
  van(c) {
    DRAW.delivery(c);
    c.fillStyle = '#5fe39a'; c.beginPath(); c.arc(100, 26, 16, 0, 7); c.fill();
    c.fillStyle = '#10301c'; c.fillRect(92, 23, 16, 6); c.fillRect(97, 18, 6, 16);
  },
  star(c) {
    shadow(c, 64, 110, 34);
    c.save(); c.translate(64, 62);
    const path = cc => { cc.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 18 : 42; cc.lineTo(Math.cos(a) * r, Math.sin(a) * r); } cc.closePath(); };
    slab(c, path, '#ffd166', 8);
    c.restore();
  },
  boost(c) {
    shadow(c, 64, 108, 34);
    slab(c, rr(36, 30, 56, 62, 10), '#ffcf5c', 10);
    c.fillStyle = '#3a2a10'; c.beginPath();
    c.moveTo(70, 38); c.lineTo(50, 66); c.lineTo(63, 66); c.lineTo(58, 86); c.lineTo(80, 56); c.lineTo(66, 56); c.closePath(); c.fill();
  },
  expand(c) {
    shadow(c, 64, 108, 50);
    slab(c, rr(18, 52, 92, 40, 4), '#8f5546', 10);
    c.fillStyle = '#5c6a74'; c.fillRect(48, 62, 32, 30);
    c.fillStyle = 'rgba(0,0,0,.2)'; for (let y = 66; y < 92; y += 6) c.fillRect(48, y, 32, 2);
    c.fillStyle = '#7ff0a0'; c.fillRect(58, 22, 12, 28); c.fillRect(50, 30, 28, 12);
  },
};

function printerIcon(c, accent, enclosed, big) {
  shadow(c, 64, 110, 44);
  c.fillStyle = '#5b6b78'; c.beginPath(); c.roundRect(20, 84, 88, 18, 3); c.fill();
  const h = big ? 70 : 58, top = 86 - h;
  if (enclosed) {
    c.fillStyle = '#262d35'; c.beginPath(); c.roundRect(28, top, 72, h, 5); c.fill();
    c.fillStyle = 'rgba(170,220,235,.35)'; c.fillRect(34, top + 10, 60, h - 16);
    c.fillStyle = accent; c.fillRect(28, top, 72, 6);
    c.fillStyle = accent; c.fillRect(56, top + 14, 16, 12);
    c.fillStyle = '#ff9b54'; c.fillRect(50, 70, 28, 12);
  } else {
    c.fillStyle = '#2b3138'; c.fillRect(30, 76, 68, 8);
    c.fillStyle = '#d9dde0'; c.fillRect(88, top, 7, h - 6); c.fillRect(34, top + 16, 60, 6);
    c.fillStyle = accent; c.fillRect(52, top + 12, 16, 16);
    c.fillStyle = '#ff9b54'; c.fillRect(50, 66, 28, 10);
  }
}

export function art(key, hue = '#ff9b54') {
  const id = key + hue;
  if (cache.has(id)) return cache.get(id);
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const c = cv.getContext('2d');
  (DRAW[key] || (/^(tb|dm|ex)_/.test(key) ? DRAW.part : DRAW.keys))(c, hue);
  const url = cv.toDataURL();
  cache.set(id, url);
  return url;
}
