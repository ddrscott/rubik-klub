// Beginner solver. It only uses the recipes the lessons teach, and it explains
// each chunk in gesture language so the UI can narrate and spotlight.
//
// Hold: yellow on top, white on the bottom, the whole way. The cube is only
// ever turned around the up-down axis (y).
//
// solve(state) -> [{ step, kind, moves, units, say, focus, home }]
//   step   1..7
//   kind   'top' | 'stash' | 'turn' | 'turn-cube' | 'righty' | 'lefty' | 'hug'
//          | 'big-righty' | 'big-lefty' | 'downy'
//   moves  notation for the whole chunk
//   units  the chunk split into single button presses
//   sayKey, vars  what to say, as a key into js/voices.js (say = the plain wording)
//   focus  piece ids to light up;  home: slot ids to outline (frame at chunk start)

import {
  apply, parse, repeat, center, colorOn, pieceAt, findPiece, homeSlot, pieceSolved, slotSolved,
  faceOfColor, isSolved, COLOR_NAMES, FACES, SLOTS, EDGE_SLOTS, CORNER_SLOTS,
} from './cube.js';
import { GESTURES, FACE_NAMES } from './gestures.js';
import { render } from './voices.js';

export const STEPS = [
  null,
  { n: 1, id: 'daisy', name: 'Daisy' },
  { n: 2, id: 'cross', name: 'White cross' },
  { n: 3, id: 'corners', name: 'White corners' },
  { n: 4, id: 'middle', name: 'Middle edges' },
  { n: 5, id: 'yellow-cross', name: 'Yellow cross' },
  { n: 6, id: 'places', name: 'Everybody to their spot' },
  { n: 7, id: 'twist', name: 'Twist the corners' },
];

const U = 0, D = 3;
const SIDES = ['F', 'R', 'B', 'L'];
const RIGHT_OF = { F: 'R', R: 'B', B: 'L', L: 'F' };
const RIGHTY = GESTURES.righty.moves, LEFTY = GESTURES.lefty.moves, HUG = GESTURES.hug.moves;
const BIG_R = GESTURES['big-righty'].moves, BIG_L = GESTURES['big-lefty'].moves, DOWNY = GESTURES.downy.moves;
const U_EDGES = ['UF', 'UL', 'UB', 'UR'];
const U_CORNERS = ['UFR', 'UFL', 'UBL', 'UBR'];
const D_EDGES = ['DF', 'DR', 'DB', 'DL'];
const D_CORNERS = ['DFR', 'DFL', 'DBL', 'DBR'];
const MID_EDGES = ['FR', 'FL', 'BL', 'BR'];

const colorName = (c) => COLOR_NAMES[c];
const turns = (base, j) => ['', base, base + '2', base + "'"][j % 4];
const names = (id, state) => [...id].map((ch) => colorName(FACES.indexOf(ch))).join('-');

// ---- What "done" means for each step -------------------------------------
const whiteEdges = (s) => EDGE_SLOTS.filter((e) => e.stickers.some((i) => s[i] === D));
const isPetal = (s, slot) => colorOn(s, slot, 'U') === D;
const petals = (s) => U_EDGES.filter((e) => isPetal(s, e));
const crossDone = (s) => center(s, 'D') === D && D_EDGES.every((e) => slotSolved(s, e));
const daisyDone = (s) => center(s, 'D') === D && whiteEdges(s).every((e) => (e.id.includes('U') && isPetal(s, e.id)) || slotSolved(s, e.id));
const cornersDone = (s) => crossDone(s) && D_CORNERS.every((c) => slotSolved(s, c));
const f2lDone = (s) => cornersDone(s) && MID_EDGES.every((e) => slotSolved(s, e));
const yellowUp = (s, slot) => colorOn(s, slot, 'U') === U;
const yellowCrossDone = (s) => f2lDone(s) && U_EDGES.every((e) => yellowUp(s, e));
// A corner is "in its spot" when its colors match the three centers around it, twisted or not.
const inSpot = (s, slot) => homeSlot(s, pieceAt(s, slot)) === SLOTS[slot].id;
const placedNow = (s) => U_EDGES.every((e) => slotSolved(s, e)) && U_CORNERS.every((c) => inSpot(s, c));
const placesDone = (s) => yellowCrossDone(s) && [0, 1, 2, 3].some((j) => placedNow(apply(s, turns('U', j))));

export const DONE = [null, (s) => daisyDone(s) || crossDone(s), crossDone, cornersDone, f2lDone, yellowCrossDone, placesDone, isSolved];
export const stepDone = (state, n) => DONE[n](state);

