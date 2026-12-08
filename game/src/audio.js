// Offline WebAudio synth — no audio files, no network. Every sound is built
// from oscillators and short filtered noise bursts. Safe to call before any
// user gesture: it stays quiet until an AudioContext is unlocked.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this._noiseBuf = null;
  }

  unlock() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) {
          this.ctx = new AC();
          this._buildNoise();
        }
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
  }

  _buildNoise() {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this._noiseBuf = buf;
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
    osc.stop(t0 + dur + 0.04);
  }

  _noise(dur, filterFreq, vol, when = 0) {
    if (!this.ctx || this.muted || !this._noiseBuf) return;
    const t0 = this.ctx.currentTime + when;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, t0);
    filter.Q.setValueAtTime(1.2, t0);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  }

  kick() {
    this._tone(165, 0.11, 'sine', 0.36, 0, 52);
    this._noise(0.05, 900, 0.12);
  }

  pass() {
    this._tone(210, 0.07, 'sine', 0.2, 0, 95);
  }

  save() {
    this._tone(120, 0.1, 'triangle', 0.26, 0, 65);
    this._noise(0.08, 650, 0.16);
  }

  post() {
    this._tone(720, 0.24, 'triangle', 0.24, 0, 590);
    this._tone(1140, 0.16, 'sine', 0.12, 0, 980);
  }

  tackle() {
    this._noise(0.08, 1200, 0.12);
    this._tone(140, 0.06, 'sine', 0.14, 0, 80);
  }

  whistle(times = 1) {
    for (let i = 0; i < times; i++) {
      const d = i === times - 1 && times > 1 ? 0.34 : 0.16;
      this._tone(2420, d, 'square', 0.065, i * 0.22, 2360);
    }
  }

  goalCheer() {
    // stadium crowd roar + rising major fanfare + referee whistle
    this._noise(0.95, 1100, 0.18, 0);
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
      this._tone(f, 0.24, 'triangle', 0.2, i * 0.085),
    );
    this._tone(2400, 0.42, 'square', 0.055, 0.42);
  }

  tick() {
    this._tone(960, 0.05, 'sine', 0.1, 0, 880);
  }

  click() {
    this._tone(880, 0.05, 'sine', 0.12);
  }
}
