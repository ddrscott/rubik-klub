// Synthetic pointer paths through js/dragmap.js: straight drags, swirls, and
// wobbles that should do nothing. A small fake camera stands in for three.js.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../js/cube.js';
import { Drag, TableDrag, TABLE, pickSticker, pickTable, hintFor, TUNING } from '../js/dragmap.js';
import { GESTURES, spotGesture, handProgress, hintAt } from '../js/gestures.js';

const NORMALS = [[0, 1, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0], [-1, 0, 0], [0, 0, -1]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
const unit = (a) => a.map((v) => v / Math.hypot(...a));

// A perspective camera looking at the middle of the cube, like the app's:
// 30 degree lens, 13.5 cubies away, a 400 x 400 canvas.
function camera(eyeDir, { dist = 13.5, size = 400, fov = 30 } = {}) {
  const eye = unit(eyeDir).map((v) => v * dist);
  const fwd = unit(eye.map((v) => -v));
  const right = unit(cross(fwd, Math.abs(fwd[1]) > 0.99 ? [0, 0, -1] : [0, 1, 0]));
  const up = cross(right, fwd);
  const f = size / 2 / Math.tan((fov * Math.PI) / 360);
  const project = (p) => {
    const d = add(p, eye, -1), z = dot(d, fwd);
    return [size / 2 + (f * dot(d, right)) / z, size / 2 - (f * dot(d, up)) / z];
  };
  return { eye, project };
}
// The app's starting view: yaw 0.62, pitch 0.48 (top, front and right showing).
const HOME = [Math.sin(0.62) * Math.cos(0.48), Math.sin(0.48), Math.cos(0.62) * Math.cos(0.48)];
// A camera that looks mostly at one face, a little off to the side so nothing is edge-on.
const lookingAt = (n) => {
  const i = n.findIndex((v) => v !== 0);
  const eye = n.map((v) => v * 1);
  eye[(i + 1) % 3] = 0.45; eye[(i + 2) % 3] = 0.35;
  return camera(eye);
};
const inPlane = (n) => {
  const i = n.findIndex((v) => v !== 0);
  const u = [0, 0, 0], v = [0, 0, 0];
  u[(i + 1) % 3] = 1; v[(i + 2) % 3] = 1;
  return [u, v, u.map((x) => -x + 0), v.map((x) => -x + 0)];
};

// Run screen points through a Drag, `ms` apart, and let go `rest` ms after the last one.
function run(cam, sticker, pts, { ms = 16, rest = 200, tuning } = {}) {
  let t = 0;
  const d = new Drag({ pos: sticker.pos, normal: sticker.normal, project: cam.project, x: pts[0][0], y: pts[0][1], t, tuning });
  const seen = [];
  for (const p of pts.slice(1)) { t += ms; seen.push(d.move(p[0], p[1], t)); }
  return { ...d.end(t + rest), seen };
}
// A straight drag across the face: from the sticker's middle, `units` cubies along `dir`.
function straight(cam, sticker, dir, units, steps = 24, wobble = 0) {
  const a = add(sticker.pos, sticker.normal, 0.5);
  const side = cross(sticker.normal, dir);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const s = i / steps;
    return cam.project(add(add(a, dir, units * s), side, wobble * Math.sin(s * Math.PI * 4)));
  });
}
// A swirl on a face: around its center at radius r, `sweep` radians, right-handed about the normal.
function swirl(cam, n, r, startAngle, sweep, steps = 40) {
  const [u, v] = inPlane(n);
  const [uu, vv] = dot(cross(u, v), n) > 0 ? [u, v] : [v, u];
  const c = n.map((x) => x * 1.5);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = startAngle + (sweep * i) / steps;
    return cam.project(add(add(c, uu, r * Math.cos(a)), vv, r * Math.sin(a)));
  });
}
const stickerAt = (pos, normal) => ({ pos, normal });
// Where the cube model says sticker (pos, normal) goes when `move` is made.
const label = Array.from({ length: 54 }, (_, i) => i);
const indexOf = (pos, normal) => C.STICKERS.findIndex((s) => s.pos.join() === pos.join() && s.normal.join() === normal.join());
const lands = (move, pos, normal) => C.STICKERS[C.apply(label, move).indexOf(indexOf(pos, normal))];

