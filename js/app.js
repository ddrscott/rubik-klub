// Pages and routing. Everything lives under hash routes so the site works
// from any folder: #/  #/toy  #/lesson/3  #/solve  #/cheat
//
// All wording comes from js/voices.js through t()/el(), so the voice picker
// can swap it in place. Pages that build text on the fly redraw on onVoice().

import './diag.js'; // first, so it catches errors from everything below
import { solved, apply, same, parse, inverse, randomScramble, validate, pieceStickers, isSolved, COLOR_HEX, COLOR_NAMES, pieceAt } from './cube.js';
import { solve, toUnits, practiceState, stepDone, STEPS } from './solver.js';
import { GESTURES, turnWords, gestureFor, quarters, hintAt } from './gestures.js';
import { Stage, gestureButton } from './stage.js';
import { LESSONS, KEEP_LIT } from './lessons.js';
import { isoSVG, netSVG } from './pics.js';
import { handCartoon } from './hands.js';
import { VOICES } from './voices.js';
import { t, el, span, attr, tip, say, getVoice, setVoice, onVoice, refresh } from './i18n.js';
import { sound } from './sound.js';

const main = document.getElementById('app');
const S = solved();
const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// ---- Club badges (gold stars), kept in the browser --------------------------
// Every localStorage key starts with "rubik-": the site shares its origin with other apps.
const STARS = 'rubik-stars';
const store = {
  get stars() { try { return JSON.parse(localStorage.getItem(STARS) || '{}'); } catch { return {}; } },
  earn(key) {
    const s = this.stars;
    if (s[key]) return false;
    s[key] = true;
    try { localStorage.setItem(STARS, JSON.stringify(s)); } catch { /* private mode: fine */ }
    return true;
  },
};
const star = (on, cls = '') => `<svg class="star ${on ? 'on' : ''} ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.8l3.1 6.5 7.1.9-5.2 4.9 1.4 7L12 17.6l-6.4 3.5 1.4-7L1.8 9.2l7.1-.9z"/></svg>`;

const morganFace = `<svg class="coach-face" viewBox="0 0 48 48" aria-hidden="true"><rect x="3" y="3" width="42" height="42" rx="11" fill="${COLOR_HEX[0]}" stroke="#2b2a33" stroke-width="3"/><circle cx="17" cy="20" r="3.2" fill="#2b2a33"/><circle cx="31" cy="20" r="3.2" fill="#2b2a33"/><path d="M15 29c3 5 15 5 18 0" fill="none" stroke="#2b2a33" stroke-width="3" stroke-linecap="round"/></svg>`;
const coach = (html) => `<div class="coach">${morganFace}<div class="bubble">${el('b', 'who')}<div class="bubble-text">${html}</div></div></div>`;
const head = (key, color = 1) => `<h2 class="head"><span class="head-dot" style="background:${COLOR_HEX[color]}"></span>${span(key)}</h2>`;

// A gesture as a small sticker chip, e.g. in a recipe or the narration.
const gchip = (id, times) => {
  const g = GESTURES[id];
  return `<span class="gchip" style="--c:${COLOR_HEX[g.color]}">${handCartoon(g.moves, g.color, { size: 46 })}<span><b>${g.name}${g.arrow ? ' ' + g.arrow : ''}${times ? ` ×${times}` : ''}</b><code>${g.moves}</code></span></span>`;
};
const chunkChip = (c) => {
  const g = gestureFor(c.units[0]);
  if (g) return gchip(g.id, c.units.length > 1 ? c.units.length : 0);
  return `<span class="gchip plain"><span><b>${parse(c.moves).map(turnWords).join(', ')}</b><code>${c.moves}</code></span></span>`;
};

