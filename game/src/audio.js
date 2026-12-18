// audio.js — every Emberfall Duels sound is a WebAudio oscillator.
//
// No audio files, no network: short synthesized blips for dealing, playing,
// hitting and healing, a rising arpeggio for victory and a falling one for
// defeat. The context is created lazily on the first user gesture (browser
// autoplay rules) and a mute toggle silences everything.

let context = null;
let muted = false;

function ensureContext() {
  if (!context) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    context = new AudioCtor();
  }
  if (context.state === 'suspended') context.resume();
  return context;
}

function tone(freq, startOffset, duration, type = 'sine', volume = 0.12) {
  const ctx = ensureContext();
  if (!ctx || muted) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const start = ctx.currentTime + startOffset;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

function noiseBurst(startOffset, duration, volume = 0.08) {
  const ctx = ensureContext();
  if (!ctx || muted) return;
  const frames = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 900;
  const gain = ctx.createGain();
  gain.gain.value = volume;
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(ctx.currentTime + startOffset);
}

export const sounds = {
  deal() { noiseBurst(0, 0.09, 0.05); tone(660, 0, 0.07, 'triangle', 0.05); },
  select() { tone(880, 0, 0.06, 'sine', 0.06); },
  play() { tone(392, 0, 0.12, 'triangle', 0.12); tone(587, 0.07, 0.14, 'triangle', 0.12); },
  spell() { tone(1046, 0, 0.16, 'sine', 0.1); tone(1568, 0.08, 0.2, 'sine', 0.08); },
  hit() { noiseBurst(0, 0.14, 0.14); tone(140, 0, 0.16, 'square', 0.08); },
  bigHit() { noiseBurst(0, 0.3, 0.2); tone(90, 0, 0.32, 'square', 0.12); },
  heal() { tone(523, 0, 0.14, 'sine', 0.09); tone(784, 0.1, 0.2, 'sine', 0.09); },
  freeze() { tone(2093, 0, 0.18, 'sine', 0.07); tone(1568, 0.06, 0.22, 'sine', 0.06); },
  death() { tone(330, 0, 0.18, 'sawtooth', 0.06); tone(196, 0.1, 0.26, 'sawtooth', 0.06); },
  turn() { tone(494, 0, 0.1, 'triangle', 0.08); },
  error() { tone(185, 0, 0.14, 'square', 0.06); },
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, i * 0.13, 0.34, 'triangle', 0.13)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, i * 0.17, 0.36, 'triangle', 0.11)); },
};

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }
export function unlockAudio() { ensureContext(); }
