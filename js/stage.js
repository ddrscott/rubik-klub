// The stage: 3D cube, unrolled net, "which way am I holding it" chips, and
// the gesture pad. Pages feed it a state and listen for moves.

import { apply, inverse, center, COLOR_HEX, COLOR_NAMES, pieceStickers, slotStickers, pieceSolved } from './cube.js';
import { Cube3D } from './cube3d.js';
import { netSVG } from './pics.js';
import { GESTURES, turnWords, spotGesture, handProgress, hintAt } from './gestures.js';
import { handCartoon } from './hands.js';
import { t, el, attr, tip, onVoice } from './i18n.js';
import { sound } from './sound.js';

const FACE_TURNS = ['F', "F'", 'R', "R'", 'L', "L'", 'B', "B'"];
const keyLabel = (g) => g.keyLabel ?? g.key.toUpperCase();
const TIP_KEY = 'rubik-drag-tip-2'; // set once the "drag a row" tip has been seen. Bump it when the controls change.
const tipSeen = () => { try { return !!localStorage.getItem(TIP_KEY); } catch { return true; } };
const QUARTERS = (m) => (m.endsWith('2') ? 2 : m.endsWith("'") ? 3 : 1);
const GIZMO_FACES = ['top', 'right', 'front', 'bottom', 'left', 'back']; // same order as the cube's U R F D L B

export function gestureButton(id, { tag = 'button', cls = 'gbtn' } = {}) {
  const g = GESTURES[id];
  return `<${tag} class="${cls}" data-moves="${g.moves}" data-g="${id}" style="--c:${COLOR_HEX[g.color]}" ${tag === 'button' ? 'type="button"' : ''}>
    ${handCartoon(g.moves, g.color)}
    <span class="gname">${g.name}${g.arrow ? ` <span class="garrow">${g.arrow}</span>` : ''}</span>
    <code>${g.moves}</code><kbd>${keyLabel(g)}</kbd></${tag}>`;
}