// Halfway through the corner-twisting finale the bottom looks wrecked. This
// spots that: how many more Downys until the bottom two layers are whole again?
export function downysLeft(state) {
  if (f2lDone(state)) return 0;
  let s = state;
  for (let m = 1; m < 6; m++) {
    s = apply(s, DOWNY);
    if (f2lDone(s)) return m;
  }
  return -1;
}

// First step that still needs work (8 = solved).
export function currentStep(state) {
  if (isSolved(state)) return 8;
  if (downysLeft(state) > 0 && inFinale(state)) return 7;
  for (let n = 1; n <= 7; n++) if (!DONE[n](state)) return n;
  return 8;
}
function inFinale(state) {
  const s = apply(state, repeat(DOWNY, downysLeft(state)));
  return placesDone(s);
}

// ---- Recorder ---------------------------------------------------------------
class Work {
  constructor(state) { this.s = state; this.chunks = []; this.step = 0; }
  add(kind, moves, say, focus = [], home = [], unit = null) {
    const list = parse(moves);
    if (!list.length) return;
    let units;
    if (unit) units = Array(list.length / parse(unit).length).fill(unit);
    else units = list.flatMap((m) => (m.endsWith('2') ? [m[0], m[0]] : [m]));
    // `say` is a key into the strings table (or [key, vars]). The plain
    // grown-up wording is filled in here; the UI re-renders it in other voices.
    const [sayKey, vars = {}] = Array.isArray(say) ? say : [say];
    this.chunks.push({ step: this.step, kind, moves: list.join(' '), units, sayKey, vars, say: render(sayKey, vars), focus, home });
    this.s = apply(this.s, list);
  }
}


// ---- 1. Daisy -----------------------------------------------------------
function daisy(w) {
  for (let guard = 0; guard < 20 && petals(w.s).length < 4; guard++) {
    const s = w.s;
    // Spin the top until `slot` has no petal in it, so we don't knock one out.
    const free = (slot, piece) => {
      for (const j of [0, 1, 3, 2]) {
        if (!isPetal(apply(w.s, turns('U', j)), slot)) {
          w.add('top', turns('U', j), 'say.daisy.free', [piece], [slot]);
          return;
        }
      }
    };
    let done = false;
    // A. White edge in the middle layer: one turn swings it up.
    for (const f of SIDES) {
      const slot = f + RIGHT_OF[f];
      const piece = pieceAt(s, slot);
      if (!piece.includes('D')) continue;
      for (const m of [f, f + "'", RIGHT_OF[f], RIGHT_OF[f] + "'"]) {
        const t = apply(s, m);
        const land = findPiece(t, piece).id;
        if (land.includes('U') && isPetal(t, land)) {
          free(land, piece);
          w.add('turn', m, ['say.daisy.swing', { face: FACE_NAMES[m[0]] }], [piece], [land]);
          done = true;
          break;
        }
      }
      if (done) break;
    }
    if (done) continue;
    // B. White edge on the bottom, white facing down: flip it straight up.
    for (const f of SIDES) {
      const slot = 'D' + f, piece = pieceAt(s, slot);
      if (colorOn(s, slot, 'D') !== D) continue;
      free('U' + f, piece);
      w.add('turn', f + '2', ['say.daisy.flip', { face: FACE_NAMES[f] }], [piece], ['U' + f]);
      done = true;
      break;
    }
    if (done) continue;
    // C. On top but white faces sideways: one turn drops it to the middle layer.
    for (const f of SIDES) {
      const slot = 'U' + f, piece = pieceAt(s, slot);
      if (colorOn(s, slot, f) !== D) continue;
      w.add('turn', f, ['say.daisy.side', { face: FACE_NAMES[f] }], [piece], []);
      done = true;
      break;
    }
    if (done) continue;
    // D. On the bottom with white facing sideways: same idea.
    for (const f of SIDES) {
      const slot = 'D' + f, piece = pieceAt(s, slot);
      if (colorOn(s, slot, f) !== D) continue;
      free('U' + f, piece);
      w.add('turn', f, ['say.daisy.side', { face: FACE_NAMES[f] }], [piece], []);
      break;
    }
  }
}

