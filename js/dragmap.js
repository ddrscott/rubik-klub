// Turning the cube with your hands. Pure math, no DOM and no three.js.
//
// What a touch means is settled by where it starts, never by the shape of the
// path, because a thumb draws arcs when it means lines:
//
//   one finger on any sticker but a center   turns that sticker's row or column.
//       The direction is read once, when the finger leaves the dead zone, and
//       then it is locked: however the thumb curves, only the motion along
//       that direction counts. (A middle edge sticker gives M, E or S.)
//   one finger on a center sticker           spins that face. The center is a
//       twist knob: the face follows the finger's angle around it.
//   two fingers twisting on a face           spin that face too. Two fingers
//       sliding together move the camera instead. Whichever happens first wins.
//   the ring under the cube                  turns the whole cube (y).
//
// Nothing moves inside the dead zone. Everything on screen comes in through one
// function, project([x,y,z]) -> [px,py], so this file never sees a camera and
// the tests can fake one.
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
  // The dead zone: px the pointer must travel before anything moves or locks.
  slopMouse: 8,
  slopTouch: 16,
  slop: 8, // the one in force for a drag; the renderer passes slopMouse or slopTouch
  unitsPerQuarter: 2, // cubie-widths of straight drag that make a quarter turn
  // The twist knob. A touch this close to the middle of a face (in cubie-widths,
  // each way) grabs the center: 0.5 is the sticker itself, 0.6 is 40% of the face.
  knobMouse: 0.5,
  knobTouch: 0.6,
  knobDead: 0.25, // angles this close to the face center are noise, so they are skipped
  // Two fingers: a twist if the line between them turns twistAngle before
  // their midpoint has gone twistPan px. Otherwise they are moving the camera.
  twistAngle: (15 * Math.PI) / 180,
  twistPan: 24,
  twistGain: 1.5, // a face turns this much for each degree two fingers twist; wrists don't do 90
  // Letting go snaps to the nearest quarter turn, so half a quarter is the tipping point.
  flickSpeed: 2.5, // quarter turns per second that count as a flick
  flickMin: 0.12, // a flick from rest needs at least this much turn already
  flickBonus: 0.4, // a flick is worth this much extra turn
  flickWindow: 100, // ms of history used to measure speed
};

// Which sticker does a ray hit? origin/dir in cubie units; the cube is the box
// from -1.5 to 1.5. `knob` is how far from the middle of a face still counts
// as its center sticker. Returns { face, pos, normal, point } or null.
export function pickSticker(origin, dir, knob = 0.5) {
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
  const onKnob = point.every((v, i) => i === axis || Math.abs(v) < knob);
  const pos = point.map((v) => (onKnob ? 0 : Math.max(-1, Math.min(1, Math.round(v)))));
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

// A face's own two directions (u x v = normal), and how far one cubie of each looks on screen.
function frame(normal, project) {
  const i = normal.findIndex((v) => v !== 0);
  let u = [0, 0, 0], v = [0, 0, 0];
  u[(i + 1) % 3] = 1; v[(i + 2) % 3] = 1;
  if (normal[i] < 0) [u, v] = [v, u];
  const span = (p, d) => {
    const a = project(add(p, d, 0.5)), b = project(add(p, d, -0.5));
    return [a[0] - b[0], a[1] - b[1]];
  };
  return { i, u, v, span, letter: FACES[NORMALS.findIndex((n) => n[i] === normal[i])] };
}

// A flat map from the screen back onto a face, centered on the face's middle.
// Angles measured in it are right-handed about the normal, whatever the camera.
function faceMap(normal, project) {
  const { u, v, span, letter } = frame(normal, project);
  const center = add([0, 0, 0], normal, 1.5);
  const c = project(center), fu = span(center, u), fv = span(center, v);
  const det = fu[0] * fv[1] - fu[1] * fv[0];
  return {
    letter,
    // A face seen almost edge-on can't be twisted; the map blows up.
    ok: Math.abs(det) > 0.15 * Math.hypot(...fu) * Math.hypot(...fv),
    toFace: (px, py) => {
      const dx = px - c[0], dy = py - c[1];
      return [(dx * fv[1] - dy * fv[0]) / det, (fu[0] * dy - fu[1] * dx) / det];
    },
  };
}

// One finger (or the mouse) that went down on a sticker.
export class Drag {
  // sticker: { pos, normal }. project: cubie-space point -> screen [x, y].
  // slices: false turns off the middle slices (M, E, S); those drags do nothing.
  constructor({ pos, normal, project, x, y, t = 0, tuning = {}, slices = true }) {
    this.k = { ...TUNING, ...tuning };
    this.start = [x, y];
    this.mode = 'none'; // 'none' | 'slice' | 'spin'
    this.base = null;
    this.turn = 0;
    this.live = false; // out of the dead zone yet?
    this.samples = []; // [t, turn] while a move is being followed
    this.lastT = t;
    const { i, u, v, span } = frame(normal, project);
    // A center sticker is a twist knob. Anything else slides in a line.
    this.kind = pos.every((c, j) => j === i || c === 0) ? 'spin' : 'slice';
    if (this.kind === 'spin') {
      this.map = faceMap(normal, project);
      this.sweep = 0; // signed angle swept around the face center, right-handed about the normal
      this.phi = null;
    } else {
      // The two ways this sticker can slide, as seen on screen.
      const at = add(pos, normal, 0.5);
      this.ways = [u, v].map((d) => {
        const s = span(at, d), len = Math.hypot(s[0], s[1]);
        const hit = sliceFor(cross(normal, d), pos);
        return len > 1 && hit ? { ...hit, hat: [s[0] / len, s[1] / len], len, off: !slices && 'MES'.includes(hit.base) } : null;
      });
    }
  }

  #set(mode, base, turn, t) {
    this.mode = mode; this.base = base; this.turn = turn;
    if (base) remember(this.k, this.samples, t, turn);
    return { mode, base, turn };
  }

  // Feed it every pointer position. Returns { mode, base, turn }.
  move(x, y, t = 0) {
    this.lastT = t;
    const dx = x - this.start[0], dy = y - this.start[1];
    if (!this.live) {
      if (Math.hypot(dx, dy) < this.k.slop) return this.#set('none', null, 0, t);
      this.live = true;
      if (this.kind === 'slice') {
        // Read the direction once, here, and never again.
        let best = null, score = 0;
        for (const w of this.ways) {
          if (!w) continue;
          const along = Math.abs(dx * w.hat[0] + dy * w.hat[1]);
          if (along > score) { score = along; best = w; }
        }
        this.way = best && !best.off ? best : null;
        // Count from the edge of the dead zone, so the layer starts from rest.
        if (this.way) this.from = dx * best.hat[0] + dy * best.hat[1];
      }
    }
    if (this.kind === 'slice') {
      const w = this.way;
      if (!w) return this.#set('none', null, 0, t);
      const units = (dx * w.hat[0] + dy * w.hat[1] - this.from) / w.len;
      return this.#set('slice', w.base, (-units * w.sign) / this.k.unitsPerQuarter, t);
    }
    if (!this.map.ok) return this.#set('none', null, 0, t);
    const f = this.map.toFace(x, y);
    if (Math.hypot(f[0], f[1]) < this.k.knobDead) this.phi = null;
    else {
      const phi = Math.atan2(f[1], f[0]);
      if (this.phi !== null) this.sweep += wrap(phi - this.phi);
      this.phi = phi;
    }
    return this.#set('spin', this.map.letter, -this.sweep / QUARTER, t);
  }

  // The finger lifted. Returns { mode, base, turn, to, move }: `to` is the whole
  // number of quarter turns to snap to, `move` is the notation ("R'") or null.
  end(t = this.lastT) { return letGo(this.k, this.samples, this.mode, this.base, this.turn, t); }
}

