// players.js — the controlled player: movement, sprint + stamina, and
// active-player switching (the ring). AI teammates and opponents live in
// ai.js; this file only moves whoever the human controls and draws the
// ten players on the pitch as little painted footballers: shaded kit,
// arms, running legs with boots, hair and skin tones, all turned toward
// their facing, with one soft dusk shadow each.

import { PITCH, TEAMS } from './teams.js';
import { clamp, dist } from './util.js';

export const PLAYER_R = 13;

// Painted size of a player figure. The logic radius stays 13; the
// artwork is drawn larger so the men read as footballers, not counters.
const FIG = 1.3;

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
/* Drawing: one footballer, painted in local space facing +x, then     */
/* rotated to his facing. Kit, skin and hair vary per player so the    */
/* two teams read as people, not counters.                             */
/* ------------------------------------------------------------------ */

const SKIN = ['#F1C27D', '#E8B88A', '#C68642', '#8D5524', '#FFDBAC', '#A9713F'];
const HAIR = ['#191410', '#2E1F14', '#4A2F1B', '#0E0E12', '#6B4A2A', '#B08954'];
// Goalkeepers wear their own colours, as on a real pitch.
const GK_KIT = {
  senja: { jersey: '#1E9E5A', jerseyDark: '#0F6B3A', shorts: '#12241A' },
  arus: { jersey: '#8E44AD', jerseyDark: '#5E2770', shorts: '#1D1426' },
};

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.max(0, Math.min(255, Math.round(v * f)));
  return `rgb(${c((n >> 16) & 255)},${c((n >> 8) & 255)},${c(n & 255)})`;
}

function limb(ctx, x0, y0, x1, y1, w0, color0, x2, y2, w1, color1) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = color0;
  ctx.lineWidth = w0;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
  ctx.strokeStyle = color1;
  ctx.lineWidth = w1;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

export function drawPlayers(ctx, state) {
  // Draw in y order so lower players overlap upper ones, like depth.
  const ordered = [...state.players].sort((a, b) => a.y - b.y);
  for (const p of ordered) drawPlayer(ctx, state, p);
}

