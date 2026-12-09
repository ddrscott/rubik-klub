// The 3D cube. Stickers are recolored from the cube state after every turn,
// so the picture can never drift away from the model.

import * as THREE from 'three';
import { diag } from './diag.js';
import { STICKERS, MOVE_DEFS, inLayer, move as applyMove, parse, COLOR_HEX, pieceStickers, slotStickers, findPiece } from './cube.js';

export const SPOT = '#FF3DAE'; // the highlighter color. Not a cube color on purpose.
const BODY = 0x23212b;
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

export class Cube3D {
  constructor(el, { state, yaw = 0.62, pitch = 0.48, labels = true, zoom = 1, onTurn = null } = {}) {
    this.el = el;
    this.onTurn = onTurn; // called as each turn starts animating: (move, ms)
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

    this.trail = new THREE.Group();
    this.scene.add(this.trail);

    this.#orbit(renderer.domElement);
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

  get busy() { return !!this.current || this.queue.length > 0; }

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
    return new Promise((done) => {
      list.forEach((m, i) => this.queue.push({ m, ms, done: i === list.length - 1 ? done : null }));
    });
  }

  // { focus:[piece ids], home:[slot ids], lit:[piece ids kept in color], dim:bool, trail:"moves" }
  // Waits its turn behind any moves still playing, so the light follows the action.
  setSpotlight(spot) {
    const s = { focus: [], home: [], lit: [], dim: false, trail: null, ...spot };
    if (this.busy) this.queue.push({ spot: s });
    else { this.spot = s; this.#recolor(); }
  }

  resetView() { this.target = { ...this.home }; }
  peekUnder() { this.target = { yaw: this.home.yaw, pitch: this.pitch < 0 ? this.home.pitch : -0.55 }; }

  #flush() {
    if (this.current) this.#finish(false);
    for (const q of this.queue) { if (q.spot) this.spot = q.spot; q.done?.(); }
    this.queue = [];
  }

  #start(item) {
    const m = item.m, def = MOVE_DEFS[m[0]];
    const group = [...this.cubies.values()].filter((c) => inLayer(m[0], c.userData.pos));
    for (const c of group) this.pivot.add(c);
    const hurry = 1 + Math.min(this.queue.length, 12) * 0.25;
    const dur = (item.ms * (Math.abs(amount(m)) === 2 ? 1.5 : 1)) / hurry / this.speed;
    this.current = { ...item, group, axis: new THREE.Vector3(...def.axis), angle: (-Math.PI / 2) * amount(m), t0: null, dur };
    this.onTurn?.(m, dur);
  }

  #finish(recolor = true) {
    const cur = this.current;
    this.pivot.quaternion.identity();
    for (const c of cur.group) {
      this.root.add(c);
      c.position.set(...c.userData.pos);
      c.quaternion.identity();
    }
    this.state = applyMove(this.state, cur.m);
    this.current = null;
    if (recolor) this.#recolor();
    cur.done?.();
  }

  #tick(t) {
    while (!this.current && this.queue.length) {
      const item = this.queue.shift();
      if (item.spot) { this.spot = item.spot; this.#recolor(); continue; }
      this.#start(item);
    }
    if (this.current) {
      const cur = this.current;
      cur.t0 ??= t;
      const p = Math.min(1, (t - cur.t0) / cur.dur);
      const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      this.pivot.quaternion.setFromAxisAngle(cur.axis, cur.angle * e);
      if (p >= 1) this.#finish();
    }
    if (this.target) {
      this.yaw += (this.target.yaw - this.yaw) * 0.18;
      this.pitch += (this.target.pitch - this.pitch) * 0.18;
      if (Math.abs(this.target.yaw - this.yaw) + Math.abs(this.target.pitch - this.pitch) < 0.002) this.target = null;
    }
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
    this.renderer.render(this.scene, this.camera);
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

  #orbit(dom) {
    let last = null;
    dom.addEventListener('pointerdown', (e) => { last = [e.clientX, e.clientY]; dom.setPointerCapture(e.pointerId); this.target = null; });
    dom.addEventListener('pointermove', (e) => {
      if (!last) return;
      this.yaw -= (e.clientX - last[0]) * 0.009;
      this.pitch = Math.max(-1.25, Math.min(1.25, this.pitch + (e.clientY - last[1]) * 0.009));
      last = [e.clientX, e.clientY];
    });
    const up = () => { last = null; };
    dom.addEventListener('pointerup', up);
    dom.addEventListener('pointercancel', up);
    dom.addEventListener('dblclick', () => this.resetView());
  }
}
