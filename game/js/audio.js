// audio.js — every sound is synthesised with WebAudio: no audio files.
// Engine hum follows throttle, wind follows speed, and rings, landings
// and crashes get their own short tones.
export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let engineFilter = null;
  let windSrc = null;
  let windGain = null;
  let windFilter = null;
  let muted = false;
  let started = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
    } catch {
      return false;
    }
    // Engine: two detuned saws through a lowpass.
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 70;
    const engineOsc2 = ctx.createOscillator();
    engineOsc2.type = 'sawtooth';
    engineOsc2.frequency.value = 71.5;
    engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 320;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter);
    engineOsc2.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(ctx.destination);
    engineOsc.start();
    engineOsc2.start();
    // Wind: looped noise through a bandpass.
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    windSrc = ctx.createBufferSource();
    windSrc.buffer = buf;
    windSrc.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 500;
    windFilter.Q.value = 0.6;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(ctx.destination);
    windSrc.start();
    return true;
  }

  function start() {
    if (started) return;
    started = true;
    if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function setMuted(m) {
    muted = m;
    if (engineGain) engineGain.gain.value = 0;
    if (windGain) windGain.gain.value = 0;
  }

  function update(throttle, speed, flying) {
    if (!ctx || muted || !flying) {
      if (engineGain) engineGain.gain.value = 0;
      if (windGain) windGain.gain.value = 0;
      return;
    }
    const t = ctx.currentTime;
    engineOsc.frequency.setTargetAtTime(55 + throttle * 75 + speed * 0.4, t, 0.1);
    engineFilter.frequency.setTargetAtTime(240 + throttle * 500, t, 0.1);
    engineGain.gain.setTargetAtTime(0.045 + throttle * 0.05, t, 0.15);
    windFilter.frequency.setTargetAtTime(300 + speed * 9, t, 0.1);
    windGain.gain.setTargetAtTime(Math.min(0.09, speed * 0.0012), t, 0.2);
  }

  function tone(freq, dur, type, vol, when = 0) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function chime() {
    tone(880, 0.35, 'sine', 0.16);
    tone(1318, 0.5, 'sine', 0.12, 0.09);
  }

  function thud() {
    tone(70, 0.4, 'sine', 0.3);
    tone(50, 0.5, 'triangle', 0.2, 0.05);
  }

  function crash() {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime;
    const len = ctx.sampleRate * 0.6;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 900;
    const g = ctx.createGain();
    g.gain.value = 0.4;
    src.connect(f);
    f.connect(g);
    g.connect(ctx.destination);
    src.start(t0);
    tone(55, 0.7, 'sine', 0.3);
  }

  function click() {
    tone(660, 0.08, 'square', 0.05);
  }

  return { start, update, setMuted, chime, thud, crash, click, isMuted: () => muted };
}
