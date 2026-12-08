import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../js/cube.js';
import { solve, stepDone, currentStep, toUnits, practiceState, downysLeft } from '../js/solver.js';
import { GESTURES } from '../js/gestures.js';

const S = C.solved();
const KINDS = new Set(['top', 'stash', 'turn', 'turn-cube', 'righty', 'lefty', 'hug', 'big-righty', 'big-lefty', 'downy']);
const UNIT = {
  righty: GESTURES.righty.moves, lefty: GESTURES.lefty.moves, hug: GESTURES.hug.moves,
  'big-righty': GESTURES['big-righty'].moves, 'big-lefty': GESTURES['big-lefty'].moves, downy: GESTURES.downy.moves,
};

function checkSolve(scramble) {
  const start = C.apply(S, scramble);
  const chunks = solve(start);
  let s = start, step = 0;
  for (const c of chunks) {
    assert.ok(KINDS.has(c.kind), c.kind);
    assert.ok(c.say.length > 3);
    assert.ok(c.step >= step, `steps go forward (${scramble})`);
    // Moving on to a new step means every step before it is done.
    if (c.step > step && downysLeft(s) <= 0) for (let n = 1; n < c.step; n++) assert.ok(stepDone(s, n), `step ${n} done before step ${c.step} (${scramble})`);
    step = c.step;
    // Each chunk is only made of the gesture it claims to be.
    assert.ok(C.same(C.apply(s, c.units.join(' ')), C.apply(s, c.moves)));
    if (UNIT[c.kind]) for (const u of c.units) assert.equal(u, UNIT[c.kind]);
    if (c.kind === 'top' || c.kind === 'stash') assert.match(c.moves, /^U['2]?$/);
    if (c.kind === 'turn-cube') assert.match(c.moves, /^y['2]?$/);
    if (c.kind === 'turn') assert.match(c.moves, /^[FRBL]['2]?$/);
    for (const id of c.focus) assert.ok(C.findPiece(s, id), `focus piece ${id}`);
    for (const id of c.home) assert.ok(C.SLOTS[id], `home slot ${id}`);
    s = C.apply(s, c.moves);
    assert.equal(C.center(s, 'D'), 3, 'white stays on the bottom');
  }
  for (let n = 1; n <= 7; n++) assert.ok(stepDone(s, n));
  assert.ok(C.isSolved(s), `solved (${scramble})`);
  return chunks;
}

test('solves 600 random scrambles, one legal step after another', () => {
  const rand = C.rng(2026);
  let total = 0, worst = 0;
  for (let i = 0; i < 600; i++) {
    const chunks = checkSolve(C.randomScramble(25, rand, 'URFDLB'));
    const n = chunks.reduce((a, c) => a + C.parse(c.moves).length, 0);
    total += n; worst = Math.max(worst, n);
  }
  console.log(`  average ${Math.round(total / 600)} turns, worst ${worst}`);
});

test('a solved cube needs nothing, and easy cases work', () => {
  assert.deepEqual(solve(S), []);
  for (const alg of ['U', 'R', "R U R' U'", 'F2 B2', "F R U R' U' F'", "R U R' U R U2 R'", "R' D' R D R' D' R D", 'y', 'y2 U2', 'R2 L2 F2 B2 U2 D2']) checkSolve(alg);
});

test('it can pick up from any point in the middle of a solve', () => {
  const rand = C.rng(99);
  for (let i = 0; i < 40; i++) {
    const start = C.apply(S, C.randomScramble(25, rand));
    let s = start;
    for (const u of toUnits(solve(start))) {
      s = C.apply(s, u.moves);
      let t = s;
      for (const c of solve(s)) t = C.apply(t, c.moves);
      assert.ok(C.isSolved(t));
    }
  }
});

test('halfway through the finale the solver keeps going instead of starting over', () => {
  const rand = C.rng(5);
  let checked = 0;
  for (let i = 0; i < 60; i++) {
    const start = C.apply(S, C.randomScramble(25, rand));
    const units = toUnits(solve(start));
    let s = start;
    units.forEach((u, k) => {
      s = C.apply(s, u.moves);
      if (u.chunk.step !== 7 || downysLeft(s) <= 0) return;
      const rest = solve(s);
      assert.ok(rest.every((c) => c.step === 7), 'stays in step 7');
      const left = rest.reduce((a, c) => a + c.units.length, 0);
      assert.equal(left, units.length - k - 1, 'same plan as before');
      checked++;
    });
  }
  assert.ok(checked > 50);
});

test('practiceState leaves exactly the step you want to practice', () => {
  const rand = C.rng(11);
  for (let i = 0; i < 30; i++) {
    const start = C.apply(S, C.randomScramble(25, rand));
    for (let n = 2; n <= 7; n++) {
      const s = practiceState(start, n);
      for (let k = 1; k < n; k++) assert.ok(stepDone(s, k));
      assert.ok(currentStep(s) >= n);
    }
  }
});

test('every line the solver says exists in all three voices', async () => {
  const { STRINGS, render } = await import('../js/voices.js');
  const rand = C.rng(42);
  const seen = new Set();
  for (let i = 0; i < 200; i++) {
    for (const c of solve(C.apply(S, C.randomScramble(25, rand, 'URFDLB')))) {
      seen.add(c.sayKey);
      assert.ok(STRINGS[c.sayKey], `missing string ${c.sayKey}`);
      for (const v of ['grown', 'alpha', 'z']) assert.doesNotMatch(render(c.sayKey, c.vars, v), /[{}]|undefined/, c.sayKey);
    }
  }
  assert.ok(seen.size > 35);
  for (const [key, row] of Object.entries(STRINGS)) {
    assert.ok(row[0], key);
    if (!key.endsWith('.cheat')) assert.equal(row.length, 3, `${key} needs all three voices`);
  }
});
