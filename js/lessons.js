// The seven lessons: what done looks like, what to look for, the recipe in
// gesture words, and Morgan's one-liner. Pictures are built from real cube
// states so they can't be wrong.

import { solved, apply, inverse, repeat, pieceStickers, pieceAt, colorOn } from './cube.js';
import { GESTURES } from './gestures.js';
import { isoSVG, topSVG } from './pics.js';

const S = solved();
const G = (id) => GESTURES[id].moves;
const CENTERS = [4, 13, 22, 31, 40, 49];
const CROSS = ['DF', 'DR', 'DB', 'DL'];
const D_CORNERS = ['DFR', 'DFL', 'DBL', 'DBR'];
const MIDDLE = ['FR', 'FL', 'BL', 'BR'];
const TOP_EDGES = ['UF', 'UL', 'UB', 'UR'];

// Sticker list: these pieces in full color (plus the centers). Everything else goes gray.
const lit = (state, pieces, extra = CENTERS) => [...pieceStickers(state, pieces), ...extra];
const iso = (state, o = {}) => isoSVG(state, { size: 132, ...o, focus: o.focus ? pieceStickers(state, o.focus) : null });
const top = (state, o = {}) => topSVG(state, { size: 132, ...o, focus: o.focus ? pieceStickers(state, o.focus) : null });

