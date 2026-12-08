// ball.js — ball physics: friction, wall bounces, rising shots (height z),
// motion trail, and the painted match ball: a shaded sphere with a true
// pentagon pattern that rolls as it travels, plus a specular highlight.
// Drawing goes through the broadcast projection (view.js): the ball
// sits on its projected ground point, lifts by its height z and shrinks
// with depth like everything else on the pitch.

import { PITCH } from './teams.js';
import { clamp } from './util.js';
import { proj, scaleAt, liftAt } from './view.js';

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

function pentagon(ctx, x, y, r, rot) {
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = rot + (i / 5) * Math.PI * 2 - Math.PI / 2;
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

export function drawBall(ctx, ball) {
  const [bx, gy] = proj(ball.x, ball.y);
  const s = scaleAt(ball.y);
  // Motion trail: warm fading ghosts behind a fast ball, each ghost on
  // its own projected ground point with its own recorded height.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 240 && ball.trail.length > 2) {
    for (let i = 0; i < ball.trail.length; i++) {
      const t = ball.trail[i];
      const f = i / ball.trail.length;
      const [tx, tgy] = proj(t.x, t.y);
      const ty = tgy - (t.z || 0) * liftAt(t.y);
      ctx.fillStyle = `rgba(255, 250, 235, ${(f * 0.30).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(tx, ty, (3 + f * 5) * scaleAt(t.y), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Shadow on the grass, shrinking and fading as the ball rises.
  const zc = clamp(ball.z, 0, 90);
  ctx.fillStyle = `rgba(8, 22, 6, ${(0.34 - zc * 0.0022).toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(bx + 2 * s, gy + 3.5 * s, (11 - zc * 0.05) * s, (4.6 - zc * 0.02) * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // The sphere: light falls from the upper left, the rim falls to grey.
  const by = gy - ball.z * liftAt(ball.y);
  const r = (9 + zc * 0.07) * s;
  const g = ctx.createRadialGradient(
    bx - r * 0.38, by - r * 0.42, r * 0.15,
    bx, by, r * 1.22,
  );
  g.addColorStop(0, '#FFFFFF');
  g.addColorStop(0.55, '#EFF2F4');
  g.addColorStop(0.85, '#C9D1D8');
  g.addColorStop(1, '#9AA6B1');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(bx, by, r, 0, Math.PI * 2);
  ctx.fill();

  // Pentagon pattern, clipped to the sphere. The pattern rolls with
  // travel: its rotation is a pure function of position, so photo-mode
  // frames render identically every time.
  const spin = (ball.x * 0.9 + ball.y * 0.55) / Math.max(6, r);
  ctx.save();
  ctx.beginPath();
  ctx.arc(bx, by, r - 0.6, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#22262D';
  pentagon(ctx, bx, by, r * 0.40, spin);
  for (let i = 0; i < 5; i++) {
    const a = spin + (i / 5) * Math.PI * 2 - Math.PI / 2;
    pentagon(ctx, bx + Math.cos(a) * r * 0.86, by + Math.sin(a) * r * 0.86, r * 0.30, spin + i * 0.63);
  }
  // Seams running from the centre pentagon out to its neighbours.
  ctx.strokeStyle = 'rgba(40, 46, 54, 0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = spin + (i / 5) * Math.PI * 2 - Math.PI / 2;
    ctx.moveTo(bx + Math.cos(a) * r * 0.40, by + Math.sin(a) * r * 0.40);
    ctx.lineTo(bx + Math.cos(a) * r * 0.60, by + Math.sin(a) * r * 0.60);
  }
  ctx.stroke();
  ctx.restore();

  // Rim light + outline + specular kiss on the upper left.
  ctx.strokeStyle = 'rgba(24, 28, 34, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(bx, by, r - 0.4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.beginPath();
  ctx.ellipse(bx - r * 0.36, by - r * 0.44, r * 0.30, r * 0.17, -0.6, 0, Math.PI * 2);
  ctx.fill();
}
