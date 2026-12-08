// Cube engine. Pure data, no DOM.
//
// State is an array of 54 sticker colors. Faces go U R F D L B, nine stickers
// each, row by row as you look straight at the face (U seen from above with
// the back edge at the top, D seen from below with the front edge at the top).
// A color is the index of the face it belongs to when solved: 0=U ... 5=B.
//
// Axes: x points right (R), y points up (U), z points at you (F).

export const FACES = 'URFDLB';

// How the app colors the faces: yellow on top, white on the bottom, green in front.
export const COLOR_NAMES = ['yellow', 'orange', 'green', 'white', 'red', 'blue'];
export const COLOR_HEX = ['#F5D400', '#FF7A1A', '#1FA24A', '#F4F4EF', '#D42B2B', '#1E5BD8'];

const NORMALS = [[0, 1, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0], [-1, 0, 0], [0, 0, -1]];

// (face, row, col) -> cubie position
function facePos(f, r, c) {
  switch (f) {
    case 0: return [c - 1, 1, r - 1];
    case 1: return [1, 1 - r, 1 - c];
    case 2: return [c - 1, 1 - r, 1];
    case 3: return [c - 1, -1, 1 - r];
    case 4: return [-1, 1 - r, c - 1];
    case 5: return [1 - c, 1 - r, -1];
  }
}

// STICKERS[i] = { face, pos:[x,y,z], normal:[x,y,z] }
export const STICKERS = [];
const INDEX = new Map();
const key = (p, n) => p.join(',') + '|' + n.join(',');
for (let f = 0; f < 6; f++) {
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const s = { face: f, pos: facePos(f, r, c), normal: NORMALS[f] };
      INDEX.set(key(s.pos, s.normal), STICKERS.length);
      STICKERS.push(s);
    }
  }
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// Quarter turn clockwise as seen from the tip of `a`.
function rot(a, v) {
  const d = dot(a, v), c = cross(a, v);
  return [a[0] * d - c[0], a[1] * d - c[1], a[2] * d - c[2]];
}

// Base moves: the axis to turn around and which layers along that axis move.
export const MOVE_DEFS = {
  U: { axis: [0, 1, 0], layers: [1] },
  D: { axis: [0, -1, 0], layers: [1] },
  R: { axis: [1, 0, 0], layers: [1] },
  L: { axis: [-1, 0, 0], layers: [1] },
  F: { axis: [0, 0, 1], layers: [1] },
  B: { axis: [0, 0, -1], layers: [1] },
  M: { axis: [-1, 0, 0], layers: [0] },
  E: { axis: [0, -1, 0], layers: [0] },
  S: { axis: [0, 0, 1], layers: [0] },
  x: { axis: [1, 0, 0], layers: [-1, 0, 1] },
  y: { axis: [0, 1, 0], layers: [-1, 0, 1] },
  z: { axis: [0, 0, 1], layers: [-1, 0, 1] },
};

// Is the cubie at `pos` moved by base move `base`?
export function inLayer(base, pos) {
  const d = MOVE_DEFS[base];
  return d.layers.includes(dot(d.axis, pos));
}

// PERMS[move][i] = which old sticker lands on sticker i.
const PERMS = {};
for (const base of Object.keys(MOVE_DEFS)) {
  const { axis } = MOVE_DEFS[base];
  const p = Array.from({ length: 54 }, (_, i) => i);
  STICKERS.forEach((s, i) => {
    if (!inLayer(base, s.pos)) return;
    p[INDEX.get(key(rot(axis, s.pos), rot(axis, s.normal)))] = i;
  });
  const p2 = p.map((_, i) => p[p[i]]);
  const p3 = p.map((_, i) => p[p2[i]]);
  PERMS[base] = p;
  PERMS[base + '2'] = p2;
  PERMS[base + "'"] = p3;
}

export function solved() {
  return Array.from({ length: 54 }, (_, i) => (i / 9) | 0);
}

// "R U R' U2" -> ["R","U","R'","U2"]. Also takes an array and passes it through.
export function parse(alg) {
  if (Array.isArray(alg)) return alg;
  const out = [];
  for (const tok of String(alg).replace(/[()]/g, ' ').split(/\s+/)) {
    if (!tok) continue;
    const m = /^([URFDLBMESxyz])(2'?|'|3)?$/.exec(tok);
    if (!m) throw new Error(`Bad move: "${tok}"`);
    const suf = !m[2] ? '' : m[2][0] === '2' ? '2' : "'";
    out.push(m[1] + suf);
  }
  return out;
}

