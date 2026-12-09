// Turning the cube with your hands. Pure math, no DOM and no three.js.
//
// A drag starts on a sticker. From the path the pointer takes we work out
// which move the hand means:
//
//   a straight drag    turns the slice under the finger (face normal x drag
//                      direction is the axis; the touched cubie picks the layer,
//                      so a middle sticker gives M, E or S)
//   a swirl            spins the face the finger is on
//
// The cube also sits on a turntable, a ring under it. Dragging the ring turns
// the whole cube (y), which is the one move a sticker drag can't make.
//
// Everything on screen comes in through one function, project([x,y,z]) ->
// [px,py], so this file never sees a camera and the tests can fake one.
//
// "turn" below is always in quarter turns of the named move: +1 is the move
// itself (clockwise seen from outside), -1 is its prime. The renderer shows
// that as a pivot angle of -turn * 90 degrees around the move's axis.

import { MOVE_DEFS, FACES } from './cube.js';

const QUARTER = Math.PI / 2;
const NORMALS = [[0, 1, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0], [-1, 0, 0], [0, 0, -1]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
// Round half away from zero, so +0.5 and -0.5 behave the same.
const roundAway = (x) => Math.sign(x) * Math.round(Math.abs(x));

export const TUNING = {
  slop: 10, // px the pointer must travel before a drag means anything
  unitsPerQuarter: 2, // cubie-widths of straight drag that make a quarter turn
  // A drag becomes a face spin when it has swept spinSweep around the face
  // center, is at least spinMinPath long, bulges away from the center, and is
  // clearly not a line. "Clearly" is one of two things, both in cubie-widths:
  //   - it strays spinBulge from its own chord, however sloppy the circle, or
  //   - it strays spinBulgeTidy, and holds its distance from the center better
  //     than it holds a straight line (by spinEdge). A tidy swirl is caught early.
  // Either way the bulge must also be spinBow of the chord's length.
  spinSweep: (40 * Math.PI) / 180,
  spinMinPath: 0.6,
  spinBow: 0.1,
  spinBulge: 0.2,
  spinBulgeTidy: 0.08,
  spinEdge: 0.05,
  centerDead: 0.3, // angles this close to the face center are noise; passing through restarts the sweep
  // Letting go:
  // (it snaps to the nearest quarter turn, so half a quarter is the tipping point)
  flickSpeed: 2.5, // quarter turns per second that count as a flick
  flickMin: 0.12, // a flick from rest needs at least this much turn already
  flickBonus: 0.4, // a flick is worth this much extra turn
  flickWindow: 100, // ms of history used to measure speed
};

// Which sticker does a ray hit? origin/dir in cubie units; the cube is the box
// from -1.5 to 1.5. Returns { face, pos, normal, point } or null.
export function pickSticker(origin, dir) {
  let tNear = -Infinity, tFar = Infinity, axis = -1;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(dir[i]) < 1e-9) {
      if (Math.abs(origin[i]) > 1.5) return null;
      continue;
    }
    let t1 = (-1.5 - origin[i]) / dir[i], t2 = (1.5 - origin[i]) / dir[i];
    if (t1 > t2) [t1, t2] = [t2, t1];
    if (t1 > tNear) { tNear = t1; axis = i; }
    tFar = Math.min(tFar, t2);
  }
  if (axis < 0 || tNear > tFar || tNear < 0) return null;
  const point = add(origin, dir, tNear);
  const normal = [0, 0, 0];
  normal[axis] = point[axis] > 0 ? 1 : -1;
  const pos = point.map((v) => Math.max(-1, Math.min(1, Math.round(v))));
  pos[axis] = normal[axis];
  const face = NORMALS.findIndex((n) => n[axis] === normal[axis]);
  return { face, pos, normal, point };
}

// The turntable: a flat ring under the cube, in cubie units.
export const TABLE = { y: -1.58, inner: 2.2, outer: 2.85 };

// Where a ray meets the turntable's plane: { r, angle } or null. `angle` grows
// with a right-handed turn about the up axis, so a y move makes it shrink.
export function pickTable(origin, dir) {
  if (Math.abs(dir[1]) < 1e-9) return null;
  const t = (TABLE.y - origin[1]) / dir[1];
  if (t <= 0) return null;
  const x = origin[0] + dir[0] * t, z = origin[2] + dir[2] * t;
  return { r: Math.hypot(x, z), angle: Math.atan2(x, z) };
}

// Keep the last flickWindow ms of [time, turn] so letting go can measure speed.
function remember(k, samples, t, turn) {
  samples.push([t, turn]);
  while (samples.length > 2 && t - samples[1][0] >= k.flickWindow) samples.shift();
}

