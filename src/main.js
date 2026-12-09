import '@fontsource/black-han-sans';
import '@fontsource/oswald/500.css';
import '@fontsource/oswald/700.css';
import '@fontsource/noto-sans-kr/400.css';
import '@fontsource/noto-sans-kr/700.css';
import './style.css';
import tuning from './data/tuning.json';
import { createWorld } from './game/scene/world.js';
import { createAudio } from './game/audio.js';
import { createUi } from './game/ui.js';
import { createGame } from './game/game.js';
import { createSave } from './game/save.js';
import { OPTIONS } from './game/logic/scenarios.js';

const ui0 = { error: (m) => {
  document.getElementById('error-text').textContent = m;
  document.getElementById('error').classList.remove('hidden');
  document.getElementById('loading').classList.add('done'); // never leave the spinner over the card
} };
// 3D needs WebGL 2: say so plainly instead of failing inside the renderer.
const probe = document.createElement('canvas').getContext('webgl2');
if (!probe) {
  document.querySelector('#error h2').textContent = '3D를 표시할 수 없어요';
  document.querySelector('#error p').textContent = '이 브라우저나 기기에서 WebGL 2가 꺼져 있습니다. 최신 Chrome·Safari·Edge에서 열거나, 브라우저 설정에서 하드웨어 가속을 켠 뒤 새로고침해 주세요.';
  ui0.error('WebGL 2 unavailable');
  throw new Error('WebGL 2 unavailable');
}
window.addEventListener('error', (e) => ui0.error(String(e.error?.stack || e.message)));
window.addEventListener('unhandledrejection', (e) => ui0.error(String(e.reason?.stack || e.reason)));

// URL params for QA/dev: ?seed=123&type=homePlay&quality=low&fresh=1
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || (Date.now() & 0x7fffffff);
const forcedType = OPTIONS[params.get('type')] ? params.get('type') : undefined;

let storage = null;
try { storage = window.localStorage; } catch { /* private mode: play without saving */ }
if (params.has('fresh')) storage = null;
const save = createSave(storage);
const settings = save.data.settings;

const touch = matchMedia('(pointer: coarse)').matches;
document.body.classList.toggle('touch', touch);
const reducedPref = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reducedPref && !save.data.seen._motionDefault) { settings.reducedMotion = true; save.data.seen._motionDefault = true; }
const qualityName = params.get('quality') || (settings.quality === 'auto' ? (touch ? 'low' : 'high') : settings.quality);

// Canvas textures (jerseys, ads, scoreboard) draw with the bundled fonts: load them first.
await Promise.race([
  Promise.all(['700 40px Oswald', '500 40px Oswald', '400 40px "Black Han Sans"'].map((f) => document.fonts.load(f))),
  new Promise((r) => setTimeout(r, 2500)),
]).catch(() => {});
const world = createWorld(document.getElementById('view'), tuning, qualityName);
const audio = createAudio({ settings });
const ui = createUi({ sfx: (n) => audio.play(n) });
const game = createGame({ world, audio, ui, tuning, save, seed, forcedType });
ui.onCall((i) => game.makeCall(i));

function applySettings() {
  world.rig.settings.shake = settings.shake;
  world.rig.settings.reducedMotion = settings.reducedMotion;
  document.body.classList.toggle('reduced', settings.reducedMotion);
  audio.applySettings();
}
applySettings();
const panel = ui.bindSettings(settings, (key) => {
  applySettings();
  save.write();
  if (key === 'quality') panel.note('그래픽 품질은 새로고침 후 적용됩니다.');
  if (key === 'sfx') audio.play('mitt');
});
// Settings pause the play clock while open.
new MutationObserver(() => game.setPaused(panel.open)).observe(document.getElementById('settings'), { attributes: true });

const firstGesture = () => { audio.unlock(); if (game.mode === 'title') audio.loop('organ'); };
window.addEventListener('pointerdown', firstGesture, { once: true });
window.addEventListener('keydown', firstGesture, { once: true });

document.getElementById('btn-start').addEventListener('click', () => game.startGame());
document.getElementById('btn-again').addEventListener('click', () => game.startGame());
document.getElementById('btn-home').addEventListener('click', () => game.toTitle());
document.getElementById('btn-replay').addEventListener('click', () => game.replay());
document.getElementById('btn-next').addEventListener('click', () => game.nextPlay());

window.addEventListener('keydown', (e) => {
  if (panel.open) { if (e.key === 'Escape') panel.close(); return; }
  if (ui.teaching) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); document.getElementById('btn-teach').click(); } return; }
  if (['1', '2', '3'].includes(e.key)) game.makeCall(Number(e.key) - 1);
  else if (e.key === 'r' || e.key === 'R') game.replay();
  else if ((e.key === ' ' || e.key === 'Enter') && game.mode === 'result') { e.preventDefault(); game.nextPlay(); }
});

game.toTitle();

let last = performance.now();
function frame(nowMs) {
  game.update(Math.min(0.05, (nowMs - last) / 1000));
  last = nowMs;
  requestAnimationFrame(frame);
}
requestAnimationFrame((n) => { last = n; ui.loaded(); frame(n); });
document.addEventListener('visibilitychange', () => { last = performance.now(); });

window.__game = game; // QA hooks for the screenshot and perf scripts
window.__info = () => ({ ...world.renderer.info.render, textures: world.renderer.info.memory.textures, geometries: world.renderer.info.memory.geometries, pixelRatio: world.renderer.getPixelRatio(), crowd: world.crowd.count });
