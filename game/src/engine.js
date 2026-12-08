// Gecko Cup simulation: players, ball, possession, tackles, goalkeeper,
// AI, visual-effect hooks and match clock. Pure logic — no drawing, no DOM —
// so the same code runs the live game and the fast-forwarded screenshot scenes.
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

function smartGoalTarget(teamIndex, shooter, gk, rng, spread) {
  const team = TEAMS[teamIndex];
  const gx = team.attacks === 1 ? PITCH.x1 + 36 : PITCH.x0 - 36;
  const topCorner = CY - PITCH.goalHalf + 28;
  const botCorner = CY + PITCH.goalHalf - 28;
  // Aim toward the corner further from the goalkeeper most of the time
  let targetY;
  if (gk) {
    const distTop = Math.abs(gk.y - topCorner);
    const distBot = Math.abs(gk.y - botCorner);
    const openCorner = distTop > distBot ? topCorner : botCorner;
    const roll = rng();
    if (roll < 0.62) targetY = openCorner;
    else if (roll < 0.84) targetY = CY + (rng() * 2 - 1) * 32;
    else targetY = openCorner === topCorner ? botCorner : topCorner;
  } else {
    targetY = rng() < 0.5 ? topCorner : botCorner;
  }
  targetY += (rng() * 2 - 1) * spread;
  // Slight bias toward shooter's own side when at an extreme angle
  const angleBias = clamp((shooter.y - CY) * 0.08, -14, 14);
  return {
    x: gx,
    y: clamp(targetY - angleBias, CY - PITCH.goalHalf + 10, CY + PITCH.goalHalf - 10),
  };
}

