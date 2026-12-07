// Screenshot scenes + autopilot. The autopilot plays as the human (#10):
// chase the ball, dribble at goal, shoot inside 260px, pass sometimes.
// Scenes run the simulation in fast fixed steps (no rendering per step),
// then leave the match in a photogenic state for one real render.
import { Match } from './engine.js';
import { PITCH } from './config.js';

const STEP = 1 / 60;
const GOAL_X = PITCH.x1 + 30;
const GOAL_Y = (PITCH.y0 + PITCH.y1) / 2;

function autopilotInput(match) {
  const me = match.human();
  const b = match.ball;
  const input = { mx: 0, my: 0, sprint: false, shoot: false, pass: false };
  const dx = b.x - me.x;
  const dy = b.y - me.y;
  const d = Math.hypot(dx, dy) || 1;
  if (b.owner === me) {
    // dribble at the goal
    const gx = GOAL_X - me.x;
    const gy = GOAL_Y - me.y;
    const gd = Math.hypot(gx, gy) || 1;
    input.mx = gx / gd;
    input.my = gy / gd;
    input.sprint = true;
    if (gd < 260) input.shoot = true;
    else if (match.rng() < 0.004) input.pass = true;
  } else if (!b.owner) {
    input.mx = dx / d;
    input.my = dy / d;
    input.sprint = d > 200;
  } else {
    // support run: drift toward the ball's lane
    input.mx = dx / d;
    input.my = dy / d;
  }
  return input;
}

function run(match, seconds, stopAtGoal = false) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    match.step(STEP, autopilotInput(match));
    if (stopAtGoal && match.state === 'goal') return true;
    if (match.state === 'fulltime') return true;
  }
  return match.state === 'goal';
}

// Stage one scene and return the match to render. The caller sets
// window.__shotReady once the frame is drawn.
export function stageScene(kind, seed) {
  const match = new Match(seed);
  if (kind === 'start') {
    match.state = 'title';
    return match;
  }
  match.state = 'play';
  if (kind === 'play') {
    run(match, 35);
    match.state = 'play';
    return match;
  }
  if (kind === 'goal') {
    const scored = run(match, 100, true);
    if (!scored) {
      // fallback: stage a real 1-0 celebration from live game state
      match.score = [1, 0];
      match.lastScorer = 0;
      match.ball.x = PITCH.x1 + 10;
      match.ball.y = GOAL_Y;
      match.ball.vx = 0;
      match.ball.vy = 0;
      match.ball.owner = null;
      match.state = 'goal';
      match.celebrate = 1.6;
    } else {
      match.celebrate = 1.6;
    }
    return match;
  }
  // end: a whole match, autopilot on both sides (run long enough that the
  // clock reaches 0:00 even with goal celebrations pausing it)
  run(match, 200);
  match.state = 'fulltime';
  return match;
}
