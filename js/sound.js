// Sound effects, all synthesized with Web Audio. No audio files.
//
// The plastic "clack" is a very short burst of filtered noise plus a tiny low
// thump, with the pitch and loudness nudged at random each time so a Righty
// sounds like four real clicks instead of one sample played four times.
//
// Browsers only allow sound after the user has done something, so the
// AudioContext is created (or resumed) on the first tap or key press.

const KEY = 'rubik-sound';
const load = () => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (v && typeof v.on === 'boolean' && typeof v.vol === 'number') return { on: v.on, vol: Math.min(1, Math.max(0, v.vol)) };
  } catch { /* fall through */ }
  return { on: true, vol: 0.6 };
};
const prefs = load();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* private mode: fine */ } };

let ctx = null, master = null, noise = null, lastClack = 0;

function unlock() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  if (!ctx) {
    ctx = new AC();
    master = ctx.createGain();
    // A limiter keeps a burst of fast turns from getting harsh.
    const squash = ctx.createDynamicsCompressor();
    squash.threshold.value = -18; squash.ratio.value = 8; squash.attack.value = 0.002; squash.release.value = 0.12;
    master.connect(squash).connect(ctx.destination);
    master.gain.value = prefs.on ? prefs.vol : 0;
    // One second of white noise to cut bursts from.
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume();
}
if (typeof window !== 'undefined') {
  for (const ev of ['pointerdown', 'keydown', 'touchstart']) window.addEventListener(ev, unlock, { capture: true, passive: true });
}

const ready = () => ctx && ctx.state === 'running' && prefs.on && prefs.vol > 0;
const rnd = (a, b) => a + Math.random() * (b - a);

function burst({ at, dur, freq, q, gain, type = 'bandpass', sweep = 0 }) {
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const f = ctx.createBiquadFilter();
  f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(freq, at);
  if (sweep) f.frequency.exponentialRampToValueAtTime(freq * sweep, at + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + Math.min(0.004, dur / 4));
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(f).connect(g).connect(master);
  src.start(at, Math.random() * 0.9, dur + 0.02);
}

function tone({ at, dur, from, to = from, gain, type = 'sine', attack = 0.005 }) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(from, at);
  if (to !== from) o.frequency.exponentialRampToValueAtTime(to, at + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(master);
  o.start(at);
  o.stop(at + dur + 0.02);
}

function clack(at, loud = 1) {
  const pitch = rnd(0.86, 1.16), vol = rnd(0.75, 1) * loud;
  burst({ at, dur: rnd(0.028, 0.04), freq: 2300 * pitch, q: 1.4, gain: 0.5 * vol }); // the click
  burst({ at: at + 0.004, dur: 0.06, freq: 900 * pitch, q: 0.9, gain: 0.22 * vol }); // hollow plastic body
  tone({ at, dur: 0.05, from: 170 * pitch, to: 95, gain: 0.3 * vol, attack: 0.002 }); // little thump
}

export const sound = {
  get on() { return prefs.on; },
  get vol() { return prefs.vol; },
  setOn(on) { prefs.on = !!on; save(); if (master) master.gain.value = prefs.on ? prefs.vol : 0; if (on) { unlock(); this.turn('U', 120); } },
  setVol(v) { prefs.vol = Math.min(1, Math.max(0, v)); save(); if (master) master.gain.value = prefs.on ? prefs.vol : 0; },

  // One turn of the cube, `ms` long. Layers slide quietly, then snap into place.
  turn(move, ms = 200) {
    if (!ready()) return;
    const now = ctx.currentTime, dur = ms / 1000;
    if ('xyz'.includes(move[0])) { // whole cube: a soft whoosh, no click
      burst({ at: now, dur: Math.max(0.16, dur), freq: rnd(380, 460), q: 0.7, gain: 0.09, sweep: 2.2 });
      return;
    }
    // Rapid-fire turns get quieter so they patter instead of rattle.
    const gap = now - lastClack;
    const loud = gap < 0.09 ? 0.45 : gap < 0.16 ? 0.7 : 1;
    lastClack = now;
    burst({ at: now, dur: Math.max(0.05, dur * 0.8), freq: rnd(1100, 1500), q: 0.5, gain: 0.035 * loud, type: 'highpass' }); // slide
    clack(now + Math.max(0.02, dur * 0.82), loud);
    if (move.endsWith('2')) clack(now + Math.max(0.01, dur * 0.42), loud * 0.6); // a half turn clicks past the middle
  },

  // A piece landed home.
  chime() {
    if (!ready()) return;
    const now = ctx.currentTime + 0.02;
    tone({ at: now, dur: 0.35, from: 1318.5, gain: 0.16, type: 'triangle' });
    tone({ at: now + 0.09, dur: 0.5, from: 1760, gain: 0.16, type: 'triangle' });
  },

  // The user's own hands just spelled out a named move.
  named() {
    if (!ready()) return;
    const now = ctx.currentTime + 0.02;
    tone({ at: now, dur: 0.12, from: 783.99, gain: 0.14, type: 'triangle' });
    tone({ at: now + 0.08, dur: 0.3, from: 1174.66, gain: 0.15, type: 'triangle' });
  },

  // A step, lesson or badge.
  fanfare() {
    if (!ready()) return;
    const now = ctx.currentTime + 0.05;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      tone({ at: now + i * 0.1, dur: i === 3 ? 0.7 : 0.22, from: f, gain: 0.17, type: 'triangle' });
      tone({ at: now + i * 0.1, dur: i === 3 ? 0.5 : 0.18, from: f * 2, gain: 0.04 });
    });
  },

  // Undo.
  boop() {
    if (!ready()) return;
    tone({ at: ctx.currentTime, dur: 0.14, from: 430, to: 250, gain: 0.2 });
  },
};
