// ai.js — the other nine players: teammates holding shape, opponents
// pressing the carrier, and goalkeepers tracking the ball.
// SENJA's AI teammates shift up when we attack; ARUS presses, covers and
// shoots when it gets close. Nothing here reads the human's input.

import { PITCH, TEAMS, opponents } from './teams.js';
import { clamp, dist } from './util.js';
import { passTo, shootFor } from './actions.js';

function moveToward(state, p, tx, ty, mul, dt, minDist) {
  const d = dist(p.x, p.y, tx, ty);
  if (d < (minDist || 4)) { p.vx = 0; p.vy = 0; return; }
  const sp = p.speed * mul;
  p.vx = ((tx - p.x) / d) * sp;
  p.vy = ((ty - p.y) / d) * sp;
  p.fx = (tx - p.x) / d;
  p.fy = (ty - p.y) / d;
  p.x = clamp(p.x + p.vx * dt, PITCH.x0 + 8, PITCH.x1 - 8);
  p.y = clamp(p.y + p.vy * dt, PITCH.y0 + 8, PITCH.y1 - 8);
  p.stamina = Math.min(100, p.stamina + 10 * dt);
}

// Where a player stands when the team does not have the ball: home anchor
// pulled toward the ball, so the shape breathes with play.
function anchor(state, p) {
  const b = state.ball;
  const teamHas = b.owner && b.owner.team === p.team;
  const shift = teamHas ? 0.30 : 0.16;
  const ax = clamp(p.homeX + (b.x - PITCH.cx) * shift, PITCH.x0 + 30, PITCH.x1 - 30);
  const ay = clamp(p.homeY + (b.y - PITCH.cy) * shift * 0.6, PITCH.y0 + 30, PITCH.y1 - 30);
  return { x: ax, y: ay };
}

function updateKeeper(state, p, dt) {
  const b = state.ball;
  if (p.diveT > 0) {
    p.diveT -= dt;
    moveToward(state, p, p.diveX, p.diveY, 3.1, dt);
    return;
  }
  const gx = p.team === 'senja' ? PITCH.x0 + 30 : PITCH.x1 - 30;
  const gy = clamp(PITCH.cy + (b.y - PITCH.cy) * 0.30, PITCH.goalTop + 12, PITCH.goalBottom - 12);
  moveToward(state, p, gx, gy, 0.85, dt);
}

function updateArusCarrier(state, p, dt) {
  // Dribble at the SENJA goal, shoot when close, pass when pressed.
  const goalX = PITCH.x0, goalY = PITCH.cy;
  const dGoal = dist(p.x, p.y, goalX, goalY);
  const nearestSenja = state.players
    .filter((q) => q.team === 'senja')
    .reduce((best, q) => {
      const d = dist(q.x, q.y, p.x, p.y);
      return d < best.d ? { q, d } : best;
    }, { q: null, d: Infinity });
  if (dGoal < 230 && state.ball.owner === p && state.arusShotCd <= 0) {
    shootFor(state, p, 0.45 + Math.random() * 0.2);
    state.arusShotCd = 3.5;
    return;
  }
  if (nearestSenja.d < 46 && Math.random() < dt * 1.6 && state.ball.owner === p) {
    passTo(state, p, null);
    return;
  }
  // Steer around the nearest defender instead of running straight into him.
  let tx = goalX + 40, ty = goalY;
  if (nearestSenja.q && nearestSenja.d < 70) {
    const side = p.y < nearestSenja.q.y ? -1 : 1;
    ty = clamp(p.y + side * 90, PITCH.y0 + 30, PITCH.y1 - 30);
  }
  moveToward(state, p, tx, ty, 0.92, dt);
}

export function updateAI(state, dt) {
  if (state.phase !== 'play' || state.restart) return;
  if (state.arusShotCd > 0) state.arusShotCd -= dt;
  const b = state.ball;
  for (const p of state.players) {
    if (p === state.active) continue;
    if (p.role === 'GK') { updateKeeper(state, p, dt); continue; }
    // The pass receiver runs to meet the ball.
    if (b.pass && b.pass.target === p) {
      moveToward(state, p, b.x, b.y, 1.05, dt);
      continue;
    }
    // ARUS with the ball: its carrier shapes the attack.
    if (b.owner === p && p.team === 'arus') { updateArusCarrier(state, p, dt); continue; }
    // Loose ball: the nearest man of each team chases it.
    if (!b.owner && !b.pass) {
      const mine = state.players.filter((q) => q.team === p.team && q.role !== 'GK');
      const nearest = mine.reduce((best, q) => (dist(q.x, q.y, b.x, b.y) < dist(best.x, best.y, b.x, b.y) ? q : best), mine[0]);
      if (nearest === p) { moveToward(state, p, b.x, b.y, 1.0, dt); continue; }
    }
    // Opponents press the carrier — but stop 30 px short so they jostle
    // instead of shoving him across the pitch, and never in the first
    // moments after a kick-off (the human gets a beat to play).
    if (b.owner && b.owner.team !== p.team && p.team === 'arus' && state.kickoffGrace <= 0) {
      const pressers = state.players
        .filter((q) => q.team === 'arus' && q.role !== 'GK')
        .sort((a, c) => dist(a.x, a.y, b.x, b.y) - dist(c.x, c.y, b.x, b.y));
      if (pressers[0] === p) {
        moveToward(state, p, b.x + b.vx * 0.12, b.y + b.vy * 0.12, 0.98, dt, 30);
        // A presser tight on the carrier lunges for the ball: a steal
        // knocks it loose and stops the carrier strolling to goal.
        if (b.owner && dist(p.x, p.y, b.owner.x, b.owner.y) < 34 && Math.random() < dt * 1.4) {
          if (Math.random() < 0.55) {
            b.owner = null;
            b.vx = (Math.random() - 0.5) * 300;
            b.vy = (Math.random() - 0.5) * 300;
            b.vz = 90;
            b.grace = 0.25;
            state.stats.tackles++;
            state.sfx.tackle();
          }
        }
        continue;
      }
      if (pressers[1] === p) {
        const gx = PITCH.x1;
        moveToward(state, p, (b.x + gx) / 2, (b.y + PITCH.cy) / 2, 0.9, dt);
        continue;
      }
    }
    // Everyone else: hold the shifted shape, never bunching on the ball.
    const a = anchor(state, p);
    moveToward(state, p, a.x, a.y, 0.8, dt);
  }
}
