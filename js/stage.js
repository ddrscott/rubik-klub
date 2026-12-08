// The stage: 3D cube, unrolled net, "which way am I holding it" chips, and
// the gesture pad. Pages feed it a state and listen for moves.

import { apply, inverse, center, COLOR_HEX, COLOR_NAMES, pieceStickers, slotStickers, pieceSolved } from './cube.js';
import { Cube3D } from './cube3d.js';
import { netSVG } from './pics.js';
import { GESTURES, turnWords } from './gestures.js';
import { handCartoon } from './hands.js';
import { t, el, attr, tip, onVoice } from './i18n.js';
import { sound } from './sound.js';

const FACE_TURNS = ['F', "F'", 'R', "R'", 'L', "L'", 'B', "B'"];
const keyLabel = (g) => g.keyLabel ?? g.key.toUpperCase();

export function gestureButton(id, { tag = 'button', cls = 'gbtn' } = {}) {
  const g = GESTURES[id];
  return `<${tag} class="${cls}" data-moves="${g.moves}" data-g="${id}" style="--c:${COLOR_HEX[g.color]}" ${tag === 'button' ? 'type="button"' : ''}>
    ${handCartoon(g.moves, g.color)}
    <span class="gname">${g.name}${g.arrow ? ` <span class="garrow">${g.arrow}</span>` : ''}</span>
    <code>${g.moves}</code><kbd>${keyLabel(g)}</kbd></${tag}>`;
}

