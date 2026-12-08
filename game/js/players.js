// players.js — the controlled player: movement, sprint + stamina, and
// active-player switching (the ring). AI teammates and opponents live
// in ai.js; this file only moves whoever the human controls and draws
// the twenty-four players as upright broadcast sprites: painted figures
// (assets/*.png, cut from generated sheets — see work-sprites/) that
// stand on the grass, shrink with depth, run through a real stride
// cycle and turn toward their facing, each on a soft ground shadow.

import { PITCH, TEAMS } from './teams.js';
import { clamp, dist } from './util.js';
import { proj, scaleAt } from './view.js';

export const PLAYER_R = 13;

// Sprite strips: frame 0 is the idle stance, frames 1..n the run
// cycle. Cell geometry comes from work-sprites/slice_sprites.py
// (game/assets/sprites.json); the strips are painted artwork in one
// style for all four kits.
const STRIP_H = 112;
const SHEETS = {
  senja: { file: 'senja.png', frames: 7, cell: 56 },
  arus: { file: 'arus.png', frames: 5, cell: 105 },
  'gk-senja': { file: 'gk-senja.png', frames: 7, cell: 70 },
  'gk-arus': { file: 'gk-arus.png', frames: 7, cell: 71 },
};
const images = {};
for (const [key, sh] of Object.entries(SHEETS)) {
  const img = new Image();
  img.src = new URL(`../assets/${sh.file}`, import.meta.url).href;
  images[key] = img;
}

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

/* ------------------------------------------------------------------ */
/* Drawing: one upright footballer standing on his ground point. The   */
/* sprite faces right; a player whose facing points left is mirrored.  */
/* Facing memory lives in a WeakMap so pure vertical runs keep the     */
/* last horizontal direction instead of flickering.                    */
/* ------------------------------------------------------------------ */

const lastDir = new WeakMap();

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.max(0, Math.min(255, Math.round(v * f)));
  return `rgb(${c((n >> 16) & 255)},${c((n >> 8) & 255)},${c(n & 255)})`;
}

export function drawPlayers(ctx, state) {
  // Draw in y order so nearer (lower) players overlap farther ones.
  const ordered = [...state.players].sort((a, b) => a.y - b.y);
  for (const p of ordered) drawPlayer(ctx, state, p);
}

function drawPlayer(ctx, state, p) {
  const t = TEAMS[p.team];
  const key = p.role === 'GK' ? `gk-${p.team}` : p.team;
  const sh = SHEETS[key];
  const img = images[key];
  const isActive = state.active === p;
  const diving = p.role === 'GK' && p.diveT > 0;
  const lx = diving ? p.diveX : p.x;
  const ly = diving ? p.diveY : p.y;
  const [gx, gy] = proj(lx, ly);
  const s = scaleAt(ly);
  const H = 50 * s;                       // sprite height on screen
  const W = sh.cell * (H / STRIP_H);      // sprite cell width on screen

  // Soft ground shadow anchoring the figure to the grass.
  ctx.fillStyle = 'rgba(10, 26, 8, 0.30)';
  ctx.beginPath();
  ctx.ellipse(gx + 3 * s, gy + 2, 13 * s, 4.2 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // Active-player ring on the ground + chevron over his head.
  if (isActive && state.phase === 'play') {
    ctx.strokeStyle = t.ring;
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(gx, gy + 1, 18 * s, 7 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(gx, gy + 1, 17 * s, 6.4 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
    const bob = state.photo ? 0 : Math.sin(state.time * 4) * 1.4;
    const hy = gy - H - 7 + bob;
    ctx.fillStyle = 'rgba(10, 10, 6, 0.35)';
    ctx.beginPath();
    ctx.moveTo(gx, hy + 6.5);
    ctx.lineTo(gx - 6, hy - 2.5);
    ctx.lineTo(gx + 6, hy - 2.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = t.ring;
    ctx.beginPath();
    ctx.moveTo(gx, hy + 5);
    ctx.lineTo(gx - 6, hy - 4);
    ctx.lineTo(gx + 6, hy - 4);
    ctx.closePath();
    ctx.fill();
  }

  // Frame: idle stance when standing, the run cycle when moving. The
  // phase is a pure function of state.time, so photo frames repeat.
  const speed = Math.hypot(p.vx || 0, p.vy || 0);
  const phase = state.time * (7 + speed * 0.05) + p.index * 1.93 + (p.team === 'arus' ? 2.7 : 0);
  let frame = 0;
  if (speed > 14 && !diving) {
    const runCount = sh.frames - 1;
    frame = 1 + (Math.floor(phase / (Math.PI / 2)) % runCount);
  }
  // Facing: mirror when the player's facing points left; remember the
  // last horizontal direction for vertical runs.
  let dir = lastDir.get(p) || (p.team === 'senja' ? 1 : -1);
  if ((p.fx || 0) > 0.25) dir = 1;
  else if ((p.fx || 0) < -0.25) dir = -1;
  lastDir.set(p, dir);
  const runBob = speed > 14 ? Math.abs(Math.sin(phase)) * 1.7 * s : 0;

  ctx.save();
  ctx.translate(gx, gy - runBob);
  if (diving) {
    // The keeper throws himself sideways: the upright figure rotates
    // toward his dive direction and drops toward the grass.
    const dAng = (p.diveX >= p.x ? 1 : -1) * 1.22;
    ctx.translate(0, -H * 0.30);
    ctx.rotate(dAng);
    ctx.translate(0, H * 0.30);
  }
  if (dir < 0) ctx.scale(-1, 1);
  if (img.complete && img.naturalWidth > 0) {
    ctx.drawImage(img, frame * sh.cell, 0, sh.cell, STRIP_H, -W / 2, -H, W, H);
  } else {
    // Fallback while the strip loads: a simple upright kit figure.
    ctx.fillStyle = shade(t.jersey, 0.9);
    ctx.fillRect(-5 * s, -H + 12 * s, 10 * s, 22 * s);
    ctx.fillStyle = '#C68642';
    ctx.beginPath();
    ctx.arc(0, -H + 7 * s, 5.4 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = t.shorts;
    ctx.fillRect(-5 * s, -H + 34 * s, 10 * s, 8 * s);
  }
  ctx.restore();
}
