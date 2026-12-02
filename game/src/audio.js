// Synthesised WebAudio sounds — no audio files, no network. Every effect is
// a short oscillator/noise envelope built on the fly. The AudioContext is
// created lazily on the first user gesture so the page never needs autoplay
// permission before the player presses a key.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (!this.ctx) {
      try {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  _tone(freqStart, freqEnd, duration, type, volume, when = 0) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t0 + duration);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  _noise(duration, volume, filterFreq, when = 0) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + when;
    const len = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t0);
  }

  // A plasma bolt: quick square blip sliding down.
  shoot() {
    this._tone(880, 220, 0.09, 'square', 0.05);
  }

  // An enemy popping: noise burst plus a low thump.
  explosion(big = false) {
    this._noise(big ? 0.4 : 0.22, big ? 0.22 : 0.12, big ? 900 : 1400);
    this._tone(big ? 160 : 220, 40, big ? 0.35 : 0.2, 'sine', 0.18);
  }

  // A shard pickup: a chime that climbs in pitch with the combo, so a hot
  // streak sounds hotter.
  pickup(combo) {
    const base = 520 * Math.pow(1.059, Math.min(combo, 12));
    this._tone(base, base * 1.5, 0.12, 'sine', 0.1);
    this._tone(base * 2, base * 2.4, 0.1, 'triangle', 0.05, 0.02);
  }

  // A charged (5x) shard: a brighter two-note chime.
  pickupCharged(combo) {
    this.pickup(combo);
    this._tone(1040, 1560, 0.16, 'sine', 0.09, 0.05);
  }

  dash() {
    this._noise(0.18, 0.1, 3200);
    this._tone(300, 900, 0.14, 'sine', 0.06);
  }

  nearMiss() {
    this._tone(1200, 1800, 0.07, 'triangle', 0.07);
  }

  playerHit() {
    this._noise(0.5, 0.25, 700);
    this._tone(320, 50, 0.5, 'sawtooth', 0.16);
  }

  waveStart() {
    this._tone(392, 392, 0.1, 'triangle', 0.1);
    this._tone(523, 523, 0.1, 'triangle', 0.1, 0.1);
    this._tone(784, 784, 0.18, 'triangle', 0.1, 0.2);
  }

  gameOver() {
    this._tone(392, 392, 0.22, 'triangle', 0.12);
    this._tone(311, 311, 0.22, 'triangle', 0.12, 0.22);
    this._tone(233, 180, 0.5, 'triangle', 0.12, 0.44);
  }
}
