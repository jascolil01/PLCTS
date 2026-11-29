'use strict';
/* Small WebAudio sound kit: contactor clunk, fuse bang, motor hum, meter beep */
const Sound = {
  muted: false,
  ctx() {
    if (this.muted) return null;
    try { return this._c || (this._c = new (window.AudioContext || window.webkitAudioContext)()); } catch (e) { return null; }
  },
  noise(dur, freq, gain) {
    const ac = this.ctx(); if (!ac) return;
    const n = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = buf; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = gain;
    src.connect(f); f.connect(g); g.connect(ac.destination); src.start();
  },
  clunk() { this.noise(0.09, 900, 0.5); this.tone(70, 0.08, 0.25); },
  bang() { this.noise(0.45, 3000, 0.9); },
  tone(freq, dur, gain, type) {
    const ac = this.ctx(); if (!ac) return;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'sine'; o.frequency.value = freq; g.gain.value = gain;
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + dur);
  },
  beep() { this.tone(2700, 0.18, 0.05, 'square'); },
  chirp() { this.tone(3200, 0.12, 0.06, 'square'); },
  hum(level, freq) {
    const ac = this.ctx();
    if (!ac) { if (this._hg) this._hg.gain.value = 0; return; }
    if (!this._ho) {
      this._ho = ac.createOscillator(); this._ho.type = 'sawtooth';
      const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 400;
      this._hg = ac.createGain(); this._hg.gain.value = 0;
      this._ho.connect(f); f.connect(this._hg); this._hg.connect(ac.destination); this._ho.start();
    }
    this._ho.frequency.value = freq || 120;
    this._hg.gain.setTargetAtTime(level, ac.currentTime, 0.08);
  },
  setMuted(m) { this.muted = m; if (m && this._hg) this._hg.gain.value = 0; },
};