const DAISY = apply(S, 'F2 R2 B2 L2 U');
const petalsLit = (s) => [4, ...[1, 3, 5, 7].filter((i) => s[i] === 3)];
// White edges that are not petals yet.
const strays = (s) => CROSS.filter((id) => !pieceStickers(s, [id]).some((i) => i < 9 && s[i] === 3));
const flipped = (() => { const s = DAISY.slice(); [s[7], s[19]] = [s[19], s[7]]; return s; })();
const yellowTop = (s) => [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((i) => s[i] === 0);

// Yellow-cross shapes, found by running Hugs backward from solved.
const HUG = G('hug');
const LINE = apply(S, inverse(HUG));
const ELL = apply(S, inverse(`${HUG} ${HUG}`));
const DOT = ["", 'U', 'U2', "U'"].map((u) => apply(S, inverse(`${HUG} ${u} ${HUG} ${HUG}`))).find((s) => [1, 3, 5, 7].every((i) => s[i] !== 0));
const yellowEdgesLit = (s) => [4, ...[1, 3, 5, 7].filter((i) => s[i] === 0)];

const whiteFaces = (s) => ['up', 'front', 'right'][['U', 'F', 'R'].findIndex((f) => colorOn(s, 'UFR', f) === 3)];
const cornerCase = (k) => {
  const s = apply(S, inverse(repeat(G('righty'), k)));
  return { pic: iso(s, { lit: lit(s, [...CROSS, 'DFR']), focus: ['DFR'], home: [] }), cap: 'l3.case', dir: `l3.dir.${whiteFaces(s)}`, k };
};

const EDGE_SHUFFLE = `${G('big-righty')} y ${G('big-lefty')}`;
const CORNER_SHUFFLE = `${repeat(G('righty'), 3)} y ${repeat(G('lefty'), 3)}`;
const TWISTED = apply(S, inverse(repeat(G('downy'), 2)));
const WRECKED = apply(apply(S, inverse(`${repeat(G('downy'), 2)} U ${repeat(G('downy'), 4)} U'`)), repeat(G('downy'), 2));

const f2l = [...CROSS, ...D_CORNERS, ...MIDDLE];

// Text is given as keys into js/voices.js: goal, look[].cap, recipe titles and
// step text, morgan, cheat. The page turns them into words in the current voice.
const midPiece = (s) => MIDDLE.find((id) => pieceStickers(s, [id]).some((i) => i < 9));

export const LESSONS = [
  null,
  {
    n: 1, id: 'daisy', name: 'Daisy', color: 3,
    goalPic: () => iso(DAISY, { lit: petalsLit(DAISY) }),
    look: [
      () => { const s = apply(DAISY, "R'"); return { pic: iso(s, { lit: petalsLit(s), focus: strays(s) }), cap: 'l1.look1' }; },
      () => { const s = apply(DAISY, 'F2'); return { pic: top(s, { lit: [31, ...pieceStickers(s, strays(s))], focus: strays(s), face: 'D', centers: false }), cap: 'l1.look2' }; },
      () => ({ pic: iso(flipped, { lit: petalsLit(flipped), focus: strays(flipped) }), cap: 'l1.look3' }),
    ],
    recipes: [{ steps: [{ t: 'l1.r1' }, { g: 'stash-l', t: 'l1.r2' }, { t: 'l1.r3' }] }],
    pad: ['stash-l', 'stash-r'], faces: true,
  },
  {
    n: 2, id: 'cross', name: 'White cross', color: 3,
    goalPic: () => top(S, { lit: lit(S, CROSS), face: 'D' }),
    look: [
      () => ({ pic: iso(DAISY, { lit: lit(DAISY, CROSS), focus: [pieceAt(DAISY, 'UF')] }), cap: 'l2.look1' }),
      () => { const s = apply(DAISY, "U'"); return { pic: iso(s, { lit: lit(s, CROSS), focus: ['DF'] }), cap: 'l2.look2' }; },
    ],
    recipes: [{ steps: [{ g: 'stash-l', t: 'l2.r1' }, { t: 'l2.r2' }, { t: 'l2.r3' }] }],
    pad: ['stash-l', 'stash-r'], faces: true,
  },
  {
    n: 3, id: 'corners', name: 'White corners', color: 1,
    goalPic: () => iso(S, { lit: lit(S, [...CROSS, ...D_CORNERS]) }),
    look: [
      () => cornerCase(1), () => cornerCase(5), () => cornerCase(3),
      () => { const s = apply(S, repeat(G('righty'), 2)); return { pic: iso(s, { lit: lit(s, [...CROSS, 'DFR']), focus: ['DFR'] }), cap: 'l3.stuck' }; },
    ],
    recipes: [{ steps: [{ g: 'cube-l', t: 'l3.r1' }, { g: 'stash-l', t: 'l3.r2' }, { g: 'righty', t: 'l3.r3' }] }],
    pad: ['righty', 'stash-l', 'stash-r', 'cube-l', 'cube-r'],
  },
  {
    n: 4, id: 'middle', name: 'Middle edges', color: 4,
    goalPic: () => iso(S, { lit: lit(S, f2l) }),
    look: [
      () => { const s = apply(S, inverse(`U ${G('righty')} y ${G('lefty')}`)); return { pic: iso(s, { lit: lit(s, f2l), focus: [midPiece(s)] }), cap: 'l4.look1' }; },
      () => { const s = apply(S, inverse(`U' ${G('lefty')} y' ${G('righty')}`)); return { pic: iso(s, { lit: lit(s, f2l), focus: [midPiece(s)], view: 'left' }), cap: 'l4.look2' }; },
    ],
    recipes: [
      { title: 'l4.t1', steps: [{ g: 'stash-l', t: 'l4.r1' }, { g: 'righty' }, { g: 'cube-l' }, { g: 'lefty' }] },
      { title: 'l4.t2', steps: [{ g: 'stash-r', t: 'l4.r2' }, { g: 'lefty' }, { g: 'cube-r' }, { g: 'righty' }] },
    ],
    pad: ['lefty', 'righty', 'stash-l', 'stash-r', 'cube-l', 'cube-r'],
  },
  {
    n: 5, id: 'yellow-cross', name: 'Yellow cross', color: 0,
    goalPic: () => top(S, { lit: yellowEdgesLit(S), centers: false }),
    look: [
      () => ({ pic: top(DOT, { lit: yellowEdgesLit(DOT), centers: false }), cap: 'l5.look1' }),
      () => ({ pic: top(ELL, { lit: yellowEdgesLit(ELL), centers: false }), cap: 'l5.look2' }),
      () => ({ pic: top(LINE, { lit: yellowEdgesLit(LINE), centers: false }), cap: 'l5.look3' }),
    ],
    recipes: [{ steps: [{ g: 'stash-l', t: 'l5.r1' }, { g: 'hug' }, { t: 'l5.r3' }] }],
    pad: ['hug', 'stash-l', 'stash-r'],
  },
  {
    n: 6, id: 'places', name: 'Everybody to their spot', color: 5,
    goalPic: () => iso(apply(S, inverse(`${repeat(G('downy'), 2)} U ${repeat(G('downy'), 4)} U'`))),
    look: [
      () => { const s = apply(S, inverse(EDGE_SHUFFLE)); return { pic: top(s, { lit: lit(s, TOP_EDGES), focus: [pieceAt(s, 'UB')], size: 150 }), cap: 'l6.look1' }; },
      () => { const s = apply(S, inverse(CORNER_SHUFFLE)); return { pic: top(s, { lit: null, focus: [pieceAt(s, 'UFR')], size: 150 }), cap: 'l6.look2' }; },
    ],
    recipes: [
      { title: 'l6.t1', steps: [{ g: 'big-righty' }, { g: 'cube-l' }, { g: 'big-lefty' }] },
      { title: 'l6.t2', steps: [{ g: 'righty', x: '3' }, { g: 'cube-l' }, { g: 'lefty', x: '3' }] },
    ],
    pad: ['big-lefty', 'big-righty', 'lefty', 'righty', 'stash-l', 'stash-r', 'cube-l', 'cube-r'],
  },
  {
    n: 7, id: 'twist', name: 'Twist the corners', color: 2,
    goalPic: () => iso(S),
    look: [
      () => ({ pic: iso(TWISTED, { focus: ['UFR'] }), cap: 'l7.look1' }),
      () => ({ pic: iso(WRECKED, {}), cap: 'l7.look2' }),
    ],
    recipes: [{ steps: [{ g: 'downy', x: '2 or 4', t: 'l7.r1' }, { g: 'stash-l', t: 'l7.r2' }, { t: 'l7.r3' }] }],
    pad: ['downy', 'stash-l', 'stash-r'],
  },
];

// By the last layer the bottom is old news, so it stays gray and out of the way.
export const KEEP_LIT = [null, [], [], CROSS, [...CROSS, ...D_CORNERS], [], [], []];
