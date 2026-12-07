// players.js — the controlled player: movement, sprint + stamina, and
// active-player switching (the ring). AI teammates and opponents live in
// ai.js; this file only moves whoever the human controls and draws the
// eleven... ten players on the pitch.

import { PITCH, TEAMS } from './teams.js';
import { clamp, dist } from './util.js';

export const PLAYER_R = 13;

// Pick who the human controls: the ball carrier when SENJA attacks, the
// SENJA player nearest the ball when defending or chasing a loose ball.
export function pickActive(state) {
  const b = state.ball;
  const senja = state.players.filter((p) => p.team === 'senja');
  if (b.owner && b.owner.team === 'senja') return b.owner;
  if (b.pass && b.pass.team === 'senja') return b.pass.target;
  let best = senja[0];
  let bd = Infinity;
  for (const p of senja) {
    const d = dist(p.x, p.y, b.x, b.y);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

export function updateControlled(state, dt) {
  const input = state.input;
  const p = state.active;
  if (!p || state.phase !== 'play' || state.restart) return;
  let mx = 0, my = 0;
  if (input.keys.has('arrowup') || input.keys.has('w')) my -= 1;
  if (input.keys.has('arrowdown') || input.keys.has('s')) my += 1;
  if (input.keys.has('arrowleft') || input.keys.has('a')) mx -= 1;
  if (input.keys.has('arrowright') || input.keys.has('d')) mx += 1;
  const len = Math.hypot(mx, my);
  if (len > 0) { mx /= len; my /= len; p.fx = mx; p.fy = my; }

  const wantSprint = input.keys.has('shift');
  const tired = p.stamina < 25;
  const sprinting = wantSprint && len > 0 && p.stamina > 1;
  if (sprinting) p.stamina = Math.max(0, p.stamina - 30 * dt);
  else p.stamina = Math.min(100, p.stamina + 13 * dt);
  p.sprinting = sprinting;

  let speed = p.speed * (sprinting ? 1.45 : 1) * (tired ? 0.82 : 1);
  // Carrying the ball is a touch slower than running free.
  if (state.ball.owner === p) speed *= 0.92;
  p.vx = mx * speed;
  p.vy = my * speed;
  p.x = clamp(p.x + p.vx * dt, PITCH.x0 + 8, PITCH.x1 - 8);
  p.y = clamp(p.y + p.vy * dt, PITCH.y0 + 8, PITCH.y1 - 8);
  if (p.tackleCd > 0) p.tackleCd -= dt;
}

// Keep bodies apart: a soft push so players never stack on one spot.
export function separatePlayers(state) {
  const ps = state.players;
  for (let i = 0; i < ps.length; i++) {
    for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i], b = ps[j];
      const d = dist(a.x, a.y, b.x, b.y);
      const min = PLAYER_R * 2 - 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = (b.x - a.x) / d, ny = (b.y - a.y) / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
      }
    }
  }
}

export function drawPlayers(ctx, state) {
  // Draw in y order so lower players overlap upper ones, like depth.
  const ordered = [...state.players].sort((a, b) => a.y - b.y);
  for (const p of ordered) drawPlayer(ctx, state, p);
}

function drawPlayer(ctx, state, p) {
  const t = TEAMS[p.team];
  const isActive = state.active === p;
  const diving = p.role === 'GK' && p.diveT > 0;
  let px = p.x, py = p.y;
  if (diving) { px = p.diveX; py = p.diveY; }

  // Ground shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
  ctx.beginPath();
  ctx.ellipse(px, py + 10, 12, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Active-player ring: a clear amber/teal halo under the controlled man.
  if (isActive && state.phase === 'play') {
    ctx.strokeStyle = t.ring;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(px, py + 8, 19, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = t.ring;
    ctx.beginPath();
    ctx.moveTo(px, py - 30);
    ctx.lineTo(px - 6, py - 20);
    ctx.lineTo(px + 6, py - 20);
    ctx.closePath();
    ctx.fill();
  }

  // Body: jersey circle, shorts arc, head, shirt number.
  ctx.fillStyle = t.jersey;
  ctx.beginPath();
  ctx.arc(px, py, PLAYER_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = t.shorts;
  ctx.beginPath();
  ctx.arc(px, py + 5, PLAYER_R - 3, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#E8B88A';
  ctx.beginPath();
  ctx.arc(px + p.fx * 2, py - 5, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p.team === 'senja' ? '#3A2A12' : '#FFFFFF';
  ctx.font = 'bold 11px Arial, "Helvetica Neue", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), px, py + 1);
}
