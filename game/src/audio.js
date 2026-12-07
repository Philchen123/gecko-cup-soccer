// Tiny WebAudio synth — no audio files, no network. Every sound is a few
// oscillators shaped by a gain envelope. Safe to call before any user
// gesture: it simply does nothing until an AudioContext exists.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  unlock() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  _tone(freq, dur, type, vol, when = 0, slideTo = null) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  kick() {
    this._tone(150, 0.09, 'sine', 0.35, 0, 55);
  }

  whistle(times = 1) {
    for (let i = 0; i < times; i++) this._tone(2350, 0.16, 'square', 0.08, i * 0.2);
  }

  goalCheer() {
    // rising arpeggio, then a long whistle
    [523, 659, 784, 1047].forEach((f, i) => this._tone(f, 0.22, 'triangle', 0.22, i * 0.09));
    this._tone(2350, 0.5, 'square', 0.06, 0.45);
  }

  click() {
    this._tone(880, 0.05, 'sine', 0.12);
  }
}
