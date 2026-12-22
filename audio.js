'use strict';

class Soundscape {
  constructor(settings) {
    this.settings = settings;
    this.beat = 0;
  }
  unlock() {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    if (!this.ctx) {
      const c = (this.ctx = new Context());
      this.music = c.createGain();
      this.fx = c.createGain();
      const out = c.createDynamicsCompressor();
      out.connect(c.destination);
      this.music.connect(out);
      this.fx.connect(out);
      this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.motor = c.createOscillator();
      this.motor.type = 'triangle';
      this.rpm = c.createGain();
      this.rpm.gain.value = 0;
      this.motor.connect(this.rpm).connect(this.fx);
      this.motor.start();
      this.next = c.currentTime;
      this.volume();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }
  volume() {
    if (!this.ctx) return;
    for (const bus of ['music', 'fx']) {
      const level = this.settings[bus === 'fx' ? 'sfx' : 'music'];
      this[bus].gain.setTargetAtTime(this.settings.mute ? 0 : level / 100, this.ctx.currentTime, 0.03);
    }
  }
  note(type, hz, end, len, level, wait = 0, music = false, attack = 0.006) {
    const c = this.ctx;
    if (!c || this.settings.mute) return;
    const t = c.currentTime + wait;
    const gain = c.createGain();
    let src;
    if (type === 'noise') {
      src = c.createBufferSource();
      src.buffer = this.noise;
      const eq = c.createBiquadFilter();
      eq.type = 'lowpass';
      eq.frequency.setValueAtTime(hz, t);
      eq.frequency.exponentialRampToValueAtTime(end, t + len);
      src.connect(eq).connect(gain);
    } else {
      src = c.createOscillator();
      src.type = type;
      src.frequency.setValueAtTime(hz, t);
      src.frequency.exponentialRampToValueAtTime(end, t + len);
      src.connect(gain);
    }
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(level, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
    gain.connect(music ? this.music : this.fx);
    src.start(t);
    src.stop(t + len);
  }
  play(id) {
    if (!this.ctx || this.settings.mute) return;
    const n = this.note.bind(this);
    switch (id) {
      case 'pistol':
      case 'rifle':
      case 'shotgun': {
        const d = id === 'shotgun' ? 0.66 : id === 'rifle' ? 0.22 : 0.36;
        n('noise', 9000, 160, d, 1.35);
        n('triangle', 175, 32, d * 0.85, 0.9);
        n('noise', 1800, 300, d, 0.25, 0.08);
        break;
      }
      case 'bat':
        n('noise', 400, 2500, 0.22, 0.38);
        break;
      case 'hit':
        n('noise', 1500, 120, 0.2, 0.6);
        n('sine', 135, 52, 0.16, 0.5);
        break;
      case 'hurt':
        n('sawtooth', 100, 38, 0.3, 0.2);
        n('noise', 970, 100, 0.32, 0.6);
        break;
      case 'step':
        n('noise', 500 + Math.random() * 400, 90, 0.16, 0.32);
        break;
      case 'splash':
        n('noise', 2800, 500, 0.27, 0.25);
        break;
      case 'pick':
        n('sine', 554, 554, 0.18, 0.19);
        n('sine', 830, 830, 0.34, 0.19, 0.09);
        break;
      case 'reload':
        n('noise', 3400, 400, 0.14, 0.4);
        n('noise', 5500, 700, 0.1, 0.4, 0.32);
        break;
      case 'radio':
        n('noise', 2800, 1400, 0.38, 0.16);
        n('sine', 780, 780, 0.14, 0.1, 0.12);
        break;
      case 'win':
        [220, 330, 440, 554, 660].forEach((f, i) => n('sine', f, f, 2, 0.26, i * 0.19));
        break;
      case 'lose':
        n('triangle', 146, 32, 2, 0.5);
        break;
    }
  }
  update(speed, flying) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.motor.frequency.setTargetAtTime(43 + Math.abs(speed || 0) * 4.7, now, 0.08);
    this.rpm.gain.setTargetAtTime(speed == null ? 0 : 0.29, now, 0.09);
    if (flying && !(this.rotor > now)) {
      this.note('noise', 370, 130, 0.14, 0.55);
      this.rotor = now + 0.098;
    }
    if (this.next > now) return;
    const i = this.beat++,
      root = [110, 87.31, 130.81, 98][(i >> 3) % 4];
    if (i % 4 === 0) {
      for (const f of [root, root * 1.5, root * 2.002]) {
        this.note('sine', f, f, 6, 0.1, 0, true, 0.8);
      }
    }
    const melody = [440, 0, 659, 0, 523, 0, 0, 392, 349, 0, 440, 523, 0, 0, 330, 0];
    const f = melody[i % 16];
    if (f) {
      this.note('sine', f, f, 2.7, 0.1, 0, true, 0.04);
      this.note('sine', f, f, 3, 0.04, 0.48, true, 0.05);
    }
    this.next = now + 0.69;
  }
}
