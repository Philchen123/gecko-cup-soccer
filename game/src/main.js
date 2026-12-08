// The browser runs the same fixed simulation step used by the screenshot scenes.
import { Match } from './engine.js';
import { draw } from './render.js';
import { Controls } from './controls.js';
import { SoundBank } from './audio.js';
import { stageScene } from './scenes.js';
import { SIM_STEP } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const sounds = new SoundBank();
const ui = { paused: false, muted: false };
let button = null;
let match = new Match(1);

const params = new URLSearchParams(window.location.search);
const requestedScene = params.get('shot');
const shotKind = ['start', 'play', 'goal', 'end'].includes(requestedScene) ? requestedScene : null;
const shotSeed = Number(params.get('seed')) || 1;

const controls = new Controls(canvas, (x, y) => {
  if (button && x >= button.x && x <= button.x + button.w && y >= button.y && y <= button.y + button.h) {
    startMatch();
    return;
  }
  if (!ui.paused && match.state === 'play' && match.shoot(match.human(), { x, y })) sounds.kick();
});

function startMatch() {
  match = new Match(match.seed + 1);
  match.state = 'play';
  ui.paused = false;
  controls.takeActions();
  sounds.unlock();
  sounds.whistle(1);
}

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const key = e.key.toLowerCase();
  if (key === 'p' && match.state === 'play') ui.paused = !ui.paused;
  if (key === 'm') ui.muted = sounds.toggleMute();
  if (key === 'enter' && (match.state === 'title' || match.state === 'fulltime')) startMatch();
  if (key === 'r' && match.state === 'fulltime') startMatch();
});

let last = performance.now();
let elapsed = 0;
let accumulator = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  elapsed += dt;

  if (!ui.paused && (match.state === 'play' || match.state === 'goal')) {
    accumulator += dt;
    while (accumulator >= SIM_STEP) {
      const before = match.state;
      const human = match.human();
      const lastShot = human.lastShot;
      const actions = controls.takeActions();
      const canPass = actions.pass && !actions.shoot && before === 'play' && match.ball.owner === human;
      match.step(SIM_STEP, { ...controls.moveVector(), ...actions });
      accumulator -= SIM_STEP;
      if (human.lastShot !== lastShot || canPass) sounds.kick();
      if (before === 'play' && match.state === 'goal') sounds.goalCheer();
      if (before === 'goal' && match.state === 'play') sounds.whistle(1);
      if (match.state === 'fulltime') {
        sounds.whistle(3);
        accumulator = 0;
      }
    }
  } else {
    accumulator = 0;
    controls.takeActions();
  }

  button = draw(ctx, match, ui, elapsed);
  canvas.style.cursor = button ? 'pointer' : '';
  requestAnimationFrame(frame);
}

if (shotKind) {
  match = stageScene(shotKind, shotSeed);
  draw(ctx, match, ui, 1);
  window.__shotReady = true;
} else {
  button = draw(ctx, match, ui, 0);
  requestAnimationFrame(frame);
}