// ---- 2. White cross -----------------------------------------------------
function cross(w) {
  for (let guard = 0; guard < 6 && !crossDone(w.s); guard++) {
    let best = null;
    for (const e of petals(w.s)) {
      const piece = pieceAt(w.s, e);
      const side = FACES.indexOf([...piece].find((ch) => ch !== 'D'));
      const target = FACES[faceOfColor(w.s, side)];
      for (const j of [0, 1, 3, 2]) {
        if (findPiece(apply(w.s, turns('U', j)), piece).id === SLOTS['U' + target].id) {
          const cost = j === 2 ? 2 : j ? 1 : 0;
          if (!best || cost < best.cost) best = { piece, side, target, j, cost };
          break;
        }
      }
    }
    if (!best) break;
    const c = colorName(best.side);
    w.add('top', turns('U', best.j), [best.j === 2 ? 'say.cross.spin2' : 'say.cross.spin', { c }], [best.piece], ['U' + best.target]);
    w.add('turn', best.target + '2', ['say.cross.drop', { c }], [best.piece], ['D' + best.target]);
  }
}

// ---- 3. White corners ---------------------------------------------------
function turnCubeTo(w, test, say, focus, home) {
  for (const k of [0, 1, 3, 2]) {
    if (test(apply(w.s, turns('y', k)))) {
      w.add('turn-cube', turns('y', k), say, focus, home);
      return true;
    }
  }
  return false;
}

function corners(w) {
  for (let guard = 0; guard < 12 && !cornersDone(w.s); guard++) {
    const top = U_CORNERS.find((c) => pieceAt(w.s, c).includes('D'));
    if (top) {
      const piece = pieceAt(w.s, top);
      const [a, b] = [...piece].filter((ch) => ch !== 'D').map((ch) => colorName(FACES.indexOf(ch)));
      turnCubeTo(w, (t) => homeSlot(t, piece) === SLOTS.DFR.id,
        ['say.corner.hold', { a, b }], [piece], [homeSlot(w.s, piece)]);
      for (const j of [0, 1, 3, 2]) {
        if (findPiece(apply(w.s, turns('U', j)), piece).id === SLOTS.UFR.id) {
          w.add('stash', turns('U', j), 'say.corner.stash', [piece], ['DFR']);
          break;
        }
      }
      let n = 0, t = w.s;
      while (!slotSolved(t, 'DFR') && n < 6) { t = apply(t, RIGHTY); n++; }
      w.add('righty', repeat(RIGHTY, n), ['say.corner.righty', { n }], [piece], ['DFR'], RIGHTY);
      continue;
    }
    // No white corner on top: one is stuck in the bottom, wrong spot or twisted.
    const bad = D_CORNERS.find((c) => !slotSolved(w.s, c));
    const piece = pieceAt(w.s, bad);
    turnCubeTo(w, (t) => findPiece(t, piece).id === SLOTS.DFR.id, 'say.corner.stuck', [piece], [bad]);
    if (homeSlot(w.s, piece) === SLOTS.DFR.id) {
      let n = 0, t = w.s;
      while (!slotSolved(t, 'DFR') && n < 6) { t = apply(t, RIGHTY); n++; }
      w.add('righty', repeat(RIGHTY, n), ['say.corner.twisted', { n }], [piece], ['DFR'], RIGHTY);
    } else {
      w.add('righty', RIGHTY, 'say.corner.pop', [piece], [], RIGHTY);
    }
  }
}

