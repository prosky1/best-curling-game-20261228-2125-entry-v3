// Tiny WebAudio voice for the game: granite clicks, the brush, the paper
// fold. Everything is synthesized; there are no audio files to load.

let ctx = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

function ensureContext() {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type, gain, slideTo) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
  g.gain.setValueAtTime(gain, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
  osc.connect(g).connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + dur);
}

function noiseBurst(dur, gain, filterFreq) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const len = Math.floor(ac.sampleRate * dur);
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  const g = ac.createGain();
  g.gain.setValueAtTime(gain, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
  src.connect(filter).connect(g).connect(ac.destination);
  src.start();
}

export const sfx = {
  deliver() {
    noiseBurst(0.25, 0.05, 900);
  },
  click(force) {
    tone(1400 + Math.min(1, force) * 900, 0.07, 'triangle', 0.12);
    noiseBurst(0.05, 0.08, 3200);
  },
  sweep() {
    noiseBurst(0.18, 0.035, 2400);
  },
  fold() {
    noiseBurst(0.7, 0.14, 700);
    tone(220, 0.55, 'sine', 0.06, 440);
  },
  score() {
    tone(660, 0.16, 'sine', 0.1);
    setTimeout(() => tone(880, 0.22, 'sine', 0.1), 130);
  },
  ui() {
    tone(520, 0.06, 'sine', 0.05);
  },
};
