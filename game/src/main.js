// Gecko Cup — game loop, screens and shot mode.
// Live play: title -> kick off -> 2:00 match -> full time.
// Shot mode (?shot=start|play|goal|end&seed=N): stage one scene, draw it
// once and set window.__shotReady so the screenshot tool knows it is done.
import { Match } from './engine.js';
import { draw } from './render.js';
import { Controls } from './controls.js';
import { SoundBank } from './audio.js';
import { stageScene } from './scenes.js';
import { VIEW } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const sounds = new SoundBank();
const ui = { paused: false };
let button = null; // current screen button hit-box, if any
let match = new Match(1);
let lastGoalScore = match.score.join('-');

const params = new URLSearchParams(window.location.search);
const shotKind = params.get('shot');
const shotSeed = Number(params.get('seed') || 1) || 1;

const controls = new Controls(canvas, (x, y) => {
  sounds.unlock();
  if (button && x >= button.x && x <= button.x + button.w && y >= button.y && y <= button.y + button.h) {
    sounds.click();
    startMatch();
    return;
  }
  // click-to-shoot: aim a shot at the cursor while playing
  if (match.state === 'play' && match.ball.owner === match.human()) {
    const me = match.human();
    const dx = x - match.ball.x;
    const dy = y - match.ball.y;
    const d = Math.hypot(dx, dy) || 1;
    const target = { x: match.ball.x + (dx / d) * 600, y: match.ball.y + (dy / d) * 600 };
    if (match.shoot(me, target)) sounds.kick();
  }
});

function startMatch() {
  match = new Match(match.seed + 1);
  match.state = 'play';
  ui.paused = false;
  lastGoalScore = match.score.join('-');
  sounds.whistle(1);
}

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'p' && match.state === 'play') {
    ui.paused = !ui.paused;
  }
  if (k === 'm') sounds.toggleMute();
  if (k === 'enter') {
    if (match.state === 'title' || match.state === 'fulltime') startMatch();
  }
  if (k === 'r' && match.state === 'fulltime') startMatch();
});

let last = performance.now();
let elapsed = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  elapsed += dt;

  if (!shotKind && match.state === 'play' && !ui.paused) {
    const mv = controls.moveVector();
    const acts = controls.takeActions();
    const before = match.score.join('-');
    match.step(dt, { mx: mv.mx, my: mv.my, sprint: mv.sprint, shoot: acts.shoot, pass: acts.pass });
    if (match.score.join('-') !== before) {
      sounds.goalCheer();
      lastGoalScore = match.score.join('-');
    }
    if (match.state === 'fulltime') sounds.whistle(3);
  }
  button = draw(ctx, match, ui, elapsed);
  requestAnimationFrame(frame);
}

if (shotKind) {
  // staged scene: simulate fast, draw once, signal ready
  match = stageScene(shotKind, shotSeed);
  button = draw(ctx, match, ui, 1.0);
  window.__shotReady = true;
} else {
  requestAnimationFrame(frame);
}