// ---- 4. Middle edges ----------------------------------------------------
function middle(w) {
  const insert = (piece) => {
    const goRight = colorOn(w.s, 'UF', 'U') === center(w.s, 'R');
    const home = goRight ? 'FR' : 'FL';
    if (goRight) {
      w.add('stash', 'U', 'say.mid.stashL', [piece], [home]);
      w.add('righty', RIGHTY, 'say.mid.righty1', [piece], [home], RIGHTY);
      w.add('turn-cube', 'y', 'say.mid.turnL', [piece], ['FL']);
      w.add('lefty', LEFTY, 'say.mid.lefty2', [piece], ['FL'], LEFTY);
    } else {
      w.add('stash', "U'", 'say.mid.stashR', [piece], [home]);
      w.add('lefty', LEFTY, 'say.mid.lefty1', [piece], [home], LEFTY);
      w.add('turn-cube', "y'", 'say.mid.turnR', [piece], ['FR']);
      w.add('righty', RIGHTY, 'say.mid.righty2', [piece], ['FR'], RIGHTY);
    }
  };
  for (let guard = 0; guard < 12 && !f2lDone(w.s); guard++) {
    const top = U_EDGES.find((e) => !pieceAt(w.s, e).includes('U'));
    if (top) {
      const piece = pieceAt(w.s, top);
      const sideFace = [...SLOTS[top].id].find((ch) => ch !== 'U');
      const sideColor = colorOn(w.s, top, sideFace);
      const target = FACES[faceOfColor(w.s, sideColor)];
      for (const j of [0, 1, 3, 2]) {
        if (findPiece(apply(w.s, turns('U', j)), piece).id === SLOTS['U' + target].id) {
          w.add('top', turns('U', j), [j === 2 ? 'say.mid.t2' : 'say.mid.t', { c: colorName(sideColor) }], [piece], ['U' + target]);
          break;
        }
      }
      turnCubeTo(w, (t) => findPiece(t, piece).id === SLOTS.UF.id, 'say.mid.face', [piece], [homeSlot(w.s, piece)]);
      insert(piece);
      continue;
    }
    // Every edge on top has yellow, so a middle edge is stuck in the wrong place.
    const bad = MID_EDGES.find((e) => !slotSolved(w.s, e));
    const piece = pieceAt(w.s, bad);
    turnCubeTo(w, (t) => findPiece(t, piece).id === SLOTS.FR.id, 'say.mid.stuck', [piece], [bad]);
    w.add('stash', 'U', 'say.mid.pop1', [piece], []);
    w.add('righty', RIGHTY, 'say.mid.pop2', [piece], [], RIGHTY);
    w.add('turn-cube', 'y', 'say.mid.pop3', [piece], []);
    w.add('lefty', LEFTY, 'say.mid.pop4', [piece], [], LEFTY);
  }
}

// ---- 5. Yellow cross ----------------------------------------------------
const crossShape = (s) => {
  const up = U_EDGES.map((e) => yellowUp(s, e)); // F L B R
  const n = up.filter(Boolean).length;
  if (n === 4) return 'cross';
  if (n === 0) return 'dot';
  return (up[0] && up[2]) || (up[1] && up[3]) ? 'line' : 'L';
};
function yellowCross(w) {
  const rank = { dot: 0, L: 1, line: 2, cross: 3 };
  const all = pieces(U_EDGES, w.s);
  for (let guard = 0; guard < 4 && !yellowCrossDone(w.s); guard++) {
    const shape = crossShape(w.s);
    let best = null;
    for (const j of [0, 1, 3, 2]) {
      const r = rank[crossShape(apply(w.s, turns('U', j) + ' ' + HUG))];
      if (!best || r > best.r) best = { j, r };
    }
    const lit = U_EDGES.filter((e) => yellowUp(w.s, e)).map((e) => pieceAt(w.s, e));
    if (shape === 'L') w.add('top', turns('U', best.j), 'say.yc.L', lit, []);
    if (shape === 'line') w.add('top', turns('U', best.j), 'say.yc.line', lit, []);
    const say = `say.yc.hug.${shape}`;
    w.add('hug', HUG, say, all, [], HUG);
  }
}
const pieces = (slots, s) => slots.map((x) => pieceAt(s, x));

// ---- 6. Everybody to their spot (edges, then corners) -------------------
const CORNER_SHUFFLE = [repeat(RIGHTY, 3), 'y', repeat(LEFTY, 3)];
const edgesHome = (s) => U_EDGES.every((e) => slotSolved(s, e));
const cornersHome = (s) => U_CORNERS.every((c) => inSpot(s, c));

