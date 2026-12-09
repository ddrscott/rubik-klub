// Synthetic pointer paths through js/dragmap.js: rows and columns (however the
// thumb arcs), center twists, two fingers, the turntable, and the dead zone. A small fake camera stands in for three.js.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../js/cube.js';
import { Drag, TwoFinger, TableDrag, TABLE, pickSticker, pickTable, hintFor, TUNING } from '../js/dragmap.js';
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
function run(cam, sticker, pts, { ms = 16, rest = 200, tuning, slices } = {}) {
  let t = 0;
  const d = new Drag({ pos: sticker.pos, normal: sticker.normal, project: cam.project, x: pts[0][0], y: pts[0][1], t, tuning, slices });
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
// A circle on a face around its center: radius r, `sweep` radians, right-handed about the normal.
// The path starts on the center sticker and runs out to the circle first, the way a finger would.
function twist(cam, n, r, startAngle, sweep, steps = 40) {
  const [u, v] = inPlane(n);
  const [uu, vv] = dot(cross(u, v), n) > 0 ? [u, v] : [v, u];
  const c = n.map((x) => x * 1.5);
  const at = (rad, a) => cam.project(add(add(c, uu, rad * Math.cos(a)), vv, rad * Math.sin(a)));
  const out = Array.from({ length: 8 }, (_, i) => at((r * i) / 7, startAngle));
  return [...out, ...Array.from({ length: steps }, (_, i) => at(r, startAngle + (sweep * (i + 1)) / steps))];
}
const centerOf = (n) => ({ pos: n, normal: n });
const isCenter = (s) => s.pos.filter((c) => c === 0).length === 2;
const stickerAt = (pos, normal) => ({ pos, normal });
// Where the cube model says sticker (pos, normal) goes when `move` is made.
const label = Array.from({ length: 54 }, (_, i) => i);
const indexOf = (pos, normal) => C.STICKERS.findIndex((s) => s.pos.join() === pos.join() && s.normal.join() === normal.join());
const lands = (move, pos, normal) => C.STICKERS[C.apply(label, move).indexOf(indexOf(pos, normal))];

test('a ray picks the sticker it hits, and the center has a fat target for thumbs', () => {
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
    for (const knob of [TUNING.knobMouse, TUNING.knobTouch]) {
      const got = pickSticker(cam.eye, add(target, cam.eye, -1), knob);
      assert.deepEqual([got.pos, got.normal], [s.pos, s.normal]);
    }
  }
  // Just past the center sticker's edge: the neighbor for a mouse, still the knob for a thumb.
  assert.deepEqual(pickSticker([0.55, 0.2, 10], [0, 0, -1], TUNING.knobMouse).pos, [1, 0, 1]);
  assert.deepEqual(pickSticker([0.55, 0.2, 10], [0, 0, -1], TUNING.knobTouch).pos, [0, 0, 1]);
  assert.deepEqual(pickSticker([0.55, 0.7, 10], [0, 0, -1], TUNING.knobTouch).pos, [1, 1, 1], 'only near the middle');
  assert.equal(TUNING.knobTouch * 2, 1.2, 'the thumb target is 40% of the face (1.2 of 3 cubies)');
});

