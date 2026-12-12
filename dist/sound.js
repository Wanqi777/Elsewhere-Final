/* Original procedural soundscape. Nothing is recorded from the reference video. */
'use strict';
class RoomSound {
  constructor() {
    this.ctx = null; this.enabled = true; this.volume = .35; this.layers = []; this.drag = null;
  }
  build() {
    if (this.ctx) return;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) throw new Error('Web Audio is unavailable');
    this.ctx = new Audio();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(this.ctx.destination);
    this.roomFilter = this.ctx.createBiquadFilter();
    this.roomFilter.type = 'lowpass'; this.roomFilter.frequency.value = 1100;
    this.roomFilter.connect(this.master);
    // A smooth noise bed with no abrupt seam.
    const size = this.ctx.sampleRate * 6;
    const buffer = this.ctx.createBuffer(2, size, this.ctx.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const samples = buffer.getChannelData(channel);
      let previous = 0;
      for (let i = 0; i < size; i++) {
        const white = Math.random() * 2 - 1;
        previous = (previous + .025 * white) / 1.025;
        samples[i] = previous * 5.8;
      }
      const fade = Math.floor(this.ctx.sampleRate * .35);
      for (let i = 0; i < fade; i++) {
        const blend = i / (fade - 1);
        samples[size - fade + i] = samples[size - fade + i] * (1 - blend) + samples[i] * blend;
      }
    }
    this.noiseBuffer = buffer;
    const rain = this.ctx.createBufferSource(); rain.buffer = buffer; rain.loop = true;
    rain.loopStart = .35; rain.loopEnd = 6;
    const rainFilter = this.ctx.createBiquadFilter(); rainFilter.type = 'highpass'; rainFilter.frequency.value = 580;
    const rainGain = this.ctx.createGain(); rainGain.gain.value = .47;
    rain.connect(rainFilter).connect(rainGain).connect(this.roomFilter); rain.start();
    const wind = this.ctx.createBufferSource(); wind.buffer = buffer; wind.loop = true; wind.playbackRate.value = .7;
    wind.loopStart = .35; wind.loopEnd = 6;
    const windFilter = this.ctx.createBiquadFilter(); windFilter.type = 'lowpass'; windFilter.frequency.value = 310;
    const windGain = this.ctx.createGain(); windGain.gain.value = .11;
    wind.connect(windFilter).connect(windGain).connect(this.roomFilter); wind.start(0, 1.5);
    const lfo = this.ctx.createOscillator(); lfo.frequency.value = .065;
    const sway = this.ctx.createGain(); sway.gain.value = .035;
    lfo.connect(sway).connect(windGain.gain); lfo.start();
    this.layers.push(rain, wind, lfo);
  }
  async unlock() {
    if (!this.enabled) return;
    this.build();
    if (this.ctx.state !== 'running') await this.ctx.resume();
    this.master.gain.setTargetAtTime(this.enabled ? this.volume * .65 : 0, this.ctx.currentTime, .15);
  }
  async toggle() {
    this.enabled = !this.enabled;
    if (this.enabled) await this.unlock();
    else if (this.ctx) {
      this.stopDrag();
      this.master.gain.setTargetAtTime(0, this.ctx.currentTime, .08);
    }
    return this.enabled;
  }
  click() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime, tone = this.ctx.createOscillator(), envelope = this.ctx.createGain();
    tone.type = 'sine'; tone.frequency.setValueAtTime(760, now);
    tone.frequency.exponentialRampToValueAtTime(400, now + .055);
    envelope.gain.setValueAtTime(.0001, now);
    envelope.gain.linearRampToValueAtTime(.055, now + .005);
    envelope.gain.exponentialRampToValueAtTime(.0001, now + .085);
    tone.connect(envelope).connect(this.master); tone.start(now); tone.stop(now + .1);
    tone.onended = () => { tone.disconnect(); envelope.disconnect(); };
  }
  startDrag() {
    if (!this.enabled || !this.ctx) return;
    this.stopDrag();
    const source = this.ctx.createBufferSource(), filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain(), pan = this.ctx.createStereoPanner();
    source.buffer = this.noiseBuffer; source.loop = true; source.loopStart = .35; source.loopEnd = 6;
    filter.type = 'bandpass'; filter.frequency.value = 1100; filter.Q.value = 1.2;
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(pan).connect(this.master); source.start();
    this.drag = { source, filter, gain, pan };
  }
  dragMove(distance, position) {
    if (!this.enabled || !this.ctx) return;
    if (!this.drag) this.startDrag();
    const d = this.drag, now = this.ctx.currentTime;
    if (!d) return;
    d.gain.gain.setTargetAtTime(Math.min(.045, .008 + distance * .001), now, .025);
    d.gain.gain.setTargetAtTime(0, now + .07, .04);
    d.filter.frequency.setTargetAtTime(700 + Math.min(1800, distance * 35), now, .04);
    d.pan.pan.setTargetAtTime(Math.max(-.7, Math.min(.7, position)), now, .04);
  }
  stopDrag() {
    const d = this.drag; if (!d || !this.ctx) return;
    this.drag = null;
    d.gain.gain.cancelScheduledValues(this.ctx.currentTime);
    d.gain.gain.setTargetAtTime(0, this.ctx.currentTime, .025);
    d.source.stop(this.ctx.currentTime + .15);
    d.source.onended = () => [d.source, d.filter, d.gain, d.pan].forEach(n => n.disconnect());
  }
  setVolume(value) {
    this.volume = value;
    if (this.ctx) this.master.gain.setTargetAtTime(this.enabled ? value * .65 : 0, this.ctx.currentTime, .12);
  }
  openness(count, outside) {
    if (!this.ctx) return;
    this.roomFilter.frequency.setTargetAtTime(outside ? 6000 : 900 + count * 470, this.ctx.currentTime, 1.4);
  }
  chime(index) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    [1, 1.5, 2].forEach((ratio, i) => {
      const tone = this.ctx.createOscillator(); const envelope = this.ctx.createGain();
      tone.type = 'sine'; tone.frequency.value = (330 + index * 35) * ratio;
      envelope.gain.setValueAtTime(0, now);
      envelope.gain.linearRampToValueAtTime(.026 / (i + 1), now + .025);
      envelope.gain.exponentialRampToValueAtTime(.0001, now + 1.5 + i * .15);
      tone.connect(envelope).connect(this.master); tone.start(now); tone.stop(now + 2);
    });
  }
  footstep(pan) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const tone = this.ctx.createOscillator(), envelope = this.ctx.createGain();
    const panner = this.ctx.createStereoPanner();
    panner.pan.value = Math.max(-.75, Math.min(.75, pan));
    tone.frequency.setValueAtTime(100, now); tone.frequency.exponentialRampToValueAtTime(38, now + .085);
    envelope.gain.setValueAtTime(.075, now); envelope.gain.exponentialRampToValueAtTime(.0001, now + .13);
    tone.connect(envelope).connect(panner).connect(this.master); tone.start(); tone.stop(now + .15);
  }
  threshold() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const creak = this.ctx.createOscillator(), envelope = this.ctx.createGain();
    creak.type = 'triangle'; creak.frequency.setValueAtTime(145, now);
    creak.frequency.exponentialRampToValueAtTime(84, now + .65);
    envelope.gain.setValueAtTime(.0001, now); envelope.gain.linearRampToValueAtTime(.025, now + .16);
    envelope.gain.exponentialRampToValueAtTime(.0001, now + .85);
    creak.connect(envelope).connect(this.master); creak.start(); creak.stop(now + .9);
  }
  visibility(hidden) {
    if (!this.ctx || !this.enabled) return;
    if (hidden) this.ctx.suspend(); else this.ctx.resume();
  }
}
window.RoomSound = RoomSound;