function places(w) {
  // Edges: three of them trade places, the one at the back stays put.
  for (let guard = 0; guard < 5; guard++) {
    const all = pieces(U_EDGES, w.s);
    const j0 = [0, 1, 3, 2].find((j) => edgesHome(apply(w.s, turns('U', j))));
    if (j0 !== undefined) {
      w.add('top', turns('U', j0), 'say.pl.e.all', all, []);
      break;
    }
    const matched = (s) => U_EDGES.filter((e) => slotSolved(s, e));
    const j1 = [0, 1, 3, 2].find((j) => matched(apply(w.s, turns('U', j))).length === 1);
    if (j1 === undefined) {
      w.add('big-righty', BIG_R, 'say.pl.e.none1', all, [], BIG_R);
      w.add('turn-cube', 'y', 'say.pl.turn', all, []);
      w.add('big-lefty', BIG_L, 'say.pl.e.none3', all, [], BIG_L);
      continue;
    }
    w.add('top', turns('U', j1), j1 === 2 ? 'say.pl.e.one2' : 'say.pl.e.one', all, []);
    const good = matched(w.s).map((e) => pieceAt(w.s, e));
    turnCubeTo(w, (t) => slotSolved(t, 'UB'), 'say.pl.e.back', good, ['UB']);
    const others = pieces(['UF', 'UL', 'UR'], w.s);
    w.add('big-righty', BIG_R, 'say.pl.e.go1', others, [], BIG_R);
    w.add('turn-cube', 'y', 'say.pl.turn', others, []);
    w.add('big-lefty', BIG_L, 'say.pl.e.go3', others, [], BIG_L);
  }
  // Corners: three of them trade places, the one at front-right stays put.
  for (let guard = 0; guard < 5 && !cornersHome(w.s); guard++) {
    const all = pieces(U_CORNERS, w.s);
    const good = U_CORNERS.filter((c) => inSpot(w.s, c));
    if (!good.length) {
      w.add('righty', CORNER_SHUFFLE[0], 'say.pl.c.none1', all, [], RIGHTY);
      w.add('turn-cube', 'y', 'say.pl.turn', all, []);
      w.add('lefty', CORNER_SHUFFLE[2], 'say.pl.c.none3', all, [], LEFTY);
      continue;
    }
    const piece = pieceAt(w.s, good[0]);
    turnCubeTo(w, (t) => findPiece(t, piece).id === SLOTS.UFR.id, 'say.pl.c.hold', [piece], [good[0]]);
    const others = pieces(['UFL', 'UBL', 'UBR'], w.s);
    w.add('righty', CORNER_SHUFFLE[0], 'say.pl.c.go1', others, [], RIGHTY);
    w.add('turn-cube', 'y', 'say.pl.turn', others, []);
    w.add('lefty', CORNER_SHUFFLE[2], 'say.pl.c.go3', others, [], LEFTY);
  }
}

// ---- 7. Twist the corners -----------------------------------------------
function twist(w) {
  // Picking up in the middle of a pair of Downys? Finish it.
  const left = downysLeft(w.s);
  if (left % 2 === 1) w.add('downy', DOWNY, 'say.tw.finish', [pieceAt(w.s, 'DFR')], ['UFR'], DOWNY);
  for (let guard = 0; guard < 6; guard++) {
    const bad = U_CORNERS.filter((c) => !yellowUp(w.s, c));
    if (!bad.length) break;
    if (yellowUp(w.s, 'UFR')) {
      for (const j of [1, 3, 2]) {
        const t = apply(w.s, turns('U', j));
        if (!yellowUp(t, 'UFR')) {
          const piece = pieceAt(t, 'UFR');
          const first = downysLeft(w.s) === 0;
          w.add('top', turns('U', j), first ? 'say.tw.first' : 'say.tw.next', [piece], ['UFR']);
          break;
        }
      }
    }
    const piece = pieceAt(w.s, 'UFR');
    let n = 0, t = w.s;
    while (!yellowUp(t, 'UFR') && n < 6) { t = apply(t, repeat(DOWNY, 2)); n += 2; }
    w.add('downy', repeat(DOWNY, n), ['say.tw.downy', { n }], [piece], ['UFR'], DOWNY);
  }
  const j = [0, 1, 3, 2].find((k) => isSolved(apply(w.s, turns('U', k))));
  if (j) w.add('top', turns('U', j), 'say.tw.last', pieces([...U_EDGES, ...U_CORNERS], w.s), []);
}

const RUN = [null, daisy, cross, corners, middle, yellowCross, places, twist];

// Solve from wherever the cube is. `upTo` stops after that step.
export function solve(state, upTo = 7) {
  if (center(state, 'D') !== D || center(state, 'U') !== U) throw new Error('Hold the cube with yellow on top and white on the bottom.');
  const w = new Work(state);
  for (let guard = 0; guard < 10; guard++) {
    const n = currentStep(w.s);
    if (n > upTo) break;
    w.step = n;
    const before = w.chunks.length;
    RUN[n](w);
    if (w.chunks.length === before) throw new Error(`Solver got stuck on step ${n}.`);
  }
  return w.chunks;
}

// Chunks flattened to single button presses: [{ moves, chunk, i, of }]
export function toUnits(chunks) {
  return chunks.flatMap((chunk) => chunk.units.map((moves, i) => ({ moves, chunk, i, of: chunk.units.length })));
}

// A random cube that already has steps 1..n-1 done. Handy for practice.
export function practiceState(state, n) {
  let s = state;
  for (const c of solve(state, n - 1)) s = apply(s, c.moves);
  return s;
}