export class Match {
  constructor(seed = 1) {
    this.rng = mulberry32(seed);
    this.seed = seed;
    this.state = 'title'; // title | play | goal | fulltime
    this.timeLeft = MATCH_SECONDS;
    this.score = [0, 0];
    this.shots = [0, 0];
    this.saves = [0, 0];
    this.celebrate = 0;
    this.lastScorer = -1;
    this.lastScorerNum = 10;
    this.players = [];
    this.ball = {
      x: CX,
      y: CY,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      spin: 0,
      owner: null,
      lastKicker: null,
      kickIgnore: 0,
      lastTouchTeam: 0,
      lastTouchNum: 10,
      trail: [],
      powerShot: false,
    };
    this.possessionTime = 0;
    this.humanIndex = 4; // home #10, players[4]
    this.events = [];
    this.particles = [];
    this.callouts = [];
    this.shake = 0;
    this.netRipple = [0, 0]; // [leftGoal, rightGoal]
    this.scoreFlash = [0, 0];
    this._clock = 0;
    this._buildSquads();
    this.kickoff(0); // home starts with kickoff on title/start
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
          faceX: TEAMS[t].attacks,
          faceY: 0,
          stride: 0,
          stamina: 1,
          lastShot: -99,
          gkHold: 0,
          diveTimer: 0,
          diveDir: 0,
          lungeTimer: 0,
          lungeCooldown: 0,
          lungeVx: 0,
          lungeVy: 0,
          passCooldown: 0,
          stunTimer: 0,
        });
      }
    }
  }

  human() {
    return this.players[this.humanIndex];
  }

  _gkOf(teamIndex) {
    return this.players[teamIndex * FORMATION.length];
  }

  kickoff(startingTeam) {
    for (const p of this.players) {
      p.x = p.homeX;
      p.y = p.homeY;
      p.vx = 0;
      p.vy = 0;
      p.faceX = TEAMS[p.team].attacks;
      p.faceY = 0;
      p.gkHold = 0;
      p.diveTimer = 0;
      p.lungeTimer = 0;
      p.lungeCooldown = 0;
      p.passCooldown = 0;
      p.stunTimer = 0;
      p.stamina = Math.min(1, p.stamina + 0.35);
    }
    const starter = this.players.find((p) => p.team === startingTeam && p.num === 10);
    if (starter) {
      starter.x = CX - TEAMS[startingTeam].attacks * 18;
      starter.y = CY;
    }
    this.ball.x = CX;
    this.ball.y = CY;
    this.ball.z = 0;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.vz = 0;
    this.ball.owner = starter || null;
    this.ball.lastKicker = null;
    this.ball.kickIgnore = 0;
    this.ball.trail = [];
    this.ball.powerShot = false;
    this.possessionTime = 0;
  }

  _spawnBurst(x, y, color, count, speedMin, speedMax, life = 0.45, size = 3.5) {
    for (let i = 0; i < count; i++) {
      const a = this.rng() * Math.PI * 2;
      const sp = speedMin + this.rng() * (speedMax - speedMin);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        color,
        life,
        maxLife: life,
        size: size * (0.7 + this.rng() * 0.6),
        confetti: false,
      });
    }
  }

  _spawnConfetti(x, y, teamIndex) {
    const team = TEAMS[teamIndex];
    const palette = [team.kit, team.kitLight, '#fde047', '#ffffff', '#38bdf8'];
    for (let i = 0; i < 42; i++) {
      const a = this.rng() * Math.PI * 2;
      const sp = 70 + this.rng() * 260;
      this.particles.push({
        x: x + (this.rng() - 0.5) * 30,
        y: y + (this.rng() - 0.5) * 60,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 40,
        color: palette[Math.floor(this.rng() * palette.length)],
        life: 1.4 + this.rng() * 0.7,
        maxLife: 2.0,
        size: 4 + this.rng() * 4,
        rot: this.rng() * Math.PI * 2,
        vrot: (this.rng() - 0.5) * 12,
        confetti: true,
      });
    }
  }

  _addCallout(text, x, y, color = '#fde047') {
    this.callouts.push({
      text,
      x: clamp(x, PITCH.x0 + 60, PITCH.x1 - 60),
      y: clamp(y, PITCH.y0 + 36, PITCH.y1 - 36),
      color,
      life: 0.95,
      maxLife: 0.95,
    });
  }

  _updateEffects(dt) {
    this.shake = Math.max(0, this.shake - dt * 28);
    this.netRipple[0] = Math.max(0, this.netRipple[0] - dt * 1.4);
    this.netRipple[1] = Math.max(0, this.netRipple[1] - dt * 1.4);
    this.scoreFlash[0] = Math.max(0, this.scoreFlash[0] - dt * 1.2);
    this.scoreFlash[1] = Math.max(0, this.scoreFlash[1] - dt * 1.2);

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      const drag = pt.confetti ? Math.exp(-1.7 * dt) : Math.exp(-4.5 * dt);
      pt.vx *= drag;
      pt.vy *= drag;
      if (pt.confetti) {
        pt.vy += 85 * dt;
        pt.rot += pt.vrot * dt;
      }
    }

    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.life -= dt;
      c.y -= 24 * dt;
      if (c.life <= 0) this.callouts.splice(i, 1);
    }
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
    const nx = dx / d;
    const ny = dy / d;
    p.vx = nx * speed;
    p.vy = ny * speed;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.faceX = nx;
    p.faceY = ny;
    p.stride += speed * dt * 0.11;
  }

  _moveVector(p, mx, my, speed, dt) {
    const len = Math.hypot(mx, my);
    if (len < 0.01) {
      p.vx = 0;
      p.vy = 0;
      return;
    }
    const nx = mx / len;
    const ny = my / len;
    p.vx = nx * speed;
    p.vy = ny * speed;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.faceX = nx;
    p.faceY = ny;
    p.stride += speed * dt * 0.11;
  }

  _clampPlayer(p) {
    p.x = clamp(p.x, PITCH.x0 + 10, PITCH.x1 - 10);
    p.y = clamp(p.y, PITCH.y0 + 10, PITCH.y1 - 10);
  }

  _separatePlayers() {
    const minD = TUNE.playerRadius * 2.08;
    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        const a = this.players[i];
        const b = this.players[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.001 && d < minD) {
          const push = (minD - d) * 0.5;
          const nx = dx / d;
          const ny = dy / d;
          const aWt = a.role === 'gk' ? 0.15 : 1;
          const bWt = b.role === 'gk' ? 0.15 : 1;
          const tot = aWt + bWt;
          a.x -= nx * push * (aWt / tot) * 2;
          a.y -= ny * push * (aWt / tot) * 2;
          b.x += nx * push * (bWt / tot) * 2;
          b.y += ny * push * (bWt / tot) * 2;
        } else if (d <= 0.001) {
          a.x -= 1;
          b.x += 1;
        }
      }
    }
  }

  shoot(p, target, powerMult = 1.0) {
    const now = this._clock;
    if (now - p.lastShot < TUNE.shootCooldown) return false;
    p.lastShot = now;
    this.shots[p.team]++;
    const dx = target.x - this.ball.x;
    const dy = target.y - this.ball.y;
    const d = Math.hypot(dx, dy) || 1;
    const nx = dx / d;
    const ny = dy / d;
    const speed = TUNE.shootSpeed * powerMult;
    this.ball.vx = nx * speed;
    this.ball.vy = ny * speed;
    this.ball.vz = 105 + this.rng() * 45;
    this.ball.owner = null;
    this.ball.lastKicker = p;
    this.ball.kickIgnore = TUNE.kickIgnoreSeconds;
    this.ball.lastTouchTeam = p.team;
    this.ball.lastTouchNum = p.num;
    this.ball.powerShot = true;
    this.possessionTime = 0;
    p.faceX = nx;
    p.faceY = ny;
    this.shake = Math.max(this.shake, 4.5);
    this._spawnBurst(this.ball.x, this.ball.y, TEAMS[p.team].kitLight, 9, 60, 190, 0.32, 3.2);
    this.events.push({ type: 'shot', team: p.team });
    return true;
  }

  pass(p, preferredMate = null) {
    const dir = TEAMS[p.team].attacks;
    let mate = preferredMate;
    if (!mate) {
      const mates = this.players.filter((q) => q.team === p.team && q !== p && q.role !== 'gk');
      if (mates.length === 0) return false;
      // Score teammates by forward progress + openness (distance from nearest opponent)
      let bestScore = -1e9;
      for (const m of mates) {
        const forward = (m.x - p.x) * dir;
        const nearestOpp = this.players
          .filter((o) => o.team !== p.team)
          .reduce((best, o) => Math.min(best, dist(m.x, m.y, o.x, o.y)), 999);
        const dToMate = dist(p.x, p.y, m.x, m.y);
        const score = forward * 1.15 + Math.min(nearestOpp, 150) * 1.3 - Math.abs(dToMate - 230) * 0.2;
        if (score > bestScore) {
          bestScore = score;
          mate = m;
        }
      }
    }
    if (!mate) return false;
    // Lead the pass slightly ahead of moving teammate
    const leadX = clamp(mate.x + mate.vx * 0.24 + dir * 24, PITCH.x0 + 30, PITCH.x1 - 30);
    const leadY = clamp(mate.y + mate.vy * 0.24, PITCH.y0 + 30, PITCH.y1 - 30);
    const dx = leadX - this.ball.x;
    const dy = leadY - this.ball.y;
    const d = Math.hypot(dx, dy) || 1;
    const passSp = clamp(d * 2.1, 435, TUNE.passSpeed);
    this.ball.vx = (dx / d) * passSp;
    this.ball.vy = (dy / d) * passSp;
    this.ball.vz = 42;
    this.ball.owner = null;
    this.ball.lastKicker = p;
    this.ball.kickIgnore = TUNE.kickIgnoreSeconds;
    this.ball.passGrace = 0.11;
    this.ball.lastTouchTeam = p.team;
    this.ball.lastTouchNum = p.num;
    this.ball.powerShot = false;
    this.possessionTime = 0;
    p.passCooldown = 0.7;
    p.faceX = dx / d;
    p.faceY = dy / d;
    this._spawnBurst(this.ball.x, this.ball.y, '#ffffff', 5, 40, 110, 0.22, 2.4);
    this.events.push({ type: 'pass', team: p.team });
    return true;
  }

  _goalScored(team) {
    this.score[team]++;
    this.lastScorer = team;
    this.lastScorerNum = this.ball.lastTouchTeam === team ? this.ball.lastTouchNum : 10;
    this.state = 'goal';
    this.celebrate = CELEBRATION_SECONDS;
    this.shake = 12;
    this.netRipple[team === 0 ? 1 : 0] = 1.0;
    this.scoreFlash[team] = 1.0;
    const burstX = team === 0 ? PITCH.x1 + 8 : PITCH.x0 - 8;
    this._spawnConfetti(burstX, clamp(this.ball.y, CY - 70, CY + 70), team);
    this._spawnConfetti(CX, CY - 20, team);
    this.events.push({ type: 'goal', team, num: this.lastScorerNum, score: [...this.score] });
  }

  step(dt, humanInput) {
    this._clock = (this._clock || 0) + dt;
    this._updateEffects(dt);

    if (this.state === 'goal') {
      this.celebrate -= dt;
      this._driftBall(dt);
      // Celebratory slow drift for players
      for (const p of this.players) {
        p.vx *= Math.exp(-3 * dt);
        p.vy *= Math.exp(-3 * dt);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        this._clampPlayer(p);
      }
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
      this.events.push({ type: 'fulltime' });
      return;
    }

    if (this.ball.kickIgnore > 0) this.ball.kickIgnore = Math.max(0, this.ball.kickIgnore - dt);
    if (this.ball.passGrace > 0) this.ball.passGrace = Math.max(0, this.ball.passGrace - dt);

    for (const p of this.players) {
      if (p.diveTimer > 0) p.diveTimer = Math.max(0, p.diveTimer - dt);
      if (p.lungeTimer > 0) p.lungeTimer = Math.max(0, p.lungeTimer - dt);
      if (p.lungeCooldown > 0) p.lungeCooldown = Math.max(0, p.lungeCooldown - dt);
      if (p.passCooldown > 0) p.passCooldown = Math.max(0, p.passCooldown - dt);
      if (p.stunTimer > 0) p.stunTimer = Math.max(0, p.stunTimer - dt);
    }

    const carrier = this.ball.owner;
    if (carrier) this.possessionTime += dt;

    // --- human player (#10) ---
    const me = this.human();
    const hasMove = Math.abs(humanInput.mx) > 0.01 || Math.abs(humanInput.my) > 0.01;
    const wantSprint = humanInput.sprint && me.stamina > 0.06 && hasMove;

    if (me.stunTimer > 0) {
      me.vx *= Math.exp(-6 * dt);
      me.vy *= Math.exp(-6 * dt);
    } else if (me.lungeTimer > 0) {
      me.x += me.lungeVx * dt;
      me.y += me.lungeVy * dt;
      me.stride += 32 * dt;
      // Check immediate lunge steal
      if (this.ball.owner && this.ball.owner.team !== me.team) {
        if (dist(me.x, me.y, this.ball.owner.x, this.ball.owner.y) < TUNE.tackleLungeRange) {
          const victim = this.ball.owner;
          const kdx = victim.x - me.x;
          const kdy = victim.y - me.y;
          const kd = Math.hypot(kdx, kdy) || 1;
          victim.x += (kdx / kd) * 16;
          victim.y += (kdy / kd) * 16;
          victim.stunTimer = TUNE.tackleStun;
          this.ball.owner = me;
          this.ball.lastTouchTeam = me.team;
          this.ball.lastTouchNum = me.num;
          this.possessionTime = 0;
          me.lungeTimer = 0;
          this._spawnBurst(me.x, me.y, '#fde047', 10, 50, 160, 0.35, 3);
          this._addCallout('STEAL!', me.x, me.y - 22, '#bef264');
          this.events.push({ type: 'tackle', team: me.team });
        }
      }
    } else if (carrier === me) {
      const speed = TUNE.dribbleSpeed * (wantSprint ? TUNE.sprintMult : 1);
      this._moveVector(me, humanInput.mx, humanInput.my, speed, dt);
      if (wantSprint) {
        me.stamina = Math.max(0, me.stamina - dt * 0.42);
        if (this.rng() < 12 * dt) this._spawnBurst(me.x, me.y + 10, 'rgba(220,252,231,0.7)', 1, 15, 45, 0.22, 2.5);
      }
      if (humanInput.shoot) {
        const oppGk = this._gkOf(1);
        let target;
        if (Math.abs(humanInput.my) > 0.55) {
          // Player explicitly steers top/bottom corner
          const aimY = CY + Math.sign(humanInput.my) * (PITCH.goalHalf - 22) + (this.rng() * 2 - 1) * TUNE.humanShootSpread;
          target = { x: PITCH.x1 + 36, y: clamp(aimY, CY - PITCH.goalHalf + 10, CY + PITCH.goalHalf - 10) };
        } else {
          target = smartGoalTarget(0, me, oppGk, this.rng, TUNE.humanShootSpread);
        }
        this.shoot(me, target, 1.02);
      } else if (humanInput.pass) {
        this.pass(me);
      }
    } else {
      const speed = TUNE.baseSpeed * (wantSprint ? TUNE.sprintMult : 1);
      if (hasMove) {
        this._moveVector(me, humanInput.mx, humanInput.my, speed, dt);
        if (wantSprint) {
          me.stamina = Math.max(0, me.stamina - dt * 0.42);
          if (this.rng() < 10 * dt) this._spawnBurst(me.x, me.y + 10, 'rgba(220,252,231,0.7)', 1, 15, 45, 0.22, 2.5);
        }
      } else {
        me.vx = 0;
        me.vy = 0;
        // Face toward the ball when standing ready
        const bdx = this.ball.x - me.x;
        const bdy = this.ball.y - me.y;
        const bd = Math.hypot(bdx, bdy) || 1;
        me.faceX = bdx / bd;
        me.faceY = bdy / bd;
      }

      // Off-ball Space = Tackle Lunge toward ball/direction
      if (humanInput.shoot && me.lungeCooldown <= 0) {
        let lx = hasMove ? humanInput.mx : this.ball.x - me.x;
        let ly = hasMove ? humanInput.my : this.ball.y - me.y;
        const ld = Math.hypot(lx, ly) || 1;
        me.lungeVx = (lx / ld) * TUNE.tackleLungeSpeed;
        me.lungeVy = (ly / ld) * TUNE.tackleLungeSpeed;
        me.faceX = lx / ld;
        me.faceY = ly / ld;
        me.lungeTimer = TUNE.tackleLungeDur;
        me.lungeCooldown = TUNE.tackleLungeCooldown;
        this._spawnBurst(me.x, me.y + 8, '#bbf7d0', 6, 30, 100, 0.25, 2.5);
      }

      // Off-ball X = Call for pass from teammate
      if (humanInput.pass && carrier && carrier.team === me.team && carrier.role !== 'gk') {
        this.pass(carrier, me);
        this._addCallout('PASS!', me.x, me.y - 24, '#d9f99d');
      }
    }

    if (!wantSprint) me.stamina = Math.min(1, me.stamina + dt * 0.30);

    // --- AI players ---
    const liveCarrier = this.ball.owner;
    for (const p of this.players) {
      if (p === me) continue;
      this._aiMove(p, liveCarrier, dt);
    }

    this._separatePlayers();
    for (const p of this.players) this._clampPlayer(p);

    // --- ball ---
    if (this.ball.owner) {
      const o = this.ball.owner;
      this.ball.x = clamp(o.x + o.faceX * TUNE.dribbleAhead, PITCH.x0 + 6, PITCH.x1 - 6);
      this.ball.y = clamp(o.y + o.faceY * TUNE.dribbleAhead, PITCH.y0 + 6, PITCH.y1 - 6);
      this.ball.z = 0;
      this.ball.vx = 0;
      this.ball.vy = 0;
      this.ball.vz = 0;
      this.ball.trail.length = 0;
      this.ball.powerShot = false;
      this.ball.lastTouchTeam = o.team;
      this.ball.lastTouchNum = o.num;
      // AI carrier who holds it too long is forced to pass (never force human out of possession)
      if (o !== me && o.role !== 'gk' && this.possessionTime > TUNE.carrierStallPass) {
        this.pass(o);
      }
    } else {
      this._driftBall(dt);
      this._checkTrap();
    }

    // --- tackles: an opponent close to the carrier can win the ball ---
    if (this.ball.owner && this.possessionTime > TUNE.tackleGrace) {
      const c = this.ball.owner;
      if (c.role !== 'gk') {
        for (const p of this.players) {
          if (p.team === c.team || p.role === 'gk' || p.stunTimer > 0) continue;
          if (dist(p.x, p.y, c.x, c.y) < TUNE.tackleDistance + TUNE.playerRadius * 0.45) {
            if (this.rng() < TUNE.tackleRate * dt) {
              // Push tackled player back & briefly stun so the stealer can break away cleanly
              const kdx = c.x - p.x;
              const kdy = c.y - p.y;
              const kd = Math.hypot(kdx, kdy) || 1;
              c.x += (kdx / kd) * 18;
              c.y += (kdy / kd) * 18;
              c.stunTimer = TUNE.tackleStun;
              this.ball.owner = p;
              this.ball.lastTouchTeam = p.team;
              this.ball.lastTouchNum = p.num;
              this.possessionTime = 0;
              this._spawnBurst(this.ball.x, this.ball.y, '#fde047', 8, 45, 135, 0.3, 2.8);
              this.events.push({ type: 'tackle', team: p.team });
              break;
            }
          }
        }
      }
    }

    this._checkGoal();
  }

  _driftBall(dt) {
    const b = this.ball;
    const prevSpeed = Math.hypot(b.vx, b.vy);
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.spin += prevSpeed * dt * 0.055;

    // Simple visual z-loft arc
    if (b.z > 0 || b.vz > 0) {
      b.z += b.vz * dt;
      b.vz -= 440 * dt;
      if (b.z <= 0) {
        b.z = 0;
        b.vz = Math.abs(b.vz) > 45 ? -b.vz * 0.42 : 0;
      }
    }

    // Trail for fast-moving ball
    if (prevSpeed > 260) {
      b.trail.push({ x: b.x, y: b.y, z: b.z, power: b.powerShot });
      if (b.trail.length > 10) b.trail.shift();
    } else if (b.trail.length > 0) {
      b.trail.shift();
    }

    const inNet = b.x < PITCH.x0 || b.x > PITCH.x1;
    const drag = Math.exp(-(inNet ? 4.2 : TUNE.ballDrag) * dt);
    b.vx *= drag;
    b.vy *= drag;

    // Goalpost collisions (4 crisp posts)
    const posts = [
      [PITCH.x0, CY - PITCH.goalHalf],
      [PITCH.x0, CY + PITCH.goalHalf],
      [PITCH.x1, CY - PITCH.goalHalf],
      [PITCH.x1, CY + PITCH.goalHalf],
    ];
    for (const [px, py] of posts) {
      const dx = b.x - px;
      const dy = b.y - py;
      const d = Math.hypot(dx, dy);
      const minD = TUNE.ballRadius + 4.5;
      if (d > 0.001 && d < minD) {
        const nx = dx / d;
        const ny = dy / d;
        b.x = px + nx * minD;
        b.y = py + ny * minD;
        const dot = b.vx * nx + b.vy * ny;
        if (dot < 0) {
          b.vx = (b.vx - 2 * dot * nx) * 0.72;
          b.vy = (b.vy - 2 * dot * ny) * 0.72;
          this.shake = Math.max(this.shake, 6);
          this._spawnBurst(px, py, '#ffffff', 12, 80, 220, 0.38, 3);
          this._addCallout('POST!', px + (px < CX ? 36 : -36), py, '#f8fafc');
          this.events.push({ type: 'post' });
        }
      }
    }

    const inMouth = Math.abs(b.y - CY) < PITCH.goalHalf - 4;
    // Back & side of goal nets
    if (b.x < PITCH.x0 - PITCH.goalDepth + 6) {
      b.x = PITCH.x0 - PITCH.goalDepth + 6;
      b.vx = Math.abs(b.vx) * 0.2;
    }
    if (b.x > PITCH.x1 + PITCH.goalDepth - 6) {
      b.x = PITCH.x1 + PITCH.goalDepth - 6;
      b.vx = -Math.abs(b.vx) * 0.2;
    }
    if (inNet) {
      if (b.y < CY - PITCH.goalHalf + TUNE.ballRadius) {
        b.y = CY - PITCH.goalHalf + TUNE.ballRadius;
        b.vy = Math.abs(b.vy) * 0.35;
      }
      if (b.y > CY + PITCH.goalHalf - TUNE.ballRadius) {
        b.y = CY + PITCH.goalHalf - TUNE.ballRadius;
        b.vy = -Math.abs(b.vy) * 0.35;
      }
    }
    if (!inMouth) {
      if (b.x < PITCH.x0 + TUNE.ballRadius) {
        b.x = PITCH.x0 + TUNE.ballRadius;
        b.vx = Math.abs(b.vx) * 0.65;
      }
      if (b.x > PITCH.x1 - TUNE.ballRadius) {
        b.x = PITCH.x1 - TUNE.ballRadius;
        b.vx = -Math.abs(b.vx) * 0.65;
      }
    }
    if (b.y < PITCH.y0 + TUNE.ballRadius) {
      b.y = PITCH.y0 + TUNE.ballRadius;
      b.vy = Math.abs(b.vy) * 0.65;
    }
    if (b.y > PITCH.y1 - TUNE.ballRadius) {
      b.y = PITCH.y1 - TUNE.ballRadius;
      b.vy = -Math.abs(b.vy) * 0.65;
    }
    if (Math.hypot(b.vx, b.vy) < 4) {
      b.vx = 0;
      b.vy = 0;
    }
  }

  _checkTrap() {
    const b = this.ball;
    const speed = Math.hypot(b.vx, b.vy);
    // Goalkeeper save attempt: shots into the keeper's reach can be caught,
    // parried for rebounds, or sneak past on blistering corner strikes!
    const gk = this.players.find(
      (p) => p.role === 'gk' && dist(p.x, p.y, b.x, b.y) < TUNE.gkCatchRadius,
    );
    if (gk && speed > 175 && !b.owner && !(b.lastKicker === gk && b.kickIgnore > 0)) {
      const towardGoal = (gk.team === 0 && b.vx < 0) || (gk.team === 1 && b.vx > 0);
      if (towardGoal) {
        const reachFrac = dist(gk.x, gk.y, b.x, b.y) / TUNE.gkCatchRadius;
        const speedPenalty = clamp((speed - 450) / 700, 0, 0.28);
        const saveProb = clamp(TUNE.gkSaveBase - reachFrac * 0.22 - speedPenalty, 0.22, 0.84);
        gk.diveTimer = 0.34;
        gk.diveDir = b.y >= gk.y ? 1 : -1;
        if (this.rng() < saveProb) {
          this.saves[gk.team]++;
          this.events.push({ type: 'save', team: gk.team });
          if (this.rng() < TUNE.gkCatchChance) {
            b.owner = gk;
            gk.gkHold = TUNE.gkHoldSeconds;
            this.possessionTime = 0;
            b.vx = 0;
            b.vy = 0;
            b.vz = 0;
            b.z = 0;
            this._spawnBurst(b.x, b.y, '#38bdf8', 8, 40, 120, 0.3, 3);
            this._addCallout('SAVE!', gk.x + (gk.team === 0 ? 32 : -32), gk.y - 24, '#7dd3fc');
            return;
          }
          // Dramatic parry back out into the penalty box for rebound opportunities!
          b.vx = -b.vx * 0.42;
          b.vy = (b.y >= gk.y ? 1 : -1) * (130 + this.rng() * 140);
          b.vz = 65;
          b.lastKicker = gk;
          b.kickIgnore = 0.24;
          b.powerShot = false;
          this.shake = Math.max(this.shake, 4);
          this._spawnBurst(b.x, b.y, '#fde047', 11, 60, 175, 0.34, 3);
          this._addCallout('PARRY!', gk.x + (gk.team === 0 ? 34 : -34), gk.y - 24, '#fde047');
          return;
        }
        // Shot beats the keeper's fingertips! Don't let normal trap grab it.
        b.lastKicker = gk;
        b.kickIgnore = 0.16;
        return;
      }
    }

    if (speed > TUNE.trapMaxSpeed) return;
    let best = null;
    let bestD = TUNE.trapDistance;
    for (const p of this.players) {
      if (p === b.lastKicker && b.kickIgnore > 0) continue;
      if (b.passGrace > 0 && b.lastKicker && p.team !== b.lastKicker.team) continue;
      const d = dist(p.x, p.y, b.x, b.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    if (best) {
      b.owner = best;
      b.lastTouchTeam = best.team;
      b.lastTouchNum = best.num;
      this.possessionTime = 0;
      b.vx = 0;
      b.vy = 0;
      b.vz = 0;
      b.z = 0;
      if (best.role === 'gk') best.gkHold = TUNE.gkHoldSeconds;
    }
  }

  _checkGoal() {
    const b = this.ball;
    if (b.owner) return;
    if (Math.abs(b.y - CY) > PITCH.goalHalf - TUNE.ballRadius * 0.35) return;
    if (b.x < PITCH.x0 - TUNE.ballRadius) this._goalScored(1);
    else if (b.x > PITCH.x1 + TUNE.ballRadius) this._goalScored(0);
  }

  _aiMove(p, carrier, dt) {
    if (p.stunTimer > 0) {
      p.vx *= Math.exp(-6 * dt);
      p.vy *= Math.exp(-6 * dt);
      return;
    }
    const team = TEAMS[p.team];
    const b = this.ball;
    const myGoalX = team.attacks === 1 ? PITCH.x0 : PITCH.x1;
    const oppGoalX = team.attacks === 1 ? PITCH.x1 : PITCH.x0;
    const oppGk = this._gkOf(1 - p.team);

    if (p.role === 'gk') {
      const homeX = myGoalX + (team.attacks === 1 ? TUNE.gkLineOffset : -TUNE.gkLineOffset);
      if (carrier === p) {
        p.gkHold -= dt;
        p.x = homeX;
        p.y = clamp(p.y + clamp(CY - p.y, -70 * dt, 70 * dt), CY - 55, CY + 55);
        p.faceX = team.attacks;
        p.faceY = 0;
        if (p.gkHold <= 0) this.pass(p);
        return;
      }
      // Track the ball with realistic speed & angle cut
      const ballComing = (p.team === 0 && b.vx < -140) || (p.team === 1 && b.vx > 140);
      let targetY = clamp(b.y, CY - PITCH.goalHalf + 22, CY + PITCH.goalHalf - 22);
      if (ballComing && Math.abs(b.vx) > 10) {
        const tCross = clamp((homeX - b.x) / b.vx, 0, 0.45);
        const projectedY = b.y + b.vy * tCross * 0.72; // slight imperfect read makes corners scoreable
        targetY = clamp(projectedY, CY - PITCH.goalHalf + 18, CY + PITCH.goalHalf - 18);
      }
      const gkSp = ballComing ? TUNE.gkSpeed * 1.18 : TUNE.gkSpeed;
      this._movePlayer(p, homeX, targetY, gkSp, dt);
      p.faceX = team.attacks;
      p.faceY = 0;
      return;
    }

    if (carrier === p) {
      const dGoal = dist(p.x, p.y, oppGoalX, CY);
      // Shoot decisively when in range!
      if (dGoal < TUNE.aiShootRange) {
        const t = smartGoalTarget(p.team, p, oppGk, this.rng, TUNE.aiShootSpread);
        if (this.shoot(p, t, 1.0)) return;
      }

      // Check if closely pressed by an opponent -> look for a sharp forward pass!
      const nearestOpp = this.players
        .filter((o) => o.team !== p.team && o.role !== 'gk')
        .reduce((best, o) => {
          const d = dist(p.x, p.y, o.x, o.y);
          return d < best.d ? { d, o } : best;
        }, { d: 999, o: null });

      if (p.passCooldown <= 0 && ((nearestOpp.d < 58 && this.rng() < 4.5 * dt) || (this.possessionTime > 1.3 && this.rng() < 0.85 * dt))) {
        const betterMate = this.players.find(
          (m) =>
            m.team === p.team &&
            m !== p &&
            m.role !== 'gk' &&
            (m.x - p.x) * team.attacks > 30 &&
            dist(p.x, p.y, m.x, m.y) > 85,
        );
        if (betterMate && this.pass(p, betterMate)) return;
      }

      // Drive toward goal, cutting decisively into open space around any blocking defender
      let aimX = oppGoalX;
      let aimY = CY + clamp((p.y - CY) * 0.42, -85, 85);
      if (nearestOpp.o && nearestOpp.d < 125) {
        const oppAhead = (nearestOpp.o.x - p.x) * team.attacks > -12;
        if (oppAhead) {
          let dodgeSign = p.y >= nearestOpp.o.y ? 1 : -1;
          if (p.y < PITCH.y0 + 90) dodgeSign = 1;
          if (p.y > PITCH.y1 - 90) dodgeSign = -1;
          aimX = p.x + team.attacks * 110;
          aimY = clamp(p.y + dodgeSign * 145, PITCH.y0 + 42, PITCH.y1 - 42);
        }
      }
      const sprint = dGoal < 440 && nearestOpp.d < 160;
      this._movePlayer(p, aimX, aimY, TUNE.dribbleSpeed * (sprint ? 1.18 : 1.04), dt);
      return;
    }

    if (!carrier) {
      // Loose ball: nearest outfielder sprints to claim it (and rebound tap-in!)
      const mates = this.players.filter((q) => q.team === p.team && q.role !== 'gk');
      const nearest = mates.reduce(
        (a, q) => (dist(q.x, q.y, b.x, b.y) < dist(a.x, a.y, b.x, b.y) ? q : a),
        mates[0],
      );
      if (nearest === p) {
        this._movePlayer(p, b.x, b.y, TUNE.baseSpeed * 1.2, dt);
        return;
      }
    } else if (carrier.team !== p.team) {
      // Pressing: closest defender hunts the carrier
      const foes = this.players.filter((q) => q.team === p.team && q.role !== 'gk');
      const nearest = foes.reduce(
        (a, q) => (dist(q.x, q.y, b.x, b.y) < dist(a.x, a.y, b.x, b.y) ? q : a),
        foes[0],
      );
      if (nearest === p) {
        const d = dist(p.x, p.y, b.x, b.y);
        const speed = d < TUNE.pressSprintRange ? TUNE.baseSpeed * 1.24 : TUNE.baseSpeed * 1.02;
        this._movePlayer(p, b.x, b.y, speed, dt);
        return;
      }
    }

    // Dynamic attacking & defensive support shape
    const teamHasBall = carrier && carrier.team === p.team;
    const anchorX = p.homeX + (b.x - CX) * 0.42;
    const anchorY = p.homeY + (b.y - CY) * 0.34;
    let push = 0;
    if (teamHasBall) {
      push = (p.role === 'fw' ? 165 : 85) * team.attacks;
    } else if (carrier && carrier.team !== p.team) {
      push = (p.role === 'df' ? -55 : -25) * team.attacks;
    }
    const tx = clamp(anchorX + push, PITCH.x0 + 60, PITCH.x1 - 60);
    const ty = clamp(anchorY, PITCH.y0 + 44, PITCH.y1 - 44);
    this._movePlayer(p, tx, ty, TUNE.baseSpeed * (teamHasBall ? 0.98 : 0.88), dt);
  }
}
