// Screenshot scenes + autopilot. The autopilot plays as the human (#10):
// chase loose balls, make attacking runs, weave toward goal, pass when pressed,
// and fire corner shots in range. Scenes run the simulation in fast fixed steps,
// then leave the match in a photogenic state for one real render.
import { Match } from './engine.js';
import { PITCH, TUNE } from './config.js';
import { clamp, dist } from './rng.js';

const STEP = 1 / 60;
const CX = (PITCH.x0 + PITCH.x1) / 2;
const GOAL_X = PITCH.x1;
const GOAL_Y = (PITCH.y0 + PITCH.y1) / 2;

export function autopilotInput(match) {
  const me = match.human();
  const b = match.ball;
  const input = { mx: 0, my: 0, sprint: false, shoot: false, pass: false };
  const dx = b.x - me.x;
  const dy = b.y - me.y;
  const d = Math.hypot(dx, dy) || 1;

  if (b.owner === me) {
    const gd = dist(me.x, me.y, GOAL_X, GOAL_Y);
    if (gd < TUNE.aiShootRange) {
      input.mx = 1;
      input.my = 0; // let smartGoalTarget pick the open corner away from GK
      input.shoot = true;
      return input;
    }
    // Check nearest defender to weave or pass
    const nearestOpp = match.players
      .filter((o) => o.team === 1 && o.role !== 'gk')
      .reduce((best, o) => {
        const od = dist(me.x, me.y, o.x, o.y);
        return od < best.d ? { d: od, o } : best;
      }, { d: 999, o: null });

    let aimX = GOAL_X;
    let aimY = GOAL_Y + clamp((me.y - GOAL_Y) * 0.42, -85, 85);
    const openForwardMate = match.players.find(
      (m) => m.team === 0 && m !== me && m.role !== 'gk' && m.x > me.x + 25 && dist(me.x, me.y, m.x, m.y) > 85,
    );
    if (nearestOpp.o && nearestOpp.d < 125) {
      const oppAhead = nearestOpp.o.x - me.x > -12;
      if (oppAhead) {
        let dodgeSign = me.y >= nearestOpp.o.y ? 1 : -1;
        if (me.y < PITCH.y0 + 90) dodgeSign = 1;
        if (me.y > PITCH.y1 - 90) dodgeSign = -1;
        aimX = me.x + 110;
        aimY = clamp(me.y + dodgeSign * 145, PITCH.y0 + 42, PITCH.y1 - 42);
      }
      if (openForwardMate && nearestOpp.d < 62 && me.passCooldown <= 0 && match.rng() < 0.08) {
        input.pass = true;
      }
    } else if (match.possessionTime > TUNE.carrierStallPass && me.passCooldown <= 0) {
      input.pass = true;
    }
    const tx = aimX - me.x;
    const ty = aimY - me.y;
    const td = Math.hypot(tx, ty) || 1;
    input.mx = tx / td;
    input.my = ty / td;
    input.sprint = gd < 420 && nearestOpp.d < 160 && me.stamina > 0.35;
  } else if (!b.owner) {
    // Chase loose ball if nearest outfielder, else push into attacking space
    const mates = match.players.filter((q) => q.team === 0 && q.role !== 'gk');
    const nearest = mates.reduce((a, q) => (dist(q.x, q.y, b.x, b.y) < dist(a.x, a.y, b.x, b.y) ? q : a), mates[0]);
    if (nearest === me || d < 160) {
      input.mx = dx / d;
      input.my = dy / d;
      input.sprint = d > 80 && me.stamina > 0.25;
    } else {
      const targetX = clamp(me.homeX + (b.x - CX) * 0.45 + 110, PITCH.x0 + 180, PITCH.x1 - 120);
      const targetY = clamp(me.homeY + (b.y - GOAL_Y) * 0.35, PITCH.y0 + 50, PITCH.y1 - 50);
      const tx = targetX - me.x;
      const ty = targetY - me.y;
      const td = Math.hypot(tx, ty) || 1;
      input.mx = tx / td;
      input.my = ty / td;
    }
  } else if (b.owner.team === 1) {
    // Press only if nearest Gecko outfielder; otherwise stay poised for counter-attack!
    const mates = match.players.filter((q) => q.team === 0 && q.role !== 'gk');
    const nearest = mates.reduce((a, q) => (dist(q.x, q.y, b.x, b.y) < dist(a.x, a.y, b.x, b.y) ? q : a), mates[0]);
    if (nearest === me) {
      const tx = b.x - me.x;
      const ty = b.y - me.y;
      const td = Math.hypot(tx, ty) || 1;
      input.mx = tx / td;
      input.my = ty / td;
      input.sprint = td < 220 && me.stamina > 0.28;
      if (td < 48 && td > 26 && me.lungeCooldown <= 0 && match.rng() < 0.08) {
        input.shoot = true; // tackle lunge
      }
    } else {
      const targetX = clamp(me.homeX + (b.x - CX) * 0.35 + 40, PITCH.x0 + 180, PITCH.x1 - 140);
      const targetY = clamp(me.homeY + (b.y - GOAL_Y) * 0.3, PITCH.y0 + 50, PITCH.y1 - 50);
      const tx = targetX - me.x;
      const ty = targetY - me.y;
      const td = Math.hypot(tx, ty) || 1;
      if (td > 10) {
        input.mx = tx / td;
        input.my = ty / td;
      }
    }
  } else {
    // Teammate has the ball: make an incisive forward attacking run!
    const targetX = clamp(Math.max(me.homeX + 170, b.x + 150), PITCH.x0 + 220, PITCH.x1 - 130);
    const targetY = b.y < GOAL_Y ? GOAL_Y + 85 : GOAL_Y - 85;
    const tx = targetX - me.x;
    const ty = targetY - me.y;
    const td = Math.hypot(tx, ty) || 1;
    if (td > 14) {
      input.mx = tx / td;
      input.my = ty / td;
      input.sprint = td > 120 && me.stamina > 0.35;
    }
    // Call for a pass when open ahead of carrier
    if (me.x > b.x + 85 && match.rng() < 0.02) {
      input.pass = true;
    }
  }
  return input;
}

