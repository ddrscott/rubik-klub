// The 3D cube. Stickers are recolored from the cube state after every turn,
// so the picture can never drift away from the model.
//
// Hands (js/dragmap.js decides what a touch means, by where it starts):
//   a sticker        its row or column turns, locked to one direction
//   a center sticker that face spins; the center is a twist knob
//   two fingers      twisting spins the face under them, sliding moves the camera
//   the ring         the turntable under the cube turns the whole cube (y)
//   empty space      moves the camera
// Whatever is grabbed follows the finger, and on release it snaps and the move
// is handed to onHand so it goes through the same path as a button press.

import * as THREE from 'three';
import { diag } from './diag.js';
import { Drag, TwoFinger, TableDrag, TABLE, TUNING, pickSticker, pickTable, hintFor } from './dragmap.js';
import { STICKERS, MOVE_DEFS, inLayer, move as applyMove, parse, COLOR_HEX, pieceStickers, slotStickers, findPiece } from './cube.js';

export const SPOT = '#FF3DAE'; // the highlighter color. Not a cube color on purpose.
const BODY = 0x23212b;
const INK = 0x2b2a33;
const QUARTER = Math.PI / 2;
const GRAY = new THREE.Color('#bdb6aa');

function roundedSquare(size, r) {
  const h = size / 2, s = new THREE.Shape();
  s.moveTo(-h + r, -h);
  s.lineTo(h - r, -h); s.quadraticCurveTo(h, -h, h, -h + r);
  s.lineTo(h, h - r); s.quadraticCurveTo(h, h, h - r, h);
  s.lineTo(-h + r, h); s.quadraticCurveTo(-h, h, -h, h - r);
  s.lineTo(-h, -h + r); s.quadraticCurveTo(-h, -h, -h + r, -h);
  return new THREE.ShapeGeometry(s, 4);
}

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const rotAxis = (p, a, angle) => new THREE.Vector3(...p).applyAxisAngle(new THREE.Vector3(...a), angle);
const amount = (m) => (m.endsWith('2') ? 2 : m.endsWith("'") ? -1 : 1);

// Where a piece travels while `moves` are done. A list of points, cubie units.
export function piecePath(state, pieceId, moves, samples = 7) {
  const slot = findPiece(state, pieceId);
  if (!slot) return [];
  let pos = slot.pos.slice(), moved = false;
  const pts = [new THREE.Vector3(...pos)];
  for (const m of parse(moves)) {
    const def = MOVE_DEFS[m[0]];
    if (!inLayer(m[0], pos)) continue;
    moved = true;
    const total = (-Math.PI / 2) * amount(m), n = samples * Math.abs(amount(m));
    let p;
    for (let k = 1; k <= n; k++) pts.push((p = rotAxis(pos, def.axis, (total * k) / n)));
    pos = [Math.round(p.x), Math.round(p.y), Math.round(p.z)];
  }
  return moved ? pts : [];
}

// ---- "Drag here" arrows ------------------------------------------------------
// Flat shapes drawn in a face's own plane: x and y run along the face, z is out.
function flat(tris) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flatMap(([x, y]) => [x, y, 0]), 3));
  return g;
}
// A straight arrow from (-len/2, 0) to (len/2, 0). `fat` grows it into its own outline.
function lineArrow(len, heads, fat = 0) {
  const w = 0.1 + fat, hw = 0.3 + fat * 1.6, hl = 0.42, h = len / 2;
  const tris = [[-h - fat, -w], [h - hl, -w], [h - hl, w], [-h - fat, -w], [h - hl, w], [-h - fat, w]];
  for (let k = 0; k < heads; k++) {
    const x = h - k * 0.36;
    tris.push([x - hl - fat, -hw], [x + fat * 1.8, 0], [x - hl - fat, hw]);
  }
  return flat(tris);
}
// An arrow bent around the origin from angle a0 to a1 at radius r.
function arcArrow(r, a0, a1, heads, fat = 0) {
  const w = 0.1 + fat, hw = 0.3 + fat * 1.6, s = Math.sign(a1 - a0), hl = 0.42 / r;
  const tris = [], n = 40, end = a1 - s * hl, begin = a0 - (s * fat) / r;
  const pt = (rad, a) => [rad * Math.cos(a), rad * Math.sin(a)];
  for (let i = 0; i < n; i++) {
    const p = begin + ((end - begin) * i) / n, q = begin + ((end - begin) * (i + 1)) / n;
    tris.push(pt(r - w, p), pt(r + w, p), pt(r + w, q), pt(r - w, p), pt(r + w, q), pt(r - w, q));
  }
  for (let k = 0; k < heads; k++) {
    const a = a1 - s * k * (0.36 / r);
    tris.push(pt(r - hw, a - s * hl - (s * fat) / r), pt(r + hw, a - s * hl - (s * fat) / r), pt(r, a + (s * fat * 1.8) / r));
  }
  return flat(tris);
}

