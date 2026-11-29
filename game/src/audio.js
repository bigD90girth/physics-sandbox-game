// Audio: tiny synthesized bleeps, no files. A click when a part lands,
// a thud when something heavy hits, a chime when a challenge is held.
// Created lazily on the first user gesture so browsers allow it.

let ctx = null;

function ac() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function blip(freq, dur, type, vol) {
  const c = ac();
  if (!c) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(vol, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
  o.connect(g);
  g.connect(c.destination);
  o.start();
  o.stop(c.currentTime + dur);
}

export function sfxPlace() { blip(520, 0.08, 'square', 0.08); }
export function sfxDelete() { blip(220, 0.1, 'square', 0.07); }
export function sfxThud() { blip(90, 0.18, 'sine', 0.16); }
export function sfxWin() {
  blip(523, 0.12, 'sine', 0.12);
  setTimeout(() => blip(659, 0.12, 'sine', 0.12), 110);
  setTimeout(() => blip(784, 0.22, 'sine', 0.12), 220);
}
export function sfxLose() { blip(160, 0.3, 'sawtooth', 0.08); }
