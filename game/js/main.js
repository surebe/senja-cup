// main.js — boot, game loop and the shared state object. SENJA CUP is a
// full 11v11 match on a 1280x720 canvas, seen through a panning
// broadcast camera (view.js): kick-off, passes, charged shots, goal
// celebrations, the 02:00 clock and the final whistle.
//
// Test hooks (documented, part of the game): ?shot=cover|play|goal|end
// freezes a photo-mode frame; ?clock=N starts the clock at N seconds for
// automated playthroughs. window.__senja exposes a read-only snapshot
// (phase, score, clock, ball, active player) for automated tests.

import { createBall, updateBall, drawBall } from './ball.js';
import { createInput } from './input.js';
import { createSfx } from './audio.js';
import { createPlayers } from './teams.js';
import { drawStands, drawPitch, drawGoals } from './pitch.js';
import { drawPlayers, updateControlled, separatePlayers, pickActive } from './players.js';
import { updateAI } from './ai.js';
import { tryPass, tryTackle, startCharge, updateCharge, releaseShot, updateKeeperSave, checkKeeperSave, resolveOutOfBounds, updateRestart } from './actions.js';
import { resetMatch, updateMatch, checkGoal } from './match.js';
import { initCrowd, drawCrowd, drawForeground, updateConfetti, drawConfetti } from './crowd.js';
import { drawScoreboard, drawStamina, drawHints, drawGoalBanner, drawToast, drawEndScreen, drawRadar } from './hud.js';
import { applyCamera, updateCamera, snapCamera } from './view.js';
import { parsePhotoMode, applyPhotoMode } from './photomode.js';
import { dist } from './util.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const state = {
  time: 0,
  clock: 120,
  phase: 'play',
  goalTimer: 0,
  goalScorer: null,
  score: { senja: 0, arus: 0 },
  stats: { shots: 0, shotsSenja: 0, passes: 0, passesOk: 0, tackles: 0, saves: 0 },
  players: [],
  ball: createBall(),
  active: null,
  restart: null,
  charging: false,
  charge: 0,
  winner: null,
  toast: { text: '', t: 0 },
  crowdJump: 0,
  confetti: [],
  crowd: initCrowd(20261207),
  reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  photo: null,
  input: null,
  sfx: createSfx(),
  announce(text) { if (statusEl) statusEl.textContent = text; },
};

state.input = createInput(canvas);
state.players = createPlayers('senja');
resetMatch(state, 'senja');

const photo = parsePhotoMode();
if (photo) applyPhotoMode(state, photo);

// ?clock=N: automated-test hook, starts the match clock at N seconds.
const clockParam = new URLSearchParams(window.location.search).get('clock');
if (clockParam && !photo) {
  const n = parseInt(clockParam, 10);
  if (Number.isFinite(n) && n > 0 && n <= 120) state.clock = n;
}

window.addEventListener('keydown', () => state.sfx.unlock(), { once: true });
window.addEventListener('pointerdown', () => state.sfx.unlock(), { once: true });

// A free ball is trapped by the nearest player inside 17 px, once the
// short grace after a pass, shot or tackle has expired.
function resolvePickup(state, dt) {
  const b = state.ball;
  if (b.owner) return;
  if (b.grace > 0) { b.grace -= dt; return; }
  if (b.z > 30) return;
  let best = null, bd = 17;
  for (const p of state.players) {
    const d = dist(p.x, p.y, b.x, b.y);
    if (d < bd) { bd = d; best = p; }
  }
  if (!best) return;
  b.owner = best;
  b.vx = 0; b.vy = 0; b.vz = 0; b.z = 0;
  b.curveX = 0; b.curveY = 0;
  if (b.pass) {
    if (best.team === b.pass.team) state.stats.passesOk++;
    b.pass = null;
  }
  b.lastTouch = best.team;
}

function handleEdges() {
  // Discrete actions come from the key queues, so a tap shorter than one
  // frame (e.g. a scripted R press) is never lost between frames.
  const pressed = state.input.pressed.splice(0);
  const released = state.input.released.splice(0);
  for (const k of pressed) {
    if (k === 'x') {
      if (state.ball.owner && state.ball.owner.team === 'senja') tryPass(state);
      else tryTackle(state);
    }
    if (k === ' ') startCharge(state);
    if (k === 'r' && state.phase === 'end') {
      resetMatch(state, 'senja');
      state.sfx.click();
    }
  }
  for (const k of released) {
    if (k === ' ') releaseShot(state);
  }
  // Mouse click: pass toward the click, or "Main lagi" on the end screen.
  const click = state.input.clicked;
  if (click) {
    state.input.clicked = null;
    if (state.phase === 'end') {
      if (click.x >= 520 && click.x <= 760 && click.y >= 478 && click.y <= 530) {
        resetMatch(state, 'senja');
        state.sfx.click();
      }
    } else if (state.ball.owner && state.ball.owner.team === 'senja') {
      tryPass(state);
    }
  }
}

function update(dt) {
  state.time += dt;
  if (state.kickoffGrace > 0) state.kickoffGrace -= dt;
  handleEdges();
  state.active = pickActive(state);
  updateControlled(state, dt);
  updateAI(state, dt);
  updateCharge(state, dt);
  updateKeeperSave(state, dt);
  updateBall(state, dt);
  checkKeeperSave(state);
  resolvePickup(state, dt);
  checkGoal(state);
  resolveOutOfBounds(state);
  updateRestart(state, dt);
  updateMatch(state, dt);
  updateConfetti(state, dt);
  separatePlayers(state);
  updateCamera(state, dt);
  if (state.toast && state.toast.t > 0) state.toast.t -= dt;
}

function render() {
  const t = state.photo ? state.photo.t : state.time;
  if (state.photo) snapCamera(state);
  // World pass, through the broadcast camera.
  ctx.save();
  applyCamera(ctx);
  drawStands(ctx);
  drawPitch(ctx);
  drawGoals(ctx);
  drawCrowd(ctx, state, t);
  drawPlayers(ctx, state);
  drawBall(ctx, state.ball);
  drawConfetti(ctx, state);
  ctx.restore();
  // Screen pass: foreground silhouettes, radar and the HUD stay pinned.
  drawForeground(ctx, state, t);
  drawRadar(ctx, state);
  drawScoreboard(ctx, state);
  drawStamina(ctx, state);
  drawHints(ctx);
  drawGoalBanner(ctx, state, t);
  drawToast(ctx, state);
  drawEndScreen(ctx, state);
}

function snapshot() {
  const b = state.ball;
  const a = state.active;
  return {
    phase: state.phase,
    score: { senja: state.score.senja, arus: state.score.arus },
    clock: Math.ceil(state.clock),
    ball: { x: Math.round(b.x), y: Math.round(b.y), z: Math.round(b.z) },
    carrier: b.owner ? b.owner.team : null,
    active: a ? { team: a.team, role: a.role, x: Math.round(a.x), y: Math.round(a.y), stamina: Math.round(a.stamina) } : null,
    stats: { ...state.stats },
    winner: state.winner,
    squad: {
      total: state.players.length,
      senja: state.players.filter((p) => p.team === 'senja').length,
      arus: state.players.filter((p) => p.team === 'arus').length,
      keepers: state.players.filter((p) => p.role === 'GK').length,
    },
  };
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  if (!state.photo) update(dt);
  render();
  window.__senja = snapshot();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
