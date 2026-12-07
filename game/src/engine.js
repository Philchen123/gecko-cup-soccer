// Gecko Cup simulation: players, ball, possession, tackles, goalkeeper,
// AI and the match clock. Pure logic — no drawing, no DOM — so the same
// code runs the live game and the fast-forwarded screenshot scenes.
import { mulberry32, clamp, dist } from './rng.js';
import { PITCH, TEAMS, FORMATION, TUNE, MATCH_SECONDS, CELEBRATION_SECONDS } from './config.js';

const CX = (PITCH.x0 + PITCH.x1) / 2;
const CY = (PITCH.y0 + PITCH.y1) / 2;

export function formationSpot(teamIndex, slot) {
  const team = TEAMS[teamIndex];
  const f = FORMATION[slot];
  const along = team.attacks === 1 ? f.along : 1 - f.along;
  return {
    x: PITCH.x0 + along * (PITCH.x1 - PITCH.x0),
    y: PITCH.y0 + f.across * (PITCH.y1 - PITCH.y0),
  };
}

function goalTarget(teamIndex, rng, spread) {
  const team = TEAMS[teamIndex];
  const gx = team.attacks === 1 ? PITCH.x1 + 30 : PITCH.x0 - 30;
  const gy = CY + (rng() * 2 - 1) * spread;
  return { x: gx, y: clamp(gy, CY - PITCH.goalHalf + 12, CY + PITCH.goalHalf - 12) };
}

export class Match {
  constructor(seed = 1) {
    this.rng = mulberry32(seed);
    this.seed = seed;
    this.state = 'title'; // title | play | goal | fulltime
    this.timeLeft = MATCH_SECONDS;
    this.score = [0, 0];
    this.shots = [0, 0];
    this.celebrate = 0;
    this.lastScorer = -1;
    this.players = [];
    this.ball = { x: CX, y: CY, vx: 0, vy: 0, owner: null };
    this.possessionTime = 0;
    this.humanIndex = 4; // home #10, players[4]
    this.events = [];
    this._buildSquads();
    this.kickoff(1); // away concedes first, so home starts with the ball
  }

  _buildSquads() {
    this.players = [];
    for (let t = 0; t < 2; t++) {
      for (let s = 0; s < FORMATION.length; s++) {
        const spot = formationSpot(t, s);
        this.players.push({
          team: t,
          slot: s,
          role: FORMATION[s].role,
          num: FORMATION[s].num,
          x: spot.x,
          y: spot.y,
          homeX: spot.x,
          homeY: spot.y,
          vx: 0,
          vy: 0,
          face: TEAMS[t].attacks,
          stamina: 1,
          lastShot: -99,
          gkHold: 0,
        });
      }
    }
  }

  human() {
    return this.players[this.humanIndex];
  }

  kickoff(concededTeam) {
    // Reset everyone to formation; the team that conceded restarts.
    for (const p of this.players) {
      p.x = p.homeX;
      p.y = p.homeY;
      p.vx = 0;
      p.vy = 0;
      p.gkHold = 0;
    }
    this.ball.x = CX;
    this.ball.y = CY;
    this.ball.vx = 0;
    this.ball.vy = 0;
    const starter = this.players.find((p) => p.team === concededTeam && p.num === 10);
    this.ball.owner = starter;
    this.possessionTime = 0;
  }