export class Cube3D {
  constructor(el, { state, yaw = 0.62, pitch = 0.48, labels = true, zoom = 1, onTurn = null, onHand = null, onView = null, hands = true, slices = true } = {}) {
    this.el = el;
    this.onTurn = onTurn; // called as each turn starts animating: (move, ms)
    this.onHand = onHand; // called when a drag commits a move: (move). The listener is expected to play() it.
    this.onView = onView; // called when the camera moves: (yaw, pitch)
    this.hands = hands;
    this.slices = slices; // false: dragging a middle slice (M, E, S) does nothing
    this.knob = { hover: -1, held: -1, flash: 0 }; // which center sticker's twist ring is lit
    this.grab = null; // the drag in progress, if it started on a sticker
    this.handoff = null;
    this.hint = { move: null, key: '', group: null };
    this.state = state.slice();
    this.home = { yaw, pitch };
    this.yaw = yaw; this.pitch = pitch; this.zoom = zoom;
    this.spot = { focus: [], home: [], lit: [], dim: false, trail: null };
    this.queue = [];
    this.current = null;
    this.speed = 1;

    // Phones (Scott's Android in particular) have drawn a blank three.js canvas
    // with MSAA on or a high-performance GPU request, so touch devices get
    // neither. Desktop keeps the smooth edges.
    const touch = !matchMedia('(pointer: fine)').matches;
    let renderer;
    try {
      renderer = this.renderer = new THREE.WebGLRenderer({ antialias: !touch, alpha: true, powerPreference: 'default' });
    } catch (err) {
      this.failed = true;
      diag.error('WebGL renderer failed: ' + (err?.message || err));
      el.innerHTML = '<div class="cube-fail">This browser won\'t draw the 3D cube.<br><small>Try another browser, or add <b>?diag=1</b> to the address and send Scott a screenshot.</small></div>';
      // Hand back a stand-in so the rest of the page keeps working without a picture.
      const self = this;
      return new Proxy(this, {
        get(t, k) {
          if (k === 'busy') return false;
          if (k in t && typeof t[k] !== 'function') return t[k];
          return (...a) => { if (k === 'setState') self.state = a[0].slice(); return Promise.resolve(); };
        },
      });
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, touch ? 1.5 : 2));
    el.appendChild(renderer.domElement);
    renderer.domElement.style.touchAction = 'none';
    renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault(); // lets the browser give the context back
      diag.error('WebGL context lost');
      el.classList.add('cube-lost');
    });
    renderer.domElement.addEventListener('webglcontextrestored', () => {
      diag.log('WebGL context restored');
      el.classList.remove('cube-lost');
      this.#recolor();
    });
    diag.track(this);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    this.root = new THREE.Group();
    this.pivot = new THREE.Group();
    this.scene.add(this.root, this.pivot);

    // 27 cubies with stickers on their outside faces.
    const body = new THREE.BoxGeometry(0.97, 0.97, 0.97);
    const bodyMat = new THREE.MeshBasicMaterial({ color: BODY });
    const stickerGeo = roundedSquare(0.84, 0.13);
    const rimGeo = roundedSquare(0.99, 0.16);
    this.cubies = new Map();
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.userData.pos = [x, y, z];
      g.add(new THREE.Mesh(body, bodyMat));
      this.root.add(g);
      this.cubies.set(`${x},${y},${z}`, g);
    }
    this.stickers = STICKERS.map((s) => {
      const n = new THREE.Vector3(...s.normal);
      const mesh = new THREE.Mesh(stickerGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
      mesh.position.copy(n).multiplyScalar(0.492);
      mesh.lookAt(n.clone().multiplyScalar(2));
      const rim = new THREE.Mesh(rimGeo, new THREE.MeshBasicMaterial({ color: SPOT }));
      rim.position.copy(n).multiplyScalar(0.488);
      rim.lookAt(n.clone().multiplyScalar(2));
      rim.visible = false;
      this.cubies.get(s.pos.join(',')).add(rim, mesh);
      return { mesh, rim };
    });

    // Twist rings on the six centers: grab a center and circle to spin its face.
    // Faint all the time, bright under the mouse or a finger.
    const knobTex = canvasTexture(128, 128, (c) => {
      c.translate(64, 64);
      c.strokeStyle = c.fillStyle = '#2b2a33'; c.lineWidth = 9; c.lineCap = 'round';
      for (const turn of [0, Math.PI]) {
        c.save(); c.rotate(turn);
        c.beginPath(); c.arc(0, 0, 38, -2.5, -0.75); c.stroke();
        c.rotate(-0.75); c.translate(38, 0);
        c.beginPath(); c.moveTo(-15, -6); c.lineTo(15, -6); c.lineTo(0, 17); c.closePath(); c.fill();
        c.restore();
      }
    });
    this.knobs = STICKERS.map((s, i) => {
      if (i % 9 !== 4 || !hands) return null;
      const n = new THREE.Vector3(...s.normal);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.66), new THREE.MeshBasicMaterial({ map: knobTex, transparent: true, opacity: 0.25, depthWrite: false }));
      m.position.copy(n).multiplyScalar(0.497);
      m.lookAt(n.clone().multiplyScalar(2));
      this.cubies.get(s.pos.join(',')).add(m);
      return m;
    });

    // Dashed outlines that mark a home slot. They stay put while layers turn.
    const frameTex = canvasTexture(128, 128, (c) => {
      c.strokeStyle = SPOT; c.lineWidth = 16; c.setLineDash([26, 14]); c.lineJoin = 'round';
      c.strokeRect(12, 12, 104, 104);
    });
    this.ghosts = STICKERS.map((s) => {
      const n = new THREE.Vector3(...s.normal);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 1.02), new THREE.MeshBasicMaterial({ map: frameTex, transparent: true, depthWrite: false }));
      m.position.set(...s.pos).addScaledVector(n, 0.53);
      m.lookAt(m.position.clone().add(n));
      m.visible = false;
      this.scene.add(m);
      return m;
    });

    if (labels) {
      const tex = canvasTexture(512, 160, (c, w, h) => {
        c.fillStyle = '#2b2a33'; c.beginPath(); c.roundRect(8, 8, w - 16, h - 16, 60); c.fill();
        c.fillStyle = '#fff'; c.font = '900 92px Fredoka, ui-rounded, "Arial Rounded MT Bold", system-ui, sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('FRONT', w / 2, h / 2 + 6);
      });
      const label = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.72), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide }));
      label.rotation.x = -Math.PI / 2;
      label.position.set(0, -1.52, 2.55);
      this.scene.add(label);
      // The font may load after the first paint; redraw the label once it has.
      document.fonts?.ready.then(() => { tex.needsUpdate = true; });
    }

    // The turntable under the cube. Four-way symmetric, so snapping it back
    // after a quarter turn doesn't show.
    const tableTex = canvasTexture(512, 512, (c, w) => {
      const px = w / (TABLE.outer * 2 + 0.2), mid = w / 2;
      c.translate(mid, mid);
      c.beginPath(); c.arc(0, 0, TABLE.outer * px, 0, Math.PI * 2); c.arc(0, 0, TABLE.inner * px, 0, Math.PI * 2, true);
      c.fillStyle = '#f6ead0'; c.fill('evenodd');
      c.strokeStyle = '#2b2a33'; c.lineWidth = 5;
      for (const r of [TABLE.outer, TABLE.inner]) { c.beginPath(); c.arc(0, 0, r * px - (r === TABLE.outer ? 3 : -3), 0, Math.PI * 2); c.stroke(); }
      // Little chevrons pointing both ways round, so it reads as something you spin.
      const r = ((TABLE.outer + TABLE.inner) / 2) * px;
      c.lineWidth = 7; c.lineCap = 'round'; c.lineJoin = 'round';
      for (let q = 0; q < 4; q++) {
        c.save(); c.rotate((q * Math.PI) / 2 + Math.PI / 4); c.translate(0, r);
        for (const d of [-1, 1]) { c.beginPath(); c.moveTo(d * 18, -11); c.lineTo(d * 31, 0); c.lineTo(d * 18, 11); c.stroke(); }
        c.beginPath(); c.arc(0, 0, 4, 0, Math.PI * 2); c.fillStyle = '#2b2a33'; c.fill();
        c.restore();
      }
    });
    const size = TABLE.outer * 2 + 0.2;
    this.table = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: tableTex, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide }));
    this.table.rotation.x = -Math.PI / 2;
    this.table.position.y = TABLE.y;
    this.tableSpin = new THREE.Group(); // turns with the cube while a y move is under way
    this.tableSpin.add(this.table);
    this.table.visible = hands;
    this.scene.add(this.tableSpin);

    this.trail = new THREE.Group();
    this.hintBox = new THREE.Group();
    this.scene.add(this.trail, this.hintBox);
    this.ray = new THREE.Raycaster();

    this.#pointers(renderer.domElement);
    this.ro = new ResizeObserver(() => this.#resize());
    this.ro.observe(el);
    this.#resize();
    this.#recolor();
    this.alive = true;
    const loop = (t) => {
      if (!this.alive) return;
      this.#tick(t);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  dispose() {
    diag.untrack(this);
    this.alive = false;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.#flush();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }

  get busy() { return !!this.current || !!this.grab || this.queue.length > 0; }

  // Jump straight to a state. Drops anything still animating.
  setState(state) {
    this.#flush();
    this.state = state.slice();
    this.#recolor();
  }

  // Animate moves. Resolves when they have all been shown.
  play(moves, { ms = 230 } = {}) {
    const list = parse(moves);
    if (!list.length) return Promise.resolve();
    // A button press beats a half-finished drag.
    if (this.grab) this.#dropGrab();
    return new Promise((done) => {
      list.forEach((m, i) => {
        const item = { m, ms, done: i === list.length - 1 ? done : null };
        // The move a drag just let go of: carry on from where the finger left the layer.
        if (i === 0 && this.handoff?.m === m) { Object.assign(item, { hand: true, from: this.handoff.from, to: this.handoff.to }); this.handoff = null; }
        this.queue.push(item);
      });
    });
  }

  // { focus:[piece ids], home:[slot ids], lit:[piece ids kept in color], dim:bool, trail:"moves" }
  // Waits its turn behind any moves still playing, so the light follows the action.
  setSpotlight(spot) {
    const s = { focus: [], home: [], lit: [], dim: false, trail: null, ...spot };
    if (this.busy) this.queue.push({ spot: s });
    else { this.spot = s; this.#recolor(); }
  }

  // Show a "drag here" arrow for one move ("R'", "F2", "y"), or null for none.
  // Like the spotlight, it waits behind any moves still playing.
  setHint(move) {
    if (this.busy) this.queue.push({ hint: move || null });
    else this.hint.move = move || null;
  }

  // Swing the camera by a drag of (dx, dy) pixels.
  orbitBy(dx, dy, k = 0.009) {
    this.target = null;
    this.yaw -= dx * k;
    this.pitch = Math.max(-1.25, Math.min(1.25, this.pitch + dy * k));
  }

  resetView() { this.target = { ...this.home }; }
  peekUnder() { this.target = { yaw: this.home.yaw, pitch: this.pitch < 0 ? this.home.pitch : -0.55 }; }

  #flush() {
    if (this.current) this.#finish(false);
    for (const q of this.queue) { if (q.spot) this.spot = q.spot; if ('hint' in q) this.hint.move = q.hint; q.done?.(); }
    this.queue = [];
    this.grab = null;
    this.handoff = null;
    this.#emptyPivot();
  }

  // Put every cubie the pivot is holding back in its slot, unturned.
  #emptyPivot() {
    this.pivot.quaternion.identity();
    for (const c of [...this.pivot.children]) {
      this.root.add(c);
      c.position.set(...c.userData.pos);
      c.quaternion.identity();
    }
  }

  #layer(base) {
    const group = [...this.cubies.values()].filter((c) => inLayer(base, c.userData.pos));
    for (const c of group) this.pivot.add(c);
    return group;
  }

  // item is { m, ms } for a played move, plus { hand, from, to } when a drag
  // let go of it part way, or { back, base, from, to } for a drag springing
  // back without making a move. Angles are pivot angles in radians.
  #start(item, quiet = false) {
    const base = item.back ? item.base : item.m[0], def = MOVE_DEFS[base];
    const group = this.#layer(base);
    const from = item.from ?? 0, to = item.to ?? -QUARTER * amount(item.m);
    let dur;
    if (item.hand || item.back) dur = Math.max(70, Math.min(260, (170 * Math.abs(to - from)) / QUARTER));
    else {
      const hurry = 1 + Math.min(this.queue.length, 12) * 0.25;
      dur = (item.ms * (Math.abs(amount(item.m)) === 2 ? 1.5 : 1)) / hurry / this.speed;
    }
    this.current = { ...item, group, axis: new THREE.Vector3(...def.axis), from, angle: to, t0: null, dur };
    // A snap is short, so the click lands as the layer seats.
    if (!item.back && !quiet) this.onTurn?.(item.m, dur);
  }

  #finish(recolor = true) {
    const cur = this.current;
    this.#emptyPivot();
    if (cur.m) this.state = applyMove(this.state, cur.m);
    this.current = null;
    if (recolor) this.#recolor();
    cur.done?.();
  }

  // Finish snapping layers right now, so a new drag can start on a cube at
  // rest. Says no if a played move (a button, the solve-along) is still going.
  #settle() {
    const items = [this.current, ...this.queue].filter(Boolean);
    if (items.some((q) => q.m && !q.hand)) return false;
    if (this.current) this.#finish(false);
    while (this.queue.length) {
      const item = this.queue.shift();
      if (item.spot) this.spot = item.spot;
      else if ('hint' in item) this.hint.move = item.hint;
      else { this.#start(item, true); this.#finish(false); }
    }
    if (items.length) this.#recolor();
    return true;
  }

  #tick(t) {
    while (!this.current && !this.grab && this.queue.length) {
      const item = this.queue.shift();
      if (item.spot) { this.spot = item.spot; this.#recolor(); continue; }
      if ('hint' in item) { this.hint.move = item.hint; continue; }
      this.#start(item);
    }
    if (this.current) {
      const cur = this.current;
      cur.t0 ??= t;
      const p = Math.min(1, (t - cur.t0) / cur.dur);
      // Played moves ease in and out. A layer let go by a finger is already moving, so it only eases out.
      const e = cur.hand || cur.back ? 1 - Math.pow(1 - p, 3) : p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      this.pivot.quaternion.setFromAxisAngle(cur.axis, cur.from + (cur.angle - cur.from) * e);
      if (p >= 1) this.#finish();
    }
    // The turntable rides along with a whole-cube turn, then is back where it began.
    const turning = this.current ? (this.current.back ? this.current.base : this.current.m[0]) : this.grab?.base;
    if (turning === 'y') this.tableSpin.quaternion.copy(this.pivot.quaternion); else this.tableSpin.quaternion.identity();
    if (this.target) {
      this.yaw += (this.target.yaw - this.yaw) * 0.18;
      this.pitch += (this.target.pitch - this.pitch) * 0.18;
      if (Math.abs(this.target.yaw - this.yaw) + Math.abs(this.target.pitch - this.pitch) < 0.002) this.target = null;
    }
    // Twist rings: bright on the center being pointed at or held, and on all of
    // them for a moment after the first touch, so the knobs get noticed.
    this.knobs.forEach((k, i) => {
      if (!k) return;
      const f = (i / 9) | 0;
      const want = f === this.knob.held || f === this.knob.hover ? 0.95 : t < this.knob.flash ? 0.7 : 0.25;
      k.material.opacity += (want - k.material.opacity) * 0.2;
    });
    // Pulse the highlighter.
    const pulse = 0.5 + 0.5 * Math.sin(t / 220);
    for (const s of this.stickers) if (s.rim.visible) s.rim.scale.setScalar(1 + pulse * 0.07);
    for (const g of this.ghosts) if (g.visible) g.material.opacity = 0.55 + pulse * 0.45;
    // Some phones never fire ResizeObserver after the first layout. Check the box every frame.
    if (this.needsResize || !this.size || this.size[0] !== this.el.clientWidth || this.size[1] !== this.el.clientHeight) this.#resize();
    if (!Number.isFinite(this.yaw) || !Number.isFinite(this.pitch)) { this.yaw = this.home.yaw; this.pitch = this.home.pitch; }
    const r = 13.5 / this.zoom, cp = Math.cos(this.pitch);
    this.camera.position.set(r * Math.sin(this.yaw) * cp, r * Math.sin(this.pitch), r * Math.cos(this.yaw) * cp);
    this.camera.lookAt(0, -0.1, 0);
    if (this.onView && (this.seenYaw !== this.yaw || this.seenPitch !== this.pitch)) {
      this.seenYaw = this.yaw; this.seenPitch = this.pitch;
      this.onView(this.yaw, this.pitch);
    }
    this.#drawHint(t);
    this.renderer.render(this.scene, this.camera);
  }

  // The arrow sits on whichever face you can see best, so it is rebuilt when
  // the move changes or the camera swings round to another face.
  #drawHint(t) {
    const h = this.hint;
    const spec = h.move ? hintFor(h.move, this.camera.position.toArray()) : null;
    const key = spec ? `${h.move}|${spec.kind}|${spec.normal}|${spec.kind === 'ring' ? Math.round(this.yaw * 4) : ''}` : '';
    if (key !== h.key) {
      h.key = key;
      for (const o of [...this.hintBox.children]) { o.geometry.dispose(); o.children[0].material.dispose(); this.hintBox.remove(o); }
      h.dot = null;
      if (spec) this.#buildHint(spec);
    }
    if (!h.dot) return;
    // A finger-sized dot runs along the arrow, over and over.
    const p = ((t ?? 0) % 1700) / 1250;
    const on = p <= 1;
    h.dot.visible = h.rim.visible = on;
    if (!on) return;
    const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
    const [x, y] = h.along(e);
    const fade = Math.min(1, p * 5, (1 - p) * 5);
    for (const o of [h.dot, h.rim]) { o.position.set(x, y, o.position.z); o.material.opacity = fade; }
  }

  #buildHint(spec) {
    const h = this.hint;
    const n = new THREE.Vector3(...spec.normal);
    const heads = spec.twice ? 2 : 1;
    let xdir, origin, shapes, along;
    if (spec.kind === 'line') {
      xdir = new THREE.Vector3(...spec.dir);
      origin = new THREE.Vector3(...spec.from).add(new THREE.Vector3(...spec.to)).multiplyScalar(0.5).addScaledVector(n, 0.5);
      shapes = (fat) => lineArrow(2.5, heads, fat);
      along = (e) => [-1.1 + 1.9 * e, 0];
    } else {
      // Any in-plane x will do; the arc is drawn by angle. Turn > 0 is clockwise from outside.
      const i = spec.normal.findIndex((v) => v !== 0);
      const u = [0, 0, 0]; u[(i + 1) % 3] = 1;
      xdir = new THREE.Vector3(...u);
      const ring = spec.kind === 'ring';
      const table = ring && spec.normal[1] === 1;
      const r = table ? (TABLE.inner + TABLE.outer) / 2 : ring ? 1.9 : 0.98;
      // A whole-cube turn is drawn on the turntable, on the camera's side.
      origin = table ? new THREE.Vector3(0, TABLE.y, 0) : n.clone().multiplyScalar(ring ? 2.1 : 1.5);
      const ydir = n.clone().cross(xdir);
      const cam = this.camera.position;
      const mid = ring ? Math.atan2(cam.dot(ydir), cam.dot(xdir)) : Math.PI / 2;
      const half = ring ? 0.62 : 2.2;
      const a0 = mid + spec.turn * half, a1 = mid - spec.turn * half;
      shapes = (fat) => arcArrow(r, a0, a1, heads, fat);
      along = (e) => { const a = a0 + (a1 - a0) * 0.9 * e; return [r * Math.cos(a), r * Math.sin(a)]; };
    }
    const basis = new THREE.Matrix4().makeBasis(xdir, n.clone().cross(xdir), n);
    const add = (geo, color, z, order, opacity = 1) => {
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, depthTest: false, transparent: true, opacity }));
      const holder = new THREE.Group();
      mesh.position.z = z;
      mesh.renderOrder = order;
      // Each mesh rides in the face's frame: local x/y on the face, z out of it.
      holder.add(mesh);
      holder.quaternion.setFromRotationMatrix(basis);
      holder.position.copy(origin);
      holder.geometry = geo; // so clearing the box can dispose it
      this.hintBox.add(holder);
      return mesh;
    };
    add(shapes(0.07), 0xffffff, 0.05, 6);
    add(shapes(0), INK, 0.06, 7);
    h.rim = add(new THREE.CircleGeometry(0.3, 28), INK, 0.07, 8);
    h.dot = add(new THREE.CircleGeometry(0.22, 28), SPOT, 0.08, 9);
    h.along = along;
  }

  #recolor() {
    const { focus, home, lit, dim, trail } = this.spot;
    const focusSet = new Set(pieceStickers(this.state, focus));
    const litSet = new Set(pieceStickers(this.state, lit));
    const homeSet = new Set(slotStickers(home));
    const c = new THREE.Color();
    this.stickers.forEach((s, i) => {
      c.set(COLOR_HEX[this.state[i]]);
      const isCenter = i % 9 === 4;
      if (dim && !focusSet.has(i) && !litSet.has(i) && !isCenter) c.lerp(GRAY, 0.8);
      s.mesh.material.color.copy(c);
      s.rim.visible = focusSet.has(i);
      this.ghosts[i].visible = homeSet.has(i);
    });
    this.#drawTrail(trail && focus.length ? piecePath(this.state, focus[0], trail) : []);
  }

  #drawTrail(pts) {
    for (const o of [...this.trail.children]) { o.geometry.dispose(); this.trail.remove(o); }
    if (pts.length < 2) return;
    const mat = (this.trailMat ??= new THREE.MeshBasicMaterial({ color: SPOT, transparent: true, opacity: 0.9, depthTest: false }));
    // Float the trail a little outside the cube so it reads as a path, not a crack.
    const out = pts.map((p) => p.clone().multiplyScalar(1.32));
    const curve = new THREE.CatmullRomCurve3(out, false, 'centripetal');
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(24, out.length * 3), 0.045, 8), mat);
    const start = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), mat);
    start.position.copy(out[0]);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.36, 14), mat);
    const end = out[out.length - 1], dir = curve.getTangent(1).normalize();
    tip.position.copy(end);
    tip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    for (const o of [tube, start, tip]) { o.renderOrder = 5; this.trail.add(o); }
  }

  #resize() {
    const w = this.el.clientWidth, h = this.el.clientHeight;
    // Android can report a 0 x 0 box mid-layout. A NaN aspect draws nothing,
    // silently, so keep the last good size and let the next frame try again.
    if (!(w > 0 && h > 0)) { this.needsResize = true; return; }
    this.needsResize = false;
    this.size = [w, h];
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.camera.aspect = w / h;
    // Keep the whole cube in view when the box is tall and narrow.
    this.camera.fov = w / h < 1 ? Math.min(60, 30 / (w / h)) : 30;
    this.camera.updateProjectionMatrix();
  }

  #pick(x, y, knob) {
    const [w, h] = this.size ?? [0, 0];
    if (!w || !h) return null;
    this.ray.setFromCamera(new THREE.Vector2((x / w) * 2 - 1, 1 - (y / h) * 2), this.camera);
    return pickSticker(this.ray.ray.origin.toArray(), this.ray.ray.direction.toArray(), knob);
  }

  #table(x, y) {
    const [w, h] = this.size ?? [0, 0];
    if (!w || !h) return null;
    this.ray.setFromCamera(new THREE.Vector2((x / w) * 2 - 1, 1 - (y / h) * 2), this.camera);
    return pickTable(this.ray.ray.origin.toArray(), this.ray.ray.direction.toArray());
  }

  // Let go of a drag without making a move, instantly.
  #dropGrab() {
    this.grab = null;
    this.knob.held = -1;
    if (!this.current) this.#emptyPivot();
  }

  #dragTo(x, y, t) {
    const g = this.grab;
    let r;
    if (g.table) {
      // The turntable: follow the angle under the finger once it has really moved.
      const at = this.#table(x, y);
      if (!at || (!g.base && Math.hypot(x - g.start[0], y - g.start[1]) < g.slop)) return;
      r = g.drag.move(at.angle, t);
    } else r = g.drag.move(x, y, t);
    this.#follow(g, r);
  }

  // Put the layer a drag is holding where the drag says it is.
  #follow(g, r) {
    if (r.base !== g.base) {
      // The drag left the dead zone and picked its layer.
      this.#emptyPivot();
      g.base = r.base;
      if (r.base) { this.#layer(r.base); g.axis = new THREE.Vector3(...MOVE_DEFS[r.base].axis); }
    }
    if (g.base) this.pivot.quaternion.setFromAxisAngle(g.axis, -r.turn * QUARTER);
  }

  // The finger lifted: snap to the nearest quarter turn and report the move.
  #release(t, cancelled) {
    const g = this.grab;
    this.grab = null;
    this.knob.held = -1;
    const r = g.drag.end(t);
    if (!r.base) return;
    const from = -r.turn * QUARTER;
    if (r.move && !cancelled) {
      this.handoff = { m: r.move, from, to: -r.to * QUARTER };
      if (this.onHand) this.onHand(r.move, r.mode); else this.play(r.move);
      if (!this.handoff) return;
      this.handoff = null; // nobody played it, so it springs back
    }
    this.queue.unshift({ back: true, base: r.base, from, to: r.move || cancelled ? 0 : -r.to * QUARTER });
  }

  #pointers(dom) {
    const pts = new Map(); // pointers that are down -> where they are, in canvas px
    let mode = null; // 'orbit' (camera), 'grab' (one finger on the cube or ring), 'two' (two fingers)
    let two = null; // the two-finger gesture, while it is deciding or twisting
    const local = (e) => { const r = dom.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const projector = () => {
      const v = new THREE.Vector3(), [w, h] = this.size;
      return (p) => { v.set(p[0], p[1], p[2]).project(this.camera); return [((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h]; };
    };
    dom.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const [x, y] = local(e);
      pts.set(e.pointerId, [x, y]);
      try { dom.setPointerCapture(e.pointerId); } catch { /* a pointer that is already gone */ }
      this.target = null;
      const touch = e.pointerType !== 'mouse';
      if (this.hands && !this.knob.flash) this.knob.flash = performance.now() + 1800;
      if (pts.size > 2) return;
      if (pts.size === 2) {
        // A second finger: whatever the first one was doing is off. Twisting
        // spins the face under the two of them; sliding moves the camera.
        if (this.grab) this.#dropGrab();
        const [a, b] = [...pts.values()];
        const hit = this.hands ? this.#pick((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) : null;
        two = new TwoFinger({ a, b, t: e.timeStamp, face: hit ? { normal: hit.normal, project: projector() } : null });
        mode = 'two';
        return;
      }
      const hit = this.hands ? this.#pick(x, y, touch ? TUNING.knobTouch : TUNING.knobMouse) : null;
      const slop = touch ? TUNING.slopTouch : TUNING.slopMouse;
      // Not on the cube? The turntable ring is the next thing to grab, with a
      // little extra room round it for thumbs. Anything else is the camera.
      const ring = this.hands && !hit ? this.#table(x, y) : null;
      const onRing = ring && ring.r > TABLE.inner - 0.1 && ring.r < TABLE.outer + 0.3;
      if (!hit && !onRing) { mode = 'orbit'; return; }
      mode = null;
      if (!this.#settle()) return; // a played move is mid-turn: wait for it
      if (hit) {
        this.grab = { id: e.pointerId, base: null, drag: new Drag({ pos: hit.pos, normal: hit.normal, project: projector(), x, y, t: e.timeStamp, tuning: { slop }, slices: this.slices }) };
        if (this.grab.drag.kind === 'spin') this.knob.held = hit.face;
      } else this.grab = { id: e.pointerId, base: null, table: true, start: [x, y], slop, drag: new TableDrag({ angle: ring.angle, t: e.timeStamp }) };
      mode = 'grab';
    });
    dom.addEventListener('pointermove', (e) => {
      const last = pts.get(e.pointerId);
      const [x, y] = local(e);
      if (!last) {
        // Just the mouse passing over: light the twist ring it is on.
        if (e.pointerType === 'mouse' && this.hands) {
          const hit = this.#pick(x, y, TUNING.knobMouse);
          this.knob.hover = hit && hit.pos.filter((c) => c === 0).length === 2 ? hit.face : -1;
        }
        return;
      }
      pts.set(e.pointerId, [x, y]);
      if (mode === 'orbit') this.orbitBy((x - last[0]) / pts.size, (y - last[1]) / pts.size);
      else if (mode === 'grab' && this.grab?.id === e.pointerId) this.#dragTo(x, y, e.timeStamp);
      else if (mode === 'two' && two && pts.size === 2) {
        const [a, b] = [...pts.values()];
        const was = two.mode;
        const r = two.move(a, b, e.timeStamp);
        if (r.mode === 'twist') {
          // It just became a twist: take hold of the face, if the cube is free.
          if (was !== 'twist') { if (this.#settle()) this.grab = { two: true, base: null, drag: two }; else two.mode = 'orbit'; }
          if (this.grab?.two) this.#follow(this.grab, r);
        } else if (r.mode === 'orbit') this.orbitBy((x - last[0]) / 2, (y - last[1]) / 2);
      }
    });
    const up = (e) => {
      if (!pts.delete(e.pointerId)) return;
      if (mode === 'two') {
        // One of the two lifted. A twist snaps; a camera move carries on with the finger that is left.
        const orbiting = two?.mode === 'orbit';
        if (this.grab?.two) this.#release(e.timeStamp, e.type === 'pointercancel');
        two = null;
        mode = orbiting && pts.size ? 'orbit' : null;
      } else if (this.grab && this.grab.id === e.pointerId) this.#release(e.timeStamp, e.type === 'pointercancel');
      if (!pts.size) mode = null;
    };
    dom.addEventListener('pointerup', up);
    dom.addEventListener('pointercancel', up);
    dom.addEventListener('pointerleave', () => { this.knob.hover = -1; });
    dom.addEventListener('dblclick', (e) => { if (!this.hands || !this.#pick(...local(e))) this.resetView(); });
  }
}
