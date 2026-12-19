/**
 * Procedural Web Audio synthesizer for OpenMeow weapons, sword combat, powers, and bosses.
 */
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.master = null;
  }

  ensureContext() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.28;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setEnabled(flag) {
    this.enabled = Boolean(flag);
    if (this.master && this.ctx) {
      this.master.gain.setValueAtTime(this.enabled ? 0.28 : 0, this.ctx.currentTime);
    }
  }

  _tone(type, f0, f1, dur, vol = 0.25, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, f0), t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.01);
  }

  _noise(dur, freq = 1200, vol = 0.25, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq;
    const gain = ctx.createGain();
    const t = ctx.currentTime + delay;
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t);
  }

  playShot(weaponId) {
    if (weaponId === 'sword') {
      this._noise(0.14, 3200, 0.24);
      this._tone('triangle', 540, 170, 0.12, 0.18);
    } else if (weaponId === 'pulse') {
      this._tone('sawtooth', 720, 180, 0.09, 0.18);
      this._noise(0.06, 2800, 0.12);
    } else if (weaponId === 'scatter') {
      this._tone('triangle', 220, 55, 0.16, 0.34);
      this._noise(0.18, 1900, 0.35);
    } else if (weaponId === 'rail') {
      this._tone('sawtooth', 1650, 140, 0.22, 0.26);
      this._tone('sine', 950, 320, 0.18, 0.18);
    } else {
      this._tone('square', 190, 62, 0.24, 0.28);
      this._noise(0.22, 950, 0.28);
    }
  }

  playSwordStab() {
    this._noise(0.18, 4200, 0.3);
    this._tone('sawtooth', 920, 220, 0.16, 0.24);
  }

  playRageIgnite() {
    this._tone('sawtooth', 220, 880, 0.28, 0.26);
    this._tone('triangle', 440, 1320, 0.25, 0.2, 0.05);
  }

  playExplosion() {
    this._tone('sawtooth', 130, 30, 0.42, 0.42);
    this._noise(0.45, 750, 0.48);
  }

  playReload() {
    this._tone('triangle', 380, 520, 0.07, 0.15);
    this._tone('triangle', 540, 760, 0.08, 0.15, 0.14);
  }

  playPower(kind) {
    if (kind === 'sonic') {
      this._tone('sawtooth', 210, 55, 0.32, 0.32);
      this._noise(0.28, 1600, 0.28);
    } else if (kind === 'dash') {
      this._tone('sine', 340, 1450, 0.15, 0.24);
      this._noise(0.16, 3600, 0.22);
    } else if (kind === 'orbital') {
      this._tone('sawtooth', 1300, 140, 0.32, 0.26);
      this._noise(0.32, 1600, 0.28, 0.08);
    } else if (kind === 'reflex') {
      this._tone('sine', 880, 310, 0.35, 0.24);
      this._tone('triangle', 520, 1040, 0.25, 0.16, 0.08);
    }
  }

  playHit(killed = false) {
    this._tone('sine', killed ? 1240 : 880, killed ? 1680 : 620, 0.06, 0.16);
  }

  playJump(isDouble = false) {
    this._tone('sine', isDouble ? 420 : 240, isDouble ? 820 : 460, 0.11, 0.16);
  }

  playJumpPad() {
    this._tone('triangle', 260, 1280, 0.26, 0.26);
  }

  playPickup() {
    this._tone('sine', 540, 920, 0.1, 0.2);
    this._tone('sine', 820, 1280, 0.12, 0.18, 0.08);
  }

  playHurt() {
    this._tone('sawtooth', 190, 75, 0.14, 0.25);
  }

  playMissionComplete() {
    [523, 659, 784, 1046].forEach((freq, idx) => {
      this._tone('triangle', freq, freq * 1.02, 0.18, 0.22, idx * 0.09);
    });
  }
}
