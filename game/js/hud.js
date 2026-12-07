// hud.js — everything drawn over the pitch: the translucent scoreboard
// (score + clock), the stamina bar, the control hint, the goal banner and
// the full-time screen. HUD panels are dark and translucent so the game
// stays visible behind them; text is white on near-black for contrast.

import { formatClock } from './match.js';
import { roundRect } from './pitch.js';
import { clamp } from './util.js';

const FONT = 'Arial, "Helvetica Neue", sans-serif';

function panel(ctx, x, y, w, h, alpha) {
  ctx.fillStyle = `rgba(6, 10, 16, ${alpha})`;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();
}

export function drawScoreboard(ctx, state) {
  const x = 470, y = 12, w = 340, h = 78;
  panel(ctx, x, y, w, h, 0.97);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  // Title row.
  ctx.fillStyle = '#FFD76A';
  ctx.font = `bold 11px ${FONT}`;
  ctx.fillText('S E N J A   C U P', 640, y + 17);
  // Score row: team names in kit colours, score big in white.
  ctx.font = `bold 21px ${FONT}`;
  ctx.fillStyle = '#FFB627';
  ctx.textAlign = 'right';
  ctx.fillText('SENJA', 598, y + 45);
  ctx.fillStyle = '#5FE3E3';
  ctx.textAlign = 'left';
  ctx.fillText('ARUS', 682, y + 45);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `bold 30px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(`${state.score.senja} – ${state.score.arus}`, 640, y + 47);
  // Clock row.
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `bold 19px ${FONT}`;
  ctx.fillText(formatClock(state.clock), 640, y + 70);
}

export function drawStamina(ctx, state) {
  const p = state.active;
  if (!p) return;
  const x = 24, y = 668;
  panel(ctx, x - 8, y - 22, 216, 40, 0.55);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillText('STAMINA', x, y - 8);
  // Bar: 180 x 10, amber when low, green when full.
  const w = 180, h = 10;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  roundRect(ctx, x, y, w, h, 5);
  ctx.fill();
  const v = clamp(p.stamina, 0, 100) / 100;
  ctx.fillStyle = v < 0.25 ? '#FF5A3C' : v < 0.55 ? '#FFB627' : '#37C978';
  if (v > 0) { roundRect(ctx, x, y, Math.max(6, w * v), h, 5); ctx.fill(); }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 5);
  ctx.stroke();
  // Shot-charge bar, only while Space is held.
  if (state.charging) {
    const cy = y - 44;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('TEMBAKAN', x, cy - 8);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    roundRect(ctx, x, cy, w, h, 5);
    ctx.fill();
    ctx.fillStyle = '#FF7A1A';
    roundRect(ctx, x, cy, Math.max(6, w * clamp(state.charge, 0, 1)), h, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    roundRect(ctx, x, cy, w, h, 5);
    ctx.stroke();
  }
}

export function drawHints(ctx) {
  const text = 'WASD / Panah gerak  •  X umpan  •  Spasi tahan = tembak  •  Shift sprint  •  R main lagi';
  ctx.font = `13px ${FONT}`;
  const w = ctx.measureText(text).width + 24;
  const x = 1280 - w - 16, y = 720 - 34;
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
  ctx.translate(640, 300);
  ctx.scale(pop, pop);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold 92px ${FONT}`;
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(10, 8, 4, 0.85)';
  ctx.strokeText('GOOOL!', 0, 0);
  ctx.fillStyle = '#FFB627';
  ctx.fillText('GOOOL!', 0, 0);
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.font = `bold 24px ${FONT}`;
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(10, 8, 4, 0.85)';
  ctx.strokeText(`${team} mencetak gol!  ${state.score.senja} – ${state.score.arus}`, 640, 372);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(`${team} mencetak gol!  ${state.score.senja} – ${state.score.arus}`, 640, 372);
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

export function drawEndScreen(ctx, state) {
  if (state.phase !== 'end') return;
  ctx.fillStyle = 'rgba(4, 8, 14, 0.72)';
  ctx.fillRect(0, 0, 1280, 720);
  const x = 390, y = 130, w = 500, h = 430;
  panel(ctx, x, y, w, h, 0.94);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFD76A';
  ctx.font = `bold 40px ${FONT}`;
  ctx.fillText('PELUIT AKHIR', 640, y + 62);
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
  ctx.fillStyle = '#FFB627';
  roundRect(ctx, bx, by, bw, bh, 10);
  ctx.fill();
  ctx.fillStyle = '#241A05';
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillText('Main lagi  (R)', 640, by + 34);
}
