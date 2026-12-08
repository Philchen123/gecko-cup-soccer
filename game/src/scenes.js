// Play the real engine at fixed steps and freeze it for browser screenshots.
import { Match } from './engine.js';
import { CELEBRATION_SECONDS, PITCH, SIM_STEP } from './config.js';

const GOAL_X = PITCH.x1 + 30;
const GOAL_Y = (PITCH.y0 + PITCH.y1) / 2;

function autopilotInput(match) {
  const me = match.human();
  const ball = match.ball;
  const input = { mx: 0, my: 0, sprint: false, shoot: false, pass: false };
  if (ball.owner === me) {
    const dx = GOAL_X - me.x;
    const dy = GOAL_Y - me.y;
    const distance = Math.hypot(dx, dy) || 1;
    input.mx = dx / distance;
    input.my = dy / distance;
    input.sprint = true;
    if (distance < 260) input.shoot = true;
    else if (match.rng() < 0.004) input.pass = true;
  } else {
    const dx = ball.x - me.x;
    const dy = ball.y - me.y;
    const distance = Math.hypot(dx, dy) || 1;
    input.mx = dx / distance;
    input.my = dy / distance;
    input.sprint = !ball.owner && distance > 200;
  }
  return input;
}

export function stageScene(kind, seed) {
  const match = new Match(seed);
  if (kind === 'start') return match;

  match.state = 'play';
  while (match.state !== 'fulltime') {
    match.step(SIM_STEP, autopilotInput(match));
    if (kind === 'play' && match.timeLeft < 86 && match.ball.shot && !match.ball.owner && match.state === 'play') break;
    if (kind === 'goal' && match.state === 'goal' && match.celebrate < CELEBRATION_SECONDS - 0.42) break;
  }
  return match;
}
