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
  const push = (x, y, dark) => dots.push({
    x, y, dark: !!dark,
    c: PALETTE[Math.floor(rng() * PALETTE.length)],
    ph: rng() * Math.PI * 2, amp: 3 + rng() * 7,
  });
  // Far stand: four rows following the tiers as they widen toward the
  // pitch (broadcast view — the main stand faces the camera).
  const farRows = [
    { y: 45, x0: 120, x1: 1160 },
    { y: 61, x0: 90, x1: 1190 },
    { y: 77, x0: 60, x1: 1220 },
    { y: 90, x0: 36, x1: 1244 },
  ];
  for (const row of farRows) {
    for (let x = row.x0; x < row.x1; x += 30) {
      push(x + rng() * 9, row.y + rng() * 5);
    }
  }
  // Side wedges: two slanted columns each side, skipping the tunnels.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 15; i++) {
      const t = i / 14;
      const y = 140 + t * 440;
      if (y > 315 && y < 445) continue; // tunnel bay
      const baseX = side < 0 ? 128 - t * 104 : 1152 + t * 104;
      push(baseX + (rng() - 0.5) * 10, y + rng() * 6);
      push(baseX + side * -22 + (rng() - 0.5) * 10, y + 14 + rng() * 6);
      push(baseX + side * -44 + (rng() - 0.5) * 10, y + 28 + rng() * 6);
    }
  }
  // Foreground silhouettes: the backs of nearby heads along the bottom
  // edge, a classic broadcast framing device. Drawn dark (see below).
  for (let x = 16; x < 1266; x += 27) {
    push(x + rng() * 8, 703 + rng() * 4, true);
    push(x + 13 + rng() * 8, 716 + rng() * 3, true);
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
    if (d.dark) continue; // screen-space silhouettes: drawForeground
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

// Foreground silhouettes (screen space): the backs of nearby heads
// along the bottom edge. Pinned to the screen, not the world, so the
// broadcast camera pans the match underneath them.
export function drawForeground(ctx, state, t) {
  const jumping = state.phase === 'goal' || state.crowdJump > 0;
  const ampScale = state.reducedMotion ? 0 : jumping ? 1 : 0.12;
  ctx.globalAlpha = 0.94;
  for (const d of state.crowd) {
    if (!d.dark) continue;
    const bob = Math.abs(Math.sin(t * 5 + d.ph)) * d.amp * ampScale;
    const y = d.y - bob;
    ctx.fillStyle = '#070A12';
    ctx.beginPath();
    ctx.ellipse(d.x, y + 6, 8.6, 6.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(d.x, y - 3, 5.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 176, 92, 0.20)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(d.x, y - 3, 5.4, Math.PI * 1.05, Math.PI * 1.75);
    ctx.stroke();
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
