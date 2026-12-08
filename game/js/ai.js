// ai.js — the other twenty-one players in an 11v11: teammates holding a
// 4-4-2 shape that breathes with the ball, opponents pressing the
// carrier, and goalkeepers tracking the ball. Every off-ball player is
// anchored to his formation slot; the anchor shifts modestly with the
// ball and with possession (defenders drop toward their own goal when
// defending, forwards stay high), so the pitch reads like football
// instead of a swarm chasing the ball. SENJA's AI teammates never chase
// loose balls or press — the human does that through the auto-switched
// active player (players.js pickActive). Nothing here reads the human's
// input.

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

// Per-role shape behaviour: how far the anchor follows the ball sideways
// (shift), how much of the ball's vertical pull it takes (yFac), and how
// far the whole line steps up with possession (push, in the team's
// attacking direction) or drops without it (drop, toward its own goal).
const ROLE_SHAPE = {
  DF: { atkShift: 0.20, defShift: 0.16, yFac: 0.55, push: 18, drop: 34 },
  MF: { atkShift: 0.30, defShift: 0.20, yFac: 0.60, push: 30, drop: 12 },
  FW: { atkShift: 0.36, defShift: 0.10, yFac: 0.50, push: 44, drop: -6 },
};

// Where a player stands when he has no specific job: his formation home
// pulled toward the ball, stepped up or dropped with possession.
function anchor(state, p) {
  const b = state.ball;
  const rs = ROLE_SHAPE[p.role] || ROLE_SHAPE.MF;
  const teamHas = b.owner && b.owner.team === p.team;
  const shift = teamHas ? rs.atkShift : rs.defShift;
  const dir = TEAMS[p.team].attacks;
  const step = teamHas ? rs.push : -rs.drop;
  const ax = clamp(p.homeX + (b.x - PITCH.cx) * shift + step * dir, PITCH.x0 + 30, PITCH.x1 - 30);
  const ay = clamp(p.homeY + (b.y - PITCH.cy) * shift * rs.yFac, PITCH.y0 + 30, PITCH.y1 - 30);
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
  // ARUS pressing order against a SENJA carrier, nearest first.
  let pressers = null;
  if (b.owner && b.owner.team === 'senja' && state.kickoffGrace <= 0) {
    pressers = state.players
      .filter((q) => q.team === 'arus' && q.role !== 'GK')
      .sort((a, c) => dist(a.x, a.y, b.x, b.y) - dist(c.x, c.y, b.x, b.y));
  }
  // The ARUS man who goes for a loose ball.
  let arusChaser = null;
  if (!b.owner && !b.pass) {
    const mine = state.players.filter((q) => q.team === 'arus' && q.role !== 'GK');
    arusChaser = mine.reduce((best, q) => (dist(q.x, q.y, b.x, b.y) < dist(best.x, best.y, b.x, b.y) ? q : best), mine[0]);
  }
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
    // Loose ball: ARUS sends its nearest man; SENJA's nearest man is the
    // human's active player, so SENJA's AI holds shape instead of
    // doubling up on the ball.
    if (!b.owner && !b.pass) {
      if (p === arusChaser) { moveToward(state, p, b.x, b.y, 1.0, dt); continue; }
    }
    // Opponents press the carrier — the nearest ARUS man only, stopping
    // 30 px short so he jostles instead of shoving him across the pitch,
    // and never in the first moments after a kick-off (the human gets a
    // beat to play). The second-nearest covers the lane to his goal.
    if (pressers) {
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
        moveToward(state, p, b.x + (gx - b.x) * 0.35, b.y + (PITCH.cy - b.y) * 0.35, 0.9, dt);
        continue;
      }
    }
    // A SENJA forward whose partner carries the ball makes a run beyond
    // him toward the ARUS goal instead of standing on his home spot.
    if (b.owner && b.owner.team === 'senja' && p.team === 'senja' && p.role === 'FW') {
      const gx = PITCH.x1;
      moveToward(state, p, Math.min(gx - 130, b.owner.x + 150), clamp(b.owner.y + (p.homeY - PITCH.cy) * 0.8, PITCH.y0 + 40, PITCH.y1 - 40), 0.95, dt);
      continue;
    }
    // Everyone else: hold the shifted shape, never bunching on the ball.
    // A man caught far from his slot (after a chase or a restart) runs
    // back at full pace instead of jogging.
    const a = anchor(state, p);
    const da = dist(p.x, p.y, a.x, a.y);
    moveToward(state, p, a.x, a.y, da > 240 ? 1.0 : 0.8, dt);
  }
}