// The finger lifted: which whole number of quarter turns does this snap to?
function letGo(k, samples, mode, base, turn, t) {
  if (!base) return { mode, base: null, turn: 0, to: 0, move: null };
  let speed = 0;
  const first = samples[0], last = samples[samples.length - 1];
  // A finger that stopped before lifting is not a flick.
  if (first && last[0] > first[0] && t - last[0] < k.flickWindow) speed = ((last[1] - first[1]) / (last[0] - first[0])) * 1000;
  let aim = turn;
  if (Math.abs(speed) >= k.flickSpeed) {
    const withIt = Math.sign(speed) === Math.sign(turn);
    if (!withIt || Math.abs(turn) >= k.flickMin) aim += Math.sign(speed) * k.flickBonus;
  }
  const to = roundAway(aim);
  const q = ((to % 4) + 4) % 4;
  return { mode, base, turn, to, move: q ? base + ['', '', '2', "'"][q] : null };
}

// A drag on the turntable. Feed it the angle under the pointer (pickTable).
export class TableDrag {
  constructor({ angle, t = 0, tuning = {} }) {
    this.k = { ...TUNING, ...tuning };
    this.phi = angle; this.sweep = 0; this.samples = []; this.lastT = t;
    this.base = null; this.turn = 0;
  }

  move(angle, t = 0) {
    this.lastT = t;
    this.sweep += wrap(angle - this.phi);
    this.phi = angle;
    this.base = 'y';
    this.turn = -this.sweep / QUARTER;
    remember(this.k, this.samples, t, this.turn);
    return { mode: 'table', base: 'y', turn: this.turn };
  }

  end(t = this.lastT) { return letGo(this.k, this.samples, 'table', this.base, this.turn, t); }
}

// The slice a sticker belongs to around `axis`, and which way that slice's
// named move runs. sign is +1 when the move's own axis points along `axis`.
function sliceFor(axis, pos) {
  const layer = dot(axis, pos);
  for (const base of 'URFDLBMES') {
    const def = MOVE_DEFS[base];
    const sign = dot(def.axis, axis);
    if (sign && def.layers.includes(layer * sign)) return { base, sign };
  }
  return null;
}

export class Drag {
  // sticker: { pos, normal }. project: cubie-space point -> screen [x, y].
  constructor({ pos, normal, project, x, y, t = 0, tuning = {} }) {
    this.k = { ...TUNING, ...tuning };
    this.start = [x, y];
    this.mode = 'none'; // 'none' | 'slice' | 'spin'
    this.base = null;
    this.turn = 0;
    this.samples = []; // [t, turn] while one move is being followed

    const i = normal.findIndex((v) => v !== 0);
    let u = [0, 0, 0], v = [0, 0, 0];
    u[(i + 1) % 3] = 1; v[(i + 2) % 3] = 1;
    if (normal[i] < 0) [u, v] = [v, u]; // keep u x v = normal
    const span = (p, d) => {
      const a = project(add(p, d, 0.5)), b = project(add(p, d, -0.5));
      return [a[0] - b[0], a[1] - b[1]];
    };

    // Straight drags: the two ways this sticker can slide, as seen on screen.
    const at = add(pos, normal, 0.5);
    this.slices = [u, v].map((d) => {
      const s = span(at, d), len = Math.hypot(s[0], s[1]);
      const hit = sliceFor(cross(normal, d), pos);
      return len > 1 && hit ? { ...hit, hat: [s[0] / len, s[1] / len], len } : null;
    });

    // Swirls: a flat map from the screen back onto the face, centered on it.
    const center = add([0, 0, 0], normal, 1.5);
    const c = project(center), fu = span(center, u), fv = span(center, v);
    const det = fu[0] * fv[1] - fu[1] * fv[0];
    // A face seen almost edge-on can't be swirled; the map blows up.
    this.canSpin = Math.abs(det) > 0.15 * Math.hypot(...fu) * Math.hypot(...fv);
    this.toFace = (px, py) => {
      const dx = px - c[0], dy = py - c[1];
      return [(dx * fv[1] - dy * fv[0]) / det, (fu[0] * dy - fu[1] * dx) / det];
    };
    this.face = FACES[NORMALS.findIndex((n) => n[i] === normal[i])];
    this.path = []; // the drag in face coordinates, thinned out
    this.pathLen = 0;
    this.sweep = 0; // signed angle swept around the face center, right-handed about the normal
    this.phi = null;
    this.near = Infinity; this.far = 0; // closest and farthest the path has been from the face center
    this.move(x, y, t);
  }

