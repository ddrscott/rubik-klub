import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../js/cube.js';
import { GESTURES } from '../js/gestures.js';

const S = C.solved();
const RIGHTY = GESTURES.righty.moves, LEFTY = GESTURES.lefty.moves, DOWNY = GESTURES.downy.moves;
const SUNE = GESTURES['big-righty'].moves;

test('a solved cube is solved, a turned one is not', () => {
  assert.ok(C.isSolved(S));
  assert.ok(!C.isSolved(C.apply(S, 'R')));
});

test('every move four times is home again', () => {
  for (const m of Object.keys(C.MOVE_DEFS)) assert.ok(C.same(C.apply(S, C.repeat(m, 4)), S), m);
});

test('R sends the front color up, U sends the front row left', () => {
  assert.equal(C.colorOn(C.apply(S, 'R'), 'UFR', 'U'), 2);
  assert.equal(C.colorOn(C.apply(S, 'U'), 'UL', 'L'), 2);
  assert.equal(C.center(C.apply(S, 'y'), 'F'), 1); // the right side comes to the front
});

test('slice moves and whole-cube turns agree with face turns', () => {
  assert.ok(C.same(C.apply(S, "R L' M'"), C.apply(S, 'x')));
  assert.ok(C.same(C.apply(S, "U D' E'"), C.apply(S, 'y')));
  assert.ok(C.same(C.apply(S, "F B' S"), C.apply(S, 'z')));
});

test("(R U R' U') x6 is the identity", () => {
  for (let n = 1; n < 6; n++) assert.ok(!C.same(C.apply(S, C.repeat(RIGHTY, n)), S));
  assert.ok(C.same(C.apply(S, C.repeat(RIGHTY, 6)), S));
  assert.ok(C.same(C.apply(S, C.repeat(LEFTY, 6)), S));
  assert.ok(C.same(C.apply(S, C.repeat(DOWNY, 6)), S));
});

test('Sune x6 is the identity', () => {
  assert.ok(C.same(C.apply(S, C.repeat(SUNE, 6)), S));
});

test('any alg followed by its inverse is the identity', () => {
  const rand = C.rng(7);
  for (let i = 0; i < 200; i++) {
    const alg = C.randomScramble(25, rand, 'URFDLBMESxyz');
    const start = C.apply(S, C.randomScramble(20, rand));
    assert.ok(C.same(C.apply(C.apply(start, alg), C.inverse(alg)), start), alg);
  }
});

test('a corner in its slot twists one notch every two righties', () => {
  // The front-right corners swap on odd counts and sit in place, twisted, on even ones.
  const ufr = C.pieceAt(S, 'UFR'), dfr = C.pieceAt(S, 'DFR');
  const where = (n) => C.apply(S, C.repeat(RIGHTY, n));
  assert.equal(C.pieceAt(where(1), 'UFR'), dfr);
  assert.equal(C.pieceAt(where(1), 'DFR'), ufr);
  const seen = [];
  for (const n of [0, 2, 4, 6]) {
    const s = where(n);
    assert.equal(C.pieceAt(s, 'DFR'), dfr);
    const slot = C.SLOTS.DFR;
    seen.push(slot.stickers.findIndex((i) => s[i] === 3)); // where the white sticker points
  }
  assert.equal(seen[0], 0);
  assert.equal(seen[3], 0);
  assert.equal(new Set(seen.slice(0, 3)).size, 3); // three different twists, then home
});

test('two Downys twist the top-front-right corner and leave the rest of the top alone', () => {
  const s = C.apply(S, C.repeat(DOWNY, 2));
  assert.equal(C.pieceAt(s, 'UFR'), C.pieceAt(S, 'UFR'));
  assert.notEqual(C.colorOn(s, 'UFR', 'U'), 0);
  for (const slot of ['UFL', 'UBL', 'UBR', 'UF', 'UL', 'UB', 'UR']) assert.ok(C.slotSolved(s, slot), slot);
});

test('parse, format, inverse, simplify', () => {
  assert.deepEqual(C.parse("R U2 (R' U') F2'"), ['R', 'U2', "R'", "U'", 'F2']);
  assert.equal(C.inverse("R U R' U2"), "U2 R U' R'");
  assert.equal(C.simplify("U U R R' U F"), "U' F");
  assert.throws(() => C.parse('R Q'));
});

test('pieces can be found and know their home', () => {
  const s = C.apply(S, 'y R');
  for (const slot of C.ALL_SLOTS) {
    const id = C.pieceAt(S, slot.id);
    assert.ok(C.findPiece(s, id));
    assert.equal(C.pieceSolved(S, id), true);
  }
  assert.equal(C.homeSlot(C.apply(S, 'y'), 'DFR'), C.SLOTS.DFL.id);
});

test('validate accepts real cubes and rejects impossible ones', () => {
  const rand = C.rng(3);
  for (let i = 0; i < 100; i++) assert.ok(C.validate(C.apply(S, C.randomScramble(25, rand, 'URFDLB'))).ok);
  const swap = (s, a, b) => { const t = s.slice(); [t[a], t[b]] = [t[b], t[a]]; return t; };
  const [c0, c1, c2] = C.SLOTS.UFR.stickers;
  const [e0, e1] = C.SLOTS.UF.stickers;
  assert.ok(!C.validate(swap(S, e0, e1)).ok, 'flipped edge');
  let t = S.slice(); [t[c0], t[c1], t[c2]] = [t[c1], t[c2], t[c0]];
  assert.ok(!C.validate(t).ok, 'twisted corner');
  assert.ok(!C.validate(swap(S, c1, c2)).ok, 'mirror corner');
  // two edges swapped
  t = S.slice();
  const [f0, f1] = C.SLOTS.UR.stickers;
  [t[e0], t[f0]] = [t[f0], t[e0]]; [t[e1], t[f1]] = [t[f1], t[e1]];
  assert.ok(!C.validate(t).ok, 'swapped edges');
  t = S.slice(); t[0] = 3;
  assert.ok(!C.validate(t).ok, 'wrong sticker count');
});
