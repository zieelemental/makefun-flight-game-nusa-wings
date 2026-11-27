// NUSA WINGS — sound, made, not shipped.
// One job: procedural WebAudio — engine hum, wind, ring chime, touchdown
// thud and crash noise. No audio files, no network.

export function createFlightAudio() {
  const audio = {
    ctx: null,
    muted: false,
    engineOsc: null,
    engineGain: null,
    windGain: null,
    started: false,
  };
  return audio;
}

export function startFlightAudio(audio) {
  if (audio.started) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    audio.ctx = ctx;
    // Engine: a low sawtooth through a low-pass, pitched by throttle.
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 55;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const gain = ctx.createGain();
    gain.gain.value = 0.0;
    osc.connect(filter).connect(gain).connect(ctx.destination);
    osc.start();
    audio.engineOsc = osc;
    audio.engineGain = gain;
    // Wind: looped noise, louder with speed.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 700;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.0;
    noise.connect(windFilter).connect(windGain).connect(ctx.destination);
    noise.start();
    audio.windGain = windGain;
    audio.started = true;
  } catch (err) {
    audio.ctx = null;
  }
}

export function updateFlightAudio(audio, plane) {
  if (!audio.ctx || !audio.engineOsc) return;
  const on = !audio.muted && !plane.crashed;
  const rpm = 0.3 + (plane.throttle / 100) * 0.7;
  audio.engineOsc.frequency.setTargetAtTime(48 + rpm * 62, audio.ctx.currentTime, 0.1);
  audio.engineGain.gain.setTargetAtTime(on ? 0.045 + rpm * 0.05 : 0.0, audio.ctx.currentTime, 0.15);
  audio.windGain.gain.setTargetAtTime(on ? Math.min(0.09, plane.speedKt / 2200) : 0.0, audio.ctx.currentTime, 0.2);
}

function playTone(audio, freq, delay, dur, vol, type = 'sine') {
  if (!audio.ctx || audio.muted) return;
  const t0 = audio.ctx.currentTime + delay;
  const osc = audio.ctx.createOscillator();
  osc.type = type;
  osc.frequency.value = freq;
  const gain = audio.ctx.createGain();
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(audio.ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export function playRingChime(audio) {
  playTone(audio, 880, 0, 0.35, 0.22);
  playTone(audio, 1318, 0.09, 0.45, 0.2);
}

export function playTouchdown(audio) {
  playTone(audio, 140, 0, 0.25, 0.3, 'triangle');
  playTone(audio, 660, 0.05, 0.3, 0.18);
  playTone(audio, 990, 0.14, 0.4, 0.18);
}

export function playCrashSound(audio) {
  if (!audio.ctx || audio.muted) return;
  const ctx = audio.ctx;
  const len = ctx.sampleRate * 0.6;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 500;
  const gain = ctx.createGain();
  gain.gain.value = 0.5;
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start();
  playTone(audio, 70, 0, 0.5, 0.35, 'sawtooth');
}
