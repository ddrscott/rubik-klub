// Tiny hand cartoons: a 3x3 face, the layer that moves lit up, an arrow, and
// a little glove doing the pushing. One frame per turn, played in a loop.

import { parse, COLOR_HEX } from './cube.js';

const INK = '#2b2a33';
const C = [32, 50, 68]; // cell centers
const FRAME = 0.6; // seconds per turn

let styled = new Set();
function keyframes(n) {
  if (styled.has(n) || typeof document === 'undefined') return;
  styled.add(n);
  // The last turn holds for an extra beat so you can tell where the dance starts over.
  const cut = (100 / (n + 1)).toFixed(3), hold = (200 / (n + 1)).toFixed(3);
  const el = document.createElement('style');
  el.textContent = n === 1
    ? '@keyframes hand-show-1{0%,100%{opacity:1}}@keyframes hand-last-1{0%,100%{opacity:1}}'
    : `@keyframes hand-show-${n}{0%{opacity:1}${cut}%{opacity:0}100%{opacity:0}}@keyframes hand-last-${n}{0%{opacity:1}${hold}%{opacity:0}100%{opacity:0}}`;
  document.head.appendChild(el);
}

const glove = (x, y, rot) => `<g transform="translate(${x} ${y}) rotate(${rot})"><rect x="-7" y="-9" width="14" height="18" rx="6" fill="#fff" stroke="${INK}" stroke-width="2.5"/><rect x="-11" y="-3" width="8" height="9" rx="4" fill="#fff" stroke="${INK}" stroke-width="2.5"/></g>`;
const arrow = (x1, y1, x2, y2) => {
  const a = Math.atan2(y2 - y1, x2 - x1), h = 9;
  const p = (d) => `${(x2 - h * Math.cos(a + d)).toFixed(1)},${(y2 - h * Math.sin(a + d)).toFixed(1)}`;
  return `<path d="M${x1},${y1} L${x2},${y2}" stroke="${INK}" stroke-width="5" stroke-linecap="round" fill="none"/><polygon points="${x2 + 4 * Math.cos(a)},${y2 + 4 * Math.sin(a)} ${p(0.55)} ${p(-0.55)}" fill="${INK}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
};
const spin = (cw) => {
  const d = cw ? 'M34,62 A20,20 0 1 1 62,66' : 'M66,62 A20,20 0 1 0 38,66';
  const tip = cw ? '70,61 60,74 56,60' : '30,61 40,74 44,60';
  return `<path d="${d}" stroke="${INK}" stroke-width="5" stroke-linecap="round" fill="none"/><polygon points="${tip}" fill="${INK}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
};

// What one turn looks like from the front: which cells light up, arrow, glove, nudge direction.
function frame(m) {
  const base = m[0], prime = m.endsWith("'");
  const col = (k) => [0, 1, 2].map((r) => [k, r]);
  const row = (k) => [0, 1, 2].map((c) => [c, k]);
  const all = [0, 1, 2].flatMap((r) => row(r));
  const upDown = (x, up, gx, rot) => ({ art: (up ? arrow(x, 72, x, 30) : arrow(x, 28, x, 70)) + glove(gx, 50, rot), dx: 0, dy: up ? -4 : 4 });
  const leftRight = (y, left, gy) => ({ art: (left ? arrow(72, y, 30, y) : arrow(28, y, 70, y)) + glove(left ? 84 : 16, gy, left ? 90 : -90), dx: left ? -4 : 4, dy: 0 });
  switch (base) {
    case 'R': return { cells: col(2), ...upDown(68, !prime, 90, 180) };
    case 'L': return { cells: col(0), ...upDown(32, prime, 10, 0) };
    case 'U': return { cells: row(0), ...leftRight(32, !prime, 14) };
    case 'D': return { cells: row(2), ...leftRight(68, prime, 86) };
    case 'y': return { cells: all, ...leftRight(50, !prime, 50) };
    case 'F': return { cells: all, art: spin(!prime), dx: 0, dy: 0 };
    default: return { cells: [], art: '', dx: 0, dy: 0 };
  }
}

export function handCartoon(moves, color = 1, { size = 64 } = {}) {
  const list = parse(moves).flatMap((m) => (m.endsWith('2') ? [m[0], m[0]] : [m]));
  const n = list.length;
  keyframes(n);
  const total = (n + 1) * FRAME;
  const grid = (cells) => {
    let g = `<rect x="19" y="19" width="62" height="62" rx="9" fill="${INK}"/>`;
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
      const on = cells.some(([x, y]) => x === c && y === r);
      g += `<rect x="${C[c] - 8}" y="${C[r] - 8}" width="16" height="16" rx="3.5" fill="${on ? COLOR_HEX[color] : '#efe9dc'}"/>`;
    }
    return g;
  };
  let out = `<svg class="hand" width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true">`;
  list.forEach((m, i) => {
    const f = frame(m);
    out += `<g class="hand-frame${i === 0 ? ' first' : ''}" style="animation-name:hand-${i === n - 1 ? 'last' : 'show'}-${n};animation-duration:${total}s;animation-delay:${(i * FRAME).toFixed(2)}s">${grid(f.cells)}<g class="hand-nudge" style="--dx:${f.dx}px;--dy:${f.dy}px">${f.art}</g></g>`;
  });
  return out + '</svg>';
}
