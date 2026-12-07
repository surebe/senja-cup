// ball.js — ball physics: friction, wall bounces, rising shots (height z),
// motion trail, and the flat white ball with black pentagons.

import { PITCH } from './teams.js';
import { clamp } from './util.js';

export function createBall() {
  return {
    x: PITCH.cx, y: PITCH.cy,
    vx: 0, vy: 0,
    z: 0, vz: 0,          // height above the grass, for rising shots
    curveX: 0, curveY: 0, // sideways bend that decays after a shot
    owner: null,          // player object dribbling the ball, or null
    trail: [],            // recent {x, y, z} for the motion trail
    lastTouch: 'senja',
    pass: null,           // {target, team, t} while a pass is in flight
    grace: 0,             // seconds during which nobody may trap the ball
  };
}

const GRAVITY = 900; // px/s^2 pulling the ball back to the grass

export function updateBall(state, dt) {
  const b = state.ball;
  const p = PITCH;
  if (b.owner) {
    // Dribbling: the ball rides just ahead of its carrier.
    const o = b.owner;
    b.x = o.x + o.fx * 17;
    b.y = o.y + o.fy * 17;
    b.z = Math.max(0, b.z - 260 * dt);
    b.vx = o.vx; b.vy = o.vy;
    b.trail.push({ x: b.x, y: b.y, z: b.z });
  } else {
    // Free ball: friction on the grass, gravity in the air, bend decaying.
    const drag = Math.exp(-(b.z > 1 ? 0.25 : 1.35) * dt);
    b.vx = b.vx * drag + b.curveX * dt;
    b.vy = b.vy * drag + b.curveY * dt;
    b.curveX *= Math.exp(-2.2 * dt);
    b.curveY *= Math.exp(-2.2 * dt);
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.z > 0 || b.vz > 0) {
      b.vz -= GRAVITY * dt;
      b.z += b.vz * dt;
      if (b.z <= 0) { b.z = 0; b.vz = 0; }
    }
    b.trail.push({ x: b.x, y: b.y, z: b.z });
    containBall(b);
  }
  if (b.trail.length > 14) b.trail.splice(0, b.trail.length - 14);
}

// No walls: a ball that leaves the pitch is resolved by match restarts
// (throw-in / goal kick) in the same frame. This only stops a runaway
// ball far outside the stands.
function containBall(b) {
  if (b.x < 50) { b.x = 50; b.vx = Math.abs(b.vx) * 0.3; }
  if (b.x > 1230) { b.x = 1230; b.vx = -Math.abs(b.vx) * 0.3; }
  if (b.y < 70) { b.y = 70; b.vy = Math.abs(b.vy) * 0.3; }
  if (b.y > 650) { b.y = 650; b.vy = -Math.abs(b.vy) * 0.3; }
}

// A shot: speed along (dx, dy), height from the charge, a little bend
// toward the far post. Called by actions.js.
export function shootBall(ball, dx, dy, power, height, bend) {
  const len = Math.hypot(dx, dy) || 1;
  ball.owner = null;
  ball.pass = null;
  ball.vx = (dx / len) * power;
  ball.vy = (dy / len) * power;
  ball.vz = height;
  const px = -dy / len, py = dx / len;
  ball.curveX = px * bend;
  ball.curveY = py * bend;
  ball.grace = 0.2;
  ball.trail.length = 0;
}

export function drawBall(ctx, ball) {
  // Motion trail: fading white ghosts behind a fast ball.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 240 && ball.trail.length > 2) {
    for (let i = 0; i < ball.trail.length; i++) {
      const t = ball.trail[i];
      const f = i / ball.trail.length;
      ctx.fillStyle = `rgba(255, 255, 255, ${(f * 0.35).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y - (t.z || 0), 3 + f * 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Shadow on the grass, shrinking and fading as the ball rises.
  const lift = clamp(ball.z, 0, 90);
  ctx.fillStyle = `rgba(0, 0, 0, ${(0.32 - lift * 0.0022).toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 4, 11 - lift * 0.05, 5 - lift * 0.02, 0, 0, Math.PI * 2);
  ctx.fill();
  // The ball itself: white with black pentagon dots, bigger when high.
  const by = ball.y - ball.z;
  const r = 9 + lift * 0.09;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(ball.x, by, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1A1A1A';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#1A1A1A';
  ctx.beginPath();
  ctx.arc(ball.x, by, r * 0.28, 0, Math.PI * 2);
  ctx.fill();
  const pr = r * 0.62;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * pr, by + Math.sin(a) * pr, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }
}
