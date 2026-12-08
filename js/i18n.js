// Which voice is on, and how text on the page follows it.
//
// Static text is written with el()/attr() so it carries its string key; when
// the voice changes, refresh() rewrites those in place. Anything built on the
// fly listens for the 'rubik-voice' event and redraws itself. Nothing reloads,
// so practice and solve progress survive a voice switch.

import { render, VOICES, DEFAULT_VOICE } from './voices.js';

const KEY = 'rubik-voice';
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
let voice = VOICES.some((v) => v.id === read()) ? read() : DEFAULT_VOICE;

export const getVoice = () => voice;
export const t = (key, vars) => render(key, vars, voice);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// Attributes that tie an element's text to a string key.
export const attr = (key, vars) => `data-t="${key}"${vars ? ` data-v="${esc(JSON.stringify(vars))}"` : ''}`;
// <tag data-t=key>text</tag>
export const el = (tag, key, vars, more = '') => `<${tag} ${more} ${attr(key, vars)}>${t(key, vars)}</${tag}>`;
export const span = (key, vars) => el('span', key, vars);
// A tooltip that follows the voice.
export const tip = (key) => `data-t-title="${key}" title="${esc(t(key))}"`;
// What a solver chunk says, in the current voice.
export const say = (chunk) => render(chunk.sayKey, chunk.vars, voice);

export function refresh(root = document) {
  for (const node of root.querySelectorAll('[data-t]')) node.innerHTML = t(node.dataset.t, node.dataset.v ? JSON.parse(node.dataset.v) : undefined);
  for (const node of root.querySelectorAll('[data-t-title]')) node.title = t(node.dataset.tTitle);
}

export function setVoice(id) {
  if (!VOICES.some((v) => v.id === id) || id === voice) return;
  voice = id;
  try { localStorage.setItem(KEY, id); } catch { /* private mode: fine */ }
  document.documentElement.dataset.voice = id;
  refresh();
  window.dispatchEvent(new CustomEvent('rubik-voice', { detail: id }));
}
if (typeof document !== 'undefined') document.documentElement.dataset.voice = voice;

// Run fn now-ish whenever the voice changes. Returns a function that stops listening.
export function onVoice(fn) {
  window.addEventListener('rubik-voice', fn);
  return () => window.removeEventListener('rubik-voice', fn);
}
