// The vocabulary. Every gesture is a named little dance for your hands.
// Pure data, shared by the solver and the UI. The one-line description of each
// gesture lives in js/voices.js under 'g.<id>'.

export const GESTURES = {
  righty: { name: 'Righty', moves: "R U R' U'", key: 'i', color: 1 },
  lefty: { name: 'Lefty', moves: "L' U' L U", key: 'e', color: 4 },
  'stash-l': { name: 'Stash', arrow: '←', moves: 'U', key: 'ArrowLeft', keyLabel: '←', color: 0 },
  'stash-r': { name: 'Stash', arrow: '→', moves: "U'", key: 'ArrowRight', keyLabel: '→', color: 0 },
  'cube-l': { name: 'Turn cube', arrow: '←', moves: 'y', key: ',', color: 5 },
  'cube-r': { name: 'Turn cube', arrow: '→', moves: "y'", key: '.', color: 5 },
  hug: { name: 'Hug', moves: "F R U R' U' F'", key: 'h', color: 2 },
  'big-righty': { name: 'Big Righty', moves: "R U R' U R U2 R'", key: 'o', color: 1 },
  'big-lefty': { name: 'Big Lefty', moves: "L' U' L U' L' U2 L", key: 'w', color: 4 },
  downy: { name: 'Downy', moves: "R' D' R D", key: 'n', color: 3 },
};
for (const [id, g] of Object.entries(GESTURES)) g.id = id;

// Single face turns, used for the daisy and the white cross.
export const FACE_NAMES = { U: 'top', D: 'bottom', F: 'front', B: 'back', R: 'right', L: 'left' };

// How a single turn looks from where you sit. Used to read a scramble out loud.
const TURN_WORDS = {
  U: 'Top ←', "U'": 'Top →', U2: 'Top ×2',
  D: 'Bottom →', "D'": 'Bottom ←', D2: 'Bottom ×2',
  R: 'Right ↑', "R'": 'Right ↓', R2: 'Right ×2',
  L: 'Left ↓', "L'": 'Left ↑', L2: 'Left ×2',
  F: 'Front ↻', "F'": 'Front ↺', F2: 'Front ×2',
  B: 'Back ↺', "B'": 'Back ↻', B2: 'Back ×2',
  y: 'Cube ←', "y'": 'Cube →', y2: 'Cube ×2',
};
export const turnWords = (m) => TURN_WORDS[m] ?? m;

// Which gesture button does this unit of moves belong to?
export function gestureFor(moves) {
  for (const g of Object.values(GESTURES)) if (g.moves === moves) return g;
  return null;
}

// ---- Moves made by hand (dragging the cube) ---------------------------------
// `log` is the list of single turns the user just made, oldest first. Everything
// here is compared in quarter turns, so a U2 made as two pushes still counts,
// and so does the first half of one.
export const quarters = (moves) => (Array.isArray(moves) ? moves : moves.split(' ')).flatMap((m) => (m.endsWith('2') ? [m[0], m[0]] : [m]));
const SEQS = Object.values(GESTURES)
  .map((g) => ({ g, seq: quarters(g.moves) }))
  .sort((a, b) => b.seq.length - a.seq.length);
const endsWith = (log, seq, n = seq.length) => n <= log.length && seq.slice(0, n).every((m, i) => log[log.length - n + i] === m);

// How many quarter turns into `moves` the hand already is: 2 after "R U" for a Righty.
export function handProgress(log, moves) {
  const seq = quarters(moves), q = quarters(log);
  for (let n = Math.min(seq.length - 1, q.length); n > 0; n--) if (endsWith(q, seq, n)) return n;
  return 0;
}

// The arrow to show when `n` quarter turns of `moves` are done: the next turn,
// whole if it hasn't been started ("U2") and single if it is half made ("U").
export function hintAt(moves, n) {
  for (const m of moves.split(' ')) {
    const size = m.endsWith('2') ? 2 : 1;
    if (n < size) return n ? m[0] : m;
    n -= size;
  }
  return null;
}

// Did the last turn finish a named move? Returns the gesture or null. A lone
// top turn is a Stash, unless it is the middle of something bigger.
export function spotGesture(log) {
  const q = quarters(log);
  for (const { g, seq } of SEQS) if (seq.length > 1 && endsWith(q, seq)) return g;
  if (SEQS.some(({ g, seq }) => seq.length > 1 && handProgress(log, g.moves) >= 2)) return null;
  for (const { g, seq } of SEQS) if (seq.length === 1 && endsWith(q, seq)) return g;
  return null;
}