  // How far the path bulges off the straight line from its start to `p`, as a
  // fraction of that line, and whether it bulges away from the face center.
  #bow(p) {
    const a = this.path[0];
    const cx = p[0] - a[0], cy = p[1] - a[1], chord = Math.hypot(cx, cy);
    if (chord < 1e-6) return { bow: this.pathLen > 0.5 ? 9 : 0, bulge: this.pathLen / 4, away: true };
    const side = (q) => ((q[0] - a[0]) * cy - (q[1] - a[1]) * cx) / chord;
    let worst = 0;
    for (const q of this.path) { const d = side(q); if (Math.abs(d) > Math.abs(worst)) worst = d; }
    const centerSide = side([0, 0]);
    return { bow: Math.abs(worst) / Math.max(chord, 0.3), bulge: Math.abs(worst), away: worst * centerSide <= 0 };
  }

  #track(x, y) {
    if (!this.canSpin) return null;
    const f = this.toFace(x, y), r = Math.hypot(f[0], f[1]);
    if (r < this.k.centerDead) {
      this.phi = null;
      // A line through the middle sweeps 180 degrees without being a circle. Start over.
      if (this.mode !== 'spin') { this.sweep = 0; this.path = [f]; this.pathLen = 0; this.near = Infinity; this.far = 0; }
      return f;
    }
    const phi = Math.atan2(f[1], f[0]);
    if (this.phi !== null) this.sweep += wrap(phi - this.phi);
    this.phi = phi;
    const last = this.path[this.path.length - 1];
    const step = last ? Math.hypot(f[0] - last[0], f[1] - last[1]) : Infinity;
    if (step >= 0.06) { this.path.push(f); if (last) this.pathLen += step; }
    this.near = Math.min(this.near, r); this.far = Math.max(this.far, r);
    return f;
  }

  #looksLikeSwirl(f) {
    const k = this.k;
    if (!f || Math.abs(this.sweep) < k.spinSweep || this.pathLen < k.spinMinPath) return false;
    const { bow, bulge, away } = this.#bow(f);
    if (bow < k.spinBow || !(away || Math.abs(this.sweep) > 2.6)) return false;
    const wander = this.far - this.near; // how badly it fails to be a circle round the center
    return bulge >= k.spinBulge || (bulge >= k.spinBulgeTidy && bulge > wander + k.spinEdge);
  }

  #set(mode, base, turn, t) {
    if (base !== this.base) this.samples = [];
    this.mode = mode; this.base = base; this.turn = turn;
    if (base) remember(this.k, this.samples, t, turn);
    return { mode, base, turn };
  }

  // Feed it every pointer position. Returns { mode, base, turn }.
  move(x, y, t = 0) {
    this.lastT = t;
    const f = this.#track(x, y);
    if (this.mode !== 'spin' && this.#looksLikeSwirl(f)) this.mode = 'spin';
    if (this.mode === 'spin') return this.#set('spin', this.face, -this.sweep / QUARTER, t);

    const dx = x - this.start[0], dy = y - this.start[1], dist = Math.hypot(dx, dy);
    if (this.mode === 'none') {
      if (dist < this.k.slop) return this.#set('none', null, 0, t);
      let best = null, score = 0;
      for (const s of this.slices) {
        if (!s) continue;
        const along = Math.abs(dx * s.hat[0] + dy * s.hat[1]);
        if (along > score) { score = along; best = s; }
      }
      if (!best) return this.#set('none', null, 0, t);
      this.slice = best;
    } else if (dist < this.k.slop * 0.5) {
      // Back where it started: let go of the slice so the next push can pick again.
      return this.#set('none', null, 0, t);
    }
    const s = this.slice;
    const units = (dx * s.hat[0] + dy * s.hat[1]) / s.len;
    return this.#set('slice', s.base, (-units * s.sign) / this.k.unitsPerQuarter, t);
  }

  // The finger lifted. Returns { mode, base, turn, to, move }: `to` is the whole
  // number of quarter turns to snap to, `move` is the notation ("R'") or null.
  end(t = this.lastT) { return letGo(this.k, this.samples, this.mode, this.base, this.turn, t); }
}

// Where to draw the "drag here" arrow for a move, given where the camera is
// (`eye` points from the cube to the camera). Returns one of:
//   { kind: 'line', face, normal, from, to, dir, twice }   drag a row or column
//   { kind: 'arc',  face, normal, turn, twice }            swirl a face
//   { kind: 'ring', normal, turn, twice }                  whole-cube turn: spin the turntable
// from/to are cubie positions of the first and last sticker in the row.
export function hintFor(move, eye) {
  const base = move[0], def = MOVE_DEFS[base];
  if (!def) return null;
  const twice = move.endsWith('2');
  const turn = move.endsWith("'") ? -1 : 1;
  if (def.layers.length > 1) return { kind: 'ring', normal: def.axis, turn, twice };
  const len = Math.hypot(...eye) || 1;
  const facing = NORMALS.map((n) => dot(n, eye) / len);
  const own = def.layers[0] === 1 ? NORMALS.findIndex((n) => dot(n, def.axis) === 1) : -1;
  // Swirl the face when it is the one you are mostly looking at.
  if (own >= 0 && facing[own] >= Math.max(...facing) - 1e-9) return { kind: 'arc', face: own, normal: NORMALS[own], turn, twice };
  let face = -1;
  NORMALS.forEach((n, f) => {
    if (dot(n, def.axis) === 0 && (face < 0 || facing[f] > facing[face])) face = f;
  });
  if (facing[face] < 0.15 && own >= 0 && facing[own] > 0.15) return { kind: 'arc', face: own, normal: NORMALS[own], turn, twice };
  const normal = NORMALS[face];
  // A clockwise turn carries the sticker on `normal` toward -(axis x normal).
  const dir = cross(def.axis, normal).map((v) => -v * turn + 0);
  const mid = add(add([0, 0, 0], def.axis, def.layers[0]), normal, 1);
  return { kind: 'line', face, normal, from: add(mid, dir, -1), to: add(mid, dir, 1), dir, twice };
}
