// Gecko Cup rendering: vibrant stadium pitch, animated 5-a-side players,
// spinning lofted ball, particles, broadcast scoreboard & clock, and menus.
// Canvas 2D only — 100% procedural, zero external images, zero network.
import { VIEW, PITCH, TEAMS, TUNE, MATCH_SECONDS } from './config.js';

const CX = (PITCH.x0 + PITCH.x1) / 2;
const CY = (PITCH.y0 + PITCH.y1) / 2;
const FONT_UI = 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
const FONT_MONO = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function roundRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawStadiumSurround(ctx, time) {
  const bg = ctx.createLinearGradient(0, VIEW.hud, 0, VIEW.h - VIEW.footer);
  bg.addColorStop(0, '#072a18');
  bg.addColorStop(0.5, '#0b3820');
  bg.addColorStop(1, '#062415');
  ctx.fillStyle = bg;
  ctx.fillRect(0, VIEW.hud, VIEW.w, VIEW.h - VIEW.hud - VIEW.footer);

  // Subtle floodlight beams from the 4 stadium corners
  const corners = [
    [0, VIEW.hud],
    [VIEW.w, VIEW.hud],
    [0, VIEW.h - VIEW.footer],
    [VIEW.w, VIEW.h - VIEW.footer],
  ];
  for (const [fx, fy] of corners) {
    const g = ctx.createRadialGradient(fx, fy, 10, fx, fy, 360);
    g.addColorStop(0, 'rgba(254, 249, 195, 0.11)');
    g.addColorStop(0.5, 'rgba(187, 247, 208, 0.04)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, VIEW.hud, VIEW.w, VIEW.h - VIEW.hud - VIEW.footer);
  }

  // Top perimeter advertising / stadium boards
  const boardY = PITCH.y0 - 18;
  const labels = ['GECKO CUP', '5-A-SIDE', 'SUNNY GECKO FC', 'CORAL STRIKERS', '2:00 ARCADE'];
  const segW = (PITCH.x1 - PITCH.x0) / labels.length;
  for (let i = 0; i < labels.length; i++) {
    const bx = PITCH.x0 + i * segW;
    ctx.fillStyle = i % 2 === 0 ? '#0f3f26' : '#134e2f';
    ctx.fillRect(bx + 2, boardY, segW - 4, 14);
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx + 2, boardY, segW - 4, 14);
    ctx.fillStyle = i === 2 ? '#bef264' : i === 3 ? '#fda4af' : 'rgba(254,240,138,0.78)';
    ctx.font = `bold 9px ${FONT_UI}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labels[i], bx + segW / 2, boardY + 7.5);
  }

  // Subtle turf apron border around pitch
  ctx.fillStyle = '#1d6033';
  roundRect(ctx, PITCH.x0 - 8, PITCH.y0 - 4, PITCH.x1 - PITCH.x0 + 16, PITCH.y1 - PITCH.y0 + 10, 8);
  ctx.fill();

  // Animated corner flags
  const flagCorners = [
    [PITCH.x0, PITCH.y0, 1],
    [PITCH.x1, PITCH.y0, -1],
    [PITCH.x0, PITCH.y1, 1],
    [PITCH.x1, PITCH.y1, -1],
  ];
  for (let i = 0; i < flagCorners.length; i++) {
    const [fx, fy, dir] = flagCorners[i];
    const wave = Math.sin(time * 5 + i * 1.5) * 2.2;
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx, fy - 14);
    ctx.stroke();
    ctx.fillStyle = i % 2 === 0 ? '#a3e635' : '#fb7185';
    ctx.beginPath();
    ctx.moveTo(fx, fy - 14);
    ctx.lineTo(fx + dir * 10, fy - 11 + wave);
    ctx.lineTo(fx, fy - 7);
    ctx.closePath();
    ctx.fill();
  }
}

export function drawPitch(ctx, match, time) {
  const { x0, x1, y0, y1 } = PITCH;
  const pw = x1 - x0;
  const ph = y1 - y0;

  // Crisp 12-stripe mowed turf
  const stripes = 12;
  const sw = pw / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2e944b' : '#268140';
    ctx.fillRect(x0 + sw * i, y0, sw + 0.8, ph);
  }

  // Subtle radial center sunlight sheen on the pitch
  const sheen = ctx.createRadialGradient(CX, CY, 40, CX, CY, pw * 0.62);
  sheen.addColorStop(0, 'rgba(255, 255, 220, 0.08)');
  sheen.addColorStop(0.7, 'rgba(255, 255, 255, 0.0)');
  sheen.addColorStop(1, 'rgba(0, 20, 10, 0.16)');
  ctx.fillStyle = sheen;
  ctx.fillRect(x0, y0, pw, ph);

  // Subtle horizontal cross-cut banding for extra grass richness
  ctx.fillStyle = 'rgba(255,255,255,0.025)';
  for (let row = 0; row < 6; row += 2) {
    ctx.fillRect(x0, y0 + (ph / 6) * row, pw, ph / 6);
  }

  // Crisp painted chalk lines
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Touchline & goal lines
  ctx.strokeRect(x0, y0, pw, ph);

  // Halfway line & centre circle
  ctx.beginPath();
  ctx.moveTo(CX, y0);
  ctx.lineTo(CX, y1);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(CX, CY, 76, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(CX, CY, 5, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes & 6-yard boxes
  const boxW = 148;
  const boxH = 280;
  ctx.strokeRect(x0, CY - boxH / 2, boxW, boxH);
  ctx.strokeRect(x1 - boxW, CY - boxH / 2, boxW, boxH);

  ctx.strokeRect(x0, CY - 72, 54, 144);
  ctx.strokeRect(x1 - 54, CY - 72, 54, 144);

  // Penalty spots
  ctx.beginPath();
  ctx.arc(x0 + 104, CY, 3.8, 0, Math.PI * 2);
  ctx.arc(x1 - 104, CY, 3.8, 0, Math.PI * 2);
  ctx.fill();

  // Penalty D-arcs
  ctx.beginPath();
  ctx.arc(x0 + 104, CY, 62, -0.78, 0.78);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x1 - 104, CY, 62, Math.PI - 0.78, Math.PI + 0.78);
  ctx.stroke();

  // Corner arcs
  for (const [cx, cy, a0] of [
    [x0, y0, 0],
    [x1, y0, Math.PI / 2],
    [x1, y1, Math.PI],
    [x0, y1, -Math.PI / 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 20, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
  ctx.restore();

  // Goals with animated net ripple
  drawGoal(ctx, x0, -1, match.netRipple[0], time, TEAMS[0].kit);
  drawGoal(ctx, x1, 1, match.netRipple[1], time, TEAMS[1].kit);
}

function drawGoal(ctx, lineX, dir, ripple, time, accentColor) {
  const { goalHalf, goalDepth } = PITCH;
  const top = CY - goalHalf;
  const h = goalHalf * 2;
  const backX = lineX + dir * goalDepth;
  const bulge = ripple > 0 ? Math.sin(time * 36) * ripple * 7 : 0;

  ctx.save();
  // Darkened net floor shadow
  ctx.fillStyle = 'rgba(0, 18, 9, 0.42)';
  ctx.beginPath();
  ctx.moveTo(lineX, top);
  ctx.lineTo(backX + dir * bulge * 0.4, top + 6);
  ctx.lineTo(backX + dir * bulge, CY);
  ctx.lineTo(backX + dir * bulge * 0.4, top + h - 6);
  ctx.lineTo(lineX, top + h);
  ctx.closePath();
  ctx.fill();

  // Subtle team-color stanchion tint
  ctx.fillStyle = ripple > 0.05 ? 'rgba(253, 224, 71, 0.24)' : 'rgba(255, 255, 255, 0.1)';
  ctx.fill();

  // Net cross-hatch mesh
  ctx.strokeStyle = ripple > 0.05 ? 'rgba(254, 240, 138, 0.85)' : 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 1.1;
  // Horizontal cords
  for (let i = 1; i < 10; i++) {
    const t = i / 10;
    const y = top + h * t;
    const midBulge = Math.sin(t * Math.PI) * bulge;
    ctx.beginPath();
    ctx.moveTo(lineX, y);
    ctx.quadraticCurveTo(lineX + dir * (goalDepth * 0.6 + midBulge), y, backX + dir * midBulge, y);
    ctx.stroke();
  }
  // Vertical cords
  for (let j = 1; j <= 3; j++) {
    const frac = j / 3;
    const x = lineX + dir * goalDepth * frac;
    ctx.beginPath();
    ctx.moveTo(x, top + 4 * frac);
    ctx.quadraticCurveTo(x + dir * bulge * frac, CY, x, top + h - 4 * frac);
    ctx.stroke();
  }

  // Outer net frame & stanchions
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(lineX, top);
  ctx.lineTo(backX, top + 5);
  ctx.lineTo(backX, top + h - 5);
  ctx.lineTo(lineX, top + h);
  ctx.stroke();

  // Accent tape on back bar
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(backX, top + 16);
  ctx.lineTo(backX, top + h - 16);
  ctx.stroke();

  // Bright goalposts with drop shadow
  for (const py of [top, top + h]) {
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.arc(lineX + 2, py + 3, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(lineX, py, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawPlayer(ctx, p, isHuman, isCarrier, time) {
  const team = TEAMS[p.team];
  const isGk = p.role === 'gk';
  const kit = isGk ? team.gkKit : team.kit;
  const trim = isGk ? team.gkTrim : team.trim;
  const speed = Math.hypot(p.vx, p.vy);
  const angle = Math.atan2(p.faceY, p.faceX);
  const r = TUNE.playerRadius;

  ctx.save();

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
  ctx.beginPath();
  ctx.ellipse(p.x + 2, p.y + 13, 14, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Human (#10) golden pulsing beacon ring + subtle "YOU" pointer
  if (isHuman) {
    const pulse = 22 + Math.sin(time * 6) * 2.5;
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.92)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, pulse, 0, Math.PI * 2);
    ctx.stroke();

    // Inner soft glow
    ctx.fillStyle = 'rgba(253, 224, 71, 0.14)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, pulse - 2, 0, Math.PI * 2);
    ctx.fill();

    // Overhead golden chevron
    const bob = Math.sin(time * 7) * 2;
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#422006';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 23 + bob);
    ctx.lineTo(p.x - 6, p.y - 31 + bob);
    ctx.lineTo(p.x + 6, p.y - 31 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (isCarrier) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r + 5, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Animated cleats / running feet
  const strideAmt = speed > 15 ? Math.sin(p.stride) * 5.5 : 0;
  const perpX = -Math.sin(angle);
  const perpY = Math.cos(angle);
  ctx.fillStyle = '#1e293b';
  for (const side of [-1, 1]) {
    const fx = p.x + Math.cos(angle) * (strideAmt * side) + perpX * (side * 6.5);
    const fy = p.y + Math.sin(angle) * (strideAmt * side) + perpY * (side * 6.5) + 8;
    ctx.beginPath();
    ctx.ellipse(fx, fy, 4.2, 2.7, angle, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dive / lunge stretch transform
  ctx.translate(p.x, p.y);
  if (p.diveTimer > 0) {
    ctx.translate(0, p.diveDir * 5 * (p.diveTimer / 0.34));
    ctx.scale(0.92, 1.18);
  } else if (p.lungeTimer > 0) {
    ctx.scale(1.12, 0.92);
  }

  // Direction nose/visor pip
  ctx.fillStyle = trim;
  ctx.beginPath();
  ctx.arc(Math.cos(angle) * (r - 1), Math.sin(angle) * (r - 1), 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Goalkeeper gloves
  if (isGk) {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.5;
    for (const side of [-1, 1]) {
      const gx = Math.cos(angle) * 10 + perpX * (side * 12);
      const gy = Math.sin(angle) * 10 + perpY * (side * 12);
      ctx.beginPath();
      ctx.arc(gx, gy, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Jersey circle with subtle 3D highlight gradient
  const grad = ctx.createRadialGradient(-4, -5, 2, 0, 0, r + 2);
  grad.addColorStop(0, isGk ? '#ffffff' : team.kitLight);
  grad.addColorStop(0.35, kit);
  grad.addColorStop(1, trim);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Vertical jersey stripe accent (subtle)
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r - 1.5, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(-3.5, -r, 7, r * 2);
  ctx.restore();

  // Crisp jersey border
  ctx.strokeStyle = p.stunTimer > 0 ? '#fde047' : trim;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  // Shirt number with strong contrast
  ctx.fillStyle = '#0f172a';
  ctx.font = `800 13px ${FONT_UI}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), 0, 0.5);

  ctx.restore();

  // Human stamina bar (crisp rounded pill under player)
  if (isHuman && p.stamina < 0.99) {
    const bw = 34;
    const bh = 5;
    const bx = p.x - bw / 2;
    const by = p.y + 21;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    roundRect(ctx, bx - 1, by - 1, bw + 2, bh + 2, 3);
    ctx.fill();
    ctx.fillStyle = p.stamina > 0.3 ? '#fde047' : '#f87171';
    roundRect(ctx, bx, by, Math.max(2, bw * p.stamina), bh, 2.5);
    ctx.fill();
  }
}

