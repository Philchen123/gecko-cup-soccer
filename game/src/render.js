// Gecko Cup drawing: pitch, players, ball, HUD and menus. Canvas 2D only,
// everything is painted in code — no images, no network.
import { VIEW, PITCH, TEAMS, TUNE, MATCH_SECONDS } from './config.js';

const CX = (PITCH.x0 + PITCH.x1) / 2;
const CY = (PITCH.y0 + PITCH.y1) / 2;

function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawPitch(ctx) {
  const { x0, x1, y0, y1 } = PITCH;
  // mowing stripes
  const stripes = 10;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3d9b4f' : '#358a45';
    const sx = x0 + ((x1 - x0) / stripes) * i;
    ctx.fillRect(sx, y0, (x1 - x0) / stripes + 1, y1 - y0);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
  // halfway line + centre circle
  ctx.beginPath();
  ctx.moveTo(CX, y0);
  ctx.lineTo(CX, y1);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CX, CY, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(CX, CY, 5, 0, Math.PI * 2);
  ctx.fill();
  // penalty boxes
  ctx.strokeRect(x0, CY - 130, 130, 260);
  ctx.strokeRect(x1 - 130, CY - 130, 130, 260);
  ctx.strokeRect(x0, CY - 62, 52, 124);
  ctx.strokeRect(x1 - 52, CY - 62, 52, 124);
  // corner arcs
  for (const [cx, cy, a0] of [
    [x0, y0, 0],
    [x1, y0, Math.PI / 2],
    [x1, y1, Math.PI],
    [x0, y1, -Math.PI / 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 22, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
  // goals: white posts + net cross-hatch
  drawGoal(ctx, x0, -1);
  drawGoal(ctx, x1, 1);
}

function drawGoal(ctx, lineX, dir) {
  const { goalHalf, goalDepth } = PITCH;
  const gx = dir === -1 ? lineX - goalDepth : lineX;
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(gx, CY - goalHalf, goalDepth, goalHalf * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 6; i++) {
    const y = CY - goalHalf + (goalHalf * 2 * i) / 6;
    ctx.beginPath();
    ctx.moveTo(gx, y);
    ctx.lineTo(gx + goalDepth, y);
    ctx.stroke();
  }
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(lineX, CY - goalHalf);
  ctx.lineTo(lineX, CY + goalHalf);
  ctx.stroke();
}

function drawPlayer(ctx, p, isHuman, time) {
  const team = TEAMS[p.team];
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(p.x + 2, p.y + 13, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  if (isHuman) {
    // pulsing ring marks the player you control
    const pulse = 20 + Math.sin(time * 5) * 3;
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, pulse, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = team.kit;
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(p.x, p.y, TUNE.playerRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#1c1917';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + 0.5);
  // stamina bar for the human player
  if (isHuman && p.stamina < 0.99) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(p.x - 16, p.y + 19, 32, 5);
    ctx.fillStyle = p.stamina > 0.3 ? '#fde047' : '#f87171';
    ctx.fillRect(p.x - 16, p.y + 19, 32 * p.stamina, 5);
  }
}

function drawBall(ctx, match) {
  const b = match.ball;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(b.x + 2, b.y + 8, 9, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(b.x, b.y, TUNE.ballRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.arc(b.x - 2, b.y - 2, 2.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawHud(ctx, match) {
  ctx.fillStyle = '#14532d';
  ctx.fillRect(0, 0, VIEW.w, VIEW.hud);
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('GECKO CUP', 24, 33);
  ctx.fillStyle = '#bbf7d0';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Sunny Gecko FC  vs  Coral Strikers', 24, 54);

  // centre scoreboard pill
  const pillW = 340;
  const px = (VIEW.w - pillW) / 2;
  ctx.fillStyle = '#052e16';
  roundRect(ctx, px, 10, pillW, 44, 22);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    `${TEAMS[0].short}  ${match.score[0]} – ${match.score[1]}  ${TEAMS[1].short}`,
    VIEW.w / 2,
    26,
  );
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(`${fmtClock(match.timeLeft)}  •  2:00 match`, VIEW.w / 2, 46);

  // hint bar
  ctx.fillStyle = '#052e16';
  ctx.fillRect(0, VIEW.h - 28, VIEW.w, 28);
  ctx.fillStyle = '#d1fae5';
  ctx.font = '14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    'WASD / Arrows move  •  Space shoot  •  X pass  •  Click to shoot at cursor  •  Shift sprint  •  P pause  •  M mute',
    VIEW.w / 2,
    VIEW.h - 14,
  );
}

function drawButton(ctx, label, cx, cy, w, h) {
  ctx.fillStyle = '#facc15';
  roundRect(ctx, cx - w / 2, cy - h / 2, w, h, 12);
  ctx.fill();
  ctx.fillStyle = '#422006';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, cx, cy + 1);
  return { x: cx - w / 2, y: cy - h / 2, w, h };
}

export function drawTitle(ctx, match) {
  ctx.fillStyle = 'rgba(5,46,22,0.55)';
  ctx.fillRect(0, VIEW.hud, VIEW.w, VIEW.h - VIEW.hud - 28);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 72px system-ui, sans-serif';
  ctx.fillText('GECKO CUP', VIEW.w / 2, 210);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.fillText('5-a-side soccer  •  Sunny Gecko FC vs Coral Strikers', VIEW.w / 2, 268);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#d1fae5';
  ctx.fillText('You are #10 — the lime striker. First to the most goals in 2:00 wins.', VIEW.w / 2, 308);
  ctx.fillText('WASD / Arrows to move  •  Space shoot  •  X pass  •  Shift sprint', VIEW.w / 2, 340);
  return drawButton(ctx, 'KICK OFF', VIEW.w / 2, 420, 240, 58);
}

export function drawGoalBanner(ctx, match) {
  ctx.fillStyle = 'rgba(5,46,22,0.45)';
  ctx.fillRect(0, VIEW.hud, VIEW.w, VIEW.h - VIEW.hud - 28);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText('GOAL!', VIEW.w / 2, 300);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  const scorer = TEAMS[match.lastScorer];
  ctx.fillText(
    `${scorer.name} score — ${match.score[0]} : ${match.score[1]}`,
    VIEW.w / 2,
    360,
  );
}

export function drawFullTime(ctx, match) {
  ctx.fillStyle = 'rgba(5,46,22,0.72)';
  ctx.fillRect(0, VIEW.hud, VIEW.w, VIEW.h - VIEW.hud - 28);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('FULL TIME', VIEW.w / 2, 220);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(`${TEAMS[0].short}  ${match.score[0]} – ${match.score[1]}  ${TEAMS[1].short}`, VIEW.w / 2, 292);
  const result =
    match.score[0] > match.score[1]
      ? 'Gecko win! The Sunny Geckos take the cup.'
      : match.score[0] < match.score[1]
        ? 'Coral win this time — run it back.'
        : 'A draw — honours even after 2:00.';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillStyle = '#d1fae5';
  ctx.fillText(result, VIEW.w / 2, 344);
  ctx.fillText(`Shots — Gecko ${match.shots[0]}  •  Coral ${match.shots[1]}`, VIEW.w / 2, 378);
  return drawButton(ctx, 'PLAY AGAIN', VIEW.w / 2, 450, 240, 58);
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(0, VIEW.hud, VIEW.w, VIEW.h - VIEW.hud - 28);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 48px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', VIEW.w / 2, 340);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Press P to resume', VIEW.w / 2, 384);
}

export function draw(ctx, match, ui, time) {
  ctx.clearRect(0, 0, VIEW.w, VIEW.h);
  ctx.fillStyle = '#14532d';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  drawPitch(ctx);
  for (let i = 0; i < match.players.length; i++) {
    drawPlayer(ctx, match.players[i], i === match.humanIndex, time);
  }
  drawBall(ctx, match);
  drawHud(ctx, match);
  if (match.state === 'title') return drawTitle(ctx, match);
  if (match.state === 'goal') drawGoalBanner(ctx, match);
  if (match.state === 'fulltime') return drawFullTime(ctx, match);
  if (ui.paused) drawPaused(ctx);
  return null;
}