// ---- Options: voice and sound (upper right) ---------------------------------
function options() {
  const box = $('#options');
  box.innerHTML = `
    <label class="opt"><span ${attr('voice.label')}>${t('voice.label')}</span>
      <select id="voice">${VOICES.map((v) => `<option value="${v.id}" ${v.id === getVoice() ? 'selected' : ''}>${v.name}</option>`).join('')}</select></label>
    <button type="button" class="opt-sound" id="sound" aria-pressed="${sound.on}" ${tip('opt.sound.tip')}></button>
    <input type="range" id="volume" min="0" max="100" value="${Math.round(sound.vol * 100)}" aria-label="Volume" ${tip('opt.volume.tip')}>`;
  const icon = () => {
    $('#sound').innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M3 9.5h4l5-4v13l-5-4H3z" fill="currentColor"/>${sound.on ? '<path d="M15.5 8.5c1.6 1.8 1.6 5.2 0 7M18 6c3 3.2 3 8.800 0 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>' : '<path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>'}</svg>${span(sound.on ? 'opt.sound.on' : 'opt.sound.off').replace('<span ', '<span class="sr" ')}`;
    $('#sound').setAttribute('aria-pressed', sound.on);
    $('#volume').disabled = !sound.on;
  };
  icon();
  $('#voice').addEventListener('change', (e) => setVoice(e.target.value));
  $('#sound').addEventListener('click', () => { sound.setOn(!sound.on); icon(); });
  $('#volume').addEventListener('input', (e) => sound.setVol(e.target.value / 100));
  $('#volume').addEventListener('change', () => sound.turn('U', 120));
}

// Middle-slice drags can carry the centers off the up-down axis, and the solver
// only knows cubes with yellow on top. `lost` remembers the turns made since it
// last understood the cube, so the coach can point the way back one at a time.
function trackLost(lost, moves) {
  for (const m of parse(moves)) {
    if (lost.length && m === inverse(lost[lost.length - 1])) lost.pop(); else lost.push(m);
  }
}
// How many turns of `seq` take `from` to `state`? -1 when it is off the path.
function progress(from, seq, state) {
  for (let k = 0; k <= seq.length; k++) if (same(apply(from, seq.slice(0, k)), state)) return k;
  return -1;
}