function drawAimGuide(ctx, match, ui) {
  if (match.state !== 'play' || ui.paused || !ui.mouse || !ui.mouse.inside) return;
  const me = match.human();
  if (match.ball.owner !== me) return;
  const bx = match.ball.x;
  const by = match.ball.y;
  const dx = ui.mouse.x - bx;
  const dy = ui.mouse.y - by;
  const d = Math.hypot(dx, dy);
  if (d < 24) return;
  const len = Math.min(d, 115);
  const ex = bx + (dx / d) * len;
  const ey = by + (dy / d) * len;
  ctx.save();
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(ex, ey, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBall(ctx, match) {
  const b = match.ball;

  // Dynamic motion trail for shots & crisp passes
  for (let i = 0; i < b.trail.length; i++) {
    const t = b.trail[i];
    const frac = (i + 1) / b.trail.length;
    const rad = TUNE.ballRadius * (0.35 + frac * 0.55);
    ctx.fillStyle = t.power
      ? `rgba(253, 224, 71, ${frac * 0.36})`
      : `rgba(255, 255, 255, ${frac * 0.22})`;
    ctx.beginPath();
    ctx.arc(t.x, t.y - t.z * 0.35, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ground shadow separates as ball lofts
  const loft = b.z * 0.38;
  const shadowScale = Math.max(0.55, 1 - b.z / 160);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.beginPath();
  ctx.ellipse(b.x + 2 + loft * 0.25, b.y + 7, 9 * shadowScale, 4.2 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  const drawY = b.y - loft;
  const r = TUNE.ballRadius * (1 + b.z * 0.003);

  ctx.save();
  ctx.translate(b.x, drawY);

  // Outer power-shot glow
  if (b.powerShot) {
    ctx.fillStyle = 'rgba(253, 224, 71, 0.28)';
    ctx.beginPath();
    ctx.arc(0, 0, r + 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // White shaded sphere
  const g = ctx.createRadialGradient(-3, -3, 1, 0, 0, r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.75, '#f1f5f9');
  g.addColorStop(1, '#cbd5e1');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Spinning classic soccer pentagon patches
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r - 0.5, 0, Math.PI * 2);
  ctx.clip();
  ctx.rotate(b.spin);
  ctx.fillStyle = '#1e293b';
  // Center pentagon
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
    const px = Math.cos(a) * 3.4;
    const py = Math.sin(a) * 3.4;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  // Perimeter patches
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * (r + 0.8), Math.sin(a) * (r + 0.8), 3.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Crisp outline
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

function drawParticlesAndCallouts(ctx, match) {
  for (const pt of match.particles) {
    const alpha = Math.max(0, Math.min(1, pt.life / pt.maxLife));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = pt.color;
    if (pt.confetti) {
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rot);
      ctx.fillRect(-pt.size / 2, -pt.size * 0.3, pt.size, pt.size * 0.6);
    } else {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * alpha, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  for (const c of match.callouts) {
    const alpha = Math.max(0, Math.min(1, c.life / c.maxLife));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `900 15px ${FONT_UI}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(2, 6, 23, 0.85)';
    ctx.strokeText(c.text, c.x, c.y);
    ctx.fillStyle = c.color;
    ctx.fillText(c.text, c.x, c.y);
    ctx.restore();
  }
}

function drawHud(ctx, match, ui, time) {
  // Broadcast header bar
  const topGrad = ctx.createLinearGradient(0, 0, 0, VIEW.hud);
  topGrad.addColorStop(0, '#072214');
  topGrad.addColorStop(1, '#0c331e');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, VIEW.w, VIEW.hud);
  ctx.fillStyle = 'rgba(253, 224, 71, 0.25)';
  ctx.fillRect(0, VIEW.hud - 2, VIEW.w, 2);

  // Left brand crest
  ctx.save();
  ctx.fillStyle = '#facc15';
  roundRect(ctx, 20, 14, 46, 46, 12);
  ctx.fill();
  ctx.fillStyle = '#052e16';
  ctx.font = `900 22px ${FONT_UI}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GC', 43, 38);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#fef08a';
  ctx.font = `900 22px ${FONT_UI}`;
  ctx.fillText('GECKO CUP', 78, 28);
  ctx.fillStyle = '#a7f3d0';
  ctx.font = `600 12px ${FONT_UI}`;
  ctx.fillText('5-A-SIDE ARCADE SOCCER', 78, 50);
  ctx.restore();

  // --- Center Broadcast Scoreboard & High-Contrast Clock ---
  const sbW = 580;
  const sbH = 56;
  const sbX = (VIEW.w - sbW) / 2;
  const sbY = 10;

  ctx.save();
  // Outer capsule with crisp gold-tinted border
  ctx.fillStyle = '#03150c';
  roundRect(ctx, sbX, sbY, sbW, sbH, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Left team color stripe (Gecko)
  ctx.fillStyle = TEAMS[0].kit;
  roundRect(ctx, sbX + 6, sbY + 8, 8, sbH - 16, 4);
  ctx.fill();

  // Right team color stripe (Coral)
  ctx.fillStyle = TEAMS[1].kit;
  roundRect(ctx, sbX + sbW - 14, sbY + 8, 8, sbH - 16, 4);
  ctx.fill();

  // Team names
  ctx.textBaseline = 'middle';
  ctx.font = `800 18px ${FONT_UI}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = TEAMS[0].kitLight;
  ctx.fillText('GECKO', sbX + 24, sbY + 22);
  ctx.font = `600 11px ${FONT_UI}`;
  ctx.fillStyle = 'rgba(167, 243, 208, 0.72)';
  ctx.fillText('YOU (#10)', sbX + 24, sbY + 41);

  ctx.font = `800 18px ${FONT_UI}`;
  ctx.textAlign = 'right';
  ctx.fillStyle = TEAMS[1].kitLight;
  ctx.fillText('CORAL', sbX + sbW - 24, sbY + 22);
  ctx.font = `600 11px ${FONT_UI}`;
  ctx.fillStyle = 'rgba(254, 205, 211, 0.72)';
  ctx.fillText('STRIKERS', sbX + sbW - 24, sbY + 41);

  // Score wells (high-contrast numeric boxes)
  const clockW = 148;
  const clockX = VIEW.w / 2 - clockW / 2;
  const scoreBoxW = 60;
  const scoreBoxH = 42;
  const leftScoreX = clockX - scoreBoxW - 12;
  const rightScoreX = clockX + clockW + 12;

  for (const [idx, sx, col] of [
    [0, leftScoreX, TEAMS[0].kit],
    [1, rightScoreX, TEAMS[1].kit],
  ]) {
    const flash = match.scoreFlash[idx];
    ctx.fillStyle = flash > 0.1 ? '#facc15' : '#0b2919';
    roundRect(ctx, sx, sbY + 7, scoreBoxW, scoreBoxH, 9);
    ctx.fill();
    ctx.strokeStyle = flash > 0.1 ? '#fef08a' : col;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = flash > 0.1 ? '#052e16' : '#ffffff';
    ctx.font = `900 32px ${FONT_MONO}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(match.score[idx]), sx + scoreBoxW / 2, sbY + 29);
  }

  // Center digital match clock module
  const urgent = match.state === 'play' && match.timeLeft <= 15 && match.timeLeft > 0;
  const urgentPulse = urgent ? 0.5 + 0.5 * Math.sin(time * 10) : 0;
  ctx.fillStyle = urgent ? `rgba(159, 18, 57, ${0.45 + urgentPulse * 0.35})` : '#0f2419';
  roundRect(ctx, clockX, sbY + 5, clockW, sbH - 10, 10);
  ctx.fill();
  ctx.strokeStyle = urgent ? '#fb7185' : 'rgba(253, 224, 71, 0.55)';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Digital clock digits
  ctx.fillStyle = urgent ? '#fecdd3' : '#fde047';
  ctx.font = `900 28px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(fmtClock(match.timeLeft), VIEW.w / 2, sbY + 25);

  // Clean progress bar inside clock module
  const barW = clockW - 24;
  const barX = clockX + 12;
  const barY = sbY + 43;
  const frac = Math.max(0, Math.min(1, match.timeLeft / MATCH_SECONDS));
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, barX, barY, barW, 4, 2);
  ctx.fill();
  ctx.fillStyle = urgent ? '#fb7185' : '#4ade80';
  if (frac > 0) {
    roundRect(ctx, barX, barY, Math.max(4, barW * frac), 4, 2);
    ctx.fill();
  }
  ctx.restore();

  // Right live stats & status pills
  ctx.save();
  const statX = VIEW.w - 295;
  ctx.fillStyle = '#03150c';
  roundRect(ctx, statX, 16, 178, 44, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#94a3b8';
  ctx.font = `700 10px ${FONT_UI}`;
  ctx.fillText('SHOTS', statX + 46, 28);
  ctx.fillText('SAVES', statX + 132, 28);
  ctx.fillStyle = '#f8fafc';
  ctx.font = `800 16px ${FONT_MONO}`;
  ctx.fillText(`${match.shots[0]}-${match.shots[1]}`, statX + 46, 46);
  ctx.fillText(`${match.saves[0]}-${match.saves[1]}`, statX + 132, 46);

  // Audio / Pause status chips
  const chipY = 16;
  const drawChip = (x, label, active) => {
    ctx.fillStyle = active ? '#facc15' : '#03150c';
    roundRect(ctx, x, chipY, 44, 44, 10);
    ctx.fill();
    ctx.strokeStyle = active ? '#fef08a' : 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = active ? '#052e16' : '#d1fae5';
    ctx.font = `800 12px ${FONT_UI}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 22, chipY + 22);
  };
  drawChip(VIEW.w - 108, ui.muted ? 'MUTE' : 'SFX', ui.muted);
  drawChip(VIEW.w - 58, ui.paused ? 'PLAY' : 'II', ui.paused);
  ctx.restore();

  // Bottom control bar with crisp keycap hints
  ctx.fillStyle = '#041c10';
  ctx.fillRect(0, VIEW.h - VIEW.footer, VIEW.w, VIEW.footer);
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.fillRect(0, VIEW.h - VIEW.footer, VIEW.w, 1);

  const hints = [
    ['WASD / Arrows', 'Move'],
    ['Space', 'Shoot / Tackle'],
    ['X', 'Pass / Call'],
    ['Click', 'Aim Shot'],
    ['Shift', 'Sprint'],
    ['P', 'Pause'],
    ['M', 'Mute'],
  ];
  ctx.save();
  ctx.textBaseline = 'middle';
  const yMid = VIEW.h - VIEW.footer / 2;
  // Measure total width to center neatly
  const gap = 18;
  ctx.font = `700 12px ${FONT_UI}`;
  let totalW = 0;
  const items = hints.map(([k, desc]) => {
    ctx.font = `800 11px ${FONT_MONO}`;
    const kw = ctx.measureText(k).width + 12;
    ctx.font = `600 12px ${FONT_UI}`;
    const dw = ctx.measureText(desc).width;
    totalW += kw + 6 + dw;
    return { k, desc, kw, dw };
  });
  totalW += gap * (items.length - 1);
  let curX = (VIEW.w - totalW) / 2;
  for (const it of items) {
    ctx.fillStyle = '#134e2f';
    roundRect(ctx, curX, yMid - 10, it.kw, 20, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(163, 230, 53, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.font = `800 11px ${FONT_MONO}`;
    ctx.textAlign = 'center';
    ctx.fillText(it.k, curX + it.kw / 2, yMid + 0.5);
    curX += it.kw + 6;
    ctx.fillStyle = '#d1fae5';
    ctx.font = `600 12px ${FONT_UI}`;
    ctx.textAlign = 'left';
    ctx.fillText(it.desc, curX, yMid + 0.5);
    curX += it.dw + gap;
  }
  ctx.restore();
}

function drawButton(ctx, label, cx, cy, w, h, hovered = false) {
  const bx = cx - w / 2;
  const by = cy - h / 2;
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  roundRect(ctx, bx, by + 4, w, h, 14);
  ctx.fill();

  const grad = ctx.createLinearGradient(bx, by, bx, by + h);
  grad.addColorStop(0, hovered ? '#fef08a' : '#fde047');
  grad.addColorStop(1, hovered ? '#facc15' : '#eab308');
  ctx.fillStyle = grad;
  roundRect(ctx, bx, by, w, h, 14);
  ctx.fill();

  ctx.strokeStyle = '#fef9c3';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#291503';
  ctx.font = `900 22px ${FONT_UI}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, cx, cy + 1);
  ctx.restore();
  return { x: bx, y: by, w, h };
}

function isInside(pt, rect) {
  return Boolean(pt && pt.inside && pt.x >= rect.x && pt.x <= rect.x + rect.w && pt.y >= rect.y && pt.y <= rect.y + rect.h);
}

export function drawTitle(ctx, match, ui) {
  ctx.fillStyle = 'rgba(4, 24, 14, 0.52)';
  ctx.fillRect(0, VIEW.hud, VIEW.w, VIEW.h - VIEW.hud - VIEW.footer);

  // Centered stadium card
  const cw = 680;
  const ch = 370;
  const cx = (VIEW.w - cw) / 2;
  const cy = VIEW.hud + (VIEW.h - VIEW.hud - VIEW.footer - ch) / 2;

  ctx.save();
  ctx.fillStyle = 'rgba(5, 31, 18, 0.90)';
  roundRect(ctx, cx, cy, cw, ch, 22);
  ctx.fill();
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Top gold accent strip
  ctx.fillStyle = '#facc15';
  roundRect(ctx, cx + cw / 2 - 64, cy - 13, 128, 26, 13);
  ctx.fill();
  ctx.fillStyle = '#052e16';
  ctx.font = `900 12px ${FONT_UI}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('5-A-SIDE CUP', VIEW.w / 2, cy);

  // Main Title
  ctx.fillStyle = '#fde047';
  ctx.font = `900 68px ${FONT_UI}`;
  ctx.fillText('GECKO CUP', VIEW.w / 2, cy + 66);

  // Team matchup pill
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  roundRect(ctx, cx + 80, cy + 114, cw - 160, 44, 12);
  ctx.fill();

  // Team dots + names
  ctx.fillStyle = TEAMS[0].kit;
  ctx.beginPath();
  ctx.arc(cx + 112, cy + 136, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ecfccb';
  ctx.font = `800 19px ${FONT_UI}`;
  ctx.textAlign = 'left';
  ctx.fillText('Sunny Gecko FC', cx + 130, cy + 137);

  ctx.fillStyle = '#fde047';
  ctx.font = `900 16px ${FONT_UI}`;
  ctx.textAlign = 'center';
  ctx.fillText('VS', VIEW.w / 2, cy + 137);

  ctx.fillStyle = TEAMS[1].kit;
  ctx.beginPath();
  ctx.arc(cx + cw - 112, cy + 136, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe4e6';
  ctx.font = `800 19px ${FONT_UI}`;
  ctx.textAlign = 'right';
  ctx.fillText('Coral Strikers', cx + cw - 130, cy + 137);

  // Rules & instructions
  ctx.textAlign = 'center';
  ctx.fillStyle = '#d1fae5';
  ctx.font = `600 17px ${FONT_UI}`;
  ctx.fillText('You control #10 (lime striker) — score the most goals in 2:00!', VIEW.w / 2, cy + 190);
  ctx.fillStyle = '#94a3b8';
  ctx.font = `600 14px ${FONT_UI}`;
  ctx.fillText('Space to shoot or tackle lunge  •  X to pass or call for pass  •  Click to aim shot', VIEW.w / 2, cy + 220);

  const btnRect = { x: VIEW.w / 2 - 130, y: cy + 266, w: 260, h: 60 };
  const btn = drawButton(ctx, 'KICK OFF', VIEW.w / 2, cy + 296, 260, 60, isInside(ui.mouse, btnRect));
  ctx.restore();
  return btn;
}

export function drawGoalBanner(ctx, match) {
  const scorer = TEAMS[match.lastScorer] || TEAMS[0];
  const bw = 620;
  const bh = 166;
  const bx = (VIEW.w - bw) / 2;
  const by = VIEW.hud + 178;

  ctx.save();
  // Soft cinematic darken
  ctx.fillStyle = 'rgba(4, 24, 14, 0.30)';
  ctx.fillRect(0, VIEW.hud, VIEW.w, VIEW.h - VIEW.hud - VIEW.footer);

  // Banner plate
  ctx.fillStyle = 'rgba(4, 24, 14, 0.90)';
  roundRect(ctx, bx, by, bw, bh, 20);
  ctx.fill();
  ctx.strokeStyle = scorer.kit;
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // Side accent bars
  ctx.fillStyle = scorer.kit;
  roundRect(ctx, bx + 10, by + 16, 10, bh - 32, 5);
  ctx.fill();
  roundRect(ctx, bx + bw - 20, by + 16, 10, bh - 32, 5);
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fde047';
  ctx.font = `900 72px ${FONT_UI}`;
  ctx.fillText('GOAL!', VIEW.w / 2, by + 62);

  ctx.fillStyle = scorer.kitLight;
  ctx.font = `800 22px ${FONT_UI}`;
  ctx.fillText(`${scorer.name}  #${match.lastScorerNum}`, VIEW.w / 2, by + 114);

  ctx.fillStyle = '#ffffff';
  ctx.font = `900 24px ${FONT_MONO}`;
  ctx.fillText(
    `${TEAMS[0].short}  ${match.score[0]}  –  ${match.score[1]}  ${TEAMS[1].short}`,
    VIEW.w / 2,
    by + 144,
  );
  ctx.restore();
}

export function drawFullTime(ctx, match, ui) {
  ctx.fillStyle = 'rgba(4, 22, 13, 0.68)';
  ctx.fillRect(0, VIEW.hud, VIEW.w, VIEW.h - VIEW.hud - VIEW.footer);

  const cw = 640;
  const ch = 400;
  const cx = (VIEW.w - cw) / 2;
  const cy = VIEW.hud + (VIEW.h - VIEW.hud - VIEW.footer - ch) / 2;

  ctx.save();
  ctx.fillStyle = 'rgba(5, 31, 18, 0.94)';
  roundRect(ctx, cx, cy, cw, ch, 22);
  ctx.fill();
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.65)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = '#fde047';
  ctx.font = `900 54px ${FONT_UI}`;
  ctx.fillText('FULL TIME', VIEW.w / 2, cy + 56);

  // Big Score Card
  ctx.fillStyle = '#03150c';
  roundRect(ctx, cx + 64, cy + 96, cw - 128, 76, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = TEAMS[0].kit;
  ctx.font = `800 24px ${FONT_UI}`;
  ctx.textAlign = 'left';
  ctx.fillText('GECKO', cx + 92, cy + 135);

  ctx.fillStyle = TEAMS[1].kit;
  ctx.textAlign = 'right';
  ctx.fillText('CORAL', cx + cw - 92, cy + 135);

  ctx.fillStyle = '#ffffff';
  ctx.font = `900 46px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText(`${match.score[0]}  –  ${match.score[1]}`, VIEW.w / 2, cy + 136);

  // Verdict
  const result =
    match.score[0] > match.score[1]
      ? 'Sunny Gecko FC lift the Gecko Cup!'
      : match.score[0] < match.score[1]
        ? 'Coral Strikers take the win — rematch!'
        : 'Thrilling draw after 2:00 — run it back!';
  ctx.fillStyle = '#fef08a';
  ctx.font = `700 20px ${FONT_UI}`;
  ctx.fillText(result, VIEW.w / 2, cy + 206);

  // Match Stats Table
  const stats = [
    ['SHOTS', match.shots[0], match.shots[1]],
    ['SAVES', match.saves[0], match.saves[1]],
  ];
  for (let i = 0; i < stats.length; i++) {
    const [label, v0, v1] = stats[i];
    const sy = cy + 244 + i * 32;
    ctx.fillStyle = TEAMS[0].kitLight;
    ctx.font = `800 18px ${FONT_MONO}`;
    ctx.textAlign = 'right';
    ctx.fillText(String(v0), VIEW.w / 2 - 74, sy);
    ctx.fillStyle = '#94a3b8';
    ctx.font = `700 13px ${FONT_UI}`;
    ctx.textAlign = 'center';
    ctx.fillText(label, VIEW.w / 2, sy);
    ctx.fillStyle = TEAMS[1].kitLight;
    ctx.font = `800 18px ${FONT_MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText(String(v1), VIEW.w / 2 + 74, sy);
  }

  const btnRect = { x: VIEW.w / 2 - 130, y: cy + 312, w: 260, h: 58 };
  const btn = drawButton(ctx, 'PLAY AGAIN', VIEW.w / 2, cy + 341, 260, 58, isInside(ui.mouse, btnRect));
  ctx.restore();
  return btn;
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(2, 16, 9, 0.58)';
  ctx.fillRect(0, VIEW.hud, VIEW.w, VIEW.h - VIEW.hud - VIEW.footer);
  ctx.save();
  ctx.fillStyle = 'rgba(5, 31, 18, 0.92)';
  roundRect(ctx, VIEW.w / 2 - 200, VIEW.h / 2 - 80, 400, 160, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#fde047';
  ctx.font = `900 44px ${FONT_UI}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PAUSED', VIEW.w / 2, VIEW.h / 2 - 14);
  ctx.fillStyle = '#d1fae5';
  ctx.font = `600 18px ${FONT_UI}`;
  ctx.fillText('Press P to resume  •  M to mute', VIEW.w / 2, VIEW.h / 2 + 34);
  ctx.restore();
}

export function draw(ctx, match, ui, time) {
  ctx.clearRect(0, 0, VIEW.w, VIEW.h);

  // Subtle camera shake on power shots, post hits and goals
  ctx.save();
  if (match.shake > 0.2 && match.state !== 'title') {
    const sx = Math.sin(time * 73) * match.shake * 0.55;
    const sy = Math.cos(time * 91) * match.shake * 0.45;
    ctx.translate(sx, sy);
  }

  drawStadiumSurround(ctx, time);
  drawPitch(ctx, match, time);
  drawAimGuide(ctx, match, ui);

  // Sort players slightly by Y so lower players render cleanly in front
  const order = match.players.map((p, idx) => ({ p, idx })).sort((a, b) => a.p.y - b.p.y);
  for (const { p, idx } of order) {
    drawPlayer(ctx, p, idx === match.humanIndex, match.ball.owner === p, time);
  }

  drawBall(ctx, match);
  drawParticlesAndCallouts(ctx, match);
  ctx.restore();

  drawHud(ctx, match, ui, time);
  if (match.state === 'title') return drawTitle(ctx, match, ui);
  if (match.state === 'goal') drawGoalBanner(ctx, match);
  if (match.state === 'fulltime') return drawFullTime(ctx, match, ui);
  if (ui.paused) drawPaused(ctx);
  return null;
}
