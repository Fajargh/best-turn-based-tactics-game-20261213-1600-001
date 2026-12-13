// Emberfall Tactics — procedural WebAudio sound effects (no audio files, no network).
let ctx = null, muted = false;
export function isMuted() { return muted; }
export function toggleMute() { muted = !muted; return muted; }

function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const c = ac(); if (!c) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, gain = 0.1, delay = 0, low = 400) {
  if (muted) return;
  const c = ac(); if (!c) return;
  const t = c.currentTime + delay;
  const len = Math.max(1, (c.sampleRate * dur) | 0);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = low;
  const g = c.createGain(); g.gain.value = gain;
  src.connect(f).connect(g).connect(c.destination);
  src.start(t);
}

export const sfx = {
  select() { tone(660, 0.07, 'triangle', 0.06); },
  move() { noise(0.12, 0.05, 0, 900); tone(220, 0.1, 'sine', 0.04, 180); },
  sword() { noise(0.16, 0.14, 0, 3200); tone(880, 0.14, 'sawtooth', 0.05, 220); },
  bow() { tone(1200, 0.12, 'triangle', 0.07, 500); noise(0.08, 0.05, 0.02, 2400); },
  fire() { noise(0.4, 0.16, 0, 700); tone(160, 0.35, 'sawtooth', 0.06, 60); },
  frost() { tone(1560, 0.25, 'sine', 0.08, 2100); tone(2090, 0.2, 'sine', 0.05, 2600, 0.06); },
  heal() { [523, 659, 784].forEach((f, i) => tone(f, 0.22, 'sine', 0.07, null, i * 0.09)); },
  shield() { tone(392, 0.2, 'triangle', 0.09); tone(587, 0.25, 'triangle', 0.07, null, 0.08); },
  hurt() { tone(180, 0.16, 'square', 0.07, 90); noise(0.1, 0.08, 0, 600); },
  death() { tone(320, 0.5, 'sawtooth', 0.08, 50); noise(0.4, 0.1, 0, 500); },
  turn() { tone(440, 0.12, 'triangle', 0.07); tone(587, 0.16, 'triangle', 0.07, null, 0.1); },
  enemyTurn() { tone(196, 0.2, 'triangle', 0.09); tone(147, 0.28, 'triangle', 0.09, null, 0.12); },
  victory() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.35, 'triangle', 0.1, null, i * 0.14)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.09, null, i * 0.18)); },
  error() { tone(160, 0.12, 'square', 0.05); },
};
