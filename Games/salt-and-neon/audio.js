// Original procedural synth score + sound effects (Web Audio, no files).

const N = m => 440 * Math.pow(2, (m - 69) / 12);

// chords are MIDI note lists; patterns are 16 steps
const MOODS = {
  title:  { bpm: 92,  chords: [[57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 65], [52, 55, 59, 62]], bass: 'x...x...x.x.x...', arp: 'x.x.x.x.x.x.x.x.', kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.', lead: 1 },
  calm:   { bpm: 80,  chords: [[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 67]], bass: 'x.......x.......', arp: 'x...x...x...x...', kick: '', snare: '', hat: '....x.......x...' },
  tense:  { bpm: 96,  chords: [[57, 60, 64], [57, 60, 63], [53, 56, 60], [52, 56, 59]], bass: 'x.x.x.x.x.x.x.x.', arp: '', kick: 'x.......x.......', snare: '', hat: 'x.x.x.x.x.x.x.x.', drone: 1, pulse: 1 },
  action: { bpm: 132, chords: [[57, 60, 64], [53, 57, 60], [55, 58, 62], [52, 55, 59]], bass: 'xxx.xx.xxxx.xx.x', arp: 'x.xxx.xxx.xxx.xx', kick: 'x...x...x...x...', snare: '....x.......x..x', hat: 'xxxxxxxxxxxxxxxx' },
  sad:    { bpm: 70,  chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], bass: 'x...............', arp: 'x..x..x...x..x..', kick: '', snare: '', hat: '', pluck: 1 },
  party:  { bpm: 120, chords: [[62, 65, 69, 72], [58, 62, 65, 69], [60, 64, 67, 70], [57, 60, 64, 67]], bass: 'x.xx..x.x.xx..x.', arp: 'x.x.x.x.x.x.x.x.', kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.', clap: 1 },
  drive:  { bpm: 108, chords: [[60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]], bass: 'x.x.x.x.x.x.x.x.', arp: 'xxxxxxxxxxxxxxxx', kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.', lead: 1 },
  final:  { bpm: 84,  chords: [[60, 64, 67, 72], [55, 62, 67, 71], [57, 64, 69, 72], [53, 60, 65, 69]], bass: 'x.......x...x...', arp: 'x.x.x.x.x.x.x.x.', kick: 'x.......x.......', snare: '....x.......x...', hat: '', lead: 1 },
};
const LEAD = [76, 74, 72, 71, 72, 74, 76, 79, 76, 74, 72, 69, 71, 72, 74, 72];

export class Audio {
  constructor() { this.ok = false; this.vol = { music: .6, sfx: .8 }; this.mood = null; }
  start() {
    if (this.ok) { this.ctx.resume?.(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = this.ctx = new C(); this.ok = true;
    this.master = c.createDynamicsCompressor(); this.master.connect(c.destination);
    this.music = c.createGain(); this.music.gain.value = this.vol.music * .55; this.music.connect(this.master);
    this.sfx = c.createGain(); this.sfx.gain.value = this.vol.sfx; this.sfx.connect(this.master);
    // delay + reverb sends
    this.delay = c.createDelay(1); this.delay.delayTime.value = .33; const fb = c.createGain(); fb.gain.value = .35; const df = c.createBiquadFilter(); df.frequency.value = 2400;
    this.delay.connect(df); df.connect(fb); fb.connect(this.delay); df.connect(this.music);
    this.verb = c.createConvolver(); this.verb.buffer = this.impulse(2.6); const vg = c.createGain(); vg.gain.value = .5; this.verb.connect(vg); vg.connect(this.music);
    this.noise = this.makeNoise();
    this.step = 0; this.next = c.currentTime + .1; this.bar = 0;
    setInterval(() => this.tick(), 25);
  }
  setVol(k, v) { this.vol[k] = v; if (!this.ok) return; (k === 'music' ? this.music : this.sfx).gain.setTargetAtTime(k === 'music' ? v * .55 : v, this.ctx.currentTime, .1); }
  impulse(sec) { const c = this.ctx, len = c.sampleRate * sec, b = c.createBuffer(2, len, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); } return b; }
  makeNoise() { const c = this.ctx, b = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
  setMood(m) { if (!MOODS[m]) m = 'calm'; if (m === this.mood) return; this.pending = m; if (!this.mood) { this.mood = m; this.pending = null; } }
  duck(on) { if (!this.ok) return; this.music.gain.setTargetAtTime((on ? .35 : 1) * this.vol.music * .55, this.ctx.currentTime, .3); }

  tick() {
    const c = this.ctx; if (!this.mood || c.state !== 'running') { if (c) this.next = c.currentTime + .05; return; }
    while (this.next < c.currentTime + .12) {
      if (this.step % 16 === 0) { if (this.pending) { this.mood = this.pending; this.pending = null; } }
      this.play(this.step, this.next);
      const m = MOODS[this.mood]; this.next += 60 / m.bpm / 4; this.step++;
    }
  }
  play(step, t) {
    const m = MOODS[this.mood], s = step % 16, ch = m.chords[Math.floor(step / 16) % m.chords.length];
    if (s === 0) this.pad(ch, t, 60 / m.bpm * 4);
    if (m.bass[s] === 'x') this.bass(N(ch[0] - 24 + (m.pulse && s % 4 === 2 ? 12 : 0)), t, 60 / m.bpm / 4 * .9);
    if (m.arp && m.arp[s] === 'x') { const n = ch[(s / 1 | 0) % ch.length] + (s >= 8 ? 12 : 0); this.arp(N(n), t, m.pluck); }
    if (m.kick && m.kick[s] === 'x') this.kick(t);
    if (m.snare && m.snare[s] === 'x') this.snare(t, m.clap);
    if (m.hat && m.hat[s] === 'x') this.hat(t, s % 4 === 2 ? .5 : .3);
    if (m.lead && s % 2 === 0 && Math.floor(step / 64) % 2 === 1) { const n = LEAD[(step / 2 | 0) % 16]; if (Math.random() > .3) this.leadNote(N(n), t, 60 / m.bpm / 2); }
    if (m.drone && s === 0 && Math.floor(step / 16) % 2 === 0) this.droneNote(N(ch[0] - 24), t, 60 / m.bpm * 8);
  }
  env(g, t, a, d, peak, sus = 0, rel = .1) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.linearRampToValueAtTime(sus * peak, t + a + d); g.gain.linearRampToValueAtTime(0, t + a + d + rel); }
  osc(type, f, t, dur, dest, gainv, a = .005, detune = 0) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; o.detune.value = detune; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gainv, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + .05); return o; }
  pad(ch, t, dur) {
    const c = this.ctx, f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(600, t); f.frequency.linearRampToValueAtTime(1600, t + dur / 2); f.frequency.linearRampToValueAtTime(700, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.06, t + .8); g.gain.setValueAtTime(.06, t + dur - .4); g.gain.linearRampToValueAtTime(0, t + dur + .2);
    f.connect(g); g.connect(this.music); g.connect(this.verb);
    for (const n of ch) for (const d of [-7, 7]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = N(n); o.detune.value = d; o.connect(f); o.start(t); o.stop(t + dur + .3); }
  }
  bass(f, t, dur) { const c = this.ctx, o = c.createOscillator(), fl = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = f; fl.type = 'lowpass'; fl.frequency.setValueAtTime(900, t); fl.frequency.exponentialRampToValueAtTime(160, t + dur); fl.Q.value = 6; g.gain.setValueAtTime(.22, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(fl); fl.connect(g); g.connect(this.music); o.start(t); o.stop(t + dur + .02); }
  arp(f, t, pluck) { const c = this.ctx, g = c.createGain(); this.osc(pluck ? 'triangle' : 'square', f, t, pluck ? .6 : .18, g, pluck ? .09 : .035); g.connect(this.music); g.connect(this.delay); }
  leadNote(f, t, dur) { const c = this.ctx, g = c.createGain(), o = c.createOscillator(), v = c.createOscillator(), vg = c.createGain(); o.type = 'sawtooth'; o.frequency.value = f; v.frequency.value = 5.5; vg.gain.value = 4; v.connect(vg); vg.connect(o.frequency); const fl = c.createBiquadFilter(); fl.frequency.value = 2200; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.045, t + .03); g.gain.exponentialRampToValueAtTime(.001, t + dur * 1.8); o.connect(fl); fl.connect(g); g.connect(this.music); g.connect(this.delay); g.connect(this.verb); o.start(t); v.start(t); o.stop(t + dur * 2); v.stop(t + dur * 2); }
  droneNote(f, t, dur) { const c = this.ctx, g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.09, t + 1.5); g.gain.linearRampToValueAtTime(0, t + dur); g.connect(this.music); g.connect(this.verb); for (const d of [-10, 0, 10]) { const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = f / 2; o.detune.value = d; o.connect(g); o.start(t); o.stop(t + dur); } }
  kick(t) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(40, t + .15); g.gain.setValueAtTime(.5, t); g.gain.exponentialRampToValueAtTime(.001, t + .3); o.connect(g); g.connect(this.music); o.start(t); o.stop(t + .32); }
  noiseHit(t, type, freq, dur, vol, dest = this.music) { const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; f.type = type; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random() * .5); s.stop(t + dur + .02); return g; }
  snare(t, clap) { const g = this.noiseHit(t, 'bandpass', clap ? 1400 : 1800, clap ? .25 : .18, .22); g.connect(this.verb); }
  hat(t, v) { this.noiseHit(t, 'highpass', 8000, .05, .06 * v * 2); }

  // ---- SFX
  sfxPlay(name) {
    if (!this.ok) return; const c = this.ctx, t = c.currentTime, d = this.sfx;
    switch (name) {
      case 'blip': this.osc('triangle', 880, t, .08, d, .12); break;
      case 'select': this.osc('square', 660, t, .09, d, .08); this.osc('square', 990, t + .07, .14, d, .08); break;
      case 'tick': this.osc('sine', 1320, t, .05, d, .08); break;
      case 'hit': this.osc('sawtooth', 523, t, .1, d, .1); this.osc('sawtooth', 784, t + .06, .16, d, .1); this.osc('sawtooth', 1046, t + .12, .25, d, .08); break;
      case 'fail': { const o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(55, t + .5); g.gain.setValueAtTime(.2, t); g.gain.exponentialRampToValueAtTime(.001, t + .55); o.connect(g); g.connect(d); o.start(t); o.stop(t + .6); this.noiseHit(t, 'lowpass', 400, .4, .4, d); break; }
      case 'toast': [1046, 1318, 1568].forEach((f, i) => this.osc('sine', f, t + i * .07, .5, d, .07)); break;
      case 'whoosh': { const g = this.noiseHit(t, 'bandpass', 600, .8, .18, d); break; }
      case 'heart': this.osc('sine', 60, t, .15, d, .5); this.osc('sine', 55, t + .22, .15, d, .35); break;
      case 'type': this.osc('square', 1800 + Math.random() * 400, t, .015, d, .015); break;
      case 'boom': this.noiseHit(t, 'lowpass', 300, 1.6, .9, d); this.kick(t); break;
    }
  }
}
