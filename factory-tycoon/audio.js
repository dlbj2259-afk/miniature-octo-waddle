// Tiny synthesized sound effects via Web Audio. No audio files.
export class Sfx {
  constructor() { this.ctx = null; this.enabled = true; this.volume = 0.7; }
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
  buy() { this.tone(220, 0.08, 'sawtooth', 0, 0.25, 200); this.tone(523, 0.14, 'triangle', 0.08, 0.35); }
  error() { this.tone(160, 0.18, 'sawtooth', 0, 0.25, -60); }
  pickup() { this.tone(440, 0.08, 'triangle', 0, 0.35, 220); }
  perfect() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.12, 'triangle', i * 0.07, 0.35)); }
  good() { this.tone(587, 0.1, 'triangle', 0, 0.35); this.tone(784, 0.14, 'triangle', 0.08, 0.35); }
  miss() { this.tone(300, 0.2, 'square', 0, 0.2, -150); }
  level() { [392, 523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.16, 'square', i * 0.09, 0.22)); }
}