function run(match, seconds, predicate = null) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    match.step(STEP, autopilotInput(match));
    if (predicate && predicate(match)) return true;
    if (match.state === 'fulltime') return true;
  }
  return false;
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
    // Advance into exciting active play — ideally with a live shot or attack in progress
    run(match, 32);
    const hitAction = run(match, 22, (m) => {
      if (m.state !== 'play') return false;
      const bSpeed = Math.hypot(m.ball.vx, m.ball.vy);
      const totalGoals = m.score[0] + m.score[1];
      return totalGoals >= 1 && bSpeed > 320 && m.ball.x > PITCH.x0 + 180 && m.ball.x < PITCH.x1 - 120;
    });
    if (!hitAction && match.state !== 'play') {
      run(match, 4, (m) => m.state === 'play');
    }
    return match;
  }
  if (kind === 'goal') {
    const scored = run(match, 110, (m) => m.state === 'goal');
    if (scored) {
      // Advance 0.25s into celebration so confetti has blossomed nicely
      for (let i = 0; i < 15; i++) match.step(STEP, { mx: 0, my: 0, sprint: false, shoot: false, pass: false });
    } else {
      match.score = [1, 0];
      match.lastScorer = 0;
      match.lastScorerNum = 10;
      match.ball.x = PITCH.x1 + 14;
      match.ball.y = GOAL_Y - 22;
      match.ball.vx = 0;
      match.ball.vy = 0;
      match.ball.owner = null;
      match.state = 'goal';
      match.celebrate = 1.5;
      match.netRipple[1] = 0.85;
      match._spawnConfetti(PITCH.x1 + 8, GOAL_Y - 22, 0);
      match._spawnConfetti(CX, GOAL_Y - 20, 0);
    }
    return match;
  }
  // end: a whole 2:00 match, autopilot on both sides (run long enough that the
  // clock reaches 0:00 even with multiple goal celebrations pausing the clock)
  run(match, 260, (m) => m.state === 'fulltime');
  match.state = 'fulltime';
  return match;
}
