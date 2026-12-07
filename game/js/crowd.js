// crowd.js — the stands: seeded little supporters (head, hair and
// shoulders in muted colours) around the pitch who bounce when a goal
// goes in, plus confetti that falls over the goal celebration.
// Deterministic from a seed, so photo mode is reproducible.

import { PITCH } from './teams.js';
import { mulberry32 } from './util.js';

const PALETTE = [
  '#E4572E', '#F3A712', '#17BEBB', '#EF8354', '#7FB069', '#E07A5F',
  '#F2CC8F', '#81B29A', '#E63946', '#457B9D', '#FFD166', '#EF476F',
  '#F4F1DE', '#8ECAE6', '#FFB703', '#90BE6D',
].map((hex) => {
  // Mute each colour 40% toward slate so the stands stay colourful
  // without turning into JPEG chroma noise.
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const m = (c) => Math.round(c * 0.6 + 0x5a * 0.4);
  const m2 = (c) => Math.round(c * 0.6 + 0x6b * 0.4);
  const m3 = (c) => Math.round(c * 0.6 + 0x84 * 0.4);
  return `rgb(${m(r)},${m2(g)},${m3(b)})`;
});

export function initCrowd(seed) {
  const rng = mulberry32(seed);
  const dots = [];
  // Top and bottom stands. Spacing 20 px and soft dots keep the stands
  // readable without turning the frame into JPEG noise.
  for (let y of [34, 54, 74, 94]) {
    for (let x = 30; x < 1250; x += 32) {
      dots.push({ x: x + rng() * 10, y: y + rng() * 7, c: PALETTE[Math.floor(rng() * PALETTE.length)], ph: rng() * Math.PI * 2, amp: 3 + rng() * 7 });
    }
  }
  for (let y of [622, 642, 662, 682]) {
    for (let x = 30; x < 1250; x += 32) {
      dots.push({ x: x + rng() * 10, y: y + rng() * 7, c: PALETTE[Math.floor(rng() * PALETTE.length)], ph: rng() * Math.PI * 2, amp: 3 + rng() * 7 });
    }
  }
  // Left and right stands (skip the goal mouths so the nets stay clear).
  for (let x of [16, 36, 56, 76]) {
    for (let y = 130; y < 600; y += 32) {
      if (y > 280 && y < 440) continue;
      dots.push({ x: x + rng() * 9, y: y + rng() * 8, c: PALETTE[Math.floor(rng() * PALETTE.length)], ph: rng() * Math.PI * 2, amp: 3 + rng() * 7 });
    }
  }
  for (let x of [1204, 1224, 1244, 1264]) {
    for (let y = 130; y < 600; y += 32) {
      if (y > 280 && y < 440) continue;
      dots.push({ x: x + rng() * 9, y: y + rng() * 8, c: PALETTE[Math.floor(rng() * PALETTE.length)], ph: rng() * Math.PI * 2, amp: 3 + rng() * 7 });
    }
  }
  return dots;
}

export function spawnConfetti(state, seed) {
  const rng = mulberry32(seed);
  const arr = [];
  for (let i = 0; i < 170; i++) {
    arr.push({
      x: 240 + rng() * 800, y: -20 - rng() * 160,
      vx: (rng() - 0.5) * 60, vy: 60 + rng() * 130,
      c: PALETTE[Math.floor(rng() * PALETTE.length)],
      s: 4 + rng() * 5, rot: rng() * Math.PI, vr: (rng() - 0.5) * 6,
    });
  }
  return arr;
}

const SKIN = ['#F1C27D', '#E8B88A', '#C68642', '#8D5524', '#FFDBAC'];
const HAIR = ['#191410', '#2E1F14', '#4A2F1B', '#0E0E12', '#6B4A2A'];

// t is the celebration clock in seconds; in photo mode it is frozen, so
// the frame is identical on every render. Each supporter is a tiny
// person: shaded shoulders in his shirt colour, a skin head, dark hair.
// Skin and hair are picked from his seeded phase, never at random.
export function drawCrowd(ctx, state, t) {
  const jumping = state.phase === 'goal' || state.crowdJump > 0;
  const ampScale = state.reducedMotion ? 0 : jumping ? 1 : 0.12;
  ctx.globalAlpha = 0.94;
  for (const d of state.crowd) {
    const bob = Math.abs(Math.sin(t * 5 + d.ph)) * d.amp * ampScale;
    const y = d.y - bob;
    const k = Math.floor(d.ph * 997) % SKIN.length;
    // Shoulders.
    ctx.fillStyle = d.c;
    ctx.beginPath();
    ctx.ellipse(d.x, y + 3.4, 5.8, 4.4, 0, 0, Math.PI * 2);
    ctx.fill();
    // Head + hair cap.
    ctx.fillStyle = SKIN[k];
    ctx.beginPath();
    ctx.arc(d.x, y - 2.6, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = HAIR[k];
    ctx.beginPath();
    ctx.arc(d.x, y - 3.1, 3.2, Math.PI * 1.02, Math.PI * 1.98);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function updateConfetti(state, dt) {
  if (state.phase !== 'goal') return;
  for (const c of state.confetti) {
    c.x += (c.vx + Math.sin(state.time * 3 + c.rot) * 24) * dt;
    c.y += c.vy * dt;
    c.rot += c.vr * dt;
    if (c.y > 730) { c.y = -10; c.x = 240 + Math.random() * 800; }
  }
}

export function drawConfetti(ctx, state) {
  if (state.phase !== 'goal' || state.reducedMotion) return;
  for (const c of state.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.c;
    ctx.fillRect(-c.s / 2, -c.s / 4, c.s, c.s / 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
    ctx.fillRect(-c.s / 2, -c.s / 4, c.s, 1.1);
    ctx.restore();
  }
}