export class Stage {
  // opts: state, pad:[gesture ids], faces:bool, net:bool, onMove(stage, info), keys:{key: fn} extra shortcuts
  constructor(root, opts) {
    this.el = root;
    this.opts = { pad: [], faces: false, net: true, ...opts };
    this.state = opts.state.slice();
    this.history = [];
    this.spot = { focus: [], home: [], lit: [], dim: false, trail: null };
    this.spotOn = true;
    this.ms = 190;
    root.classList.add('stage');
    root.classList.toggle('solo', !this.opts.net && !this.opts.side);
    root.innerHTML = `
      <div class="cube-box">
        <div class="cube-canvas"></div>
        <div class="hold" aria-live="polite"></div>
        <div class="cube-tools">
          <button type="button" class="tool" data-act="spot" aria-pressed="true" ${tip('stage.spot.tip')} ${attr('stage.spot')}>${t('stage.spot')}</button>
          <button type="button" class="tool" data-act="under" ${tip('stage.under.tip')} ${attr('stage.under')}>${t('stage.under')}</button>
          <button type="button" class="tool" data-act="view" ${tip('stage.view.tip')} ${attr('stage.view')}>${t('stage.view')}</button>
        </div>
        ${el('p', 'stage.drag', undefined, 'class="drag-tip"')}
      </div>
      <div class="stage-side"><div class="slot-coach"></div>${this.opts.net ? '<div class="net-box"></div>' : ''}</div>
      <div class="pad"></div>`;
    this.cube = new Cube3D(root.querySelector('.cube-canvas'), { state: this.state, onTurn: (m, ms) => sound.turn(m, ms) });
    this.offVoice = onVoice(() => this.#paint(false));
    this.coachEl = root.querySelector('.slot-coach');
    this.netEl = root.querySelector('.net-box');
    this.padEl = root.querySelector('.pad');
    this.setPad(this.opts.pad, this.opts.faces);

    root.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      if (b.dataset.moves) this.do(b.dataset.moves, { user: true });
      else if (b.dataset.act === 'undo') this.undo();
      else if (b.dataset.act === 'view') this.cube.resetView();
      else if (b.dataset.act === 'under') this.cube.peekUnder();
      else if (b.dataset.act === 'spot') {
        this.spotOn = !this.spotOn;
        b.setAttribute('aria-pressed', this.spotOn);
        this.#paint();
      }
    });
    this.onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (!this.el.isConnected) return;
      const extra = this.opts.keys?.[e.key];
      if (extra) { e.preventDefault(); extra(); return; }
      if (e.key === 'z' || e.key === 'Backspace') { if (this.padEl.querySelector('[data-act="undo"]')) { e.preventDefault(); this.undo(); } return; }
      const btn = this.keymap.get(e.key);
      if (btn && !btn.disabled) { e.preventDefault(); this.#press(btn); this.do(btn.dataset.moves, { user: true }); }
    };
    window.addEventListener('keydown', this.onKey);
    this.#paint();
  }

  dispose() {
    window.removeEventListener('keydown', this.onKey);
    this.offVoice();
    this.cube.dispose();
  }

  setPad(ids, faces = false) {
    let html = ids.map((id) => gestureButton(id)).join('');
    if (faces) {
      html += `<div class="facepad">${FACE_TURNS.map((m) => `<button type="button" class="fbtn" data-moves="${m}"><span>${turnWords(m)}</span><code>${m}</code><kbd>${m.endsWith("'") ? '⇧' : ''}${m[0]}</kbd></button>`).join('')}</div>`;
    }
    if (ids.length || faces) html += `<button type="button" class="gbtn undo" data-act="undo"><span class="undo-icon" aria-hidden="true">↶</span>${el('span', 'stage.undo', undefined, 'class="gname"')}<kbd>Z</kbd></button>`;
    this.padEl.innerHTML = html;
    this.padEl.hidden = !html;
    this.keymap = new Map();
    for (const b of this.padEl.querySelectorAll('[data-g]')) this.keymap.set(GESTURES[b.dataset.g].key, b);
    for (const b of this.padEl.querySelectorAll('.fbtn')) {
      const m = b.dataset.moves;
      this.keymap.set(m.endsWith("'") ? m[0] : m[0].toLowerCase(), b);
    }
  }

  #press(btn) {
    btn.classList.add('pressed');
    setTimeout(() => btn.classList.remove('pressed'), 160);
  }

  // Light up the pad button for these moves (the coach pointing at it).
  point(moves) {
    for (const b of this.padEl.querySelectorAll('.pointed')) b.classList.remove('pointed');
    if (moves) this.padEl.querySelector(`[data-moves="${moves}"]`)?.classList.add('pointed');
  }

  do(moves, info = {}) {
    const before = this.state;
    this.state = apply(this.state, moves);
    this.history.push({ before, moves });
    const p = this.cube.play(moves, { ms: info.ms ?? this.ms });
    // A chime when the piece you were watching lands in its home.
    const watched = this.spot.focus.length <= 2 ? this.spot.focus : [];
    if (watched.some((id) => !pieceSolved(before, id) && pieceSolved(this.state, id))) p.then(() => sound.chime());
    this.#paint(false);
    this.opts.onMove?.(this, { moves, before, ...info });
    return p;
  }

  undo() {
    const last = this.history.pop();
    if (!last) return;
    this.state = last.before;
    sound.boop();
    this.cube.play(inverse(last.moves), { ms: 110 });
    this.#paint(false);
    this.opts.onMove?.(this, { moves: inverse(last.moves), undo: true, undone: last.moves });
  }

  // Take back without telling anyone (the solve-along player steps backward this way).
  rewind(moves, ms = 110) {
    this.state = apply(this.state, inverse(moves));
    this.#paint(false);
    return this.cube.play(inverse(moves), { ms });
  }

  reset(state) {
    this.state = state.slice();
    this.history = [];
    this.cube.setState(this.state);
    this.#paint();
  }

  setSpot(spot) {
    this.spot = { focus: [], home: [], lit: [], dim: false, trail: null, ...spot };
    this.#paint();
  }

  #paint(light = true) {
    const s = this.spot, on = this.spotOn;
    if (light) this.cube.setSpotlight(on ? s : { focus: [], home: [], lit: [], dim: false, trail: null });
    const top = center(this.state, 'U'), front = center(this.state, 'F');
    const chip = (label, c) => `<span class="chip"><i style="background:${COLOR_HEX[c]}"></i>${label}: <b>${COLOR_NAMES[c]}</b></span>`;
    this.el.querySelector('.hold').innerHTML = chip(t('stage.top'), top) + chip(t('stage.front'), front);
    if (this.netEl) {
      const focus = on ? pieceStickers(this.state, s.focus) : [];
      let lit = null;
      if (on && s.dim) lit = [...focus, ...pieceStickers(this.state, s.lit), 4, 13, 22, 31, 40, 49];
      this.netEl.innerHTML = netSVG(this.state, { lit, focus, home: on ? slotStickers(s.home) : [] });
    }
  }
}