let cleanup = null;
function route() {
  cleanup?.();
  cleanup = null;
  const [, name = '', arg] = location.hash.replace(/^#/, '').split('/');
  const page = { '': home, toy, lesson, solve: solvePage, cheat }[name] ?? home;
  document.body.dataset.page = name || 'home';
  for (const a of document.querySelectorAll('nav a')) a.classList.toggle('here', a.getAttribute('href') === (name === 'lesson' ? '#/lesson/1' : `#/${name}`));
  main.innerHTML = '';
  window.scrollTo(0, 0);
  cleanup = page(arg) ?? null;
}
window.addEventListener('hashchange', route);

// ---- Home ---------------------------------------------------------------------
function home() {
  const stars = store.stars;
  const demo = apply(S, "R U2 F' L D2 R' F U' L2 D F2 R U' B L' U F2");
  const watch = pieceAt(demo, 'UFR');
  main.innerHTML = `
    <section class="hero">
      <div class="hero-text">
        ${el('span', 'home.tag', undefined, 'class="tag tilt"')}
        ${el('h1', 'home.h1')}
        ${el('p', 'home.lede', undefined, 'class="lede"')}
        <p class="cta">${el('a', 'home.cta1', undefined, 'class="btn big primary" href="#/toy"')} ${el('a', 'home.cta2', undefined, 'class="btn big" href="#/lesson/1"')}</p>
      </div>
      <figure class="hero-pic">
        ${isoSVG(demo, { size: 250, lit: [...pieceStickers(demo, [watch]), 4, 13, 22], focus: pieceStickers(demo, [watch]) })}
        ${el('figcaption', 'home.pic')}
      </figure>
    </section>

    <section>
      ${head('home.moves.h', 1)}
      ${el('p', 'home.moves.sub', undefined, 'class="sub"')}
      <div id="home-stage"></div>
      <ul class="vocab">${Object.values(GESTURES).filter((g) => !g.id.endsWith('-r')).map((g) => `<li><b style="--c:${COLOR_HEX[g.color]}">${g.name}</b> ${span(`g.${g.id}`)}</li>`).join('')}</ul>
    </section>

    <section>
      ${head('home.path.h', 2)}
      ${el('p', 'home.path.sub', undefined, 'class="sub"')}
      <ol class="path">
        <li><a class="stop" href="#/toy"><span class="stop-n" style="background:${COLOR_HEX[1]}">0</span><span class="stop-pic">${isoSVG(S, { size: 92 })}</span><b>Righty Toy</b>${el('small', 'home.toy.small')}${star(stars.toy)}</a></li>
        ${LESSONS.slice(1).map((l) => `<li><a class="stop" href="#/lesson/${l.n}"><span class="stop-n" style="background:${COLOR_HEX[l.color]}">${l.n}</span><span class="stop-pic">${l.goalPic().replace(/width="\d+" height="\d+"/, 'width="92" height="92"')}</span><b>${l.name}</b>${star(stars[l.n])}</a></li>`).join('')}
        <li><a class="stop" href="#/solve"><span class="stop-n" style="background:${COLOR_HEX[2]}">★</span><span class="stop-pic">${isoSVG(S, { size: 92 })}</span><b>Solve Along</b>${el('small', 'home.solve.small')}</a></li>
      </ol>
    </section>`;
  const stage = new Stage($('#home-stage'), { state: S, pad: Object.keys(GESTURES), net: false });
  return () => stage.dispose();
}

// ---- Righty Toy ---------------------------------------------------------------
function toy() {
  const TOYS = { righty: 'DFR', lefty: 'DFL', downy: 'UFR', hug: 'UFR', 'big-righty': 'UFR' };
  let which = 'righty', count = 0, messy = false, start = S, stage = null;
  main.innerHTML = `
    <section>
      ${el('span', 'toy.tag', undefined, 'class="tag tilt"')}
      ${el('h1', 'toy.h1')}
      ${el('p', 'toy.lede', undefined, 'class="lede"')}
      <div class="toy-bar">
        <div class="seg" role="group" aria-label="Pick a move">${Object.keys(TOYS).map((id) => `<button type="button" data-toy="${id}" aria-pressed="${id === which}">${GESTURES[id].name}</button>`).join('')}</div>
        <label class="check"><input type="checkbox" id="messy"> ${span('toy.messy')}</label>
      </div>
      <div class="toy-meter">
        <div class="count" aria-live="polite"><span id="count">0</span>${el('small', 'toy.of')}</div>
        <div class="dots" id="dots"></div>
        <div class="toy-say" id="toy-say"></div>
      </div>
      <div class="film" id="film"></div>
      <div id="toy-stage"></div>
    </section>`;
  const words = () => {
    const g = GESTURES[which], n = count % 6;
    const names = `${g.name.replace(/y$/, 'ie')}s`;
    if (count && n === 0) return `${t(messy ? 'toy.home.messy' : 'toy.home.clean', { names })} ${star(true, 'pop')}`;
    if (count === 0) return t('toy.start', { name: g.name });
    if (which === 'righty' || which === 'lefty') return t(n % 2 ? 'toy.odd.rl' : 'toy.even.rl');
    if (which === 'downy') return t(n % 2 ? 'toy.odd.d' : 'toy.even.d');
    return t(`toy.n${n}`);
  };
  const watch = () => pieceAt(start, TOYS[which]);
  const film = () => {
    const piece = watch();
    let s = start, out = '';
    for (let k = 0; k < 6; k++) {
      out += `<figure class="${k === count % 6 ? 'now' : ''}">${isoSVG(s, { size: 74, lit: [...pieceStickers(s, [piece]), 4, 13, 22], focus: pieceStickers(s, [piece]) })}<figcaption>${k}</figcaption></figure>`;
      s = apply(s, GESTURES[which].moves);
    }
    $('#film').innerHTML = `${el('p', 'toy.film', undefined, 'class="film-title"')}<div class="film-row">${out}</div>`;
  };
  const paint = () => {
    $('#count').textContent = count % 6 === 0 && count ? 6 : count % 6;
    $('#dots').innerHTML = [1, 2, 3, 4, 5, 6].map((k) => `<i class="${(count % 6 || (count ? 6 : 0)) >= k ? 'on' : ''}"></i>`).join('');
    $('#toy-say').innerHTML = words();
    $('.toy-meter').classList.toggle('home', count > 0 && count % 6 === 0);
    film();
  };
  // The arrow on the cube shows the next turn of the move, wherever the hands are in it.
  const arrow = () => stage.hint(stage.nextByHand(GESTURES[which].moves), null);
  const reset = () => {
    count = 0;
    start = messy ? apply(S, randomScramble(20)) : S;
    stage?.dispose();
    stage = new Stage($('#toy-stage'), {
      state: start, pad: [which],
      onMove: (st, info) => {
        // A button press is a whole move. A dragged turn is one piece of it, so
        // the count waits until the hands have finished the move being practiced.
        let step = 1;
        if (info.undo) step = info.hand && info.gesture !== which ? 0 : -1;
        else if (info.hand) step = info.named?.id === which ? 1 : 0;
        count = Math.max(0, count + step);
        if (step > 0 && count % 6 === 0) { store.earn('toy'); setTimeout(() => sound.fanfare(), 700); }
        paint();
        arrow();
      },
    });
    stage.setSpot({ focus: [watch()], dim: true, trail: GESTURES[which].moves });
    paint();
    arrow();
  };
  const onClick = (e) => {
    const b = e.target.closest('[data-toy]');
    if (!b) return;
    which = b.dataset.toy;
    for (const x of main.querySelectorAll('[data-toy]')) x.setAttribute('aria-pressed', x === b);
    reset();
  };
  main.addEventListener('click', onClick);
  $('#messy').addEventListener('change', (e) => { messy = e.target.checked; reset(); });
  const off = onVoice(paint);
  reset();
  return () => { off(); main.removeEventListener('click', onClick); stage?.dispose(); };
}

// ---- Lessons ------------------------------------------------------------------
function lesson(arg) {
  const n = Math.min(7, Math.max(1, parseInt(arg, 10) || 1));
  const L = LESSONS[n];
  const stars = store.stars;
  const recipe = (r) => `<div class="recipe">${r.title ? el('h4', r.title) : ''}<ol>${r.steps.map((s) => `<li>${s.g ? gchip(s.g, s.x) : ''}${s.t ? el('span', s.t, undefined, 'class="rtext"') : ''}</li>`).join('')}</ol></div>`;
  const caption = (c) => el('figcaption', c.cap, c.dir ? { dir: t(c.dir), k: c.k } : undefined);
  main.innerHTML = `
    <section>
      <div class="lesson-nav">${LESSONS.slice(1).map((l) => `<a href="#/lesson/${l.n}" class="${l.n === n ? 'here' : ''}" title="${l.name}" style="--c:${COLOR_HEX[l.color]}">${l.n}${stars[l.n] ? star(true) : ''}</a>`).join('')}</div>
      ${el('span', 'lesson.tag', { n }, `class="tag tilt" style="background:${COLOR_HEX[L.color]}${[2, 4, 5].includes(L.color) ? ';color:#fff' : ''}"`)}
      <h1>${L.name} <span id="lesson-star">${star(stars[n])}</span></h1>
      <div class="cards">
        <article class="card goal">${el('h3', 'lesson.goal.h')}<div class="pic">${L.goalPic()}</div>${el('p', `l${n}.goal`)}</article>
        <article class="card look">${el('h3', 'lesson.look.h')}<div class="cases">${L.look.map((f) => { const c = f(); return `<figure>${c.pic}${caption(c)}</figure>`; }).join('')}</div></article>
        <article class="card do">${el('h3', 'lesson.do.h')}${L.recipes.map(recipe).join('')}</article>
      </div>
      ${coach(span(`l${n}.morgan`))}
    </section>
    <section class="practice">
      ${head('lesson.practice.h', L.color)}
      ${el('p', 'lesson.practice.sub', undefined, 'class="sub"')}
      <div class="practice-bar">
        ${el('button', 'lesson.new', undefined, 'type="button" class="btn" id="p-new"')}
        ${el('button', 'lesson.coach.off', undefined, 'type="button" class="btn" id="p-coach" aria-pressed="false"')}
        ${el('button', 'lesson.doone', undefined, 'type="button" class="btn" id="p-do"')}
      </div>
      <div id="p-done" class="done" hidden></div>
      <div id="p-stage"></div>
      <p class="pager">${n > 1 ? `<a class="btn" href="#/lesson/${n - 1}">← ${LESSONS[n - 1].name}</a>` : '<a class="btn" href="#/toy">← Righty Toy</a>'} ${n < 7 ? `<a class="btn" href="#/lesson/${n + 1}">${LESSONS[n + 1].name} →</a>` : el('a', 'lesson.tosolve.short', undefined, 'class="btn" href="#/solve"')}</p>
    </section>`;

  // plan[ptr] is the move the coach wants next. `part` counts how many of its
  // quarter turns the hands have already made, starting from the cube in `from`.
  let plan = [], ptr = 0, part = 0, from = S, coachOn = false, won = false;
  const lost = [];
  const stage = new Stage($('#p-stage'), {
    state: S, pad: L.pad, faces: !!L.faces, slices: false,
    onMove: (st, info) => {
      const seq = plan[ptr] ? quarters(plan[ptr].moves) : [];
      const k = seq.length ? progress(from, seq, st.state) : -1;
      if (k === seq.length) { ptr++; part = 0; from = st.state; }
      else if (k >= 0) part = k;
      else replan(info);
      update();
    },
  });
  const replan = (info) => {
    ptr = 0; part = 0; from = stage.state;
    try { plan = toUnits(solve(stage.state)); lost.length = 0; } catch { plan = []; if (info) trackLost(lost, info.moves); }
  };
  const allDone = () => [1, 2, 3, 4, 5, 6, 7].slice(0, n).every((k) => stepDone(stage.state, k)) && (n < 7 || isSolved(stage.state));
  // Safe to call any time, including when the voice changes: it only redraws.
  const update = () => {
    const unit = plan[ptr], c = unit?.chunk;
    const done = allDone();
    if (done && !won) {
      won = true;
      const fresh = store.earn(n);
      setTimeout(() => sound.fanfare(), 500);
      $('#lesson-star').innerHTML = star(true, 'pop');
      $('#p-done').hidden = false;
      $('#p-done').innerHTML = `<div class="stamp">${star(true)}${el('b', n === 7 ? 'lesson.win7' : 'lesson.win')}${fresh ? span('lesson.badge', { name: L.name }) : span('lesson.badge.again')}</div>
        ${el('button', 'lesson.again', undefined, 'type="button" class="btn primary" id="p-again"')} ${n < 7 ? el('a', 'lesson.next', { name: LESSONS[n + 1].name }, `class="btn" href="#/lesson/${n + 1}"`) : el('a', 'lesson.tosolve', undefined, 'class="btn" href="#/solve"')}`;
      $('#p-again').onclick = round;
    }
    if (done) {
      stage.setSpot({});
      stage.hint(null);
      stage.coachEl.innerHTML = coach(span(n === 7 ? 'lesson.done7' : 'lesson.done'));
      return;
    }
    if (lost.length) {
      stage.setSpot({});
      stage.hint(inverse(lost[lost.length - 1]), null);
      stage.coachEl.innerHTML = coach(span('hand.tipped'));
      return;
    }
    stage.setSpot({
      focus: c?.focus ?? [], lit: KEEP_LIT[n], dim: true,
      home: c && (unit.i === 0 || c.kind !== 'turn-cube') ? c.home : [],
      trail: coachOn && c ? unit.moves : null,
    });
    // The coach shows the next turn as an arrow on the cube; the button is the backup.
    if (coachOn && unit) stage.hint(hintAt(unit.moves, part), unit.moves); else stage.hint(null);
    stage.coachEl.innerHTML = coachOn && c
      ? coach(`${c.step < n ? `<em>${t('lesson.earlier', { step: STEPS[c.step].name })}</em><br>` : ''}${esc(say(c))}<div class="say-chip">${chunkChip({ ...c, units: c.units.slice(unit.i) })}</div>`)
      : coach(span('lesson.idle'));
  };
  function round() {
    let s;
    do { s = practiceState(apply(S, randomScramble(25, Math.random, 'URFDLB')), n); } while (stepDone(s, n));
    won = false;
    lost.length = 0;
    $('#p-done').hidden = true;
    stage.reset(s);
    replan();
    update();
  }
  $('#p-new').onclick = round;
  $('#p-coach').onclick = (e) => {
    coachOn = !coachOn;
    const b = e.currentTarget;
    b.setAttribute('aria-pressed', coachOn);
    b.dataset.t = coachOn ? 'lesson.coach.on' : 'lesson.coach.off';
    b.textContent = t(b.dataset.t);
    update();
  };
  $('#p-do').onclick = () => { if (plan[ptr] && !won) stage.do(part ? quarters(plan[ptr].moves).slice(part).join(' ') : plan[ptr].moves); };
  const off = onVoice(update);
  round();
  return () => { off(); stage.dispose(); };
}

// ---- Solve Along --------------------------------------------------------------
function solvePage() {
  main.innerHTML = `
    <section>
      ${el('span', 'solve.tag', undefined, `class="tag tilt" style="background:${COLOR_HEX[2]};color:#fff"`)}
      ${el('h1', 'solve.h1')}
      ${el('p', 'solve.lede', undefined, 'class="lede"')}
      <div class="card scramble" id="scramble"></div>
      <div class="card paint" id="paint" hidden></div>
      <ol class="steps" id="steps"></ol>
      <div class="player">
        ${el('button', 'solve.back', undefined, `type="button" class="btn" id="s-back" ${tip('solve.back.tip')}`)}
        <button type="button" class="btn primary" id="s-play" ${tip('solve.play.tip')}></button>
        ${el('button', 'solve.next', undefined, `type="button" class="btn" id="s-next" ${tip('solve.next.tip')}`)}
        <label class="speed">${span('solve.speed')} <select id="s-speed"><option value="0.6" ${attr('solve.slow')}>${t('solve.slow')}</option><option value="1" selected ${attr('solve.normal')}>${t('solve.normal')}</option><option value="1.8" ${attr('solve.fast')}>${t('solve.fast')}</option></select></label>
        <span class="where" id="s-where"></span>
      </div>
      <div id="s-stage"></div>
    </section>`;
  let chunks = [], idx = 0, playing = false, busy = false, startState = S, timer = null, scramble = '', gen = 0, mine = false;
  // `part` is how many quarter turns of the current chunk were already made by dragging
  // the cube, starting from the cube in `from`.
  let part = 0, from = S;
  const lost = [];
  const stage = new Stage($('#s-stage'), {
    state: S, pad: [], slices: false,
    keys: { ArrowRight: () => { stop(); next(); }, ArrowLeft: () => back(), ' ': () => toggle() },
    onMove: (st, info) => { if (info.hand) byHand(info); },
  });
  // The user turned the cube themselves. On the path, it counts. Off the path,
  // solve again from wherever they ended up.
  const byHand = (info) => {
    stop();
    const c = chunks[idx], seq = c && !lost.length ? quarters(c.moves) : [];
    const k = seq.length ? progress(from, seq, stage.state) : -1;
    if (k === seq.length) {
      idx++; part = 0; from = stage.state;
      if (!chunks[idx] || chunks[idx].step > c.step) sound.fanfare();
    } else if (k >= 0) part = k;
    else {
      try {
        chunks = solve(stage.state);
        gen++; busy = false; idx = 0; part = 0; lost.length = 0;
        startState = from = stage.state;
      } catch { trackLost(lost, info.moves); }
    }
    show();
  };

  // Redraws everything that depends on where we are. Safe to call on a voice change.
  const show = () => {
    const c = chunks[idx];
    const step = c ? c.step : 8;
    $('#steps').innerHTML = STEPS.slice(1).map((s) => `<li class="${s.n < step ? 'past' : s.n === step ? 'now' : ''}"><button type="button" data-step="${s.n}"><span>${s.n}</span>${s.name}</button></li>`).join('');
    $('#s-where').textContent = chunks.length ? t('solve.where', { i: Math.min(idx + 1, chunks.length), n: chunks.length }) : '';
    $('#s-play').textContent = t(playing ? 'solve.pause' : 'solve.play');
    $('#s-back').disabled = (idx === 0 && !part) || lost.length > 0;
    $('#s-next').disabled = idx >= chunks.length || lost.length > 0;
    $('#s-play').disabled = lost.length > 0;
    if (lost.length) {
      stage.setSpot({});
      stage.hint(inverse(lost[lost.length - 1]), null);
      stage.coachEl.innerHTML = coach(span('hand.tipped'));
      return;
    }
    if (!c) {
      stage.setSpot({});
      stage.hint(null);
      stage.coachEl.innerHTML = coach(chunks.length ? `${t('solve.solved')} ${star(true, 'pop')}` : t('solve.already'));
      return;
    }
    stage.setSpot({ focus: c.focus, home: c.home, lit: KEEP_LIT[c.step], dim: true, trail: c.units[0] });
    // Show the next turn as an arrow on the cube, so you can make it yourself.
    stage.hint(hintAt(c.moves, part), null);
    stage.coachEl.innerHTML = coach(`<span class="say-step">${t('solve.step', { n: c.step, name: STEPS[c.step].name })}</span>${esc(say(c))}<div class="say-chip">${chunkChip(c)}</div>`);
  };
  const speed = () => parseFloat($('#s-speed').value);
  async function next() {
    if (busy || lost.length || idx >= chunks.length) return;
    busy = true;
    const c = chunks[idx], g = gen;
    stage.setSpot({ focus: c.focus, home: c.home, lit: KEEP_LIT[c.step], dim: true, trail: null });
    stage.hint(null);
    await stage.do(part ? quarters(c.moves).slice(part).join(' ') : c.moves, { ms: 300 / speed() });
    if (g !== gen) return;
    idx++; part = 0; from = stage.state;
    busy = false;
    // A little fanfare each time a step is finished.
    if (!chunks[idx] || chunks[idx].step > c.step) sound.fanfare();
    show();
    if (playing) {
      if (idx >= chunks.length) { playing = false; show(); } else timer = setTimeout(next, 1100 / speed());
    }
  }
  async function back() {
    if (busy || lost.length || (idx === 0 && !part)) return;
    stop();
    busy = true;
    const g = gen;
    // Part way into a move by hand: back only takes those turns away.
    await stage.rewind(part ? quarters(chunks[idx].moves).slice(0, part).join(' ') : chunks[idx - 1].moves);
    if (g !== gen) return;
    if (part) part = 0; else idx--;
    from = stage.state;
    busy = false;
    show();
  }
  const stop = () => { playing = false; clearTimeout(timer); };
  function toggle() {
    if (playing) { stop(); show(); return; }
    if (lost.length || idx >= chunks.length) return;
    playing = true;
    show();
    next();
  }
  const jump = (n) => {
    stop();
    gen++;
    busy = false;
    idx = chunks.findIndex((c) => c.step >= n);
    if (idx < 0) idx = chunks.length;
    let s = startState;
    for (const c of chunks.slice(0, idx)) s = apply(s, c.moves);
    part = 0; from = s; lost.length = 0;
    stage.reset(s);
    show();
  };
  const swatches = () => ({
    yellow: `<b class="swatch" style="--c:${COLOR_HEX[0]}">${t('solve.yellow')}</b>`,
    green: `<b class="swatch" style="--c:${COLOR_HEX[2]};color:#fff">${t('solve.green')}</b>`,
  });
  const drawScramble = () => {
    $('#scramble').innerHTML = mine
      ? `<h3>${t('solve.yours.h')}</h3><p class="hold-how">${t('solve.yours.hold', swatches())}</p>
         <p class="scramble-actions"><button type="button" class="btn" id="s-new">${t('solve.yours.new')}</button> <button type="button" class="btn" id="s-paint">${t('solve.yours.again')}</button></p>`
      : `<h3>${t('solve.s1.h')}</h3>
         <p class="hold-how">${t('solve.s1.hold', swatches())}</p>
         <ol class="words">${parse(scramble).map((m) => `<li><b>${turnWords(m)}</b><code>${m}</code></li>`).join('')}</ol>
         <p class="tiny">${t('solve.s1.legend')} <code>${scramble}</code></p>
         <p class="scramble-actions"><button type="button" class="btn" id="s-new">${t('solve.new')}</button> <button type="button" class="btn" id="s-paint">${t('solve.paintbtn')}</button></p>
         <h3>${t('solve.s2.h')}</h3>`;
  };
  const load = (state, yours = false) => {
    stop();
    gen++;
    mine = yours;
    startState = from = state; chunks = solve(state); idx = 0; part = 0; busy = false; lost.length = 0;
    stage.reset(state);
    drawScramble();
    show();
  };
  const fresh = () => { scramble = randomScramble(20); load(apply(S, scramble)); };

  // Paint-your-own-cube.
  let paint = null, brush = 3;
  const BLANK = 6;
  const drawPaint = () => {
    if (!paint) return;
    const left = paint.filter((c) => c === BLANK).length;
    const check = left ? { ok: false, problems: [{ code: 'left', vars: { n: left } }] } : validate(paint);
    $('#paint').innerHTML = `
      <h3>${t('paint.h')}</h3>
      <p>${t('paint.how')}</p>
      <div class="palette">${COLOR_NAMES.map((nm, c) => `<button type="button" data-brush="${c}" aria-pressed="${c === brush}" style="--c:${COLOR_HEX[c]}" title="${nm}"><span class="sr">${nm}</span></button>`).join('')}</div>
      <div class="paint-net">${netSVG(paint, { pick: true })}</div>
      <ul class="problems ${check.ok ? 'ok' : ''}">${check.ok ? `<li>${t('paint.ok')}</li>` : check.problems.map((p) => `<li>${esc(t(`paint.${p.code}`, p.vars))}</li>`).join('')}</ul>
      <p><button type="button" class="btn primary" id="paint-go" ${check.ok ? '' : 'disabled'}>${t('paint.go')}</button> <button type="button" class="btn" id="paint-clear">${t('paint.clear')}</button> <button type="button" class="btn" id="paint-cancel">${t('paint.cancel')}</button></p>`;
  };
  const blank = () => S.map((c, i) => (i % 9 === 4 ? c : BLANK));
  const onClick = (e) => {
    const x = e.target;
    if (x.closest('#s-new')) fresh();
    else if (x.closest('#s-paint')) { paint = blank(); $('#paint').hidden = false; $('#scramble').hidden = true; drawPaint(); }
    else if (x.closest('#paint-cancel')) { $('#paint').hidden = true; $('#scramble').hidden = false; }
    else if (x.closest('#paint-clear')) { paint = blank(); drawPaint(); }
    else if (x.closest('[data-brush]')) { brush = +x.closest('[data-brush]').dataset.brush; drawPaint(); }
    else if (x.closest('#paint-go')) { $('#paint').hidden = true; $('#scramble').hidden = false; load(paint.slice(), true); }
    else if (x.closest('.net-pick rect[data-i]')) {
      const i = +x.closest('rect[data-i]').dataset.i;
      if (i % 9 !== 4) { paint[i] = brush; drawPaint(); }
    } else if (x.closest('[data-step]')) jump(+x.closest('[data-step]').dataset.step);
  };
  main.addEventListener('click', onClick);
  $('#s-next').onclick = () => { stop(); next(); };
  $('#s-back').onclick = back;
  $('#s-play').onclick = toggle;
  const off = onVoice(() => { drawScramble(); drawPaint(); show(); });
  fresh();
  return () => { off(); stop(); gen++; main.removeEventListener('click', onClick); stage.dispose(); };
}

// ---- Cheat sheet --------------------------------------------------------------
function cheat() {
  // Make the gesture names pop.
  const bold = (text) => esc(text).replace(/\b(Big Righty|Big Lefty|Righty|Lefty|Stash|Turn cube|Hug|Downy)( [←→]| ×\d( or ×\d)?)?/g, '<b>$&</b>');
  main.innerHTML = `
    <section class="cheat">
      <p class="noprint">${el('button', 'cheat.print', undefined, 'type="button" class="btn primary" onclick="window.print()"')}</p>
      ${el('h1', 'cheat.h1')}
      ${el('p', 'cheat.lede', undefined, 'class="lede"')}
      <div class="cheat-moves">${Object.values(GESTURES).filter((g) => !g.id.endsWith('-r')).map((g) => `<div class="cheat-move" style="--c:${COLOR_HEX[g.color]}">${handCartoon(g.moves, g.color, { size: 44 })}<div><b>${g.name}</b><code>${g.moves}</code></div></div>`).join('')}</div>
      <ol class="cheat-steps">${LESSONS.slice(1).map((l) => `
        <li class="card">
          <div class="cheat-pic">${l.goalPic().replace(/width="\d+" height="\d+"/, 'width="96" height="96"')}</div>
          <div>
            <h3><span class="stop-n" style="background:${COLOR_HEX[l.color]}">${l.n}</span> ${l.name}</h3>
            <p class="cheat-recipe">${bold(t(`l${l.n}.cheat`))}</p>
            ${el('p', `l${l.n}.morgan`, undefined, 'class="cheat-morgan"')}
          </div>
        </li>`).join('')}</ol>
    </section>`;
}

// Stars earned before the key was renamed still count.
try {
  const old = localStorage.getItem('rubik.stars');
  if (old && !localStorage.getItem(STARS)) localStorage.setItem(STARS, old);
  localStorage.removeItem('rubik.stars');
} catch { /* fine */ }

options();
refresh();
route();
