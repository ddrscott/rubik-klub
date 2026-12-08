// Flat pictures of the cube as SVG strings: the unrolled net, a little
// isometric cube, and a top-down view. Used for lesson pictures and the map.

import { STICKERS, COLOR_HEX } from './cube.js';

export const SPOT = '#FF3DAE';
const INK = '#2b2a33';

function blend(hex, to, t) {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const a = p(hex), b = p(to);
  return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
const DIM = COLOR_HEX.map((c) => blend(c, '#c3bcae', 0.84));
const has = (set, i) => !!set && (set.has ? set.has(i) : set.includes(i));
// lit === null means everything is in full color.
const BLANK = '#e9e2d3';
const fill = (state, i, lit) => (lit == null || has(lit, i) ? COLOR_HEX[state[i]] : DIM[state[i]]) ?? BLANK;

// ---- Unrolled net -------------------------------------------------------
const NET_AT = [[3, 0], [6, 3], [3, 3], [3, 6], [0, 3], [9, 3]];
const NET_LABEL = [[4.5, -0.25, 'TOP'], [7.5, 2.75, 'RIGHT'], null, [4.5, 9.55, 'BOTTOM'], [1.5, 2.75, 'LEFT'], [10.5, 2.75, 'BACK']];

export function netSVG(state, { lit = null, focus = null, home = null, pick = false, labels = true } = {}) {
  let out = `<svg class="net${pick ? ' net-pick' : ''}" viewBox="-0.2 -0.75 12.4 10.6" role="img" aria-label="Unrolled cube">`;
  out += `<rect x="2.86" y="2.86" width="3.28" height="3.28" rx=".3" fill="none" stroke="${INK}" stroke-width=".12"/>`;
  for (let i = 0; i < 54; i++) {
    const f = (i / 9) | 0, r = ((i % 9) / 3) | 0, c = i % 3;
    const x = NET_AT[f][0] + c + 0.06, y = NET_AT[f][1] + r + 0.06;
    out += `<rect data-i="${i}" x="${x}" y="${y}" width=".88" height=".88" rx=".17" fill="${fill(state, i, lit)}" stroke="${INK}" stroke-width=".05"/>`;
    if (has(focus, i)) out += `<rect x="${x - 0.02}" y="${y - 0.02}" width=".92" height=".92" rx=".18" fill="none" stroke="${SPOT}" stroke-width=".17" pointer-events="none"/>`;
    if (has(home, i)) out += `<rect class="ghost" x="${x + 0.1}" y="${y + 0.1}" width=".68" height=".68" rx=".12" fill="none" stroke="${SPOT}" stroke-width=".11" stroke-dasharray=".2 .14" pointer-events="none"/>`;
  }
  if (labels) {
    for (const l of NET_LABEL) if (l) out += `<text x="${l[0]}" y="${l[1]}" text-anchor="middle" class="net-label">${l[2]}</text>`;
    out += `<text x="1.35" y="7.45" text-anchor="middle" class="net-label net-front">boxed =</text><text x="1.35" y="8.05" text-anchor="middle" class="net-label net-front">FRONT</text>`;
  }
  return out + '</svg>';
}

// ---- Little isometric cube ------------------------------------------------
// view 'top' shows top, front and right. 'left' shows top, front and left.
export function isoSVG(state, { lit = null, focus = null, home = null, view = 'top', size = 120 } = {}) {
  const c = 0.866, s = 0.5, side = view === 'left' ? -1 : 1;
  // Looking from the front-right (or front-left) corner, a little above.
  const proj = ([x, y, z]) => [(x - side * z) * c, (side * x + z) * s - y];
  const polys = [];
  STICKERS.forEach((st, i) => {
    const [nx, ny, nz] = st.normal;
    if (!(nx * side > 0 || nz > 0 || ny > 0)) return;
    const axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].filter((a) => a[0] * nx + a[1] * ny + a[2] * nz === 0);
    const ctr = st.pos.map((v, k) => v + st.normal[k] * 0.5);
    const corner = (a, b, h) => proj(ctr.map((v, k) => v + axes[0][k] * a * h + axes[1][k] * b * h));
    const quad = (h) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => corner(a, b, h).map((n) => n.toFixed(3)).join(',')).join(' ');
    polys.push(`<polygon points="${quad(0.44)}" fill="${fill(state, i, lit)}" stroke="${INK}" stroke-width=".06" stroke-linejoin="round"/>`);
    if (has(focus, i)) polys.push(`<polygon points="${quad(0.44)}" fill="none" stroke="${SPOT}" stroke-width=".17" stroke-linejoin="round"/>`);
    if (has(home, i)) polys.push(`<polygon class="ghost" points="${quad(0.3)}" fill="none" stroke="${SPOT}" stroke-width=".11" stroke-dasharray=".2 .14" stroke-linejoin="round"/>`);
  });
  // Dark body behind the stickers: the outline of the cube from this angle.
  const q = 1.5 * side;
  const hull = [[-q, 1.5, -1.5], [q, 1.5, -1.5], [q, -1.5, -1.5], [q, -1.5, 1.5], [-q, -1.5, 1.5], [-q, 1.5, 1.5]]
    .map((p) => proj(p).map((n) => n.toFixed(3)).join(',')).join(' ');
  return `<svg class="iso" width="${size}" height="${size}" viewBox="-2.85 -3.15 5.7 6.3" role="img" aria-label="Cube picture"><polygon points="${hull}" fill="${INK}" stroke="${INK}" stroke-width=".22" stroke-linejoin="round"/>${polys.join('')}</svg>`;
}