test('a ray picks the sticker it hits', () => {
  const hit = pickSticker([0.9, 0.1, 10], [0, 0, -1]);
  assert.deepEqual([hit.face, hit.pos, hit.normal], [2, [1, 0, 1], [0, 0, 1]]);
  assert.deepEqual(pickSticker([0, 10, -1.2], [0, -1, 0]).pos, [0, 1, -1]);
  assert.equal(pickSticker([3, 0, 10], [0, 0, -1]), null, 'misses the cube');
  assert.equal(pickSticker([0, 0, 10], [0, 0, 1]), null, 'cube is behind the ray');
  // From the home camera, aiming at each visible sticker's middle finds that sticker.
  const cam = camera(HOME);
  for (const s of C.STICKERS) {
    if (dot(s.normal, cam.eye) <= 0) continue;
    const target = add(s.pos, s.normal, 0.5);
    const got = pickSticker(cam.eye, add(target, cam.eye, -1));
    assert.deepEqual([got.pos, got.normal], [s.pos, s.normal]);
  }
});

test('straight drags turn the slice under the finger, on every face, both ways', () => {
  let checked = 0;
  for (const n of NORMALS) {
    const cam = lookingAt(n);
    for (const s of C.STICKERS.filter((x) => x.normal.join() === n.join())) {
      for (const dir of inPlane(n)) {
        const r = run(cam, s, straight(cam, s, dir, 2.1));
        assert.equal(r.mode, 'slice', `${s.pos} on ${n} toward ${dir}`);
        assert.match(r.move, /^[URFDLBMES]'?$/, 'a quarter turn');
        // The model agrees: the grabbed sticker rides a quarter turn toward
        // `dir`, which carries it round the corner onto the face `dir` points at.
        const axis = cross(n, dir);
        assert.equal(dot(C.MOVE_DEFS[r.base].axis, axis) !== 0, true, 'axis is normal x drag');
        const went = lands(r.move, s.pos, n);
        assert.deepEqual(went.normal, dir, `${r.move}: sticker ${s.pos} on ${n} dragged toward ${dir}`);
        // Middle stickers give middle slices, outer stickers give face turns.
        assert.equal('MES'.includes(r.base), dot(axis, s.pos) === 0);
        checked++;
      }
    }
  }
  assert.equal(checked, 54 * 4);
});

test('the moves you would expect from the starting view', () => {
  const cam = camera(HOME);
  const drag = (pos, normal, dir, units = 2.1) => run(cam, stickerAt(pos, normal), straight(cam, stickerAt(pos, normal), dir, units)).move;
  const F = [0, 0, 1], U = [0, 1, 0], R = [1, 0, 0];
  assert.equal(drag([1, 0, 1], F, [0, 1, 0]), 'R', 'right column of the front, pushed up');
  assert.equal(drag([1, 0, 1], F, [0, -1, 0]), "R'");
  assert.equal(drag([0, 1, 1], F, [-1, 0, 0]), 'U', 'top row of the front, pushed left');
  assert.equal(drag([0, 1, 1], F, [1, 0, 0]), "U'");
  assert.equal(drag([-1, 0, 1], F, [0, -1, 0]), 'L', 'left column pulled down');
  assert.equal(drag([0, -1, 1], F, [1, 0, 0]), 'D', 'bottom row pushed right');
  assert.equal(drag([0, 0, 1], F, [0, 1, 0]), "M'", 'middle column pushed up');
  assert.equal(drag([0, 0, 1], F, [1, 0, 0]), 'E', 'middle row pushed right');
  assert.equal(drag([0, 1, 0], U, [1, 0, 0]), 'S', 'middle of the top pushed right');
  assert.equal(drag([1, 1, 0], U, [0, 0, 1]), "R'", 'right column of the top pulled toward you');
  assert.equal(drag([1, 0, -1], R, [0, 1, 0]), 'B', 'back column of the right side pushed up');
  assert.equal(drag([1, 0, 1], R, [0, 1, 0]), "F'", 'front column of the right side pushed up');
  assert.equal(drag([1, 1, 1], F, [0, 1, 0], 4.1), 'R2', 'a long push is a half turn');
});

test('the layer follows the finger, then snaps or springs back', () => {
  const cam = camera(HOME), s = stickerAt([1, 0, 1], [0, 0, 1]), up = [0, 1, 0];
  const r = run(cam, s, straight(cam, s, up, 1.0));
  // Live: the turn grows steadily while dragging.
  const turns = r.seen.filter((x) => x.base).map((x) => x.turn);
  assert.ok(turns.length > 10 && turns.every((v, i) => i === 0 || v > turns[i - 1]), 'grows as the finger moves');
  assert.ok(Math.abs(r.turn - 1.0 / TUNING.unitsPerQuarter) < 0.08, `one cubie of drag is half a quarter turn, got ${r.turn}`);
  // Slow drags: under half a quarter springs back, over half commits.
  assert.equal(run(cam, s, straight(cam, s, up, 0.8)).move, null);
  assert.equal(run(cam, s, straight(cam, s, up, 0.8)).base, 'R', 'it was following R before it sprang back');
  assert.equal(run(cam, s, straight(cam, s, up, 1.3)).move, 'R');
  // A quick short swipe commits a quarter even though it is short.
  assert.equal(run(cam, s, straight(cam, s, up, 0.5, 6), { ms: 12, rest: 8 }).move, 'R', 'flick');
  assert.equal(run(cam, s, straight(cam, s, up, 0.5, 6), { ms: 12, rest: 300 }).move, null, 'same swipe, but the finger stopped first');
  assert.equal(run(cam, s, straight(cam, s, up, 0.5, 40), { ms: 30, rest: 8 }).move, null, 'same distance, slowly');
  // Dragging out and all the way back does nothing.
  const out = straight(cam, s, up, 1.5);
  assert.equal(run(cam, s, [...out, ...out.slice().reverse()]).move, null);
});

test('swirling on a face spins that face, both ways, on every face', () => {
  for (const [f, n] of NORMALS.entries()) {
    const cam = lookingAt(n);
    const face = C.FACES[f];
    for (const r of [0.75, 1.0, 1.35]) {
      for (const start of [0, 1, 2.2, 4]) {
        // Right-handed about the normal is counterclockwise from outside: the prime move.
        const sticker = (pts) => pickSticker(cam.eye, add(unproject(cam, n, pts[0]), cam.eye, -1));
        let pts = swirl(cam, n, r, start, Math.PI / 2 + 0.2);
        let res = run(cam, sticker(pts), pts);
        assert.equal(res.mode, 'spin', `${face} r=${r} from ${start}`);
        assert.equal(res.move, `${face}'`);
        pts = swirl(cam, n, r, start, -(Math.PI / 2 + 0.2));
        res = run(cam, sticker(pts), pts);
        assert.equal(res.move, face, `${face} clockwise r=${r} from ${start}`);
        pts = swirl(cam, n, r, start, -(Math.PI + 0.2));
        assert.equal(run(cam, sticker(pts), pts).move, `${face}2`, 'half a circle is a half turn');
      }
    }
  }
});
// The point on a face's plane that projects to a screen point (search by bisection-free algebra:
// the face plane is flat, so sample two in-plane steps and solve the 2 x 2).
function unproject(cam, n, p) {
  const [u, v] = inPlane(n);
  const c = n.map((x) => x * 1.5);
  let a = 0, b = 0;
  for (let k = 0; k < 8; k++) {
    const at = add(add(c, u, a), v, b), here = cam.project(at);
    const du = cam.project(add(at, u, 0.01)), dv = cam.project(add(at, v, 0.01));
    const m = [(du[0] - here[0]) / 0.01, (dv[0] - here[0]) / 0.01, (du[1] - here[1]) / 0.01, (dv[1] - here[1]) / 0.01];
    const det = m[0] * m[3] - m[1] * m[2], ex = p[0] - here[0], ey = p[1] - here[1];
    a += (ex * m[3] - ey * m[1]) / det; b += (m[0] * ey - m[2] * ex) / det;
  }
  return add(add(c, u, a), v, b);
}

test('swirls from the starting view: clockwise on screen is the plain move', () => {
  const cam = camera(HOME);
  for (const [face, n] of [['F', [0, 0, 1]], ['U', [0, 1, 0]], ['R', [1, 0, 0]]]) {
    const cw = swirl(cam, n, 1, 0.5, -2);
    const s = pickSticker(cam.eye, add(unproject(cam, n, cw[0]), cam.eye, -1));
    // On screen (y down) a path that keeps turning right is clockwise.
    let bend = 0;
    for (let i = 2; i < cw.length; i++) bend += (cw[i - 1][0] - cw[i - 2][0]) * (cw[i][1] - cw[i - 1][1]) - (cw[i - 1][1] - cw[i - 2][1]) * (cw[i][0] - cw[i - 1][0]);
    assert.ok(bend > 0, 'drawn clockwise on screen');
    assert.equal(run(cam, s, cw).move, face);
    assert.equal(run(cam, s, swirl(cam, n, 1, 0.5, 2)).move, `${face}'`);
  }
});

test('a swirl starts as a slice and switches to the face once it curves', () => {
  const cam = camera(HOME), n = [0, 0, 1];
  const pts = swirl(cam, n, 1.2, Math.PI / 2, -2.2, 60); // from the top edge of the front, clockwise
  const r = run(cam, stickerAt([0, 1, 1], n), pts);
  const modes = r.seen.map((x) => x.mode);
  assert.ok(modes.includes('slice'), 'it follows the row first');
  const flip = modes.indexOf('spin');
  assert.ok(flip > 0 && modes.slice(flip).every((m) => m === 'spin'), 'once it is a spin it stays a spin');
  // It switches somewhere between 40 and 70 degrees round.
  const swept = (2.2 * (flip + 1)) / 60;
  assert.ok(swept >= TUNING.spinSweep && swept < 1.25, `switched after ${((swept * 180) / Math.PI).toFixed(0)} degrees`);
  assert.equal(r.move, 'F');
});

test('a sloppy, off-center swirl still spins the face', () => {
  const cam = camera(HOME), n = [0, 0, 1];
  const c = cam.project([0.25, 0.2, 1.5]); // the circle's middle is a quarter cubie off the face's
  const px = Math.hypot(...cam.project([1, 0, 1.5]).map((v, i) => v - cam.project([0, 0, 1.5])[i]));
  for (const dir of [1, -1]) {
    const pts = Array.from({ length: 60 }, (_, i) => {
      const a = 2 + (dir * i * 2.6) / 59, r = px * (1 + 0.1 * Math.sin(i * 0.8));
      return [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)];
    });
    const s = pickSticker(cam.eye, add(unproject(cam, n, pts[0]), cam.eye, -1));
    const r = run(cam, s, pts);
    assert.equal(r.mode, 'spin');
    assert.match(r.move, dir > 0 ? /^F2?$/ : /^F['2]$/, 'screen angles grow clockwise, so +1 is the plain move');
  }
});

test('straight drags never turn into face spins', () => {
  const cam = camera(HOME);
  for (const n of [[0, 0, 1], [0, 1, 0], [1, 0, 0]]) {
    for (const s of C.STICKERS.filter((x) => x.normal.join() === n.join())) {
      for (const dir of inPlane(n)) {
        for (const wobble of [0, 0.06, -0.06, 0.1, -0.1]) {
          // Along an edge row a straight drag sweeps 90 degrees round the
          // center, and through the middle it sweeps 180. Neither is a swirl.
          const r = run(cam, s, straight(cam, s, dir, 2.4, 30, wobble));
          assert.equal(r.mode, 'slice', `${s.pos} on ${n} toward ${dir}, wobble ${wobble}`);
          assert.ok(r.seen.every((x) => x.mode !== 'spin'));
        }
      }
    }
  }
});

test('short wobbly drags do nothing', () => {
  const cam = camera(HOME), s = stickerAt([0, 1, 1], [0, 0, 1]);
  const [x, y] = cam.project(add(s.pos, s.normal, 0.5));
  // A tap.
  assert.equal(run(cam, s, [[x, y], [x + 1, y], [x + 1, y + 1]]).move, null);
  // A jittery press that never gets past the slop.
  const jitter = Array.from({ length: 30 }, (_, i) => [x + 4 * Math.sin(i * 1.7), y + 4 * Math.cos(i * 2.3)]);
  const r = run(cam, s, jitter);
  assert.equal(r.move, null);
  assert.equal(r.base, null, 'no layer ever moved');
  // A little circle scribbled on one sticker: bigger than the slop, but it goes nowhere.
  const scribble = Array.from({ length: 50 }, (_, i) => [x + 14 * Math.sin(i / 4), y + 14 - 14 * Math.cos(i / 4)]);
  assert.equal(run(cam, s, scribble).move, null);
  // A slow nudge of a third of a cubie.
  assert.equal(run(cam, s, straight(cam, s, [1, 0, 0], 0.35, 20), { ms: 30 }).move, null);
  // A wobbly back-and-forth that ends near where it began.
  const wob = Array.from({ length: 40 }, (_, i) => [x + 26 * Math.sin(i / 6), y + 5 * Math.sin(i / 2)]);
  assert.equal(run(cam, s, [...wob, [x + 3, y]]).move, null);
});

test('spinning the turntable turns the whole cube', () => {
  const cam = camera(HOME);
  const ray = (p) => pickTable(cam.eye, add(p, cam.eye, -1));
  const onRing = (a, r = 2.5) => [r * Math.sin(a), TABLE.y, r * Math.cos(a)];
  assert.ok(Math.abs(ray(onRing(0.4)).r - 2.5) < 1e-6 && Math.abs(ray(onRing(0.4)).angle - 0.4) < 1e-6, 'a ray finds its spot on the ring');
  assert.equal(pickTable([0, 5, 0], [0, 1, 0]), null, 'looking away from it');
  const spin = (from, by, { ms = 16, rest = 200, steps = 20 } = {}) => {
    let t = 0;
    const d = new TableDrag({ angle: ray(onRing(from)).angle, t });
    for (let i = 1; i <= steps; i++) { t += ms; d.move(ray(onRing(from + (by * i) / steps)).angle, t); }
    return d.end(t + rest);
  };
  // The front of the ring pulled to the left is "Turn cube <-", the same way the top goes in a U.
  assert.equal(spin(0.3, -1.4).move, 'y');
  assert.equal(spin(0.3, 1.4).move, "y'");
  assert.equal(spin(0.3, -3.0).move, 'y2');
  assert.equal(spin(0.3, -0.5).move, null, 'a nudge springs back');
  assert.equal(spin(0.3, -0.5, { ms: 10, steps: 6, rest: 5 }).move, 'y', 'a flick carries it round');
  assert.equal(new TableDrag({ angle: 0 }).end().move, null, 'a tap does nothing');
});

test('hint arrows point the way the drag would go', () => {
  const cam = camera(HOME);
  // Every single turn: build the hint, then actually drag it and get the move back.
  for (const base of 'URFDLB') {
    for (const suffix of ['', "'", '2']) {
      const move = base + suffix;
      const h = hintFor(move, cam.eye);
      assert.ok(dot(h.normal, cam.eye) > 0, `${move}: the arrow is on a face you can see`);
      assert.equal(h.twice, suffix === '2');
      if (h.kind === 'line') {
        const s = stickerAt(h.from, h.normal);
        const got = run(cam, s, straight(cam, s, h.dir, suffix === '2' ? 4.1 : 2.1)).move;
        assert.equal(got, move, `dragging the ${move} arrow`);
      } else {
        assert.equal(h.kind, 'arc');
        const pts = swirl(cam, h.normal, 1, 1, -h.turn * (suffix === '2' ? Math.PI + 0.2 : Math.PI / 2 + 0.2));
        const s = pickSticker(cam.eye, add(unproject(cam, h.normal, pts[0]), cam.eye, -1));
        assert.equal(run(cam, s, pts).move, move, `swirling the ${move} arrow`);
      }
    }
  }
  assert.equal(hintFor('F', cam.eye).kind, 'arc', 'the face you are looking at gets a swirl');
  assert.equal(hintFor('R', cam.eye).kind, 'line');
  assert.deepEqual(hintFor('R', cam.eye).normal, [0, 0, 1], 'R is shown on the front');
  assert.deepEqual(hintFor('R', cam.eye).dir, [0, 1, 0], 'pointing up');
  assert.deepEqual(hintFor('U', cam.eye).dir, [-1, 0, 0], 'U is the top row of the front, pointing left');
  assert.equal(hintFor('B', cam.eye).kind, 'line', 'the back is hidden, so drag its column on a side you can see');
  assert.equal(hintFor('y', cam.eye).kind, 'ring');
  assert.equal(hintFor("y'", cam.eye).turn, -1);
});

test('drags that spell a gesture get its name', () => {
  const log = (alg) => alg.split(' ');
  assert.equal(spotGesture(log("R U R' U'")).id, 'righty');
  assert.equal(spotGesture(log("F2 D R U R' U'")).id, 'righty', 'whatever came before');
  assert.equal(spotGesture(log("L' U' L U")).id, 'lefty');
  assert.equal(spotGesture(log("R' D' R D")).id, 'downy');
  assert.equal(spotGesture(log("F R U R' U' F'")).id, 'hug', 'the longest match wins');
  assert.equal(spotGesture(log("R U R' U R U2 R'")).id, 'big-righty');
  assert.equal(spotGesture(log("L' U' L U' L' U2 L")).id, 'big-lefty');
  assert.equal(spotGesture(log('U')).id, 'stash-l');
  assert.equal(spotGesture(log("D U'")).id, 'stash-r');
  assert.equal(spotGesture(log('R U')), null, 'half way into a Righty is not a Stash');
  assert.equal(spotGesture(log("L' U'")), null);
  assert.equal(spotGesture(log("R U R'")), null);
  assert.equal(spotGesture(log('R')), null);
  assert.equal(spotGesture(log('y')).id, 'cube-l', 'the turntable has a name too');
  assert.equal(spotGesture(log("R y'")).id, 'cube-r');
  assert.equal(spotGesture([]), null);
  // Every gesture the buttons can do with face turns can be named by hand.
  for (const g of Object.values(GESTURES)) assert.equal(spotGesture(log(g.moves)).id, g.id);
  assert.equal(handProgress(log('R U'), GESTURES.righty.moves), 2);
  assert.equal(handProgress(log("F R U R'"), GESTURES.righty.moves), 3);
  assert.equal(handProgress(log("R U R' U'"), GESTURES.righty.moves), 0, 'finished, so back to the start');
  assert.equal(handProgress(log('F'), GESTURES.righty.moves), 0);
  // Half turns count a quarter at a time, however the hand made them.
  const big = GESTURES['big-righty'].moves;
  assert.equal(spotGesture(log("R U R' U R U U R'")).id, 'big-righty', 'U U is as good as U2');
  assert.equal(handProgress(log("R U R' U R U"), big), 6, 'half way through the U2');
  assert.equal(hintAt(big, 5), 'U2', 'the whole half turn is still to come');
  assert.equal(hintAt(big, 6), 'U', 'one more push finishes it');
  assert.equal(hintAt(big, 7), "R'");
  assert.equal(hintAt(GESTURES.righty.moves, 0), 'R');
  assert.equal(hintAt(GESTURES.righty.moves, 4), null);
});
