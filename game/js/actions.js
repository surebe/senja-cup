// actions.js — what the ball does when someone acts: pass, charged shot,
// tackle, the goalkeeper's dive, and restarts (throw-in / goal kick).
// A pass flies to the teammate best aligned with the aim; a shot rises
// with the charge and bends toward the far post.

import { PITCH, TEAMS, opponents } from './teams.js';
import { clamp, dist } from './util.js';
import { shootBall } from './ball.js';
import { screenToLogical } from './view.js';

// Aim direction: the movement keys if held, else the mouse if it moved
// in the last 2 seconds, else straight at the opponent goal.
export function aimDirection(state, from) {
  const input = state.input;
  let mx = 0, my = 0;
  if (input.keys.has('arrowup') || input.keys.has('w')) my -= 1;
  if (input.keys.has('arrowdown') || input.keys.has('s')) my += 1;
  if (input.keys.has('arrowleft') || input.keys.has('a')) mx -= 1;
  if (input.keys.has('arrowright') || input.keys.has('d')) mx += 1;
  if (mx !== 0 || my !== 0) {
    const l = Math.hypot(mx, my);
    return { x: mx / l, y: my / l };
  }
  const now = state.time;
  if (now - input.mouseMovedAt < 2) {
    const [mx2, my2] = screenToLogical(input.mouseX, input.mouseY);
    const dx = mx2 - from.x, dy = my2 - from.y;
    const l = Math.hypot(dx, dy);
    if (l > 30) return { x: dx / l, y: dy / l };
  }
  const goalX = TEAMS[from.team].attacks > 0 ? PITCH.x1 : PITCH.x0;
  const dx = goalX - from.x, dy = PITCH.cy - from.y;
  const l = Math.hypot(dx, dy) || 1;
  return { x: dx / l, y: dy / l };
}

// Pass from `from` toward the aim: pick the teammate whose direction from
// the passer best matches it, lead the ball a little ahead of his run.
export function passTo(state, from, forcedTarget) {
  const b = state.ball;
  if (b.owner !== from) return false;
  const aim = aimDirection(state, from);
  let target = forcedTarget;
  if (!target) {
    let bestScore = -Infinity;
    for (const mate of state.players) {
      if (mate.team !== from.team || mate === from) continue;
      const dx = mate.x - from.x, dy = mate.y - from.y;
      const d = Math.hypot(dx, dy);
      if (d < 30) continue;
      const align = (dx * aim.x + dy * aim.y) / d;
      const score = align * 2 - d / 900;
      if (score > bestScore) { bestScore = score; target = mate; }
    }
  }
  if (!target) return false;
  const lead = 0.22;
  const tx = target.x + target.vx * lead;
  const ty = target.y + target.vy * lead;
  const dx = tx - b.x, dy = ty - b.y;
  const d = Math.hypot(dx, dy) || 1;
  b.owner = null;
  b.vx = (dx / d) * 540;
  b.vy = (dy / d) * 540;
  b.vz = 0; b.z = 0;
  b.curveX = 0; b.curveY = 0;
  b.grace = 0.2;
  b.pass = { target, team: from.team, t: 0 };
  state.stats.passes++;
  state.sfx.pass();
  return true;
}

// The human's pass: X, or a mouse click toward a point on the pitch.
export function tryPass(state) {
  const carrier = state.ball.owner;
  if (!carrier || carrier.team !== 'senja' || state.phase !== 'play' || state.restart) return;
  passTo(state, carrier, null);
}

// A shot from `from` at `power` 0..1: toward the opponent goal, bent to
// the far post, rising with the charge. Stamina below 25 weakens it.
export function shootFor(state, from, power) {
  const b = state.ball;
  if (b.owner !== from) return false;
  const team = TEAMS[from.team];
  const goalX = team.attacks > 0 ? PITCH.x1 : PITCH.x0;
  const tired = from.stamina < 25 ? 0.75 : 1;
  const p = clamp(power, 0.15, 1) * tired;
  // Aim at the far post from the shooter's angle, with a little spread.
  const farY = from.y < PITCH.cy ? PITCH.goalBottom - 14 : PITCH.goalTop + 14;
  const aimY = farY + (Math.random() - 0.5) * 20;
  const speed = 600 + 430 * p;
  const height = 50 + 240 * p;
  const bend = (from.y < PITCH.cy ? -1 : 1) * 90 * p;
  shootBall(b, goalX - from.x, aimY - from.y, speed, height, bend);
  b.lastTouch = from.team;
  state.stats.shots++;
  if (from.team === 'senja') state.stats.shotsSenja++;
  state.sfx.shoot();
  return true;
}

// Human shot: Space held charges, released fires. Charge lives on state.
export function startCharge(state) {
  if (state.ball.owner && state.ball.owner.team === 'senja' && state.phase === 'play' && !state.restart) {
    state.charging = true;
    state.charge = 0;
  }
}

export function updateCharge(state, dt) {
  if (state.charging) state.charge = Math.min(1, state.charge + dt / 0.9);
}

export function releaseShot(state) {
  if (!state.charging) return;
  state.charging = false;
  const carrier = state.ball.owner;
  if (!carrier || carrier.team !== 'senja') return;
  // A mouse moved in the last 2 seconds steers the shot at the cursor.
  const input = state.input;
  if (state.time - input.mouseMovedAt < 2) {
    const [mx2, my2] = screenToLogical(input.mouseX, input.mouseY);
    const dx = mx2 - carrier.x, dy = my2 - carrier.y;
    if (Math.hypot(dx, dy) > 40) {
      const team = TEAMS.senja;
      const goalX = PITCH.x1;
      const p = clamp(state.charge, 0.15, 1) * (carrier.stamina < 25 ? 0.75 : 1);
      shootBall(state.ball, dx, dy, 600 + 430 * p, 50 + 240 * p, 60 * p);
      state.ball.lastTouch = 'senja';
      state.stats.shots++;
      state.stats.shotsSenja++;
      state.sfx.shoot();
      return;
    }
  }
  shootFor(state, carrier, Math.max(0.25, state.charge));
}

