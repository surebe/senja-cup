// hud.js — everything drawn over the pitch, styled like a TV broadcast:
// a slim scorebug pinned to the top-left corner (kit chips, names, score)
// with a separate clock tab under it, the stamina bar tucked under the
// bug, the control hint at the top-right, the goal banner and the
// full-time screen. Panels are dark glass with a gold rim, translucent
// and pinned to the edges so the game stays visible behind them; text
// is white on near-black for contrast.

import { formatClock } from './match.js';
import { roundRect } from './pitch.js';
import { clamp } from './util.js';
import { PITCH, TEAMS } from './teams.js';
import { cameraQuad } from './view.js';

const FONT = 'Arial, "Helvetica Neue", sans-serif';

function panel(ctx, x, y, w, h, alpha, gold = false) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, `rgba(22, 28, 40, ${alpha})`);
  g.addColorStop(0.5, `rgba(10, 14, 22, ${alpha})`);
  g.addColorStop(1, `rgba(5, 7, 12, ${alpha})`);
  ctx.fillStyle = g;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = gold ? 'rgba(216, 164, 65, 0.65)' : 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();
  // A lit top edge, like light catching glass.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.beginPath();
  ctx.moveTo(x + 10, y + 1);
  ctx.lineTo(x + w - 10, y + 1);
  ctx.stroke();
}

function kitChip(ctx, x, y, jersey, dark) {
  const g = ctx.createLinearGradient(0, y, 0, y + 15);
  g.addColorStop(0, jersey);
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  roundRect(ctx, x, y, 15, 15, 3);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, 15, 15, 3);
  ctx.stroke();
}

export function drawScoreboard(ctx, state) {
  // TV scorebug: one slim row in the top-left corner — kit chip, name,
  // score, name, kit chip — with the match clock in its own tab below.
  const x = 16, y = 14, w = 268, h = 54;
  panel(ctx, x, y, w, h, 0.88, true);
  ctx.textBaseline = 'alphabetic';
  kitChip(ctx, x + 10, y + 19, '#FFB627', '#D18A00');
  kitChip(ctx, x + w - 25, y + 19, '#0FA3A3', '#067878');
  ctx.font = `bold 18px ${FONT}`;
  ctx.fillStyle = '#FFB627';
  ctx.textAlign = 'left';
  ctx.fillText('SENJA', x + 30, y + 35);
  ctx.fillStyle = '#5FE3E3';
  ctx.textAlign = 'right';
  ctx.fillText('ARUS', x + w - 30, y + 35);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `bold 24px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(`${state.score.senja} – ${state.score.arus}`, x + w / 2, y + 36);
  // Clock tab hanging under the bug, like a broadcast graphic.
  panel(ctx, x, y + h + 4, 84, 26, 0.88);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `bold 15px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(formatClock(state.clock), x + 42, y + h + 22);
}

export function drawStamina(ctx, state) {
  const p = state.active;
  if (!p) return;
  // Tucked under the scorebug/clock column in the top-left corner, so
  // the pitch and the near boards stay clear.
  const x = 16, y = 104;
  panel(ctx, x, y, 196, 34, 0.55);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `bold 10px ${FONT}`;
  ctx.fillText('STAMINA', x + 10, y + 13);
  // Bar: 176 x 9, amber when low, green when full.
  const w = 176, h = 9;
  const bx = x + 10, by = y + 18;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  roundRect(ctx, bx, by, w, h, 4.5);
  ctx.fill();
  const v = clamp(p.stamina, 0, 100) / 100;
  ctx.fillStyle = v < 0.25 ? '#FF5A3C' : v < 0.55 ? '#FFB627' : '#37C978';
  if (v > 0) { roundRect(ctx, bx, by, Math.max(6, w * v), h, 4.5); ctx.fill(); }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.lineWidth = 1;
  roundRect(ctx, bx, by, w, h, 4.5);
  ctx.stroke();
  // Shot-charge bar, only while Space is held, under the stamina bar.
  if (state.charging) {
    const cy = y + 40;
    panel(ctx, x, cy, 196, 30, 0.55);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `bold 10px ${FONT}`;
    ctx.fillText('TEMBAKAN', x + 10, cy + 12);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    roundRect(ctx, bx, cy + 16, w, h, 4.5);
    ctx.fill();
    ctx.fillStyle = '#FF7A1A';
    roundRect(ctx, bx, cy + 16, Math.max(6, w * clamp(state.charge, 0, 1)), h, 4.5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    roundRect(ctx, bx, cy + 16, w, h, 4.5);
    ctx.stroke();
  }
}

export function drawHints(ctx) {
  const text = 'WASD / Panah gerak  •  X umpan  •  Spasi tahan = tembak  •  Shift sprint  •  R main lagi';
  ctx.font = `12.5px ${FONT}`;
  const w = ctx.measureText(text).width + 24;
  const x = 1280 - w - 16, y = 14;
  panel(ctx, x, y, w, 26, 0.55);
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + 12, y + 14);
}