function drawPlayer(ctx, state, p) {
  const t = TEAMS[p.team];
  const kit = p.role === 'GK' ? GK_KIT[p.team] : t;
  const isActive = state.active === p;
  const diving = p.role === 'GK' && p.diveT > 0;
  let px = p.x, py = p.y;
  if (diving) { px = p.diveX; py = p.diveY; }

  const vi = (p.index * 2 + (p.team === 'arus' ? 3 : 0)) % SKIN.length;
  const skin = SKIN[vi];
  const hair = HAIR[(p.index * 3 + (p.team === 'arus' ? 1 : 0)) % HAIR.length];

  // Long soft dusk shadow, thrown toward the lower right.
  ctx.fillStyle = 'rgba(10, 26, 8, 0.28)';
  ctx.beginPath();
  ctx.ellipse(px + 6, py + 13, 18, 6.5, 0.25, 0, Math.PI * 2);
  ctx.fill();

  // Active-player ring: soft halo plus a crisp team-colour ellipse and
  // the marker chevron floating over his head.
  if (isActive && state.phase === 'play') {
    ctx.strokeStyle = t.ring;
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(px, py + 9, 20, 9.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(px, py + 9, 19, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
    const bob = state.photo ? 0 : Math.sin(state.time * 4) * 1.4;
    ctx.fillStyle = 'rgba(10, 10, 6, 0.35)';
    ctx.beginPath();
    ctx.moveTo(px, py - 27 + bob + 1.5);
    ctx.lineTo(px - 6.5, py - 36 + bob + 1.5);
    ctx.lineTo(px + 6.5, py - 36 + bob + 1.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = t.ring;
    ctx.beginPath();
    ctx.moveTo(px, py - 27 + bob);
    ctx.lineTo(px - 6.5, py - 36 + bob);
    ctx.lineTo(px + 6.5, py - 36 + bob);
    ctx.closePath();
    ctx.fill();
  }

  // Run cycle: legs and arms swing with speed; standing men settle into
  // a slight athletic stance. Phase is a pure function of state.time,
  // so photo-mode frames are identical on every render.
  const speed = Math.hypot(p.vx || 0, p.vy || 0);
  const phase = state.time * (7 + speed * 0.05) + p.index * 1.93;
  const swing = speed > 14 ? Math.sin(phase) * 5.2 : (p.index % 2 === 0 ? 1.6 : -1.6);
  const armSwing = speed > 14 ? Math.sin(phase) * 3.6 : 1.2;

  let ang = Math.atan2(p.fy || 0, p.fx || 1);
  ctx.save();
  ctx.translate(px, py);
  if (diving) {
    ctx.rotate(ang + (p.team === 'senja' ? -1 : 1) * Math.PI / 2);
    ctx.scale(1.18 * FIG, 0.92 * FIG);
  } else {
    ctx.rotate(ang);
    ctx.scale(FIG, FIG);
  }

  // Legs (behind the torso): shorts thigh, sock shin, dark boot. Long
  // enough to trail clear of the body, so the run reads as a run.
  for (const s of [-1, 1]) {
    const sw = s < 0 ? swing : -swing;
    const kx = -8 + sw * 0.5, ky = s * 5.4;
    const fx = -14.5 + sw, fy = s * 6.1 + (s < 0 ? -swing * 0.18 : swing * 0.18);
    limb(ctx, -3, s * 4.4, kx, ky, 6.2, kit.shorts, fx, fy, 4.2, kit.socks || shade(kit.jersey, 0.9));
    ctx.fillStyle = '#1C1712';
    ctx.beginPath();
    ctx.ellipse(fx - 1.4, fy, 4.3, 2.6, Math.atan2(fy - ky, fx - kx), 0, Math.PI * 2);
    ctx.fill();
  }
  // Arms: jersey sleeve, then skin forearm, swinging against the legs.
  for (const s of [-1, 1]) {
    const sw = s < 0 ? -armSwing : armSwing;
    limb(ctx, 3, s * 7.4, 0.5 + sw * 0.4, s * 10.8, 4.8, shade(kit.jersey, 0.82), -3.5 + sw, s * 12.4, 3.4, skin);
  }

  // Torso: an elongated jersey with a front-to-back light falloff, a
  // bright sheen, and a shorts crescent across the rear so the kit
  // reads as shirt + shorts, not a single blob.
  const tg = ctx.createLinearGradient(-12, 0, 12, 0);
  tg.addColorStop(0, shade(kit.jersey, 0.72));
  tg.addColorStop(0.45, kit.jersey);
  tg.addColorStop(1, shade(kit.jersey, 1.14));
  ctx.fillStyle = tg;
  ctx.beginPath();
  ctx.ellipse(0, 0, 12, 8.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(16, 10, 4, 0.30)';
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, 12, 8.4, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = kit.shorts;
  ctx.beginPath();
  ctx.ellipse(-9.5, 0, 5.2, 8.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
  ctx.beginPath();
  ctx.ellipse(4.5, 0, 5.2, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Collar notch at the neck.
  ctx.fillStyle = shade(kit.jersey, 0.6);
  ctx.beginPath();
  ctx.moveTo(11.8, 0);
  ctx.lineTo(7.6, -2.8);
  ctx.lineTo(7.6, 2.8);
  ctx.closePath();
  ctx.fill();

  // Shirt number on the back.
  ctx.fillStyle = p.team === 'senja' && p.role !== 'GK' ? '#3A2A12' : '#FFFFFF';
  ctx.font = 'bold 10px Arial, "Helvetica Neue", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), -1.5, 0.4);

  // Head, tucked into the shoulders: shaded skin, hair swept over the
  // back half, a lit crown, and a soft neck shadow tying it to the kit.
  ctx.fillStyle = 'rgba(20, 10, 4, 0.28)';
  ctx.beginPath();
  ctx.ellipse(5.4, 0, 4.6, 5.6, 0, 0, Math.PI * 2);
  ctx.fill();
  const hg = ctx.createRadialGradient(9.8, -1.8, 0.6, 8, 0, 7);
  hg.addColorStop(0, shade(skin, 1.12));
  hg.addColorStop(0.75, skin);
  hg.addColorStop(1, shade(skin, 0.78));
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.arc(8, 0, 5.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(16, 10, 4, 0.25)';
  ctx.lineWidth = 0.9;
  ctx.stroke();
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.arc(8, 0, 5.9, Math.PI * 0.58, Math.PI * 1.42);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.20)';
  ctx.beginPath();
  ctx.ellipse(9.8, -2, 2.3, 1.4, -0.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