// Tackle: X while defending, lunging at the carrier. Close enough and the
// ball comes loose; a cooldown stops spamming.
export function tryTackle(state) {
  const p = state.active;
  if (!p || state.phase !== 'play' || state.restart) return;
  if (state.ball.owner && state.ball.owner.team === 'senja') return;
  if (p.tackleCd > 0) return;
  p.tackleCd = 0.9;
  const b = state.ball;
  const d = dist(p.x, p.y, b.x, b.y);
  if (d < 46) {
    p.x += (b.x - p.x) * 0.35;
    p.y += (b.y - p.y) * 0.35;
  }
  if (b.owner && dist(p.x, p.y, b.owner.x, b.owner.y) < 30 && Math.random() < 0.7) {
    b.owner = null;
    b.vx = (Math.random() - 0.5) * 320;
    b.vy = (Math.random() - 0.5) * 320;
    b.vz = 90;
    b.grace = 0.25;
    state.stats.tackles++;
    state.sfx.tackle();
  }
}

// The goalkeeper's dive: when a fast ball heads for his goal and he is
// close, he commits to an intercept point. A save deflects the ball.
export function updateKeeperSave(state, dt) {
  const b = state.ball;
  if (b.owner || b.pass || state.phase !== 'play') return;
  const speed = Math.hypot(b.vx, b.vy);
  if (speed < 420) return;
  const headingRight = b.vx > 0;
  const gk = state.players.find((p) => p.role === 'GK' && ((headingRight && p.team === 'arus') || (!headingRight && p.team === 'senja')));
  if (!gk || gk.diveT > 0) return;
  const goalX = headingRight ? PITCH.x1 : PITCH.x0;
  if (Math.abs(b.x - goalX) > 320) return;
  if (dist(gk.x, gk.y, b.x, b.y) > 130) return;
  if (Math.random() > dt * 6) return;
  gk.diveT = 0.5;
  const t = clamp(Math.abs(goalX - b.x) / Math.max(1, Math.abs(b.vx)), 0, 0.4);
  gk.diveX = clamp(b.x + b.vx * t, PITCH.x0, PITCH.x1);
  // A dive is a guess: the keeper misjudges the height by up to 20 px,
  // so well-placed shots beat him.
  gk.diveY = clamp(b.y + b.vy * t + (Math.random() - 0.5) * 40, PITCH.goalTop - 10, PITCH.goalBottom + 10);
  state.sfx.dive();
}

export function checkKeeperSave(state) {
  const b = state.ball;
  if (b.owner) return;
  for (const gk of state.players.filter((p) => p.role === 'GK' && p.diveT > 0)) {
    if (dist(gk.x, gk.y, b.x, b.y) < 26 && b.z < 48) {
      b.vx = -b.vx * 0.25 + (Math.random() - 0.5) * 260;
      b.vy = (Math.random() < 0.5 ? -1 : 1) * (180 + Math.random() * 160);
      b.vz = 150;
      b.curveX = 0; b.curveY = 0;
      b.grace = 0.15;
      gk.diveT = 0; // one dive, one save: the dive is spent
      state.stats.saves++;
      state.sfx.save();
      return;
    }
  }
}

// Ball out of play: side touchline = throw-in to the team that did NOT
// touch it last; behind the goal (outside the mouth) = goal kick.
export function resolveOutOfBounds(state) {
  const b = state.ball;
  if (b.owner || state.restart || state.phase !== 'play') return;
  const p = PITCH;
  const inMouth = b.y > p.goalTop && b.y < p.goalBottom;
  if (b.y <= p.y0 + 2 || b.y >= p.y1 - 2) {
    const team = opponents(b.lastTouch);
    const x = clamp(b.x, p.x0 + 40, p.x1 - 40);
    const y = b.y <= p.y0 + 2 ? p.y0 + 14 : p.y1 - 14;
    startRestart(state, 'throw', team, x, y);
  } else if ((b.x <= p.x0 + 2 || b.x >= p.x1 - 2) && !inMouth) {
    const team = b.x <= p.x0 + 2 ? 'arus' : 'senja';
    const gk = state.players.find((q) => q.team === team && q.role === 'GK');
    startRestart(state, 'goalkick', team, gk.x, gk.y);
  }
}

function startRestart(state, type, team, x, y) {
  const b = state.ball;
  b.vx = 0; b.vy = 0; b.vz = 0; b.z = 0; b.pass = null;
  const taker = state.players
    .filter((q) => q.team === team && (type === 'goalkick' ? q.role === 'GK' : q.role !== 'GK'))
    .reduce((best, q) => (dist(q.x, q.y, x, y) < dist(best.x, best.y, x, y) ? q : best));
  if (type === 'throw') {
    taker.x = clamp(x, PITCH.x0 + 20, PITCH.x1 - 20);
    taker.y = y;
    b.x = taker.x; b.y = taker.y;
  } else {
    b.x = taker.x + (team === 'senja' ? 34 : -34);
    b.y = taker.y;
  }
  state.restart = { type, team, taker, timer: 0.7 };
}

export function updateRestart(state, dt) {
  if (!state.restart) return;
  state.restart.timer -= dt;
  if (state.restart.timer <= 0) {
    const { taker } = state.restart;
    state.ball.owner = taker;
    state.ball.lastTouch = taker.team;
    state.restart = null;
  }
}