export class Stage {
  // opts: state, pad:[gesture ids], faces:bool, net:bool, keys:{key: fn} extra shortcuts,
  //   slices:false          dragging a middle slice does nothing (pages whose solver needs yellow on top)
  //   onMove(stage, info)   every move. info.hand is true for a single turn made by dragging the
  //                         cube, and info.named is the gesture those drags just finished, if any.
  constructor(root, opts) {
    this.el = root;
    this.opts = { pad: [], faces: false, net: true, ...opts };
    this.state = opts.state.slice();
    this.history = [];
    this.hand = []; // turns made by dragging, newest last: [{ m, at: index in history }]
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
        </div>
        <button type="button" class="gizmo" data-act="gizmo" ${tip('stage.gizmo.tip')}>
          <span class="gizmo-scene" aria-hidden="true"><span class="gizmo-cube">${GIZMO_FACES.map((f) => `<i class="gz-${f}"></i>`).join('')}</span></span>
          ${el('span', 'stage.gizmo', undefined, 'class="gizmo-label"')}
        </button>
        <div class="hand-pop" aria-live="polite" hidden></div>
        ${tipSeen() ? '' : `<div class="hand-tip"><span class="prompt" aria-hidden="true">☝</span>${el('span', 'hand.tip')}${el('button', 'hand.tip.ok', undefined, 'type="button" class="tool" data-act="tip"')}</div>`}
        ${el('p', 'stage.drag', undefined, 'class="drag-tip"')}
      </div>
      <div class="stage-side"><div class="slot-coach"></div>${this.opts.net ? '<div class="net-box"></div>' : ''}</div>
      <div class="pad"></div>`;
    const gizmoCube = root.querySelector('.gizmo-cube');
    this.cube = new Cube3D(root.querySelector('.cube-canvas'), {
      state: this.state,
      slices: this.opts.slices !== false,
      onTurn: (m, ms) => sound.turn(m, ms),
      // A turn made by dragging is a real move: same path as a button press.
      onHand: (m) => this.do(m, { user: true, hand: true }),
      onView: (yaw, pitch) => { gizmoCube.style.transform = `rotateX(${-pitch}rad) rotateY(${-yaw}rad)`; },
    });
    this.#gizmo(root.querySelector('.gizmo'));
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
      else if (b.dataset.act === 'tip') this.#tipDone();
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
    clearTimeout(this.popTimer);
    this.offVoice();
    this.cube.dispose();
  }

  setPad(ids, faces = false) {
    let html = ids.map((id) => gestureButton(id)).join('');
    if (faces) {
      html += `<div class="facepad">${FACE_TURNS.map((m) => `<button type="button" class="fbtn" data-moves="${m}"><span>${turnWords(m)}</span><code>${m}</code><kbd>${m.endsWith("'") ? '⇧' : ''}${m[0]}</kbd></button>`).join('')}</div>`;
    }
    if (html) html = `${el('p', 'pad.or', undefined, 'class="pad-or"')}${html}`;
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

  // Show the "drag here" arrow on the cube for the next single turn, and light
  // up the button that does the same thing. Pass nothing to clear both.
  hint(move, button = move) {
    this.cube.setHint(move || null);
    this.point(button || null);
  }

  // The next single turn that would carry on `moves`, given what the hands just did.
  nextByHand(moves) {
    return hintAt(moves, handProgress(this.hand.map((h) => h.m), moves));
  }

  // The little cube in the corner: drag it to look around, tap it to reset.
  #gizmo(btn) {
    let last = null, moved = 0;
    btn.addEventListener('pointerdown', (e) => {
      last = [e.clientX, e.clientY]; moved = 0;
      try { btn.setPointerCapture(e.pointerId); } catch { /* fine */ }
    });
    btn.addEventListener('pointermove', (e) => {
      if (!last) return;
      const dx = e.clientX - last[0], dy = e.clientY - last[1];
      moved += Math.abs(dx) + Math.abs(dy);
      last = [e.clientX, e.clientY];
      // It is small, so a little drag goes a long way.
      if (moved > 5) this.cube.orbitBy(dx, dy, 0.024);
    });
    const up = (e) => {
      if (last && moved <= 5 && e.type === 'pointerup') this.cube.resetView();
      last = null;
    };
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', up);
    // Keyboard: Enter resets, arrows look around.
    btn.addEventListener('click', (e) => { if (e.detail === 0) this.cube.resetView(); });
    btn.addEventListener('keydown', (e) => {
      const step = { ArrowLeft: [-30, 0], ArrowRight: [30, 0], ArrowUp: [0, -30], ArrowDown: [0, 30] }[e.key];
      if (!step) return;
      e.preventDefault(); e.stopPropagation();
      this.cube.orbitBy(step[0], step[1], 0.012);
    });
  }

  #tipDone() {
    try { localStorage.setItem(TIP_KEY, '1'); localStorage.removeItem('rubik-drag-tip'); } catch { /* private mode: fine */ }
    this.el.querySelector('.hand-tip')?.remove();
  }

  // Keep track of what the hands are spelling. Opposite turns cancel, and two
  // of the same join up, so "U U" reads as the U2 in a Big Righty.
  #byHand(m) {
    const last = this.hand[this.hand.length - 1];
    if (last && last.m[0] === m[0]) {
      const q = (QUARTERS(last.m) + QUARTERS(m)) % 4;
      if (q) last.m = m[0] + ['', '', '2', "'"][q]; else this.hand.pop();
    } else this.hand.push({ m, at: this.history.length - 1 });
    if (this.hand.length > 16) this.hand.shift();
    const g = spotGesture(this.hand.map((h) => h.m));
    if (g && g.moves.includes(' ')) {
      const n = g.moves.split(' ').length;
      // Fold the single turns into one history entry, so Undo takes back the whole move.
      const at = this.hand[this.hand.length - n].at;
      const parts = this.history.splice(at);
      this.history.push({ before: parts[0].before, moves: parts.map((p) => p.moves).join(' '), hand: true, gesture: g.id });
      for (const h of this.hand) if (h.at > at) h.at = at;
    }
    return g;
  }

  // "Righty!" Tell the user the name of what their hands just did.
  #cheer(g, big) {
    const pop = this.el.querySelector('.hand-pop');
    const name = `${g.name}${g.arrow ? ` ${g.arrow}` : ''}`;
    pop.innerHTML = `<b style="--c:${COLOR_HEX[g.color]}">${t('hand.pop', { name })}</b><small>${t(big ? 'hand.named' : 'hand.named.small', { name: g.name })}</small>`;
    pop.hidden = false;
    pop.classList.toggle('big', big);
    pop.classList.remove('go');
    void pop.offsetWidth; // restart the animation
    pop.classList.add('go');
    clearTimeout(this.popTimer);
    this.popTimer = setTimeout(() => { pop.hidden = true; }, big ? 2400 : 1500);
    if (big) setTimeout(() => sound.named(), 140);
  }

  do(moves, info = {}) {
    const before = this.state;
    this.state = apply(this.state, moves);
    this.history.push({ before, moves, hand: !!info.hand });
    const p = this.cube.play(moves, { ms: info.ms ?? this.ms });
    // A chime when the piece you were watching lands in its home.
    const watched = this.spot.focus.length <= 2 ? this.spot.focus : [];
    if (watched.some((id) => !pieceSolved(before, id) && pieceSolved(this.state, id))) p.then(() => sound.chime());
    this.#paint(false);
    let named = null;
    if (info.hand) { this.#tipDone(); named = this.#byHand(moves); } else this.hand = [];
    this.opts.onMove?.(this, { moves, before, ...info, named });
    if (named) this.#cheer(named, named.moves.includes(' '));
    return p;
  }

  undo() {
    const last = this.history.pop();
    if (!last) return;
    this.state = last.before;
    this.hand = [];
    sound.boop();
    this.cube.play(inverse(last.moves), { ms: 110 });
    this.#paint(false);
    this.opts.onMove?.(this, { moves: inverse(last.moves), undo: true, undone: last.moves, hand: last.hand, gesture: last.gesture });
  }

  // Take back without telling anyone (the solve-along player steps backward this way).
  rewind(moves, ms = 110) {
    this.state = apply(this.state, inverse(moves));
    this.hand = [];
    this.#paint(false);
    return this.cube.play(inverse(moves), { ms });
  }

  reset(state) {
    this.state = state.slice();
    this.history = [];
    this.hand = [];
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
    // The little cube wears the same colors as the big one.
    GIZMO_FACES.forEach((f, i) => { this.el.querySelector(`.gz-${f}`).style.background = COLOR_HEX[center(this.state, i)]; });
    if (this.netEl) {
      const focus = on ? pieceStickers(this.state, s.focus) : [];
      let lit = null;
      if (on && s.dim) lit = [...focus, ...pieceStickers(this.state, s.lit), 4, 13, 22, 31, 40, 49];
      this.netEl.innerHTML = netSVG(this.state, { lit, focus, home: on ? slotStickers(s.home) : [] });
    }
  }
}
