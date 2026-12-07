// pitch.js — draws the sunset pitch: mowing stripes, white markings,
// both goals with nets, and the dusk stands that surround the field.
// Everything is flat vector painting on the canvas: no images, no fonts
// loaded from the network.

import { PITCH } from './teams.js';

const GRASS_A = '#4C9A4A';
const GRASS_B = '#438A42';
const LINE = '#F4F8F4';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawStands(ctx) {
  // Dusk sky gradient behind everything, with a warm sunset glow low.
  const sky = ctx.createLinearGradient(0, 0, 0, 720);
  sky.addColorStop(0, '#2A1B3D');
  sky.addColorStop(0.55, '#1D2440');
  sky.addColorStop(1, '#141A2E');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1280, 720);

  const glow = ctx.createRadialGradient(640, 60, 10, 640, 60, 560);
  glow.addColorStop(0, 'rgba(255, 166, 66, 0.20)');
  glow.addColorStop(1, 'rgba(255, 166, 66, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1280, 720);

  // Floodlight masts in the four corners, drawn flat.
  ctx.fillStyle = '#0E1220';
  for (const [x, y] of [[26, 22], [1254, 22], [26, 698], [1254, 698]]) {
    ctx.fillRect(x - 3, y - 14, 6, 28);
    ctx.fillStyle = '#FFE9B0';
    ctx.beginPath();
    ctx.arc(x, y - 18, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0E1220';
  }
}

export function drawPitch(ctx) {
  const p = PITCH;
  // Mowing stripes, vertical bands across the pitch.
  const bands = 10;
  const bw = (p.x1 - p.x0) / bands;
  for (let i = 0; i < bands; i++) {
    ctx.fillStyle = i % 2 === 0 ? GRASS_A : GRASS_B;
    ctx.fillRect(p.x0 + i * bw, p.y0, bw + 1, p.y1 - p.y0);
  }
  // Soft vignette so the centre reads brighter than the edges.
  const vig = ctx.createRadialGradient(p.cx, p.cy, 120, p.cx, p.cy, 620);
  vig.addColorStop(0, 'rgba(255,255,255,0.05)');
  vig.addColorStop(1, 'rgba(0,0,0,0.10)');
  ctx.fillStyle = vig;
  ctx.fillRect(p.x0, p.y0, p.x1 - p.x0, p.y1 - p.y0);

  ctx.strokeStyle = LINE;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';

  // Outer boundary.
  ctx.strokeRect(p.x0, p.y0, p.x1 - p.x0, p.y1 - p.y0);
  // Halfway line + centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(p.cx, p.y0);
  ctx.lineTo(p.cx, p.y1);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(p.cx, p.cy, p.centreR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = LINE;
  ctx.beginPath();
  ctx.arc(p.cx, p.cy, 4, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes, six-yard boxes, arcs and spots, both ends.
  for (const side of [-1, 1]) {
    const gx = side < 0 ? p.x0 : p.x1;
    const dir = -side; // box extends inward
    const bx = side < 0 ? p.x0 : p.x1 - p.boxDepth;
    ctx.strokeRect(bx, p.cy - p.boxHalf, p.boxDepth, p.boxHalf * 2);
    const ax = side < 0 ? p.x0 : p.x1 - p.areaDepth;
    ctx.strokeRect(ax, p.cy - p.areaHalf, p.areaDepth, p.areaHalf * 2);
    // Penalty arc.
    ctx.beginPath();
    const spotX = gx + dir * p.spotDist;
    const a0 = side < 0 ? -Math.PI / 3.2 : Math.PI - Math.PI / 3.2;
    const a1 = side < 0 ? Math.PI / 3.2 : Math.PI + Math.PI / 3.2;
    ctx.arc(spotX, p.cy, 62, a0, a1, side > 0);
    ctx.stroke();
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(spotX, p.cy, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    for (const cy of [p.y0, p.y1]) {
      ctx.beginPath();
      ctx.arc(gx, cy, p.cornerR, side < 0 ? 0 : Math.PI / 2, side < 0 ? Math.PI / 2 : Math.PI);
      ctx.stroke();
    }
  }
}

export function drawGoals(ctx) {
  const p = PITCH;
  for (const side of [-1, 1]) {
    const gx = side < 0 ? p.x0 : p.x1;
    const nx = side < 0 ? gx - p.goalDepth : gx;
    // Net: pale mesh inside the goal frame, drawn behind the posts.
    ctx.fillStyle = 'rgba(244, 248, 244, 0.16)';
    ctx.fillRect(nx, p.goalTop, p.goalDepth, p.goalBottom - p.goalTop);
    ctx.strokeStyle = 'rgba(244, 248, 244, 0.35)';
    ctx.lineWidth = 1;
    for (let y = p.goalTop + 12; y < p.goalBottom; y += 12) {
      ctx.beginPath(); ctx.moveTo(nx, y); ctx.lineTo(nx + p.goalDepth, y); ctx.stroke();
    }
    for (let x = nx + 8; x < nx + p.goalDepth; x += 8) {
      ctx.beginPath(); ctx.moveTo(x, p.goalTop); ctx.lineTo(x, p.goalBottom); ctx.stroke();
    }
    // Posts and crossbar: thick white, with a warm edge.
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(gx, p.goalTop);
    ctx.lineTo(gx + (side < 0 ? -p.goalDepth : p.goalDepth), p.goalTop);
    ctx.lineTo(gx + (side < 0 ? -p.goalDepth : p.goalDepth), p.goalBottom);
    ctx.lineTo(gx, p.goalBottom);
    ctx.stroke();
    ctx.lineCap = 'butt';
  }
}

export { roundRect };
