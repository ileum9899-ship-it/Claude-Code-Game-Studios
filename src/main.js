import tuning from './data/tuning.json';
import { createWorld } from './game/scene/world.js';
import { createAudio } from './game/audio.js';
import { createUi } from './game/ui.js';
import { createGame } from './game/game.js';
import { OPTIONS } from './game/logic/scenarios.js';

// URL params for QA/dev: ?seed=123&type=homePlay
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || (Date.now() & 0x7fffffff);
const forcedType = OPTIONS[params.get('type')] ? params.get('type') : undefined;

const world = createWorld(document.getElementById('view'), tuning);
const audio = createAudio(tuning.presentation);
const ui = createUi();
const game = createGame({ world, audio, ui, tuning, seed, forcedType });
ui.onCall((i) => game.makeCall(i));

document.getElementById('btn-start').addEventListener('click', () => game.startGame());
document.getElementById('btn-again').addEventListener('click', () => game.startGame());
document.getElementById('btn-replay').addEventListener('click', () => game.replay());
document.getElementById('btn-next').addEventListener('click', () => game.nextPlay());

window.addEventListener('keydown', (e) => {
  if (['1', '2', '3'].includes(e.key)) game.makeCall(Number(e.key) - 1);
  else if (e.key === 'r' || e.key === 'R') game.replay();
  else if ((e.key === ' ' || e.key === 'Enter') && game.mode === 'result') game.nextPlay();
});

let last = performance.now();
function frame(nowMs) {
  game.update(Math.min(0.05, (nowMs - last) / 1000));
  last = nowMs;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.__game = game; // QA hook for the screenshot script
