// Synthesized sound effects and a procedural lo-fi soundtrack via Web Audio. No audio files.
const NOTE = n => 440 * Math.pow(2, (n - 69) / 12);
// Chord loop (MIDI notes): Cmaj7 – Am7 – Fmaj7 – G6, two bars each.
const DAY_CHORDS = [[48, 55, 59, 64], [45, 52, 55, 60], [41, 48, 52, 57], [43, 50, 55, 59]];
// Night shift: Am9 – Fmaj7 – Dm9 – Em7, darker and sparser.
const NIGHT_CHORDS = [[45, 52, 55, 59], [41, 48, 52, 57], [38, 45, 48, 53], [40, 47, 50, 55]];

export class Sfx {
  constructor() { this.ctx = null; this.enabled = true; this.volume = 0.7; this.musicWanted = true; this.night = false; }
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this.master.gain.value = this.volume * 0.35;
    if (this.musicWanted && !this.timer) this.startMusic();
    return this.ctx;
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
  coin(i = 0) { this.tone(1568 + (i % 4) * 120, 0.06, 'square', 0, 0.12); this.tone(2093 + (i % 4) * 160, 0.08, 'square', 0.05, 0.1); }
  buy() { this.tone(220, 0.08, 'sawtooth', 0, 0.25, 200); this.tone(523, 0.14, 'triangle', 0.08, 0.35); }
  error() { this.tone(160, 0.18, 'sawtooth', 0, 0.25, -60); }
  pickup() { this.tone(440, 0.08, 'triangle', 0, 0.35, 220); }
  perfect() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.12, 'triangle', i * 0.07, 0.35)); }
  good() { this.tone(587, 0.1, 'triangle', 0, 0.35); this.tone(784, 0.14, 'triangle', 0.08, 0.35); }
  miss() { this.tone(300, 0.2, 'square', 0, 0.2, -150); }
  level() { [392, 523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.16, 'square', i * 0.09, 0.22)); }
  fanfare() { [523, 659, 784, 1046, 784, 1046, 1319].forEach((f, i) => this.tone(f, i > 4 ? 0.3 : 0.14, 'square', i * 0.1, 0.2)); }
  upgrade() { [440, 554, 659, 880].forEach((f, i) => this.tone(f, 0.1, 'triangle', i * 0.05, 0.3)); }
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
    lp.connect(delay); delay.connect(fb).connect(delay); delay.connect(wet).connect(this.master);
    if (!this.noise) {
      const b = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.noise = b;
    }
    this.step = 0; this.nextT = ac.currentTime + 0.15;
    this.timer = setInterval(() => this.schedule(), 100);
  }
  stopMusic() {
    if (!this.timer) return;
    clearInterval(this.timer); this.timer = null;
    const bus = this.mbus, ac = this.ctx;
    bus.gain.cancelScheduledValues(ac.currentTime);
    bus.gain.setValueAtTime(Math.max(0.0001, bus.gain.value), ac.currentTime);
    bus.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.6);
    setTimeout(() => bus.disconnect(), 800);
  }
  schedule() {
    const ac = this.ctx, spb = 60 / 86 / 2;               // eighth notes at 86 bpm
    if (this.nextT < ac.currentTime - 0.2) this.nextT = ac.currentTime + 0.05;   // tab was asleep
    this.mlp.frequency.setTargetAtTime(this.night ? 1300 : 2600, ac.currentTime, 2);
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
    const chords = this.night ? NIGHT_CHORDS : DAY_CHORDS;
    const bar = Math.floor(step / 8), beat = step % 8, chord = chords[Math.floor(bar / 2) % chords.length];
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
      this.voice(NOTE(n), t, spb * 2.2, { type: 'triangle', gain: 0.045, attack: 0.005 });
    }
  }
}
