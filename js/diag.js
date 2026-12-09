// On-screen self-check for phones: add ?diag=1 to the address (before the #).
// A screenshot of the panel says why the cube isn't drawing: GPU, limits,
// canvas sizes, draw calls, and any WebGL or script errors.

const on = new URLSearchParams(location.search).has('diag');
const lines = [];
const cubes = new Set();
let panel = null;

function push(kind, msg) {
  lines.push(`${new Date().toISOString().slice(11, 19)} ${kind} ${msg}`);
  if (lines.length > 40) lines.shift();
}

export const diag = {
  on,
  log: (m) => push('·', m),
  error: (m) => { push('✗', m); console.warn('[rubik]', m); },
  track: (c) => cubes.add(c),
  untrack: (c) => cubes.delete(c),
};

function gpuInfo(r) {
  try {
    const gl = r.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    return `${r.capabilities.isWebGL2 ? 'WebGL2' : 'WebGL1'} · ${name} · maxTex ${gl.getParameter(gl.MAX_TEXTURE_SIZE)} · lost ${gl.isContextLost()}`;
  } catch (e) { return 'gpu ? ' + e.message; }
}

function render() {
  const out = [
    `UA ${navigator.userAgent}`,
    `view ${innerWidth}x${innerHeight} dpr ${devicePixelRatio} pointer:${matchMedia('(pointer: fine)').matches ? 'fine' : 'coarse'} dark:${matchMedia('(prefers-color-scheme: dark)').matches}`,
  ];
  let i = 0;
  for (const c of cubes) {
    const r = c.renderer, cv = r.domElement;
    out.push(`cube ${++i}: box ${c.el.clientWidth}x${c.el.clientHeight} canvas ${cv.width}x${cv.height} aspect ${c.camera.aspect.toFixed(2)} calls ${r.info.render.calls} tris ${r.info.render.triangles} tex ${r.info.memory.textures}`);
    out.push('  ' + gpuInfo(r));
  }
  if (!cubes.size) out.push('no 3D cube on this page');
  panel.textContent = [...out, '', ...lines].join('\n');
}

if (on) {
  addEventListener('error', (e) => push('✗', `${e.message} @ ${(e.filename || '').split('/').pop()}:${e.lineno}`));
  addEventListener('unhandledrejection', (e) => push('✗', 'promise: ' + (e.reason?.message || e.reason)));
  const start = () => {
    panel = document.createElement('pre');
    panel.className = 'diag-panel';
    document.body.appendChild(panel);
    setInterval(render, 500);
    render();
  };
  if (document.body) start(); else addEventListener('DOMContentLoaded', start);
}
