// Tiny synthesized sound effects — no audio files, everything is WebAudio
// oscillators and filtered noise, created on first user gesture.

let ctx = null;
let muted = false;
try { muted = localStorage.getItem('ashen-sigil-muted') === '1'; } catch { /* private mode */ }

export function isMuted() { return muted; }
export function toggleMute() {
  muted = !muted;
  try { localStorage.setItem('ashen-sigil-muted', muted ? '1' : '0'); } catch { /* ignore */ }
  return muted;
}
function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensure(); if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}
function noise(dur, gain = 0.08, freq = 900, delay = 0) {
  if (muted) return;
  const ac = ensure(); if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.floor(ac.sampleRate * dur);
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource(); src.buffer = buffer;
  const filter = ac.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq;
  const g = ac.createGain(); g.gain.value = gain;
  src.connect(filter).connect(g).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  click: () => tone(660, 0.06, 'triangle', 0.06),
  draw: () => noise(0.08, 0.03, 2400),
  play: () => { tone(440, 0.1, 'triangle', 0.08, 720); noise(0.06, 0.03, 1800); },
  hit: () => { noise(0.12, 0.12, 500); tone(140, 0.14, 'sawtooth', 0.07, 70); },
  hurt: () => { tone(220, 0.18, 'sawtooth', 0.09, 110); noise(0.1, 0.06, 700); },
  block: () => tone(320, 0.12, 'square', 0.05, 240),
  heal: () => { tone(523, 0.16, 'sine', 0.08); tone(784, 0.22, 'sine', 0.08, null, 0.09); },
  coin: () => { tone(1180, 0.08, 'square', 0.045); tone(1560, 0.14, 'square', 0.045, null, 0.06); },
  death: () => { noise(0.35, 0.1, 300); tone(180, 0.35, 'triangle', 0.08, 45); },
  victory: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.28, 'triangle', 0.09, null, i * 0.13)),
  defeat: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.34, 'triangle', 0.09, null, i * 0.16)),
  turn: () => tone(392, 0.09, 'triangle', 0.06, 523),
};