test('straight drags turn the row or column under the finger, on every face, both ways', () => {
  let checked = 0;
  for (const n of NORMALS) {
    const cam = lookingAt(n);
    for (const s of C.STICKERS.filter((x) => x.normal.join() === n.join() && !isCenter(x))) {
      for (const dir of inPlane(n)) {
        const r = run(cam, s, straight(cam, s, dir, 2.3));
        assert.equal(r.mode, 'slice', `${s.pos} on ${n} toward ${dir}`);
        assert.match(r.move, /^[URFDLBMES]'?$/, 'a quarter turn');
        // The model agrees: the grabbed sticker rides a quarter turn toward
        // `dir`, which carries it round the corner onto the face `dir` points at.
        const axis = cross(n, dir);
        assert.equal(dot(C.MOVE_DEFS[r.base].axis, axis) !== 0, true, 'axis is normal x drag');
        assert.deepEqual(lands(r.move, s.pos, n).normal, dir, `${r.move}: sticker ${s.pos} on ${n} dragged toward ${dir}`);
        // Middle edge stickers give middle slices, outer stickers give face turns.
        assert.equal('MES'.includes(r.base), dot(axis, s.pos) === 0);
        checked++;
      }
    }
  }
  assert.equal(checked, 48 * 4);
});

test('the moves you would expect from the starting view', () => {
  const cam = camera(HOME);
  const drag = (pos, normal, dir, units = 2.3) => run(cam, stickerAt(pos, normal), straight(cam, stickerAt(pos, normal), dir, units)).move;
  const F = [0, 0, 1], U = [0, 1, 0], R = [1, 0, 0];
  assert.equal(drag([1, 0, 1], F, [0, 1, 0]), 'R', 'right column of the front, pushed up');
  assert.equal(drag([1, 0, 1], F, [0, -1, 0]), "R'");
  assert.equal(drag([0, 1, 1], F, [-1, 0, 0]), 'U', 'top row of the front, pushed left');
  assert.equal(drag([0, 1, 1], F, [1, 0, 0]), "U'");
  assert.equal(drag([-1, 0, 1], F, [0, -1, 0]), 'L', 'left column pulled down');
  assert.equal(drag([0, -1, 1], F, [1, 0, 0]), 'D', 'bottom row pushed right');
  assert.equal(drag([0, 1, 1], F, [0, -1, 0]), 'M', 'middle column, grabbed by its top sticker, pulled down');
  assert.equal(drag([-1, 0, 1], F, [1, 0, 0]), 'E', 'middle row, grabbed by its left sticker, pushed right');
  assert.equal(drag([-1, 1, 0], U, [1, 0, 0]), 'S', 'middle row of the top pushed right');
  assert.equal(drag([1, 1, 0], U, [0, 0, 1]), "R'", 'right column of the top pulled toward you');
  // The front face turns without touching the front: push the row or column next to it.
  assert.equal(drag([1, 1, 1], R, [0, -1, 0]), 'F', 'front column of the right side pulled down');
  assert.equal(drag([1, 0, 1], R, [0, 1, 0]), "F'");
  assert.equal(drag([-1, 1, 1], U, [1, 0, 0]), 'F', 'front row of the top pushed right');
  assert.equal(drag([1, 0, -1], R, [0, 1, 0]), 'B', 'back column of the right side pushed up');
  assert.equal(drag([1, 1, 1], F, [0, 1, 0], 4.1), 'R2', 'a long push is a half turn');
});

test('nothing moves inside the dead zone, and the layer starts from rest at its edge', () => {
  const cam = camera(HOME), s = stickerAt([1, 0, 1], [0, 0, 1]);
  const [x, y] = cam.project(add(s.pos, s.normal, 0.5));
  for (const slop of [TUNING.slopMouse, TUNING.slopTouch]) {
    const d = new Drag({ pos: s.pos, normal: s.normal, project: cam.project, x, y, tuning: { slop } });
    for (let px = 1; px < slop; px++) assert.deepEqual(d.move(x, y - px, px), { mode: 'none', base: null, turn: 0 }, `${px}px of ${slop}`);
    const first = d.move(x, y - slop - 0.5, 99);
    assert.equal(first.base, 'R');
    assert.ok(Math.abs(first.turn) < 0.02, 'no jump as it wakes up');
    assert.ok(d.move(x, y - slop - 40, 120).turn > 0.2);
  }
  assert.equal(TUNING.slopTouch, 16);
  assert.equal(TUNING.slopMouse, 8);
  // The same goes for a center twist.
  const c = new Drag({ pos: [0, 0, 1], normal: [0, 0, 1], project: cam.project, x: 200, y: 200, tuning: { slop: 16 } });
  assert.equal(c.kind, 'spin', 'it knows what it is from the start');
  assert.equal(c.move(210, 205, 5).base, null);
  // A tap or a jittery press does nothing at all.
  const jitter = Array.from({ length: 30 }, (_, i) => [x + 4 * Math.sin(i * 1.7), y + 4 * Math.cos(i * 2.3)]);
  const r = run(cam, s, jitter, { tuning: { slop: 16 } });
  assert.deepEqual([r.move, r.base], [null, null]);
});

test('the layer follows the finger, then snaps or springs back', () => {
  const cam = camera(HOME), s = stickerAt([1, 0, 1], [0, 0, 1]), up = [0, 1, 0];
  const r = run(cam, s, straight(cam, s, up, 1.0));
  const turns = r.seen.filter((x) => x.base).map((x) => x.turn);
  assert.ok(turns.length > 10 && turns.every((v, i) => i === 0 || v > turns[i - 1]), 'grows as the finger moves');
  // Slow drags: under half a quarter springs back, over half commits.
  assert.equal(run(cam, s, straight(cam, s, up, 0.8)).move, null);
  assert.equal(run(cam, s, straight(cam, s, up, 0.8)).base, 'R', 'it was following R before it sprang back');
  assert.equal(run(cam, s, straight(cam, s, up, 1.4)).move, 'R');
  // A quick short swipe commits a quarter even though it is short.
  assert.equal(run(cam, s, straight(cam, s, up, 0.6, 6), { ms: 12, rest: 8 }).move, 'R', 'flick');
  assert.equal(run(cam, s, straight(cam, s, up, 0.6, 6), { ms: 12, rest: 300 }).move, null, 'same swipe, but the finger stopped first');
  assert.equal(run(cam, s, straight(cam, s, up, 0.6, 40), { ms: 30, rest: 8 }).move, null, 'same distance, slowly');
  // Dragging out and all the way back does nothing.
  const out = straight(cam, s, up, 1.5);
  assert.equal(run(cam, s, [...out, ...out.slice().reverse()]).move, null);
});

test('an arcing thumb on an edge or corner sticker is still a row turn, never a face spin', () => {
  // The paths that used to be read as swirls: circles round the face center,
  // started on every non-center sticker, both ways, a quarter to three quarters round.
  for (const n of [[0, 0, 1], [0, 1, 0], [1, 0, 0]]) {
    const cam = camera(HOME);
    const [u, v] = inPlane(n);
    const [uu, vv] = dot(cross(u, v), n) > 0 ? [u, v] : [v, u];
    for (const s of C.STICKERS.filter((x) => x.normal.join() === n.join() && !isCenter(x))) {
      const a0 = Math.atan2(dot(s.pos, vv), dot(s.pos, uu)), r = Math.hypot(dot(s.pos, uu), dot(s.pos, vv));
      for (const sweep of [1.6, -1.6, 3, -3, 4.7, -4.7]) {
        const c = n.map((x) => x * 1.5);
        const pts = Array.from({ length: 50 }, (_, i) => {
          const a = a0 + (sweep * i) / 49;
          return cam.project(add(add(c, uu, r * Math.cos(a)), vv, r * Math.sin(a)));
        });
        const res = run(cam, s, pts, { tuning: { slop: TUNING.slopTouch } });
        const modes = new Set(res.seen.map((x) => x.mode));
        assert.ok(!modes.has('spin'), `${s.pos} on ${n}, ${sweep} rad: never a spin`);
        const bases = new Set(res.seen.map((x) => x.base).filter(Boolean));
        assert.equal(bases.size, 1, 'one layer, locked for the whole drag');
        assert.notEqual([...bases][0], C.FACES[NORMALS.findIndex((m) => m.join() === n.join())], 'and it is not the face under the thumb');
      }
    }
  }
  // A thumb sweeping up the right column in a real arc (pivoting at the base of the thumb) is R.
  const cam = camera(HOME), s = stickerAt([1, -1, 1], [0, 0, 1]);
  const [x0, y0] = cam.project(add(s.pos, s.normal, 0.5));
  const pivot = [x0 + 150, y0 + 40], rad = Math.hypot(150, 40), a0 = Math.atan2(-40, -150);
  const arc = Array.from({ length: 30 }, (_, i) => [pivot[0] + rad * Math.cos(a0 + i * 0.03), pivot[1] + rad * Math.sin(a0 + i * 0.03)]);
  const res = run(cam, s, arc, { tuning: { slop: TUNING.slopTouch } });
  assert.equal(res.move, 'R');
  assert.ok(res.seen.every((x) => x.base === null || x.base === 'R'));
});

test('grab a center and circle: the face spins, both ways, on every face', () => {
  for (const [f, n] of NORMALS.entries()) {
    const cam = lookingAt(n), face = C.FACES[f];
    for (const r of [0.5, 0.9, 1.4]) {
      for (const start of [0, 1, 2.2, 4]) {
        // Right-handed about the normal is counterclockwise from outside: the prime move.
        let res = run(cam, centerOf(n), twist(cam, n, r, start, Math.PI / 2 + 0.2), { tuning: { slop: 16 } });
        assert.equal(res.mode, 'spin', `${face} r=${r} from ${start}`);
        assert.equal(res.move, `${face}'`);
        assert.ok(res.seen.every((x) => x.base === null || x.base === face), 'only ever that face');
        res = run(cam, centerOf(n), twist(cam, n, r, start, -(Math.PI / 2 + 0.2)), { tuning: { slop: 16 } });
        assert.equal(res.move, face, `${face} clockwise r=${r} from ${start}`);
        assert.equal(run(cam, centerOf(n), twist(cam, n, r, start, -(Math.PI + 0.2))).move, `${face}2`, 'half a circle is a half turn');
      }
    }
  }
  // From the starting view, clockwise on screen is the plain move.
  const cam = camera(HOME);
  for (const [face, n] of [['F', [0, 0, 1]], ['U', [0, 1, 0]], ['R', [1, 0, 0]]]) {
    const cw = twist(cam, n, 1, 0.5, -2).slice(8);
    let bend = 0;
    for (let i = 2; i < cw.length; i++) bend += (cw[i - 1][0] - cw[i - 2][0]) * (cw[i][1] - cw[i - 1][1]) - (cw[i - 1][1] - cw[i - 2][1]) * (cw[i][0] - cw[i - 1][0]);
    assert.ok(bend > 0, 'drawn clockwise on screen');
    assert.equal(run(cam, centerOf(n), twist(cam, n, 1, 0.5, -2)).move, face);
    assert.equal(run(cam, centerOf(n), twist(cam, n, 1, 0.5, 2)).move, `${face}'`);
  }
  // A straight pull out from the center spins nothing: there is no angle in it.
  const s = centerOf([0, 0, 1]);
  const res = run(cam, s, straight(cam, s, [1, 0, 0], 1.4));
  assert.equal(res.move, null);
  assert.ok(res.seen.every((x) => x.mode !== 'slice' && !'MES'.includes(x.base ?? 'x')), 'and a center never moves a middle slice');
});

test('two fingers: a twist spins the face, a slide moves the camera', () => {
  const cam = camera(HOME), n = [0, 0, 1];
  const face = { normal: n, project: cam.project };
  const c = cam.project([0, 0, 1.5]);
  const pair = (angle, shift = 0, r = 45) => [[c[0] + shift - r * Math.cos(angle), c[1] - r * Math.sin(angle)], [c[0] + shift + r * Math.cos(angle), c[1] + r * Math.sin(angle)]];
  const go = (frames, opts = {}) => {
    let t = 0;
    const two = new TwoFinger({ a: frames[0][0], b: frames[0][1], t, face, ...opts });
    const seen = frames.slice(1).map(([a, b]) => two.move(a, b, (t += 16)));
    return { ...two.end(t + 200), seen, two };
  };
  // Twisting clockwise on screen (angles grow, y is down) with the midpoint still: F.
  let r = go(Array.from({ length: 30 }, (_, i) => pair(i * 0.03)));
  assert.equal(r.mode, 'twist');
  assert.equal(r.move, 'F');
  const lock = r.seen.findIndex((x) => x.mode === 'twist');
  assert.ok(r.seen.slice(0, lock).every((x) => x.base === null), 'nothing moves until it is sure');
  assert.ok((lock + 1) * 0.03 > TUNING.twistAngle && lock * 0.03 <= TUNING.twistAngle + 0.03, 'sure after 15 degrees');
  assert.equal(go(Array.from({ length: 30 }, (_, i) => pair(-i * 0.03))).move, "F'");
  // 40 degrees of wrist is enough, because the face turns faster than the fingers.
  assert.equal(go(Array.from({ length: 24 }, (_, i) => pair((i * 0.7) / 23))).move, 'F');
  assert.equal(go(Array.from({ length: 24 }, (_, i) => pair((i * 0.35) / 23))).move, null, '20 degrees springs back');
  // Sliding together: the camera. It stays the camera even if the fingers twist later.
  r = go([...Array.from({ length: 20 }, (_, i) => pair(0, i * 3)), ...Array.from({ length: 20 }, (_, i) => pair(i * 0.05, 57))]);
  assert.equal(r.mode, 'orbit');
  assert.equal(r.move, null);
  assert.ok(r.seen.every((x) => x.base === null));
  const locked = r.seen.findIndex((x) => x.mode === 'orbit');
  assert.ok((locked + 1) * 3 > TUNING.twistPan && locked * 3 <= TUNING.twistPan + 3, 'after 24px');
  // Twist first, then drift: still a twist.
  r = go([...Array.from({ length: 12 }, (_, i) => pair(i * 0.03)), ...Array.from({ length: 30 }, (_, i) => pair(0.33 + i * 0.03, i * 3))]);
  assert.equal(r.mode, 'twist');
  // A little of both at once: whichever crosses its line first.
  assert.equal(go(Array.from({ length: 30 }, (_, i) => pair(i * 0.03, i * 1))).mode, 'twist');
  assert.equal(go(Array.from({ length: 30 }, (_, i) => pair(i * 0.005, i * 3))).mode, 'orbit');
  // Not on the cube: the camera, straight away.
  assert.equal(new TwoFinger({ a: [0, 0], b: [50, 0], face: null }).mode, 'orbit');
  // On the top face, seen at a slant, a clockwise twist is still U.
  const top = { normal: [0, 1, 0], project: cam.project }, tc = cam.project([0, 1.5, 0]);
  let t = 0;
  const two = new TwoFinger({ a: [tc[0] - 40, tc[1]], b: [tc[0] + 40, tc[1]], face: top });
  for (let i = 1; i < 30; i++) two.move([tc[0] - 40 * Math.cos(i * 0.04), tc[1] - 40 * Math.sin(i * 0.04)], [tc[0] + 40 * Math.cos(i * 0.04), tc[1] + 40 * Math.sin(i * 0.04)], (t += 16));
  assert.equal(two.end(t + 200).move, 'U');
});

test('lessons can switch the middle slices off', () => {
  const cam = camera(HOME);
  let off = 0, on = 0;
  for (const n of [[0, 0, 1], [0, 1, 0], [1, 0, 0]]) {
    for (const s of C.STICKERS.filter((x) => x.normal.join() === n.join() && !isCenter(x))) {
      for (const dir of inPlane(n)) {
        const pts = straight(cam, s, dir, 2.3);
        const free = run(cam, s, pts), lesson = run(cam, s, pts, { slices: false });
        if ('MES'.includes(free.base)) {
          // The drag that would have moved a middle slice does nothing at all.
          assert.equal(lesson.move, null, `${s.pos} on ${n} toward ${dir}`);
          assert.ok(lesson.seen.every((x) => x.base === null), 'no layer even starts to move');
          off++;
        } else { assert.equal(lesson.move, free.move); on++; }
      }
    }
  }
  assert.equal(off, 3 * 4 * 2, 'each middle edge sticker, both ways along its slice');
  assert.equal(on, 3 * 8 * 4 - off);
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

test('hint arrows show a row or column to push, and pushing it makes the move', () => {
  const cam = camera(HOME);
  for (const base of 'URFDLBMES') {
    for (const suffix of ['', "'", '2']) {
      const move = base + suffix;
      const h = hintFor(move, cam.eye);
      assert.equal(h.kind, 'line', `${move}: a row or column, not a twist`);
      assert.ok(dot(h.normal, cam.eye) > 0, `${move}: the arrow is on a face you can see`);
      assert.equal(h.twice, suffix === '2');
      const s = stickerAt(h.from, h.normal);
      assert.ok(!isCenter(s), 'it never starts on a center, which would be a twist');
      assert.equal(run(cam, s, straight(cam, s, h.dir, suffix === '2' ? 4.1 : 2.3)).move, move, `dragging the ${move} arrow`);
    }
  }
  assert.deepEqual(hintFor('R', cam.eye).normal, [0, 0, 1], 'R is shown on the front');
  assert.deepEqual(hintFor('R', cam.eye).dir, [0, 1, 0], 'pointing up');
  assert.deepEqual(hintFor('U', cam.eye).dir, [-1, 0, 0], 'U is the top row of the front, pointing left');
  // The front is turned from the side next to it, like gripping a real cube.
  assert.deepEqual(hintFor('F', cam.eye).normal, [1, 0, 0], 'F is shown on the right side');
  assert.deepEqual(hintFor('F', cam.eye).dir, [0, -1, 0], 'its front column, pulled down');
  assert.deepEqual(hintFor('B', cam.eye).normal, [1, 0, 0], 'the back is hidden, so its column on the right side');
  // Looking straight at a face, no neighbor is in view, so the arrow is a twist on its center.
  const flat = hintFor("F'", [0, 0, 1]);
  assert.deepEqual([flat.kind, flat.turn], ['arc', -1]);
  assert.equal(run(camera([0.01, 0.01, 1]), centerOf([0, 0, 1]), twist(camera([0.01, 0.01, 1]), [0, 0, 1], 1, 1, 1.8)).move, "F'");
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
