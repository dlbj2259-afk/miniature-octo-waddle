// Sound: recorded CC0 samples (sounds/, see sounds/CREDITS.md) for the main effects, with the original
// synthesized versions as a fallback until they load; a procedural lo-fi soundtrack; a recorded boss theme.
// Everything runs through a reverb send and a master compressor so it sits together as one mix.
const NOTE = n => 440 * Math.pow(2, (n - 69) / 12);
// Chord loop (MIDI notes): Cmaj7 – Am7 – Fmaj7 – G6, two bars each.
const DAY_CHORDS = [[48, 55, 59, 64], [45, 52, 55, 60], [41, 48, 52, 57], [43, 50, 55, 59]];
// Night shift: Am9 – Fmaj7 – Dm9 – Em7, darker and sparser.
const NIGHT_CHORDS = [[45, 52, 55, 59], [41, 48, 52, 57], [38, 45, 48, 53], [40, 47, 50, 55]];
// Boss fight: driving minor loop, Dm – B♭ – C – A.
const BOSS_CHORDS = [[38, 45, 50, 53], [34, 41, 46, 50], [36, 43, 48, 52], [33, 40, 45, 49]];

// Effect name -> [sample file, gain, pitch jitter]. Methods listed here play the sample when it is loaded.
const SAMPLES = {
  click: ['press', 0.55, 0.04], start: ['start', 0.7, 0], ready: ['ready', 0.8, 0], cash: ['cash', 0.75, 0],
  buy: ['buy', 0.8, 0], error: ['error', 0.7, 0], pickup: ['pickup', 0.7, 0.05], perfect: ['perfect', 0.85, 0],
  good: ['good', 0.75, 0.03], miss: ['warning', 0.6, 0], level: ['level', 0.9, 0], fanfare: ['fanfare', 0.95, 0],
  upgrade: ['upgrade', 0.85, 0], alarm: ['warning', 0.9, 0], chime: ['notify', 0.7, 0], clank: ['land', 0.7, 0.06],
  impact: ['impact', 0.9, 0.05], whoosh: ['whoosh', 0.8, 0.05], roar: ['roar', 1.3, 0], bite: ['hurt', 0.8, 0.05],
  boom: ['boom', 1, 0], sparkle: ['reward', 0.7, 0],
};
const UI_SAMPLES = ['select', 'open', 'close', 'notify', 'drop', 'gem', 'coin', 'hit'];