export function drawGoalBanner(ctx, state, t) {
  if (state.phase !== 'goal') return;
  const team = state.goalScorer === 'senja' ? 'SENJA FC' : 'ARUS FC';
  const pop = state.reducedMotion ? 1 : 1 + 0.06 * Math.sin(t * 10);
  ctx.save();
  ctx.translate(640, 322);
  ctx.scale(pop, pop);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold 92px ${FONT}`;
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(10, 8, 4, 0.85)';
  ctx.shadowColor = 'rgba(255, 150, 30, 0.45)';
  ctx.shadowBlur = 26;
  ctx.strokeText('GOOOL!', 0, 0);
  const gg = ctx.createLinearGradient(0, -46, 0, 46);
  gg.addColorStop(0, '#FFF3C4');
  gg.addColorStop(0.5, '#FFB627');
  gg.addColorStop(1, '#F08C00');
  ctx.fillStyle = gg;
  ctx.fillText('GOOOL!', 0, 0);
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.font = `bold 24px ${FONT}`;
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(10, 8, 4, 0.85)';
  ctx.strokeText(`${team} mencetak gol!  ${state.score.senja} – ${state.score.arus}`, 640, 394);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(`${team} mencetak gol!  ${state.score.senja} – ${state.score.arus}`, 640, 394);
}

export function drawToast(ctx, state) {
  if (!state.toast || state.toast.t <= 0) return;
  ctx.save();
  ctx.globalAlpha = clamp(state.toast.t, 0, 1);
  ctx.textAlign = 'center';
  ctx.font = `bold 22px ${FONT}`;
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(10, 8, 4, 0.8)';
  ctx.strokeText(state.toast.text, 640, 132);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(state.toast.text, 640, 132);
  ctx.restore();
}

// A small gold trophy, painted with gradients — the cup on the
// full-time panel and, larger and fainter, its watermark.
function drawTrophy(ctx, cx, cy, s, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  const gold = ctx.createLinearGradient(-16, -20, 16, 22);
  gold.addColorStop(0, '#8A5A10');
  gold.addColorStop(0.35, '#FFD76A');
  gold.addColorStop(0.55, '#FFF3C4');
  gold.addColorStop(0.75, '#E9A91C');
  gold.addColorStop(1, '#8A5A10');
  ctx.fillStyle = gold;
  // Cup bowl.
  ctx.beginPath();
  ctx.moveTo(-16, -20);
  ctx.lineTo(16, -20);
  ctx.quadraticCurveTo(15, 2, 5, 7);
  ctx.lineTo(-5, 7);
  ctx.quadraticCurveTo(-15, 2, -16, -20);
  ctx.closePath();
  ctx.fill();
  // Handles.
  ctx.strokeStyle = gold;
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.arc(-19, -11, 7.5, Math.PI * 0.55, Math.PI * 1.65);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(19, -11, 7.5, -Math.PI * 0.65, Math.PI * 0.45);
  ctx.stroke();
  // Stem, base and a star cut into the bowl.
  ctx.fillRect(-2.6, 7, 5.2, 7);
  ctx.fillRect(-10, 14, 20, 4.4);
  ctx.fillStyle = 'rgba(120, 70, 0, 0.55)';
  ctx.beginPath();
  const star = (r) => {
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + i * (Math.PI * 2 / 5);
      const a2 = a + Math.PI / 5;
      ctx.lineTo(Math.cos(a) * r, -7 + Math.sin(a) * r);
      ctx.lineTo(Math.cos(a2) * r * 0.45, -7 + Math.sin(a2) * r * 0.45);
    }
  };
  ctx.moveTo(0, -7 - 6.4);
  star(6.4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawEndScreen(ctx, state) {
  if (state.phase !== 'end') return;
  ctx.fillStyle = 'rgba(4, 8, 14, 0.72)';
  ctx.fillRect(0, 0, 1280, 720);
  const x = 390, y = 130, w = 500, h = 430;
  panel(ctx, x, y, w, h, 0.94, true);
  drawTrophy(ctx, 640, y + 218, 3.4, 0.10);
  ctx.textAlign = 'center';
  drawTrophy(ctx, 452, y + 46, 0.85, 0.95);
  drawTrophy(ctx, 828, y + 46, 0.85, 0.95);
  ctx.fillStyle = '#FFD76A';
  ctx.font = `bold 40px ${FONT}`;
  ctx.fillText('PELUIT AKHIR', 640, y + 62);
  ctx.fillStyle = 'rgba(216, 164, 65, 0.55)';
  ctx.fillRect(640 - 120, y + 76, 240, 1.5);
  const winner = state.winner === 'draw'
    ? 'Hasil imbang!'
    : `${state.winner === 'senja' ? 'SENJA FC' : 'ARUS FC'} menang!`;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText(winner, 640, y + 108);
  ctx.font = `bold 64px ${FONT}`;
  ctx.fillText(`${state.score.senja} – ${state.score.arus}`, 640, y + 182);
  ctx.font = `20px ${FONT}`;
  ctx.fillStyle = '#D8DEE6';
  const s = state.stats;
  const passPct = s.passes > 0 ? Math.round((s.passesOk / s.passes) * 100) : 0;
  const lines = [
    `Tembakan: ${s.shots}   •   Umpan sukses: ${s.passesOk}/${s.passes} (${passPct}%)`,
    `Tackle berhasil: ${s.tackles}   •   Penyelamatan: ${s.saves}`,
    'SENJA FC  vs  ARUS FC  •  SENJA CUP',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 640, y + 238 + i * 32));
  // "Main lagi" button: 240 x 52, well above the 44 px touch target.
  const bx = 640 - 120, by = y + 348, bw = 240, bh = 52;
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 3;
  const bg = ctx.createLinearGradient(0, by, 0, by + bh);
  bg.addColorStop(0, '#FFC94D');
  bg.addColorStop(0.5, '#FFB627');
  bg.addColorStop(1, '#E89400');
  ctx.fillStyle = bg;
  roundRect(ctx, bx, by, bw, bh, 10);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(120, 70, 0, 0.5)';
  ctx.lineWidth = 1;
  roundRect(ctx, bx, by, bw, bh, 10);
  ctx.stroke();
  ctx.fillStyle = '#241A05';
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillText('Main lagi  (R)', 640, by + 34);
}

// Radar minimap, bottom-centre like the reference broadcast: the whole
// pitch in outline at a uniform 0.2 scale, every player a dot in his
// kit colour (keepers in their own colours), the ball a white dot, and
// the camera's current window drawn as a quad — so the eighteen men
// outside the TV frame stay readable. Screen space, translucent, and
// hidden once the full-time panel takes the screen.
const GK_DOT = { senja: '#3ED97A', arus: '#B07FE8' };

export function drawRadar(ctx, state) {
  if (state.phase === 'end') return;
  const W = 232, H = 118, x = 640 - W / 2, y = 720 - H - 10;
  panel(ctx, x, y, W, H, 0.55);
  const px = x + 8, py = y + 8, pw = W - 16, ph = H - 16;
  const kx = pw / (PITCH.x1 - PITCH.x0);
  const ky = ph / (PITCH.y1 - PITCH.y0);
  const mapX = (lx) => px + (lx - PITCH.x0) * kx;
  const mapY = (ly) => py + (ly - PITCH.y0) * ky;
  // Pitch outline, halfway line and centre circle.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px, py, pw, ph);
  ctx.beginPath();
  ctx.moveTo(px + pw / 2, py);
  ctx.lineTo(px + pw / 2, py + ph);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(px + pw / 2, py + ph / 2, PITCH.centreR * kx, PITCH.centreR * ky, 0, 0, Math.PI * 2);
  ctx.stroke();
  // The camera window.
  const quad = cameraQuad();
  ctx.beginPath();
  quad.forEach(([lx, ly], i) => {
    if (i === 0) ctx.moveTo(mapX(lx), mapY(ly)); else ctx.lineTo(mapX(lx), mapY(ly));
  });
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.stroke();
  // Players, then the ball on top.
  for (const p of state.players) {
    ctx.fillStyle = p.role === 'GK' ? GK_DOT[p.team] : TEAMS[p.team].jersey;
    ctx.beginPath();
    ctx.arc(mapX(p.x), mapY(p.y), 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
  const b = state.ball;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(mapX(b.x), mapY(b.y), 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.6)';
  ctx.stroke();
}
