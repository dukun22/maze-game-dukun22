// Procedural WebAudio: footsteps on stone, key chimes, guardian rumbles, dart whistles,
// relic sparkle and a slow pentatonic temple ambience. Everything is synthesised; M mutes.

export class TempleAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicTimer = 0;
    this.noteIndex = 0;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.55;
    this.master.connect(this.ctx.destination);
    this.ambience();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.55;
    return this.muted;
  }

  tone(freq, dur, type = 'sine', gain = 0.16, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise(dur, gain = 0.12, filterFreq = 900, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(filter).connect(g).connect(this.master);
    src.start(t0);
  }

  ambience() {
    // Low drone + slow filtered noise like air moving through deep halls.
    this.tone(55, 9999, 'sine', 0.035);
    this.tone(82.4, 9999, 'triangle', 0.018);
  }

  update(dt, danger) {
    if (!this.ctx || this.muted) return;
    this.musicTimer -= dt;
    if (this.musicTimer <= 0) {
      // Pentatonic plucked notes; faster and higher when a guardian is close.
      const scale = [220, 261.6, 293.7, 329.6, 392, 440, 523.3];
      const note = scale[(this.noteIndex * 3 + (danger > 0.6 ? 2 : 0)) % scale.length];
      this.tone(note, 1.6, 'triangle', 0.05 + danger * 0.03);
      this.tone(note * 2, 0.9, 'sine', 0.016);
      this.noteIndex++;
      this.musicTimer = danger > 0.6 ? 0.55 : 1.45;
      if (danger > 0.75) { // heartbeat under the music when stone is close
        this.tone(58, 0.16, 'sine', 0.16, 40);
        this.tone(52, 0.14, 'sine', 0.12, 38, 0.19);
      }
    }
  }

  step(sprint) { this.noise(0.09, sprint ? 0.10 : 0.06, sprint ? 1300 : 800); }
  pickup() { this.tone(880, 0.16, 'sine', 0.14); this.tone(1318, 0.24, 'sine', 0.12, null, 0.07); }
  key() { [659, 880, 1174].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.15, null, i * 0.09)); }
  door() { this.noise(0.7, 0.16, 300); this.tone(73, 0.7, 'sawtooth', 0.05, 49); }
  locked() { this.tone(140, 0.14, 'square', 0.07); this.tone(117, 0.18, 'square', 0.07, null, 0.12); }
  hurt() { this.tone(196, 0.22, 'sawtooth', 0.14, 98); this.noise(0.15, 0.1, 600); }
  dart() { this.noise(0.18, 0.08, 3200); this.tone(1560, 0.16, 'sine', 0.05, 740); }
  guardian() { this.tone(65, 0.8, 'sawtooth', 0.10, 49); this.noise(0.5, 0.06, 240); }
  trap() { this.noise(0.12, 0.12, 2400); this.tone(988, 0.1, 'square', 0.05, 622); }
  levelClear() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.55, 'triangle', 0.16, null, i * 0.13)); }
  victory() { [392, 523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.9, 'triangle', 0.16, null, i * 0.16)); }
  gameOver() { [330, 262, 196, 131].forEach((f, i) => this.tone(f, 0.8, 'triangle', 0.15, null, i * 0.22)); }
}