export class Sfx {
  constructor() {
    this.ctx = null; this.enabled = true; this.volume = 0.7; this.musicWanted = true; this.night = false; this.boss = 0;
    // Browsers refuse to start audio before the player interacts, so wait for the first tap or key press.
    this.unlocked = false;
    const unlock = () => { this.unlocked = true; for (const e of ['pointerdown', 'keydown', 'touchend']) removeEventListener(e, unlock, true); if (this.enabled) this.ensure(); };
    for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, unlock, true);
  }
  ensure() {
    if (!this.unlocked) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      const ac = this.ctx;
      // master -> gentle compressor -> speakers; plus a short room reverb on a send.
      this.comp = ac.createDynamicsCompressor();
      this.comp.threshold.value = -16; this.comp.knee.value = 12; this.comp.ratio.value = 3; this.comp.attack.value = 0.004; this.comp.release.value = 0.2;
      this.master = ac.createGain();
      this.master.connect(this.comp).connect(ac.destination);
      this.verb = ac.createConvolver(); this.verb.buffer = this.impulse(1.8, 2.6);
      this.verbSend = ac.createGain(); this.verbSend.gain.value = 0.5;
      this.verbSend.connect(this.verb).connect(this.master);
      this.loadSamples();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this.master.gain.value = this.volume * 0.35;
    if (this.musicWanted && !this.timer) this.startMusic();
    return this.ctx;
  }
  // A stereo room impulse: decaying noise, darker towards the tail.
  impulse(sec, decay) {
    const ac = this.ctx, n = Math.floor(ac.sampleRate * sec), b = ac.createBuffer(2, n, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { const k = i / n; lp += ((Math.random() * 2 - 1) - lp) * (0.6 - 0.5 * k); d[i] = lp * Math.pow(1 - k, decay); } }
    return b;
  }
  loadSamples() {
    if (this.buf) return;
    this.buf = {};
    const names = new Set([...Object.values(SAMPLES).map(v => v[0]), ...UI_SAMPLES]);
    const decode = ab => new Promise((ok, no) => { const r = this.ctx.decodeAudioData(ab, ok, no); if (r && r.then) r.then(ok, no); });
    for (const n of names) fetch(`./sounds/${n}.mp3`).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(decode).then(b => { this.buf[n] = b; }).catch(() => {});
  }
  // Play a loaded sample. Returns false when it isn't loaded (callers fall back to synthesis).
  sample(name, gain = 0.8, { rate = 1, when = 0, verb = 0.12, jitter = 0 } = {}) {
    if (!this.enabled) return true;
    const ac = this.ensure(); if (!ac || !this.buf?.[name]) return false;
    const src = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime + when;
    src.buffer = this.buf[name]; src.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * jitter);
    g.gain.value = gain;
    src.connect(g).connect(this.master);
    if (verb > 0) { const v = ac.createGain(); v.gain.value = verb; g.connect(v).connect(this.verbSend); }
    src.start(t);
    return true;
  }
  // Interface sounds that have no synthesized version (tab switches, dialogs, notifications).
  ui(name, gain = 0.5) { if (this.unlocked) this.sample(name, gain, { verb: 0.06, jitter: 0.02 }); }
  // A short burst of filtered noise: the basis of footsteps.
  burst(dur, lo, hi, gain, when = 0) {
    if (!this.enabled) return;
    const ac = this.ensure(); if (!ac) return;
    if (!this.nbuf) { const n = ac.sampleRate, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; this.nbuf = b; }
    const t = ac.currentTime + when, src = ac.createBufferSource(); src.buffer = this.nbuf;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = (lo + hi) / 2; bp.Q.value = (lo + hi) / 2 / Math.max(50, hi - lo);
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp).connect(g).connect(this.master); src.start(t, Math.random() * 0.8); src.stop(t + dur + 0.02);
  }
  footstep(kind) {
    const v = 0.85 + Math.random() * 0.3;
    if (kind === 'snow') { this.burst(0.14, 300, 2400, 0.16 * v); this.burst(0.08, 1800, 5000, 0.06 * v, 0.03); }
    else if (kind === 'wet') { this.burst(0.1, 900, 4200, 0.12 * v); this.burst(0.06, 2500, 7000, 0.05 * v, 0.02); }
    else if (kind === 'floor') { this.burst(0.05, 500, 2600, 0.1 * v); this.tone(110 * v, 0.05, 'sine', 0, 0.06); }
    else { this.burst(0.05, 700, 3000, 0.09 * v); this.tone(95 * v, 0.04, 'sine', 0, 0.05); }
  }
  // Weather ambience: looping filtered noise for rain (hiss) and wind (low rumble). Levels are 0..1.
  ambience(rain, wind) {
    const want = this.enabled && (rain > 0.02 || wind > 0.02);
    if (!want && !this.amb) return;
    const ac = this.ensure(); if (!ac) return;
    if (!this.amb) {
      const len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const chain = (lo, hi) => { const src = ac.createBufferSource(); src.buffer = buf; src.loop = true; src.loopStart = Math.random();
        const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = lo; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = hi;
        const g = ac.createGain(); g.gain.value = 0; src.connect(hp).connect(lp).connect(g).connect(this.master); src.start(); return g; };
      this.amb = { rain: chain(700, 5200), wind: chain(60, 420), lastR: -1, lastW: -1 };
    }
    const r = this.enabled ? rain * 0.22 : 0, w = this.enabled ? wind * 0.3 : 0, t = ac.currentTime;
    if (Math.abs(r - this.amb.lastR) > 0.005) { this.amb.rain.gain.setTargetAtTime(r, t, 0.6); this.amb.lastR = r; }
    if (Math.abs(w - this.amb.lastW) > 0.005) { this.amb.wind.gain.setTargetAtTime(w, t, 0.8); this.amb.lastW = w; }
  }
  tone(freq, dur = 0.12, type = 'square', when = 0, gain = 0.5, slide = 0) {
    if (!this.enabled) return;
    const ac = this.ensure(); if (!ac) return;
    const t = ac.currentTime + when;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  }
  click() { this.tone(660, 0.05, 'triangle', 0, 0.3); }
  start() { this.tone(330, 0.09, 'square', 0, 0.25); this.tone(495, 0.12, 'square', 0.08, 0.25); }
  ready() { this.tone(784, 0.1, 'triangle', 0, 0.4); this.tone(1046, 0.16, 'triangle', 0.1, 0.4); }
  cash() { [988, 1319, 1568].forEach((f, i) => this.tone(f, 0.09, 'square', i * 0.06, 0.22)); }
  coin(i = 0) { if (this.sample('coin', 0.38, { rate: 1 + (i % 5) * 0.06, verb: 0.08 })) return; this.tone(1568 + (i % 4) * 120, 0.06, 'square', 0, 0.12); this.tone(2093 + (i % 4) * 160, 0.08, 'square', 0.05, 0.1); }
  buy() { this.tone(220, 0.08, 'sawtooth', 0, 0.25, 200); this.tone(523, 0.14, 'triangle', 0.08, 0.35); }
  error() { this.tone(160, 0.18, 'sawtooth', 0, 0.25, -60); }
  pickup() { this.tone(440, 0.08, 'triangle', 0, 0.35, 220); }
  perfect() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.12, 'triangle', i * 0.07, 0.35)); }
  good() { this.tone(587, 0.1, 'triangle', 0, 0.35); this.tone(784, 0.14, 'triangle', 0.08, 0.35); }
  miss() { this.tone(300, 0.2, 'square', 0, 0.2, -150); }
  level() { [392, 523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.16, 'square', i * 0.09, 0.22)); }
  fanfare() { [523, 659, 784, 1046, 784, 1046, 1319].forEach((f, i) => this.tone(f, i > 4 ? 0.3 : 0.14, 'square', i * 0.1, 0.2)); }
  upgrade() { [440, 554, 659, 880].forEach((f, i) => this.tone(f, 0.1, 'triangle', i * 0.05, 0.3)); }
  alarm() { [0, 0.32, 0.64].forEach(w => { this.tone(880, 0.16, 'square', w, 0.25, -300); this.tone(660, 0.14, 'square', w + 0.16, 0.22, -200); }); }
  clank() { this.tone(140, 0.12, 'sawtooth', 0, 0.35, -60); this.tone(95, 0.18, 'square', 0.06, 0.3, -40); }
  chime() { [1047, 1319, 1568, 2093].forEach((f, i) => this.tone(f, 0.22, 'triangle', i * 0.08, 0.22)); }
  roar() { this.tone(220, 0.5, 'sawtooth', 0, 0.35, -170); this.tone(110, 0.6, 'square', 0.05, 0.3, -60); }
  bite() { this.tone(180, 0.14, 'sawtooth', 0, 0.4, -120); this.tone(90, 0.2, 'square', 0.03, 0.3); }
  // 0 = off, 1 = boss fight, 2 = final phase (faster and brighter).
  setBoss(level) {
    this.boss = level;
    // The recorded boss theme replaces the synthesized boss loop once it has loaded.
    if (level && this.ctx && this.musicWanted && this.enabled) this.bossTheme(true); else this.bossTheme(false);
  }
  bossTheme(on) {
    const ac = this.ctx; if (!ac) return;
    if (on) {
      if (this.theme) return;
      const go = b => {
        if (!this.boss || this.theme) return;
        const src = ac.createBufferSource(), g = ac.createGain(); src.buffer = b; src.loop = true;
        g.gain.setValueAtTime(0.0001, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.5, ac.currentTime + 1.2);
        src.connect(g).connect(this.master); src.start(); this.theme = { src, g };
      };
      if (this.themeBuf) go(this.themeBuf);
      else if (!this.themeLoading) {
        this.themeLoading = true;
        fetch('./sounds/boss-theme.mp3').then(r => r.arrayBuffer()).then(ab => new Promise((ok, no) => { const r = ac.decodeAudioData(ab, ok, no); if (r && r.then) r.then(ok, no); }))
          .then(b => { this.themeBuf = b; go(b); }).catch(() => {});
      }
    } else if (this.theme) {
      const { src, g } = this.theme; this.theme = null;
      g.gain.cancelScheduledValues(ac.currentTime); g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 1); src.stop(ac.currentTime + 1.1);
    }
  }
  whoosh() { this.tone(160, 0.45, 'triangle', 0, 0.16, 380); }
  sting() { [196, 247, 294, 392].forEach((f, i) => this.tone(f, 1.1, 'triangle', i * 0.05, 0.14)); }
  // Cutscene sounds: trailer horns, record scratches, dramatic stings and the odd UFO.
  braam() { [55, 55.6, 82.4, 110].forEach((f, i) => this.tone(f, 1.6, 'sawtooth', i * 0.01, i < 2 ? 0.3 : 0.16, -4)); this.burst(0.5, 40, 300, 0.25); }
  impact() { this.tone(70, 0.4, 'sine', 0, 0.5, -40); this.burst(0.18, 200, 3000, 0.3); }
  scratch() { this.tone(900, 0.12, 'sawtooth', 0, 0.18, -700); this.tone(300, 0.16, 'sawtooth', 0.11, 0.16, 800); this.burst(0.25, 1200, 5000, 0.12); }
  dun() { [[294, 0], [277, 0.35], [262, 0.7]].forEach(([f, w], i) => this.tone(f, i === 2 ? 1.2 : 0.3, 'sawtooth', w, 0.2)); this.tone(73, 1.6, 'square', 0.7, 0.2, -10); }
  boom() { this.tone(60, 0.9, 'sine', 0, 0.6, -35); this.burst(0.9, 60, 900, 0.45); this.burst(0.3, 800, 4000, 0.2, 0.05); }
  thunder() { this.burst(1.6, 40, 500, 0.5); this.burst(0.25, 500, 3000, 0.25); this.tone(45, 1.4, 'sine', 0, 0.4, -10); }
  ufo() { for (let i = 0; i < 8; i++) this.tone(600 + (i % 2) * 300, 0.18, 'sine', i * 0.15, 0.12, (i % 2 ? -250 : 250)); }
  bark() { this.tone(420, 0.08, 'sawtooth', 0, 0.25, -200); this.tone(380, 0.1, 'sawtooth', 0.14, 0.22, -180); }
  quack() { this.tone(520, 0.14, 'sawtooth', 0, 0.22, -180); this.tone(500, 0.16, 'sawtooth', 0.2, 0.2, -200); }
  coo() { [0, 0.3].forEach(w => { this.tone(420, 0.12, 'sine', w, 0.16, -80); this.tone(360, 0.18, 'sine', w + 0.12, 0.14, -40); }); }
  horn() { this.tone(98, 1.1, 'sawtooth', 0, 0.25); this.tone(147, 1.1, 'sawtooth', 0, 0.16); }
  beat() { for (let i = 0; i < 8; i++) { this.tone(65, 0.12, 'sine', i * 0.25, 0.45, -30); if (i % 2) this.burst(0.06, 4000, 9000, 0.12, i * 0.25); } [523, 659, 784, 659].forEach((f, i) => this.tone(f, 0.2, 'square', 0.5 + i * 0.25, 0.08)); }
  tape() { this.tone(160, 0.05, 'square', 0, 0.2); this.burst(0.4, 2000, 8000, 0.1, 0.04); }
  sparkle() { [1568, 2093, 2637, 3136].forEach((f, i) => this.tone(f, 0.25, 'sine', i * 0.05, 0.1)); }
  piano() { [262, 330, 392, 523, 392, 330].forEach((f, i) => this.tone(f, 0.22, 'triangle', i * 0.13, 0.18)); }
  chat() { [0, 1, 2].forEach(i => this.tone(300 + Math.random() * 260, 0.05, 'triangle', i * 0.07, 0.18)); }

  // ---------- music ----------
  setMusic(on) {
    this.musicWanted = on;
    if (on) { if (this.ctx) this.startMusic(); }
    else this.stopMusic();
  }
  startMusic() {
    const ac = this.ctx; if (!ac || this.timer) return;
    const bus = this.mbus = ac.createGain();
    bus.gain.setValueAtTime(0.0001, ac.currentTime);
    bus.gain.exponentialRampToValueAtTime(0.55, ac.currentTime + 2.5);
    const lp = this.mlp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; lp.Q.value = 0.4;
    const delay = ac.createDelay(1), fb = ac.createGain(), wet = ac.createGain();
    delay.delayTime.value = 0.47; fb.gain.value = 0.3; wet.gain.value = 0.22;
    bus.connect(lp).connect(this.master);
    const send = ac.createGain(); send.gain.value = 0.35; lp.connect(send).connect(this.verbSend);
    lp.connect(delay); delay.connect(fb).connect(delay); delay.connect(wet).connect(this.master);
    if (!this.noise) {
      const b = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.noise = b;
    }
    this.step = 0; this.nextT = ac.currentTime + 0.15;
    if (this.boss) this.bossTheme(true);
    this.timer = setInterval(() => this.schedule(), 100);
  }
  stopMusic() {
    if (!this.timer) return;
    clearInterval(this.timer); this.timer = null;
    this.bossTheme(false);
    const bus = this.mbus, ac = this.ctx;
    bus.gain.cancelScheduledValues(ac.currentTime);
    bus.gain.setValueAtTime(Math.max(0.0001, bus.gain.value), ac.currentTime);
    bus.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.6);
    setTimeout(() => bus.disconnect(), 800);
  }
  schedule() {
    const ac = this.ctx, spb = 60 / (this.boss ? (this.boss > 1 ? 148 : 132) : 86) / 2;   // eighth notes
    if (this.nextT < ac.currentTime - 0.2) this.nextT = ac.currentTime + 0.05;   // tab was asleep
    this.mlp.frequency.setTargetAtTime(this.boss ? 4200 : this.night ? 1300 : 2600, ac.currentTime, this.boss ? 0.3 : 2);
    while (this.nextT < ac.currentTime + 0.45) { this.play(this.step, this.nextT, spb); this.nextT += spb; this.step++; }
  }
  voice(freq, t, dur, { type = 'triangle', gain = 0.05, attack = 0.01, detune = 0 } = {}) {
    const ac = this.ctx, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = freq; o.detune.value = detune;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.mbus);
    o.start(t); o.stop(t + dur + 0.05);
  }
  play(step, t, spb) {
    const boss = this.boss > 0, chords = boss ? BOSS_CHORDS : this.night ? NIGHT_CHORDS : DAY_CHORDS;
    const bar = Math.floor(step / 8), beat = step % 8, chord = chords[Math.floor(bar / (boss ? 1 : 2)) % chords.length];
    if (boss && this.theme) return;
    if (boss) {
      // Pulsing saw bass on every eighth, kick on every beat, snare on 2 and 4, arpeggio on top.
      this.voice(NOTE(chord[0] - 12), t, spb * 0.9, { type: 'sawtooth', gain: 0.09, attack: 0.005 });
      if (beat % 2 === 0) {
        const ac = this.ctx, o = ac.createOscillator(), g = ac.createGain();
        o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.16);
        g.gain.setValueAtTime(0.42, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
        o.connect(g).connect(this.mbus); o.start(t); o.stop(t + 0.25);
      }
      if (beat === 2 || beat === 6) {
        const ac = this.ctx, src = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain();
        src.buffer = this.noise; bp.type = 'bandpass'; bp.frequency.value = 1800;
        g.gain.setValueAtTime(0.2, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
        src.connect(bp).connect(g).connect(this.mbus); src.start(t, Math.random() * 0.3, 0.16);
      }
      const arp = chord[[1, 2, 3, 2][step % 4]] + (this.boss > 1 ? 24 : 12);
      this.voice(NOTE(arp), t, spb * 0.8, { type: 'square', gain: 0.025, attack: 0.003 });
      return;
    }
    // Pad
    if (step % 16 === 0) chord.forEach((n, i) => this.voice(NOTE(n + 12), t, spb * 16, { type: 'sine', gain: 0.035, attack: 0.6, detune: (i - 1.5) * 4 }));
    // Bass
    if ([0, 3, 6].includes(beat)) this.voice(NOTE(chord[0] - 12), t, spb * (beat === 6 ? 1.6 : 2.6), { type: 'triangle', gain: 0.16, attack: 0.02 });
    // Soft kick on beats 1 and 3
    if (!this.night && (beat === 0 || beat === 4)) {
      const ac = this.ctx, o = ac.createOscillator(), g = ac.createGain();
      o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.18);
      g.gain.setValueAtTime(0.32, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      o.connect(g).connect(this.mbus); o.start(t); o.stop(t + 0.3);
    }
    // Brushed hats on the off-beats
    if (beat % 2 === 1 && (!this.night || beat === 3 || beat === 7)) {
      const ac = this.ctx, src = ac.createBufferSource(), hp = ac.createBiquadFilter(), g = ac.createGain();
      src.buffer = this.noise; hp.type = 'highpass'; hp.frequency.value = 7000;
      g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
      src.connect(hp).connect(g).connect(this.mbus); src.start(t, Math.random() * 0.3, 0.08);
    }
    // Plucked melody from chord tones
    const r = Math.sin(step * 12.9898 + bar * 78.233) * 43758.5453 % 1;
    if (Math.abs(r) < (this.night ? 0.28 : 0.42) && beat !== 7) {
      const n = chord[1 + (Math.floor(Math.abs(r) * 100) % 3)] + 24 + (Math.abs(r) < 0.1 ? 2 : 0);
      this.voice(NOTE(n), t, spb * 2.6, { type: 'sine', gain: 0.05, attack: 0.004 });
      this.voice(NOTE(n + 12), t, spb * 0.8, { type: 'triangle', gain: 0.012, attack: 0.002 });
      // Holidays: a glockenspiel shimmer an octave above the melody
      if (this.festive) this.voice(NOTE(n + 12), t, spb * 3, { type: 'sine', gain: 0.03, attack: 0.002 });
    }
    // Holidays: sleigh bells on the off-beats (a double shake), quieter at night
    if (this.festive && beat % 2 === 1) {
      const ac = this.ctx, lvl = this.night ? 0.035 : 0.06;
      for (const off of beat === 3 || beat === 7 ? [0, spb * 0.22] : [0]) {
        const src = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain(), tt = t + off;
        src.buffer = this.noise; bp.type = 'bandpass'; bp.frequency.value = 8800 + Math.random() * 1200; bp.Q.value = 4;
        g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime(lvl, tt + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.13);
        src.connect(bp).connect(g).connect(this.mbus); src.start(tt, Math.random() * 0.3, 0.15);
      }
    }
  }
}

// Sample-first versions of the effects listed in SAMPLES; the synthesized originals stay as the fallback.
for (const [fn, [file, gain, jitter]] of Object.entries(SAMPLES)) {
  const synth = Sfx.prototype[fn];
  Sfx.prototype[fn] = function (...a) { if (this.sample(file, gain, { jitter })) return; synth.apply(this, a); };
}