  _movePlayer(p, tx, ty, speed, dt) {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 2) {
      p.vx = 0;
      p.vy = 0;
      return;
    }
    p.vx = (dx / d) * speed;
    p.vy = (dy / d) * speed;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.face = dx >= 0 ? 1 : -1;
  }

  _clampPlayer(p) {
    p.x = clamp(p.x, PITCH.x0 + 8, PITCH.x1 - 8);
    p.y = clamp(p.y, PITCH.y0 + 8, PITCH.y1 - 8);
  }

  shoot(p, target) {
    const now = this._clock;
    if (now - p.lastShot < TUNE.shootCooldown) return false;
    p.lastShot = now;
    this.shots[p.team]++;
    const dx = target.x - this.ball.x;
    const dy = target.y - this.ball.y;
    const d = Math.hypot(dx, dy) || 1;
    this.ball.vx = (dx / d) * TUNE.shootSpeed;
    this.ball.vy = (dy / d) * TUNE.shootSpeed;
    this.ball.owner = null;
    this.possessionTime = 0;
    return true;
  }

  pass(p) {
    // Pass to the furthest-upfield teammate.
    const mates = this.players.filter((q) => q.team === p.team && q !== p);
    const dir = TEAMS[p.team].attacks;
    mates.sort((a, b) => (b.x - a.x) * dir);
    const mate = mates[0];
    if (!mate) return false;
    const dx = mate.x - this.ball.x;
    const dy = mate.y - this.ball.y;
    const d = Math.hypot(dx, dy) || 1;
    this.ball.vx = (dx / d) * TUNE.passSpeed;
    this.ball.vy = (dy / d) * TUNE.passSpeed;
    this.ball.owner = null;
    this.possessionTime = 0;
    return true;
  }

  _goalScored(team) {
    this.score[team]++;
    this.lastScorer = team;
    this.state = 'goal';
    this.celebrate = CELEBRATION_SECONDS;
    this.events.push({ type: 'goal', team, score: [...this.score] });
  }

  step(dt, humanInput) {
    this._clock = (this._clock || 0) + dt;
    if (this.state === 'goal') {
      this.celebrate -= dt;
      this._driftBall(dt);
      if (this.celebrate <= 0) {
        this.kickoff(1 - this.lastScorer);
        this.state = 'play';
      }
      return;
    }
    if (this.state !== 'play') return;

    this.timeLeft -= dt;
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this.state = 'fulltime';
      this.ball.owner = null;
      return;
    }

    const carrier = this.ball.owner;
    if (carrier) this.possessionTime += dt;

    // --- human player ---
    const me = this.human();
    if (carrier === me) {
      const sprint = humanInput.sprint && me.stamina > 0.05;
      const speed = TUNE.dribbleSpeed * (sprint ? TUNE.sprintMult : 1);
      this._movePlayer(me, me.x + humanInput.mx * 100, me.y + humanInput.my * 100, speed, dt);
      if (sprint) me.stamina = Math.max(0, me.stamina - dt * 0.45);
      if (humanInput.shoot) {
        const spread = (this.rng() * 2 - 1) * TUNE.humanShootSpread;
        const target = { x: PITCH.x1 + 30, y: CY + spread };
        if (this.shoot(me, target)) {
          this.events.push({ type: 'shot', team: 0 });
        }
      } else if (humanInput.pass) {
        this.pass(me);
      }
    } else {
      // chase the loose ball, or hold shape
      const speed = TUNE.baseSpeed;
      if (!carrier) this._movePlayer(me, this.ball.x, this.ball.y, speed, dt);
      else this._movePlayer(me, me.homeX + (this.ball.x - CX) * 0.35, me.homeY + (this.ball.y - CY) * 0.3, speed * 0.9, dt);
    }
    if (!humanInput.sprint) me.stamina = Math.min(1, me.stamina + dt * 0.25);

    // --- AI players ---
    for (const p of this.players) {
      if (p === me) continue;
      this._aiMove(p, carrier, dt);
    }

    // --- ball ---
    if (this.ball.owner) {
      const o = this.ball.owner;
      this.ball.x = o.x + o.face * TUNE.dribbleAhead;
      this.ball.y = o.y;
      this.ball.vx = 0;
      this.ball.vy = 0;
      // a carrier who holds it too long is forced to pass
      if (o.role !== 'gk' && this.possessionTime > TUNE.carrierStallPass) this.pass(o);
    } else {
      this._driftBall(dt);
      this._checkTrap();
    }

    // tackles: an opponent glued to the carrier can steal it
    if (this.ball.owner && this.possessionTime > TUNE.tackleGrace) {
      const c = this.ball.owner;
      for (const p of this.players) {
        if (p.team === c.team) continue;
        if (dist(p.x, p.y, c.x, c.y) < TUNE.tackleDistance) {
          if (this.rng() < TUNE.tackleRate * dt) {
            this.ball.owner = p;
            this.possessionTime = 0;
            break;
          }
        }
      }
    }

    for (const p of this.players) this._clampPlayer(p);
    this._checkGoal();
  }

  _driftBall(dt) {
    const b = this.ball;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    const drag = Math.exp(-1.1 * dt);
    b.vx *= drag;
    b.vy *= drag;
    const inMouth = Math.abs(b.y - CY) < PITCH.goalHalf;
    // never let the ball drift out the back of the net
    if (b.x < PITCH.x0 - PITCH.goalDepth - 6) {
      b.x = PITCH.x0 - PITCH.goalDepth - 6;
      b.vx = 0;
    }
    if (b.x > PITCH.x1 + PITCH.goalDepth + 6) {
      b.x = PITCH.x1 + PITCH.goalDepth + 6;
      b.vx = 0;
    }
    if (!inMouth) {
      if (b.x < PITCH.x0 + TUNE.ballRadius) {
        b.x = PITCH.x0 + TUNE.ballRadius;
        b.vx = Math.abs(b.vx) * 0.55;
      }
      if (b.x > PITCH.x1 - TUNE.ballRadius) {
        b.x = PITCH.x1 - TUNE.ballRadius;
        b.vx = -Math.abs(b.vx) * 0.55;
      }
    }
    if (b.y < PITCH.y0 + TUNE.ballRadius) {
      b.y = PITCH.y0 + TUNE.ballRadius;
      b.vy = Math.abs(b.vy) * 0.55;
    }
    if (b.y > PITCH.y1 - TUNE.ballRadius) {
      b.y = PITCH.y1 - TUNE.ballRadius;
      b.vy = -Math.abs(b.vy) * 0.55;
    }
    if (Math.hypot(b.vx, b.vy) < 4) {
      b.vx = 0;
      b.vy = 0;
    }
  }

  _checkTrap() {
    const b = this.ball;
    const speed = Math.hypot(b.vx, b.vy);
    // Goalkeeper save attempt: a fast shot into the keeper's reach is
    // caught or parried, even though it is too fast to trap.
    const gk = this.players.find(
      (p) => p.role === 'gk' && dist(p.x, p.y, b.x, b.y) < TUNE.gkCatchRadius,
    );
    if (gk && speed > 200 && !b.owner) {
      const towardGoal =
        (gk.team === 0 && b.vx < 0) || (gk.team === 1 && b.vx > 0);
      if (towardGoal) {
        if (this.rng() < TUNE.gkCatchChance) {
          b.owner = gk;
          gk.gkHold = TUNE.gkHoldSeconds;
          this.possessionTime = 0;
          b.vx = 0;
          b.vy = 0;
          return;
        }
        b.vx = -b.vx * 0.45;
        b.vy = (this.rng() * 2 - 1) * 220;
        return;
      }
    }
    if (speed > TUNE.trapMaxSpeed) return;
    let best = null;
    let bestD = TUNE.trapDistance;
    for (const p of this.players) {
      const d = dist(p.x, p.y, b.x, b.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    if (best) {
      b.owner = best;
      this.possessionTime = 0;
      b.vx = 0;
      b.vy = 0;
    }
  }

  _checkGoal() {
    const b = this.ball;
    if (b.owner) return;
    if (Math.abs(b.y - CY) > PITCH.goalHalf) return;
    if (b.x < PITCH.x0 - PITCH.goalDepth) this._goalScored(1); // into the left goal: coral's attack is left, so home concedes... see below
    else if (b.x > PITCH.x1 + PITCH.goalDepth) this._goalScored(0);
  }

  _aiMove(p, carrier, dt) {
    const team = TEAMS[p.team];
    const b = this.ball;
    const myGoalX = team.attacks === 1 ? PITCH.x0 : PITCH.x1;
    const oppGoalX = team.attacks === 1 ? PITCH.x1 : PITCH.x0;

    if (p.role === 'gk') {
      // hold the line, track the ball; distribute after a catch
      if (carrier === p) {
        p.gkHold -= dt;
        p.x = myGoalX + (team.attacks === 1 ? 16 : -16);
        p.y += clamp(b.y - p.y, -90 * dt, 90 * dt);
        if (p.gkHold <= 0) this.pass(p);
        return;
      }
      const tx = myGoalX + (team.attacks === 1 ? 16 : -16);
      const ty = clamp(b.y, CY - PITCH.goalHalf, CY + PITCH.goalHalf);
      this._movePlayer(p, tx, ty, 150, dt);
      return;
    }

    if (carrier === p) {
      // dribble at goal, shoot in range
      const dGoal = dist(p.x, p.y, oppGoalX, CY);
      if (dGoal < TUNE.aiShootRange) {
        const t = goalTarget(p.team, this.rng, TUNE.aiShootSpread);
        if (this.shoot(p, t)) this.events.push({ type: 'shot', team: p.team });
        return;
      }
      this._movePlayer(p, oppGoalX, CY + (this.rng() - 0.5) * 60, TUNE.dribbleSpeed, dt);
      return;
    }

    if (!carrier) {
      // loose ball: nearest outfielder goes for it
      const mates = this.players.filter((q) => q.team === p.team && q.role !== 'gk');
      const nearest = mates.reduce((a, q) => (dist(q.x, q.y, b.x, b.y) < dist(a.x, a.y, b.x, b.y) ? q : a), mates[0]);
      if (nearest === p) {
        this._movePlayer(p, b.x, b.y, TUNE.baseSpeed * 1.05, dt);
        return;
      }
    } else if (carrier.team !== p.team) {
      // pressing: closest defender hunts the carrier
      const foes = this.players.filter((q) => q.team === p.team && q.role !== 'gk');
      const nearest = foes.reduce((a, q) => (dist(q.x, q.y, b.x, b.y) < dist(a.x, a.y, b.x, b.y) ? q : a), foes[0]);
      if (nearest === p) {
        const d = dist(p.x, p.y, b.x, b.y);
        const speed = d < TUNE.pressSprintRange ? TUNE.baseSpeed * TUNE.sprintMult : TUNE.baseSpeed;
        this._movePlayer(p, b.x, b.y, speed, dt);
        return;
      }
    }

    // otherwise: hold shape, blended toward the ball
    const anchorX = p.homeX + (b.x - CX) * 0.3;
    const anchorY = p.homeY + (b.y - CY) * 0.35;
    // attackers push upfield when their team has it
    const push = carrier && carrier.team === p.team && p.role === 'fw' ? 60 * team.attacks : 0;
    this._movePlayer(p, anchorX + push, anchorY, TUNE.baseSpeed * 0.85, dt);
  }
}