export const format = (moves) => parse(moves).join(' ');

export function inverse(alg) {
  return parse(alg).reverse().map((m) => (m.endsWith('2') ? m : m.endsWith("'") ? m[0] : m + "'")).join(' ');
}

export function repeat(alg, n) {
  return Array(n).fill(format(alg)).join(' ');
}

// Merge neighbors on the same face: "U U" -> "U2", "U U'" -> nothing.
export function simplify(alg) {
  const out = [];
  const amt = (m) => (m.endsWith('2') ? 2 : m.endsWith("'") ? 3 : 1);
  for (const m of parse(alg)) {
    const last = out[out.length - 1];
    if (last && last[0] === m[0]) {
      const a = (amt(last) + amt(m)) % 4;
      out.pop();
      if (a) out.push(m[0] + ['', '', '2', "'"][a]);
    } else out.push(m);
  }
  return out.join(' ');
}

export function move(state, m) {
  const p = PERMS[m];
  if (!p) throw new Error(`Bad move: "${m}"`);
  const out = new Array(54);
  for (let i = 0; i < 54; i++) out[i] = state[p[i]];
  return out;
}

export function apply(state, alg) {
  let s = state;
  for (const m of parse(alg)) s = move(s, m);
  return s;
}

export const same = (a, b) => a.every((v, i) => v === b[i]);

// Every face one color. (True in any orientation.)
export function isSolved(state) {
  for (let f = 0; f < 6; f++) for (let i = 1; i < 9; i++) if (state[f * 9 + i] !== state[f * 9]) return false;
  return true;
}

export const center = (state, face) => state[(typeof face === 'number' ? face : FACES.indexOf(face)) * 9 + 4];
// Which face currently shows this color's center.
export function faceOfColor(state, color) {
  for (let f = 0; f < 6; f++) if (state[f * 9 + 4] === color) return f;
  return -1;
}

// ---- Pieces and slots -------------------------------------------------
// A slot is a place on the cube, named by the faces it touches ("UF", "DFR").
// A piece is a physical cubie, named the same way by its colors' home faces,
// so piece "DF" is the white-green edge wherever it happens to be.

const sortId = (letters) => [...letters].sort().join('');

const perms = (s) => (s.length < 2 ? [s] : [...s].flatMap((ch, i) => perms(s.slice(0, i) + s.slice(i + 1)).map((r) => ch + r)));
export const SLOTS = {}; // id -> { id, pos, stickers:[...], faces:[...] }
export const EDGE_SLOTS = [];
export const CORNER_SLOTS = [];
for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
  const n = Math.abs(x) + Math.abs(y) + Math.abs(z);
  if (n < 2) continue;
  const pos = [x, y, z];
  // Corners: U/D sticker first, then clockwise as seen from outside.
  let normals = [[0, y, 0], [x, 0, 0], [0, 0, z]].filter((v) => dot(v, v));
  if (n === 3 && x * y * z < 0) normals = [normals[0], normals[2], normals[1]];
  // Edges: U/D sticker first, else the F/B sticker.
  if (n === 2 && y === 0) normals = [normals[1], normals[0]];
  const stickers = normals.map((nn) => INDEX.get(key(pos, nn)));
  const faces = stickers.map((i) => STICKERS[i].face);
  const slot = { id: sortId(faces.map((f) => FACES[f])), pos, stickers, faces };
  // Reachable by any letter order: SLOTS.UFR, SLOTS.FRU, ...
  for (const k of perms(slot.id)) SLOTS[k] = slot;
  (n === 2 ? EDGE_SLOTS : CORNER_SLOTS).push(slot);
}
export const ALL_SLOTS = [...EDGE_SLOTS, ...CORNER_SLOTS];

export const pieceId = (colors) => sortId(colors.map((c) => FACES[c]));
export const pieceAt = (state, slotId) => pieceId(SLOTS[slotId].stickers.map((i) => state[i]));
// Color showing on `face` of the piece sitting in `slotId`.
export function colorOn(state, slotId, face) {
  const s = SLOTS[slotId];
  const f = typeof face === 'number' ? face : FACES.indexOf(face);
  return state[s.stickers[s.faces.indexOf(f)]];
}

export function findPiece(state, id) {
  const list = id.length === 2 ? EDGE_SLOTS : CORNER_SLOTS;
  const want = sortId(id);
  for (const s of list) if (pieceAt(state, s.id) === want) return s;
  return null;
}

