// Gecko Cup — game loop, screens, sound event dispatch and shot mode.
// Live play: title -> kick off -> 2:00 match (with goal celebrations) -> full time.
// Shot mode (?shot=start|play|goal|end&seed=N): stage one scene, draw it
// once and set window.__shotReady so the screenshot tool knows it is done.
import { Match } from './engine.js';
import { draw } from './render.js';
import { Controls } from './controls.js';
import { SoundBank } from './audio.js';
import { stageScene } from './scenes.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const sounds = new SoundBank();
const ui = { paused: false, muted: false, mouse: null };
let button = null; // current screen button hit-box, if any
let match = new Match(1);
let lastCountdownSec = -1;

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
  // Click-to-shoot: aim a shot directly at the cursor while playing
  if (match.state === 'play' && !ui.paused && match.ball.owner === match.human()) {
    const me = match.human();
    const dx = x - match.ball.x;
    const dy = y - match.ball.y;
    const d = Math.hypot(dx, dy) || 1;
    const target = { x: match.ball.x + (dx / d) * 650, y: match.ball.y + (dy / d) * 650 };
    if (match.shoot(me, target, 1.03)) sounds.kick();
  }
});
ui.mouse = controls.mouse;

function startMatch() {
  match = new Match(match.seed + 1);
  match.state = 'play';
  ui.paused = false;
  lastCountdownSec = -1;
  sounds.whistle(1);
}

window.addEventListener('keydown', (e) => {
  sounds.unlock();
  const k = e.key.toLowerCase();
  if (k === 'p' && (match.state === 'play' || match.state === 'goal')) {
    ui.paused = !ui.paused;
    sounds.click();
  }
  if (k === 'm') {
    ui.muted = sounds.toggleMute();
  }
  if (k === 'enter') {
    if (match.state === 'title' || match.state === 'fulltime') startMatch();
  }
  if (k === 'r' && match.state === 'fulltime') startMatch();
});

function playPendingSounds(m) {
  if (m.events.length === 0) return;
  for (const ev of m.events) {
    if (ev.type === 'goal') sounds.goalCheer();
    else if (ev.type === 'shot') sounds.kick();
    else if (ev.type === 'pass') sounds.pass();
    else if (ev.type === 'save') sounds.save();
    else if (ev.type === 'post') sounds.post();
    else if (ev.type === 'tackle') sounds.tackle();
    else if (ev.type === 'fulltime') sounds.whistle(3);
  }
  m.events.length = 0;
}

let last = performance.now();
let elapsed = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  elapsed += dt;

  if (!shotKind && (match.state === 'play' || match.state === 'goal') && !ui.paused) {
    const mv = controls.moveVector();
    const acts = controls.takeActions();
    match.step(dt, { mx: mv.mx, my: mv.my, sprint: mv.sprint, shoot: acts.shoot, pass: acts.pass });
    playPendingSounds(match);

    // Final 5-second countdown ticks
    const sec = Math.ceil(match.timeLeft);
    if (match.state === 'play' && sec <= 5 && sec >= 1 && sec !== lastCountdownSec) {
      lastCountdownSec = sec;
      sounds.tick();
    }
  }
  button = draw(ctx, match, ui, elapsed);
  requestAnimationFrame(frame);
}

if (shotKind) {
  // Staged scene: simulate fast, draw once, signal ready
  match = stageScene(shotKind, shotSeed);
  button = draw(ctx, match, { paused: false, muted: false, mouse: null }, 1.0);
  window.__shotReady = true;
} else {
  requestAnimationFrame(frame);
}
