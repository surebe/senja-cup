// photomode.js — ?shot=cover|play|goal|end (&seed=1) places the game in
// the exact frame the screenshots are taken from. Every position is set
// explicitly from the seed, nothing is simulated, and the celebration
// clock is frozen — so the same query renders the same pixels every time.
// Debug elements are hidden; the HUD and scoreboard stay on.

import { PITCH } from './teams.js';
import { resetMatch } from './match.js';
import { spawnConfetti } from './crowd.js';
import { mulberry32 } from './util.js';

export function parsePhotoMode() {
  const q = new URLSearchParams(window.location.search);
  const shot = q.get('shot');
  if (!shot) return null;
  const seed = parseInt(q.get('seed') || '1', 10) || 1;
  return { shot, seed };
}

function place(state, team, role, x, y) {
  const p = state.players.find((q) => q.team === team && q.role === role);
  if (p) { p.x = x; p.y = y; p.homeX = x; p.homeY = y; }
  return p;
}

function freeze(state, shot, seed) {
  state.photo = { shot, seed, t: 0 };
  state.toast = { text: '', t: 0 };
  state.restart = null;
  state.charging = false;
  state.charge = 0;
}

export function applyPhotoMode(state, photo) {
  const { shot, seed } = photo;
  const rng = mulberry32(seed * 7919 + 13);
  if (shot === 'cover') {
    resetMatch(state, 'senja');
    freeze(state, shot, seed);
    state.photo.t = 0;
  } else if (shot === 'play') {
    resetMatch(state, 'senja');
    state.score = { senja: 1, arus: 0 };
    state.clock = 70; // 01:10, mid-match
    // A pass in flight: the ball travels from midfield to the forward.
    const fw = place(state, 'senja', 'FW', 830, 300);
    place(state, 'senja', 'MF', 690, 430);
    place(state, 'senja', 'DF', 430, 250);
    state.players.filter((p) => p.team === 'senja' && p.role === 'DF')[1].x = 430;
    state.players.filter((p) => p.team === 'senja' && p.role === 'DF')[1].y = 480;
    place(state, 'senja', 'GK', 150, 360);
    place(state, 'arus', 'GK', 1130, 350);
    place(state, 'arus', 'DF', 950, 260);
    state.players.filter((p) => p.team === 'arus' && p.role === 'DF')[1].x = 960;
    state.players.filter((p) => p.team === 'arus' && p.role === 'DF')[1].y = 470;
    place(state, 'arus', 'MF', 800, 420);
    place(state, 'arus', 'FW', 700, 300);
    const b = state.ball;
    b.owner = null;
    b.x = 770; b.y = 335; b.z = 0;
    b.vx = 380; b.vy = -60;
    b.trail = [];
    for (let i = 0; i < 12; i++) {
      b.trail.push({ x: 640 + i * 11, y: 360 - i * 2.1, z: 0 });
    }
    b.pass = { target: fw, team: 'senja', t: 0.3 };
    b.lastTouch = 'senja';
    state.active = fw;
    fw.stamina = 68;
    freeze(state, shot, seed);
    state.photo.t = 0;
  } else if (shot === 'goal') {
    resetMatch(state, 'senja');
    state.score = { senja: 2, arus: 1 };
    state.clock = 47; // 00:47
    state.phase = 'goal';
    state.goalTimer = 1.8;
    state.goalScorer = 'senja';
    state.crowdJump = 1;
    state.confetti = spawnConfetti(state, seed);
    // Confetti frozen 1.2 s into the celebration.
    for (const c of state.confetti) {
      c.y += c.vy * 1.2;
      c.x += c.vx * 1.2;
      c.rot += c.vr * 1.2;
    }
    state.time = 1.2;
    // The scorer, the beaten keeper diving, and the ball over the line.
    place(state, 'senja', 'FW', 1090, 330);
    place(state, 'senja', 'MF', 980, 420);
    const gk = place(state, 'arus', 'GK', 1140, 378);
    gk.diveT = 0.3;
    gk.diveX = 1140; gk.diveY = 378;
    const b = state.ball;
    b.owner = null;
    b.x = 1172; b.y = 352; b.z = 8;
    b.vx = 320; b.vy = -20;
    b.trail = [];
    for (let i = 0; i < 12; i++) {
      b.trail.push({ x: 1060 + i * 9.5, y: 372 - i * 1.7, z: 4 });
    }
    b.lastTouch = 'senja';
    freeze(state, shot, seed);
    state.photo.t = 1.2;
  } else if (shot === 'end') {
    resetMatch(state, 'senja');
    state.score = { senja: 2, arus: 1 };
    state.clock = 0;
    state.phase = 'end';
    state.winner = 'senja';
    state.stats = { shots: 9, shotsSenja: 7, passes: 18, passesOk: 14, tackles: 5, saves: 3 };
    state.crowdJump = 0;
    freeze(state, shot, seed);
    state.photo.t = 0;
  }
  // Photo frames never show the kick-off toast.
  state.toast = { text: '', t: 0 };
}