// Where a piece belongs, given where the centers are right now.
export function homeSlot(state, id) {
  return sortId([...id].map((ch) => FACES[faceOfColor(state, FACES.indexOf(ch))]));
}

// In its home slot, turned the right way.
export function pieceSolved(state, id) {
  const s = SLOTS[homeSlot(state, id)];
  return s.stickers.every((i, k) => state[i] === center(state, s.faces[k]));
}
export const slotSolved = (state, slotId) => {
  const s = SLOTS[slotId];
  return s.stickers.every((i, k) => state[i] === center(state, s.faces[k]));
};

// Stickers to light up for a list of piece ids / slot ids.
export const pieceStickers = (state, ids) => ids.flatMap((id) => findPiece(state, id)?.stickers ?? []);
export const slotStickers = (ids) => ids.flatMap((id) => SLOTS[id]?.stickers ?? []);

// ---- Random ------------------------------------------------------------
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const OPPOSITE = { U: 'D', D: 'U', R: 'L', L: 'R', F: 'B', B: 'F' };
export function randomScramble(n = 22, rand = Math.random, faces = 'URFLD') {
  const out = [];
  while (out.length < n) {
    const f = faces[(rand() * faces.length) | 0];
    const a = out[out.length - 1]?.[0], b = out[out.length - 2]?.[0];
    if (f === a || (f === b && OPPOSITE[f] === a)) continue;
    out.push(f + ['', "'", '2'][(rand() * 3) | 0]);
  }
  return out.join(' ');
}

// ---- Is this a cube you could actually have? -----------------------------
// For painted-in cubes. Returns { ok, problems: [{ code, vars }] }. The words
// for each code live in js/voices.js under 'paint.<code>'.
export function validate(state) {
  const problems = [];
  const add = (code, vars = {}) => problems.push({ code, vars });
  const counts = [0, 0, 0, 0, 0, 0];
  for (const c of state) counts[c]++;
  counts.forEach((n, c) => {
    if (n !== 9) add('count', { n, color: COLOR_NAMES[c] });
  });
  const centers = [0, 1, 2, 3, 4, 5].map((f) => center(state, f));
  if (new Set(centers).size !== 6) add('centers');
  if (problems.length) return { ok: false, problems };

  const opp = (c) => (c + 3) % 6;
  const seen = new Set();
  const perm = { 2: [], 3: [] };
  let flip = 0, twist = 0;
  for (const s of ALL_SLOTS) {
    const colors = s.stickers.map((i) => state[i]);
    const id = pieceId(colors);
    const where = s.id.length === 2 ? 'edge' : 'corner';
    const names = colors.map((c) => COLOR_NAMES[c]).join('-');
    if (new Set(colors).size !== colors.length || colors.some((c) => colors.includes(opp(c)))) {
      add('noreal', { where, names });
      continue;
    }
    if (seen.has(id)) { add('twice', { where, names }); continue; }
    seen.add(id);
    const list = s.id.length === 2 ? EDGE_SLOTS : CORNER_SLOTS;
    perm[s.id.length].push(list.findIndex((h) => h.id === id));
    if (s.id.length === 3) {
      const k = colors.findIndex((c) => c === 0 || c === 3);
      // A mirror-image corner has the right colors in the wrong order.
      const hs = SLOTS[id];
      const got = [0, 1, 2].map((j) => colors[(j + k) % 3]);
      if (got[1] !== hs.faces[1] || got[2] !== hs.faces[2]) {
        add('mirror', { names });
        continue;
      }
      twist += k;
    } else {
      const prim = colors.includes(0) || colors.includes(3) ? colors.findIndex((c) => c === 0 || c === 3) : colors.findIndex((c) => c === 2 || c === 5);
      flip += prim;
    }
  }
  if (problems.length) return { ok: false, problems };
  if (flip % 2) add('flip');
  if (twist % 3) add('twist');
  const parity = (p) => {
    let n = 0;
    const v = p.map(() => false);
    for (let i = 0; i < p.length; i++) {
      if (v[i]) continue;
      let j = i, len = 0;
      while (!v[j]) { v[j] = true; j = p[j]; len++; }
      n += len - 1;
    }
    return n % 2;
  };
  if (parity(perm[2]) !== parity(perm[3])) add('swap');
  return { ok: !problems.length, problems };
}
