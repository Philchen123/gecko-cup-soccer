// Canvas-only stadium, players and match UI. All art is drawn locally.
import { VIEW, PITCH, TEAMS, TUNE, MATCH_SECONDS, CELEBRATION_SECONDS } from './config.js';
import { mulberry32 } from './rng.js';

const CX = VIEW.w / 2;
const CY = (PITCH.y0 + PITCH.y1) / 2;
const INK = '#071817';
const WHITE = '#f2fff7';
const SUBTLE = '#a9c5bf';
const LIME = TEAMS[0].kit;
const CORAL = TEAMS[1].kit;
const DISPLAY = '"Avenir Next", system-ui, sans-serif';
const MONO = 'ui-monospace, Menlo, monospace';
let stadium;

function label(ctx, value, x, y, size, color = WHITE, { align = 'center', weight = 700, mono = false } = {}) {
  ctx.font = `${weight} ${size}px ${mono ? MONO : DISPLAY}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

function panel(ctx, x, y, w, h, radius, fill, border) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function oval(ctx, x, y, rx, ry, fill) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function drawGoal(ctx, line, direction) {
  const { goalHalf, goalDepth } = PITCH;
  const left = direction < 0 ? line - goalDepth : line;
  const top = CY - goalHalf;
  const bottom = CY + goalHalf;
  ctx.fillStyle = '#223b3a';
  ctx.fillRect(left, top, goalDepth, bottom - top);
  ctx.beginPath();
  for (let x = left + 6; x < left + goalDepth; x += 6) {
    ctx.moveTo(x, top);
    ctx.lineTo(x, bottom);
  }
  for (let y = top + 9; y < bottom; y += 9) {
    ctx.moveTo(left, y);
    ctx.lineTo(left + goalDepth, y);
  }
  ctx.strokeStyle = '#70918a';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(line, top);
  ctx.lineTo(line + direction * goalDepth, top);
  ctx.lineTo(line + direction * goalDepth, bottom);
  ctx.lineTo(line, bottom);
  ctx.strokeStyle = '#dbece5';
  ctx.lineWidth = 3.5;
  ctx.stroke();
}

function paintStadium(ctx) {
  const { x0, x1, y0, y1, goalHalf } = PITCH;
  const random = mulberry32(227);
  ctx.fillStyle = '#0d2224';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.fillStyle = '#182e30';
  ctx.fillRect(46, 83, 1188, 586);

  for (let i = 0; i < 1280; i++) {
    const x = 13 + random() * 1254;
    const y = 83 + random() * 586;
    if (x > 51 && x < 1229 && y > 88 && y < 663) continue;
    const palette = ['#48736b', '#6e9287', '#3a5d5e', '#82958b', '#274b46'];
    ctx.fillStyle = palette[i % palette.length];
    ctx.fillRect(x, y, 2 + random() * 3, 1 + random() * 2);
  }

  panel(ctx, 56, 86, 1168, 580, 12, '#194838', '#527a67');
  const band = (x1 - x0) / 12;
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 ? '#1e6a4d' : '#237a55';
    ctx.fillRect(x0 + i * band, y0, band + 0.5, y1 - y0);
  }

  for (let i = 0; i < 5700; i++) {
    const x = x0 + random() * (x1 - x0);
    const y = y0 + random() * (y1 - y0);
    ctx.fillStyle = i % 4 ? '#092c2526' : '#b1dba734';
    ctx.fillRect(x, y, 1 + random() * 2, 1);
  }
  const lights = ctx.createRadialGradient(580, 225, 60, CX, CY, 660);
  lights.addColorStop(0, '#b2ed7c24');
  lights.addColorStop(0.62, '#d3ffc000');
  lights.addColorStop(1, '#062c2d62');
  ctx.fillStyle = lights;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);

  drawGoal(ctx, x0, -1);
  drawGoal(ctx, x1, 1);

  ctx.strokeStyle = '#d4efdbbe';
  ctx.lineWidth = 2;
  ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
  ctx.beginPath();
  ctx.moveTo(CX, y0);
  ctx.lineTo(CX, y1);
  ctx.moveTo(CX + 69, CY);
  ctx.arc(CX, CY, 69, 0, Math.PI * 2);
  ctx.stroke();
  oval(ctx, CX, CY, 3.5, 3.5, '#e0f5e3');

  for (const dir of [1, -1]) {
    const x = dir === 1 ? x0 : x1;
    ctx.strokeRect(x, CY - 163, dir * 148, 326);
    ctx.strokeRect(x, CY - 109, dir * 60, 218);
    oval(ctx, x + dir * 108, CY, 3, 3, '#e0f5e3');
    oval(ctx, x, CY - goalHalf, 4, 4, WHITE);
    oval(ctx, x, CY + goalHalf, 4, 4, WHITE);
  }
}

export function drawPitch(ctx) {
  if (!stadium) {
    stadium = document.createElement('canvas');
    stadium.width = VIEW.w;
    stadium.height = VIEW.h;
    paintStadium(stadium.getContext('2d'));
  }
  ctx.drawImage(stadium, 0, 0);
}

function drawPlayer(ctx, p, human, hasBall, time) {
  const team = TEAMS[p.team];
  const { x, y } = p;
  const moving = Math.min(1, Math.hypot(p.vx, p.vy) / 160);
  const stride = Math.sin(time * 29 + p.num + p.team) * 4.5 * moving;
  const kit = p.role === 'gk' ? (p.team ? '#ffc07a' : '#71e9d5') : team.kit;

  oval(ctx, x + 5, y + 12, 19, 10, '#041d2180');
  if (human || hasBall) {
    ctx.beginPath();
    ctx.ellipse(x, y + 2, human ? 23 + Math.sin(time * 5) : 21, 19, 0, 0, Math.PI * 2);
    ctx.lineWidth = human ? 2.5 : 1.4;
    ctx.strokeStyle = human ? '#f7e66c' : '#ffffffa6';
    ctx.stroke();
  }

  oval(ctx, x - 7 + stride, y + 10, 5, 7, INK);
  oval(ctx, x + 7 - stride, y + 10, 5, 7, INK);
  oval(ctx, x - 13, y + stride * 0.6, 4, 6, kit);
  oval(ctx, x + 13, y - stride * 0.6, 4, 6, kit);
  oval(ctx, x, y, 15, 13, INK);
  oval(ctx, x, y - 1, 13, 11, kit);
  oval(ctx, x + p.face * 3, y - 10, 6, 5, '#eab781');
  label(ctx, p.num, x, y + 2, 12, INK, { weight: 850 });

  if (human) {
    panel(ctx, x - 19, y - 40, 38, 17, 5, '#f7e66c');
    label(ctx, 'YOU', x, y - 31, 10, INK, { weight: 850 });
  }
}

function drawBall(ctx, match) {
  const b = match.ball;
  if (b.shot && match.state === 'play' && Math.hypot(b.vx, b.vy) > TUNE.trapMaxSpeed) {
    const tx = b.x - b.vx * 0.075;
    const ty = b.y - b.vy * 0.075;
    const trail = ctx.createLinearGradient(tx, ty, b.x, b.y);
    trail.addColorStop(0, '#f5ffc000');
    trail.addColorStop(1, '#f5ffc0cc');
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = trail;
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.lineCap = 'butt';
  }
  oval(ctx, b.x + 3, b.y + 4, 10, 7, '#07181795');
  oval(ctx, b.x, b.y, TUNE.ballRadius + 1, TUNE.ballRadius + 1, INK);
  oval(ctx, b.x, b.y, TUNE.ballRadius - 0.6, TUNE.ballRadius - 0.6, WHITE);
  oval(ctx, b.x - 1, b.y - 1, 3.5, 3.5, '#284947');
  oval(ctx, b.x + 5, b.y + 3, 2, 2, '#284947');
  oval(ctx, b.x - 5, b.y + 4, 2, 2, '#284947');
}

function drawHud(ctx, match, ui) {
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, VIEW.w, VIEW.hud);
  label(ctx, 'GECKO CUP', 34, 39, 25, WHITE, { align: 'left', weight: 850 });

  const urgent = match.timeLeft > 0 && match.timeLeft <= 15;
  const status = { title: 'KICKOFF', goal: 'GOAL', fulltime: 'FULL TIME' }[match.state]
    || (ui.paused ? 'PAUSED' : urgent ? 'FINAL 15 SEC' : 'TIME LEFT');
  panel(ctx, 352, 10, 576, 58, 12, '#11302e', '#365753');
  panel(ctx, 574, 10, 132, 58, 12, urgent ? '#43261d' : '#051513', urgent ? '#edac79' : '#53716a');
  for (const [index, center] of [[0, 461], [1, 819]]) {
    const color = TEAMS[index].kit;
    label(ctx, TEAMS[index].short, center, 24, 13, color, { weight: 850 });
    label(ctx, match.score[index], center, 47, 31, WHITE, { mono: true });
  }
  const timerColor = urgent ? '#ffd2a8' : WHITE;
  label(ctx, status, CX, 23, 9, urgent ? timerColor : SUBTLE, { weight: 850 });
  label(ctx, fmtClock(match.timeLeft), CX, 43, 32, timerColor, { mono: true });
  ctx.fillStyle = urgent ? '#edac79' : '#8dcc99';
  ctx.fillRect(588, 61, 104 * match.timeLeft / MATCH_SECONDS, 2);

  label(ctx, ui.muted ? 'M  ·  SOUND OFF' : 'M  ·  SOUND ON', 1246, 39, 13, SUBTLE, { align: 'right' });
}

function drawControls(ctx, match) {
  ctx.fillStyle = INK;
  ctx.fillRect(0, 674, VIEW.w, 46);
  for (const [x, key, help] of [
    [28, 'WASD / ARROWS', 'Move'],
    [236, 'SHIFT', 'Sprint'],
    [377, 'X', 'Pass'],
    [486, 'SPACE', 'Shoot'],
    [618, 'CLICK', 'Aim & shoot'],
    [793, 'P', 'Pause'],
  ]) {
    const width = key.length * 7.6 + 19;
    panel(ctx, x, 685, width, 24, 5, '#193632', '#36534c');
    label(ctx, key, x + width / 2, 697, 11, WHITE, { mono: true });
    label(ctx, help, x + width + 9, 697, 13, SUBTLE, { align: 'left', weight: 600 });
  }
  label(ctx, 'SPRINT', 1005, 697, 11, SUBTLE, { align: 'left' });
  panel(ctx, 1064, 693, 180, 8, 4, '#2e4a43');
  if (match.human().stamina > 0) panel(ctx, 1064, 693, 180 * match.human().stamina, 8, 4, LIME);
}

function drawButton(ctx, text, y) {
  const button = { x: CX - 133, y, w: 266, h: 48 };
  panel(ctx, button.x, button.y, button.w, button.h, 9, LIME);
  label(ctx, text, CX, y + 25, 17, INK, { weight: 850 });
  return button;
}

function shade(ctx, color) {
  ctx.fillStyle = color;
  ctx.fillRect(0, VIEW.hud, VIEW.w, 674 - VIEW.hud);
}

function drawTitle(ctx) {
  shade(ctx, '#03181498');
  panel(ctx, 352, 199, 576, 354, 24, '#0a2321', '#63937d');

  // Two pennants meet at the center mark.
  for (const [dir, color] of [[-1, LIME], [1, CORAL]]) {
    ctx.beginPath();
    ctx.moveTo(CX, 253);
    ctx.lineTo(CX + 52 * dir, 240);
    ctx.lineTo(CX + 52 * dir, 260);
    ctx.lineTo(CX, 273);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }
  oval(ctx, CX, 257, 18, 18, '#deeee3');
  oval(ctx, CX, 257, 7, 7, '#193632');
  label(ctx, 'Gecko Cup', CX, 333, 72, WHITE, { weight: 900 });
  label(ctx, 'Sunny Gecko FC  vs  Coral Strikers', CX, 393, 19, SUBTLE, { weight: 650 });
  label(ctx, '5-A-SIDE   /   2-MINUTE MATCH', CX, 428, 13, WHITE, { weight: 800 });
  const button = drawButton(ctx, 'Kick off', 462);
  label(ctx, 'Click or press Enter', CX, 531, 12, SUBTLE);
  return button;
}

function drawGoalBanner(ctx, match) {
  const color = TEAMS[match.lastScorer].kit;
  const age = CELEBRATION_SECONDS - match.celebrate;
  const goalX = match.lastScorer === 0 ? PITCH.x1 : PITCH.x0;
  const random = mulberry32(473 + match.lastScorer);
  const flash = Math.max(0, 1 - age / 0.32);
  if (flash) {
    ctx.fillStyle = color;
    ctx.globalAlpha = flash * 0.23;
    ctx.fillRect(goalX - 25, CY - PITCH.goalHalf - 8, 50, 2 * PITCH.goalHalf + 16);
    ctx.globalAlpha = 1;
  }
  for (let i = 0; i < 110; i++) {
    const x = 190 + random() * 900;
    const y = 84 + random() * 265 + age * (30 + random() * 150);
    ctx.save();
    ctx.translate(x + Math.sin(i + age * 4) * 20, y);
    ctx.rotate(i + age * 3);
    ctx.fillStyle = [color, '#f8e369', WHITE][i % 3];
    ctx.globalAlpha = Math.min(0.88, match.celebrate * 1.5);
    ctx.fillRect(-3, -1, 5 + i % 5, 2 + i % 3);
    ctx.restore();
  }
  panel(ctx, 449, 132, 382, 128, 16, '#09231ff5', color);
  label(ctx, 'GOAL!', CX, 181, 56, color, { weight: 900 });
  label(ctx, TEAMS[match.lastScorer].name, CX, 229, 17);
}

function drawFullTime(ctx, match) {
  shade(ctx, '#031814ac');
  panel(ctx, 352, 202, 576, 348, 24, '#0a2321', '#63937d');
  const winner = Math.sign(match.score[0] - match.score[1]);
  label(ctx, winner === 0 ? 'Match drawn' : winner > 0 ? 'Gecko win!' : 'Coral win!', CX, 280, 56,
    winner > 0 ? LIME : winner < 0 ? CORAL : WHITE, { weight: 900 });

  for (const [i, x] of [[0, 486], [1, 794]]) {
    label(ctx, TEAMS[i].name, x, 349, 15, TEAMS[i].kit);
    label(ctx, match.shots[i], x, 388, 29, WHITE, { mono: true });
  }
  label(ctx, 'SHOTS', CX, 387, 13, SUBTLE);

  const button = drawButton(ctx, 'Play again', 452);
  label(ctx, 'Click or press Enter', CX, 522, 12, SUBTLE);
  return button;
}

export function draw(ctx, match, ui, time) {
  drawPitch(ctx);
  const players = [...match.players].sort((a, b) => a.y - b.y);
  for (const p of players) drawPlayer(ctx, p, p === match.human(), p === match.ball.owner, time);
  drawBall(ctx, match);
  drawHud(ctx, match, ui);
  drawControls(ctx, match);

  if (match.state === 'title') return drawTitle(ctx);
  if (match.state === 'fulltime') return drawFullTime(ctx, match);
  if (match.state === 'goal') drawGoalBanner(ctx, match);
  if (ui.paused) {
    shade(ctx, '#031814aa');
    panel(ctx, 460, 304, 360, 137, 16, '#0a2321', '#63937d');
    label(ctx, 'Paused', CX, 351, 43);
    label(ctx, 'Press P to resume', CX, 405, 17, SUBTLE);
  }
  return null;
}
