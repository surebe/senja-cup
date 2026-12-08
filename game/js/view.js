// view.js — the Winning Eleven broadcast projection. Logical pitch
// coordinates (teams.js PITCH space, 1080x480) are mapped onto the
// 1280x720 canvas the way a TV camera at one long side sees them:
// the far touchline sits high and narrow, the near touchline low and
// wide, vertical distances compress with depth (foreshortening), and
// upright figures shrink as they move away. Every render module draws
// through these functions, so pitch, goals, players and ball all share
// one camera. Pure math, no DOM — deterministic for photo mode.

import { PITCH } from './teams.js';

export const VIEW = {
  cx: 640,          // screen centre x
  farY: 108,        // screen y of the far touchline (logical y0)
  nearY: 648,       // screen y of the near touchline (logical y1)
  farHalf: 470,     // pitch half-width on screen at the far touchline
  nearHalf: 616,    // pitch half-width on screen at the near touchline
};

// Depth response: t^1.22 spends more screen height on the near half,
// like a real broadcast lens looking down the pitch.
function depthT(y) {
  const t = (y - PITCH.y0) / (PITCH.y1 - PITCH.y0);
  return Math.pow(Math.max(0, Math.min(1, t)), 1.22);
}

export function projY(y) {
  return VIEW.farY + (VIEW.nearY - VIEW.farY) * depthT(y);
}

// Horizontal scale (screen px per logical px) at a pitch depth.
export function scaleAt(y) {
  const half = VIEW.farHalf + (VIEW.nearHalf - VIEW.farHalf) * depthT(y);
  return half / ((PITCH.x1 - PITCH.x0) / 2);
}

export function projX(x, y) {
  return VIEW.cx + (x - PITCH.cx) * scaleAt(y);
}

export function proj(x, y) {
  return [projX(x, y), projY(y)];
}

// Local basis at a ground point: how a small logical step in +x and +y
// appears on screen. Local shapes (spots, shadows, the ball) are drawn
// by transforming through this basis, so they foreshorten correctly.
export function basis(x, y) {
  const e = 2;
  const [ox, oy] = proj(x, y);
  const [ax, ay] = proj(x + e, y);
  const [bx, by] = proj(x, y + e);
  return {
    ex: [(ax - ox) / e, (ay - oy) / e],
    ey: [(bx - ox) / e, (by - oy) / e],
  };
}

// Screen length of one logical unit straight up (for ball height z).
export function liftAt(y) {
  return (projY(y) - projY(y - 10)) / 10;
}

// Trace a polygon through projected points.
export function poly(ctx, pts) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => {
    const [sx, sy] = proj(x, y);
    if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
  });
  ctx.closePath();
}

// A ground ellipse (centre + logical radii) drawn through the basis:
// used for penalty spots, shadows and wear marks.
export function groundEllipse(ctx, x, y, rx, ry) {
  const b = basis(x, y);
  const [cx, cy] = proj(x, y);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.transform(b.ex[0], b.ex[1], b.ey[0], b.ey[1], 0, 0);
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Broadcast camera. The base projection above renders the whole       */
/* stadium into a 1280x720 "broadcast frame"; a real TV camera never   */
/* shows all of it at once. The camera is a window into that frame:    */
/* zoom 1.9 (about 60% of the pitch length visible), centred on CAM    */
/* (base-frame px), panning smoothly after the ball with a small       */
/* lookahead, clamped so the window never leaves the frame. main.js    */
/* applies it as a canvas transform around the world draws; the HUD    */
/* is drawn outside it and stays pinned to the screen. Figures grow    */
/* with the zoom: a near-side player is 50 * 1.14 * 1.9 = 108 px tall  */
/* on screen, a far-side one 50 * 0.87 * 1.9 = 83 px.                  */
/* ------------------------------------------------------------------ */

export const CAM = { zoom: 1.9, bx: 640, by: 360 };
const HALF_W = 640 / CAM.zoom;
const HALF_H = 360 / CAM.zoom;

function clampCam() {
  CAM.bx = Math.max(HALF_W, Math.min(1280 - HALF_W, CAM.bx));
  CAM.by = Math.max(HALF_H, Math.min(720 - HALF_H, CAM.by));
}

// Live follow: ease toward the ball's projected point plus a clamped
// lookahead along its velocity, so play is framed before it arrives.
export function updateCamera(state, dt) {
  const b = state.ball;
  const [tx, ty] = proj(b.x, b.y);
  const [lx, ly] = proj(b.x + b.vx * 0.35, b.y + b.vy * 0.35);
  const dx = Math.max(-90, Math.min(90, lx - tx));
  const dy = Math.max(-50, Math.min(50, ly - ty));
  const k = 1 - Math.exp(-3.5 * dt);
  CAM.bx += (tx + dx - CAM.bx) * k;
  CAM.by += (ty + dy - CAM.by) * k;
  clampCam();
}

// Photo mode: park the camera exactly on the ball, no easing, no
// lookahead — the same scene frames identically on every render.
export function snapCamera(state) {
  const [bx, by] = proj(state.ball.x, state.ball.y);
  CAM.bx = bx;
  CAM.by = by;
  clampCam();
}

export function applyCamera(ctx) {
  ctx.translate(640, 360);
  ctx.scale(CAM.zoom, CAM.zoom);
  ctx.translate(-CAM.bx, -CAM.by);
}

// Inverse projection (base-frame px -> logical pitch coords). projY is
// monotonic in y, so a binary search inverts it; x then divides out the
// depth scale. Outside the pitch the result clamps to the touchlines.
export function unproj(sx, sy) {
  let lo = PITCH.y0, hi = PITCH.y1;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (projY(mid) < sy) lo = mid; else hi = mid;
  }
  const y = (lo + hi) / 2;
  const x = PITCH.cx + (sx - VIEW.cx) / scaleAt(y);
  return [x, y];
}

// A screen point (mouse) -> logical pitch coords, through the camera.
export function screenToLogical(sx, sy) {
  return unproj((sx - 640) / CAM.zoom + CAM.bx, (sy - 360) / CAM.zoom + CAM.by);
}

// The camera window as a quad in logical coords (for the radar): the
// four window corners unprojected and clamped onto the pitch.
export function cameraQuad() {
  const pts = [
    [CAM.bx - HALF_W, CAM.by - HALF_H],
    [CAM.bx + HALF_W, CAM.by - HALF_H],
    [CAM.bx + HALF_W, CAM.by + HALF_H],
    [CAM.bx - HALF_W, CAM.by + HALF_H],
  ];
  return pts.map(([sx, sy]) => {
    const [x, y] = unproj(sx, sy);
    return [
      Math.max(PITCH.x0, Math.min(PITCH.x1, x)),
      Math.max(PITCH.y0, Math.min(PITCH.y1, y)),
    ];
  });
}

// Sample a logical-space arc/circle into a screen path (centre circle,
// penalty arcs, corner quadrants).
export function projArc(ctx, cx, cy, r, a0, a1, steps = 40) {
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const a = a0 + (a1 - a0) * (i / steps);
    const [sx, sy] = proj(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
  }
}