// Two fingers on the glass. a and b are their screen points. `face` is
// { normal, project } for the face under their midpoint, or null when they
// are not on the cube (then it is the camera straight away).
export class TwoFinger {
  constructor({ a, b, t = 0, tuning = {}, face = null }) {
    this.k = { ...TUNING, ...tuning };
    this.mode = 'pending'; // 'pending' | 'twist' | 'orbit'
    this.base = null; this.turn = 0; this.samples = []; this.lastT = t;
    this.mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    this.screen = Math.atan2(b[1] - a[1], b[0] - a[0]);
    this.turned = 0; // how far the line between the fingers has turned on screen
    this.map = face ? faceMap(face.normal, face.project) : null;
    if (!this.map?.ok) this.mode = 'orbit';
    else { this.phi = this.#angle(a, b); this.sweep = 0; }
  }

  // The direction from one finger to the other, measured on the face.
  #angle(a, b) {
    const p = this.map.toFace(a[0], a[1]), q = this.map.toFace(b[0], b[1]);
    return Math.atan2(q[1] - p[1], q[0] - p[0]);
  }

  // Returns { mode, base, turn }. In 'orbit' the caller moves the camera itself.
  move(a, b, t = 0) {
    this.lastT = t;
    if (this.mode === 'orbit') return { mode: 'orbit', base: null, turn: 0 };
    const screen = Math.atan2(b[1] - a[1], b[0] - a[0]);
    this.turned += wrap(screen - this.screen);
    this.screen = screen;
    const phi = this.#angle(a, b);
    this.sweep += wrap(phi - this.phi);
    this.phi = phi;
    if (this.mode === 'pending') {
      const slid = Math.hypot((a[0] + b[0]) / 2 - this.mid[0], (a[1] + b[1]) / 2 - this.mid[1]);
      if (Math.abs(this.turned) > this.k.twistAngle) this.mode = 'twist';
      else if (slid > this.k.twistPan) this.mode = 'orbit';
      if (this.mode !== 'twist') return { mode: this.mode, base: null, turn: 0 };
    }
    this.base = this.map.letter;
    this.turn = (-this.sweep * this.k.twistGain) / QUARTER;
    remember(this.k, this.samples, t, this.turn);
    return { mode: 'twist', base: this.base, turn: this.turn };
  }

  end(t = this.lastT) { return letGo(this.k, this.samples, this.mode, this.base, this.turn, t); }
}

// Where to draw the "drag here" arrow for a move, given where the camera is
// (`eye` points from the cube to the camera). Returns one of:
//   { kind: 'line', face, normal, from, to, dir, twice }   drag a row or column
//   { kind: 'arc',  face, normal, turn, twice }            grab the center and twist
//   { kind: 'ring', normal, turn, twice }                  whole-cube turn: spin the turntable
// from/to are cubie positions of the first and last sticker in the row.
// A row or column on a face you can see is always preferred, the way you would
// grip a real cube: the front turns by pushing the side's front column. The
// twist is only for when no such face is in view.
export function hintFor(move, eye) {
  const base = move[0], def = MOVE_DEFS[base];
  if (!def) return null;
  const twice = move.endsWith('2');
  const turn = move.endsWith("'") ? -1 : 1;
  if (def.layers.length > 1) return { kind: 'ring', normal: def.axis, turn, twice };
  const len = Math.hypot(...eye) || 1;
  const facing = NORMALS.map((n) => dot(n, eye) / len);
  const own = def.layers[0] === 1 ? NORMALS.findIndex((n) => dot(n, def.axis) === 1) : -1;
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