// ---- Looking straight down at the top, with the sides folded out ---------
export function topSVG(state, { lit = null, focus = null, home = null, size = 120, centers = true, face = 'U' } = {}) {
  let out = `<svg class="topview" width="${size}" height="${size}" viewBox="-1.65 -1.65 6.3 6.3" role="img" aria-label="${face === 'U' ? 'Top' : 'Bottom'} of the cube">`;
  out += `<rect x="-.1" y="-.1" width="3.2" height="3.2" rx=".3" fill="${INK}"/>`;
  const cell = (i, x, y, w = 0.88, h = 0.88) => {
    out += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx=".15" fill="${fill(state, i, lit)}" stroke="${INK}" stroke-width="${w < 0.8 || h < 0.8 ? 0.05 : 0.06}"/>`;
    if (has(focus, i)) out += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx=".15" fill="none" stroke="${SPOT}" stroke-width="${w < 0.8 || h < 0.8 ? 0.11 : 0.16}"/>`;
    if (has(home, i)) out += `<rect class="ghost" x="${x + 0.12}" y="${y + 0.12}" width="${w - 0.24}" height="${h - 0.24}" rx=".1" fill="none" stroke="${SPOT}" stroke-width=".1" stroke-dasharray=".2 .14"/>`;
  };
  const up = face === 'U';
  for (let i = 0; i < 9; i++) cell((up ? 0 : 27) + i, (i % 3) + 0.06, ((i / 3) | 0) + 0.06);
  // The rows of the four sides that touch this face (thin), then each side's center beyond.
  // Looking down at the top, the back is at the top of the picture. Looking up at the
  // bottom, the front is.
  for (let k = 0; k < 3; k++) {
    if (up) {
      cell(18 + k, k + 0.06, 3.2, 0.88, 0.5); cell(45 + k, 2 - k + 0.06, -0.7, 0.88, 0.5);
      cell(9 + k, 3.2, 2 - k + 0.06, 0.5, 0.88); cell(36 + k, -0.7, k + 0.06, 0.5, 0.88);
    } else {
      cell(24 + k, k + 0.06, -0.7, 0.88, 0.5); cell(51 + k, 2 - k + 0.06, 3.2, 0.88, 0.5);
      cell(15 + k, 3.2, k + 0.06, 0.5, 0.88); cell(42 + k, -0.7, 2 - k + 0.06, 0.5, 0.88);
    }
  }
  if (centers) {
    const [near, far] = up ? [22, 49] : [49, 22];
    cell(near, 1.06, 3.82, 0.88, 0.5); cell(far, 1.06, -1.32, 0.88, 0.5);
    cell(13, 3.82, 1.06, 0.5, 0.88); cell(40, -1.32, 1.06, 0.5, 0.88);
  }
  return out + '</svg>';
}
