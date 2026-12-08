// pitch.js — the sunset stadium seen by the broadcast camera (view.js):
// dusk sky, a tiered far stand, side-stand wedges, perspective ad
// boards, the foreshortened grass pitch with painted markings, corner
// flags, and both goals as 3D box nets standing on the goal lines.
// The static layers (stadium + grass) are painted once into offscreen
// canvases with a seeded RNG, so every frame — live or photo mode —
// shows the exact same artwork. No images, no network fonts.

import { PITCH } from './teams.js';
import { mulberry32 } from './util.js';
import { proj, projX, projY, scaleAt, basis, poly } from './view.js';

const LINE = '#F7FAF5';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Multiply an #RRGGBB colour toward black (f<1) or white (f>1).
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.max(0, Math.min(255, Math.round(v * f)));
  const r = c((n >> 16) & 255), g = c((n >> 8) & 255), b = c(n & 255);
  return `rgb(${r},${g},${b})`;
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function quad(ctx, a, b, c, d) {
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  ctx.lineTo(c[0], c[1]);
  ctx.lineTo(d[0], d[1]);
  ctx.closePath();
}

/* ------------------------------------------------------------------ */
/* Stadium: sky, roof, the far stand, side wedges, floodlights, ad     */
/* boards on all four sides and the dark foreground barrier.           */
/* ------------------------------------------------------------------ */

let bowlCache = null;

const BOARDS = [
  { bg: ['#FFC53D', '#F0A202'], fg: '#3A2403', text: 'SENJA CUP' },
  { bg: ['#171D2B', '#0B0E15'], fg: '#FFB627', text: 'SENJA FC' },
  { bg: ['#0FA3A3', '#07706F'], fg: '#FFFFFF', text: 'ARUS FC' },
  { bg: ['#F2F5F7', '#D5DBE1'], fg: '#16222E', text: 'PIALA SENJA' },
];

function boardFace(ctx, a, b, c, d, bd, fontPx, along = null) {
  const g = ctx.createLinearGradient(0, Math.min(a[1], b[1]), 0, Math.max(c[1], d[1]));
  g.addColorStop(0, bd.bg[0]);
  g.addColorStop(1, bd.bg[1]);
  ctx.fillStyle = g;
  quad(ctx, a, b, c, d);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  quad(ctx, a, b, [b[0], b[1] + 1.5], [a[0], a[1] + 1.5]);
  ctx.fill();
  ctx.fillStyle = bd.fg;
  ctx.font = `bold ${fontPx}px Arial, "Helvetica Neue", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (along) {
    // Text running along a slanted side edge.
    const mx = (a[0] + c[0]) / 2, my = (a[1] + c[1]) / 2;
    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(along);
    ctx.fillText(bd.text, 0, 0);
    ctx.restore();
  } else {
    const mx = (a[0] + b[0] + c[0] + d[0]) / 4;
    const my = (a[1] + b[1] + c[1] + d[1]) / 4;
    ctx.fillText(bd.text, mx, my + 0.5);
  }
}

function buildBowl() {
  const cv = makeCanvas(1280, 720);
  const ctx = cv.getContext('2d');
  const p = PITCH;
  const [fx0, fy0] = proj(p.x0, p.y0);       // far-left corner  (170,108)
  const [fx1] = proj(p.x1, p.y0);            // far-right corner (1110,108)
  const [nx0, ny1] = proj(p.x0, p.y1);       // near-left corner (24,648)
  const [nx1] = proj(p.x1, p.y1);            // near-right corner (1256,648)

  // --- Sunset sky above the roof line. ---
  const sky = ctx.createLinearGradient(0, 0, 0, 32);
  sky.addColorStop(0, '#1D1430');
  sky.addColorStop(0.55, '#5C2340');
  sky.addColorStop(1, '#C65A35');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1280, 32);
  const glow = ctx.createRadialGradient(1064, 28, 4, 1064, 28, 200);
  glow.addColorStop(0, 'rgba(255, 176, 92, 0.55)');
  glow.addColorStop(1, 'rgba(255, 176, 92, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(830, 0, 470, 120);
  ctx.fillStyle = '#FFC978';
  ctx.beginPath();
  ctx.arc(1064, 29, 14, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = 'rgba(24, 14, 36, 0.75)';
  for (const [cx, cy, s] of [[180, 9, 1], [430, 5, 0.7], [760, 11, 0.85], [90, 18, 0.6]]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, 52 * s, 7 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 30 * s, cy + 2, 34 * s, 5 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Roof band with a warm rim light along its lower edge.
  ctx.fillStyle = '#120D1E';
  ctx.fillRect(0, 24, 1280, 12);
  ctx.fillStyle = 'rgba(255, 158, 84, 0.55)';
  ctx.fillRect(0, 35, 1280, 1.5);

  // --- Far stand: three tiers widening toward the pitch. ---
  const tierTop = [36, 58, 80];
  const tierBot = [58, 80, 104];
  const halfAt = (y) => 560 + (y - 36) * (640 - 560) / 68; // 560 -> 640
  for (let i = 0; i < 3; i++) {
    const y0 = tierTop[i], y1 = tierBot[i];
    const base = i % 2 ? '#252C40' : '#2C3550';
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, shade(base, 1.22));
    g.addColorStop(1, shade(base, 0.66));
    ctx.fillStyle = g;
    quad(ctx, [640 - halfAt(y0), y0], [640 + halfAt(y0), y0],
      [640 + halfAt(y1), y1], [640 - halfAt(y1), y1]);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 190, 120, 0.12)';
    ctx.fillRect(640 - halfAt(y0), y0, halfAt(y0) * 2, 1.6);
  }
  // Stair aisles in the far stand.
  ctx.fillStyle = 'rgba(8, 10, 16, 0.45)';
  for (const ax of [300, 520, 740, 960]) {
    quad(ctx, [ax, 36], [ax + 13, 36], [ax + 20, 104], [ax - 4, 104]);
    ctx.fill();
  }

  // --- Side stands: wedges between the far stand and the near boards.
  for (const side of [-1, 1]) {
    const topIn = side < 0 ? [fx0, fy0] : [fx1, fy0];
    const topOut = side < 0 ? [0, 52] : [1280, 52];
    const botOut = side < 0 ? [0, ny1] : [1280, ny1];
    const botIn = side < 0 ? [nx0, ny1] : [nx1, ny1];
    ctx.save();
    quad(ctx, topOut, topIn, botIn, botOut);
    ctx.clip();
    for (let i = 0; i < 5; i++) {
      const y0 = 52 + i * 122, y1 = y0 + 122;
      const g = ctx.createLinearGradient(0, y0, 0, y1);
      const base = i % 2 ? '#222839' : '#2A3249';
      g.addColorStop(0, shade(base, 1.18));
      g.addColorStop(1, shade(base, 0.6));
      ctx.fillStyle = g;
      ctx.fillRect(0, y0, 1280, 122);
      ctx.fillStyle = 'rgba(255, 190, 120, 0.10)';
      ctx.fillRect(0, y0, 1280, 2);
    }
    ctx.restore();
    // Player tunnel in each side wedge, level with the goal mouth.
    const tx = side < 0 ? 26 : 1196;
    const ty = 330;
    ctx.fillStyle = '#0D1119';
    ctx.fillRect(tx, ty, 58, 92);
    const tg = ctx.createLinearGradient(0, ty + 8, 0, ty + 84);
    tg.addColorStop(0, '#6B4A1F');
    tg.addColorStop(0.35, '#3A2A12');
    tg.addColorStop(1, '#120D07');
    ctx.fillStyle = tg;
    ctx.fillRect(tx + 10, ty + 8, 38, 76);
    const spill = ctx.createRadialGradient(tx + 29, ty + 10, 2, tx + 29, ty + 10, 42);
    spill.addColorStop(0, 'rgba(255, 196, 100, 0.45)');
    spill.addColorStop(1, 'rgba(255, 196, 100, 0)');
    ctx.fillStyle = spill;
    ctx.fillRect(tx + 4, ty + 2, 50, 56);
    ctx.strokeStyle = 'rgba(255, 176, 92, 0.30)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(tx + 10, ty + 8, 38, 76);
  }

  // --- Floodlight pylons in the four corners. ---
  for (const [fx, fy] of [[20, 16], [1260, 16], [20, 700], [1260, 700]]) {
    const fg = ctx.createRadialGradient(fx, fy, 2, fx, fy, 60);
    fg.addColorStop(0, 'rgba(255, 233, 176, 0.32)');
    fg.addColorStop(1, 'rgba(255, 233, 176, 0)');
    ctx.fillStyle = fg;
    ctx.fillRect(fx - 60, fy - 60, 120, 120);
    ctx.fillStyle = '#0B0E16';
    ctx.fillRect(fx - 2, fy - 3, 4, 11);
    roundRect(ctx, fx - 13, fy - 14, 26, 12, 3);
    ctx.fillStyle = '#131826';
    ctx.fill();
    ctx.fillStyle = '#FFE9B0';
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 3; c++) {
        ctx.beginPath();
        ctx.arc(fx - 7 + c * 7, fy - 10 + r * 5.5, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // --- Apron ring around the pitch (deep green run-off). ---
  ctx.fillStyle = '#26512A';
  quad(ctx,
    proj(p.x0 - 26, p.y0 - 22), proj(p.x1 + 26, p.y0 - 22),
    proj(p.x1 + 26, p.y1 + 22), proj(p.x0 - 26, p.y1 + 22));
  ctx.fill();

  // --- Far ad boards: eight segments along the far touchline. ---
  for (let i = 0; i < 8; i++) {
    const xa = fx0 + (fx1 - fx0) * (i / 8);
    const xb = fx0 + (fx1 - fx0) * ((i + 1) / 8);
    boardFace(ctx, [xa, 94], [xb, 94], [xb, 106], [xa, 106], BOARDS[i % 4], 11);
  }
  // --- Side ad boards: four segments down each slanted touchline. ---
  for (const side of [-1, 1]) {
    const top = side < 0 ? [fx0, fy0] : [fx1, fy0];
    const bot = side < 0 ? [nx0, ny1] : [nx1, ny1];
    const dx = bot[0] - top[0], dy = bot[1] - top[1];
    const len = Math.hypot(dx, dy);
    const ox = (-dy / len) * side * -13; // outward, away from the pitch
    const oy = (dx / len) * side * -13;
    const ang = Math.atan2(dy, dx) - Math.PI; // text reads bottom-to-top
    for (let i = 0; i < 4; i++) {
      const t0 = i / 4, t1 = (i + 1) / 4;
      const a = [top[0] + dx * t0, top[1] + dy * t0];
      const b = [top[0] + dx * t1, top[1] + dy * t1];
      boardFace(ctx, [a[0] + ox, a[1] + oy], [b[0] + ox, b[1] + oy], b, a,
        BOARDS[(i + (side < 0 ? 0 : 2)) % 4], 10, ang);
    }
  }
  // --- Near ad boards: eight big segments hanging below the near line,
  // their bottom edge pushed wider than the top for a trapezoid lean.
  for (let i = 0; i < 8; i++) {
    const t0 = i / 8, t1 = (i + 1) / 8;
    const xa = nx0 + (nx1 - nx0) * t0, xb = nx0 + (nx1 - nx0) * t1;
    const ba = (nx0 - 16) + (nx1 - nx0 + 32) * t0;
    const bb = (nx0 - 16) + (nx1 - nx0 + 32) * t1;
    boardFace(ctx, [xa, ny1 + 3], [xb, ny1 + 3], [bb, ny1 + 33], [ba, ny1 + 33],
      BOARDS[(i + 2) % 4], 13);
  }
  // --- Foreground barrier under the near boards. ---
  const fg2 = ctx.createLinearGradient(0, ny1 + 33, 0, 720);
  fg2.addColorStop(0, '#131A29');
  fg2.addColorStop(1, '#090C13');
  ctx.fillStyle = fg2;
  ctx.fillRect(0, ny1 + 34, 1280, 720 - ny1 - 34);
  return cv;
}

export function drawStands(ctx) {
  if (!bowlCache) bowlCache = buildBowl();
  ctx.drawImage(bowlCache, 0, 0);
}

/* ------------------------------------------------------------------ */
/* Grass: mowing stripes that converge with the projection, seeded     */
/* blade texture sampled in logical space, tonal blotches, wear.       */
/* ------------------------------------------------------------------ */

let grassCache = null;

function buildGrass() {
  const p = PITCH;
  const cv = makeCanvas(1280, 720);
  const ctx = cv.getContext('2d');
  const rng = mulberry32(0x67a55);
  const W = p.x1 - p.x0, H = p.y1 - p.y0;

  // Mowing stripes: ten logical bands, each a projected quad.
  const bands = 10;
  for (let i = 0; i < bands; i++) {
    const base = i % 2 === 0 ? '#58A647' : '#4C9040';
    const xa = p.x0 + (W / bands) * i, xb = p.x0 + (W / bands) * (i + 1);
    const g = ctx.createLinearGradient(0, projY(p.y0), 0, projY(p.y1));
    g.addColorStop(0, shade(base, 0.97));
    g.addColorStop(0.5, base);
    g.addColorStop(1, shade(base, 1.05));
    ctx.fillStyle = g;
    poly(ctx, [[xa, p.y0], [xb, p.y0], [xb, p.y1], [xa, p.y1]]);
    ctx.fill();
  }

  // Blade texture: seeded strokes in logical space, projected — the
  // far half compresses naturally, like real turf under a TV lens.
  ctx.lineWidth = 1;
  for (let i = 0; i < 2400; i++) {
    const x = p.x0 + rng() * W;
    const y = p.y0 + rng() * H;
    const [sx, sy] = proj(x, y);
    const b = basis(x, y);
    const l = 2 + rng() * 3;
    const tone = rng();
    ctx.strokeStyle = tone < 0.5
      ? `rgba(24, 62, 20, ${(0.03 + rng() * 0.05).toFixed(3)})`
      : `rgba(168, 224, 130, ${(0.03 + rng() * 0.05).toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx - b.ey[0] * l, sy - b.ey[1] * l);
    ctx.stroke();
  }
  // Broad tonal blotches: uneven growth across the surface, painted
  // as soft radial gradients in local (basis) space so they melt into
  // the turf instead of reading as stains.
  const softBlob = (x, y, rx, ry, inner) => {
    const b = basis(x, y);
    const [cx, cy] = proj(x, y);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.transform(b.ex[0], b.ex[1], b.ey[0], b.ey[1], 0, 0);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, Math.max(rx, ry));
    g.addColorStop(0, inner);
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  for (let i = 0; i < 110; i++) {
    const x = p.x0 + rng() * W;
    const y = p.y0 + rng() * H;
    const r = 24 + rng() * 60;
    const dark = rng() < 0.55;
    softBlob(x, y, r, r, dark ? 'rgba(30, 70, 26, 0.08)' : 'rgba(190, 230, 140, 0.06)');
  }
  // Wear at the centre spot and both goal mouths.
  for (const [x, y, rx, ry] of [[p.cx, p.cy, 60, 26], [p.x0 + 26, p.cy, 44, 52], [p.x1 - 26, p.cy, 44, 52]]) {
    softBlob(x, y, rx, ry, 'rgba(96, 84, 44, 0.12)');
  }
  // Dusk light: warm wash from the upper left, cool shade lower right,
  // and a centre spotlight vignette — all clipped to the pitch quad.
  ctx.save();
  poly(ctx, [[p.x0, p.y0], [p.x1, p.y0], [p.x1, p.y1], [p.x0, p.y1]]);
  ctx.clip();
  const warm = ctx.createLinearGradient(170, 108, 1256, 648);
  warm.addColorStop(0, 'rgba(255, 186, 92, 0.10)');
  warm.addColorStop(0.45, 'rgba(255, 186, 92, 0)');
  warm.addColorStop(1, 'rgba(24, 32, 74, 0.09)');
  ctx.fillStyle = warm;
  ctx.fillRect(0, 90, 1280, 580);
  const [ccx, ccy] = proj(p.cx, p.cy);
  const vig = ctx.createRadialGradient(ccx, ccy, 120, ccx, ccy, 640);
  vig.addColorStop(0, 'rgba(255, 246, 200, 0.05)');
  vig.addColorStop(1, 'rgba(0, 0, 0, 0.12)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 90, 1280, 580);
  ctx.restore();
  return cv;
}

export function drawPitch(ctx) {
  if (!grassCache) grassCache = buildGrass();
  ctx.drawImage(grassCache, 0, 0);
  const p = PITCH;

  // Painted markings: a soft ground shadow pass under crisp white
  // paint, every line traced through the projection.
  const paint = (draw) => {
    ctx.save();
    ctx.translate(1.2, 1.8);
    ctx.strokeStyle = 'rgba(18, 46, 16, 0.20)';
    ctx.fillStyle = 'rgba(18, 46, 16, 0.20)';
    draw();
    ctx.restore();
    ctx.strokeStyle = LINE;
    ctx.fillStyle = LINE;
    draw();
  };
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';

  const seg = (x0, y0, x1, y1) => {
    const [ax, ay] = proj(x0, y0);
    const [bx, by] = proj(x1, y1);
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
  };
  const rect = (xa, ya, xb, yb) => {
    poly(ctx, [[xa, ya], [xb, ya], [xb, yb], [xa, yb]]);
    ctx.stroke();
  };
  const spot = (x, y) => {
    const b = basis(x, y);
    const [cx, cy] = proj(x, y);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.transform(b.ex[0], b.ex[1], b.ey[0], b.ey[1], 0, 0);
    ctx.beginPath();
    ctx.ellipse(0, 0, 4, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  const arcPath = (cx, cy, r, a0, a1) => {
    ctx.beginPath();
    const steps = 36;
    for (let i = 0; i <= steps; i++) {
      const a = a0 + (a1 - a0) * (i / steps);
      const [sx, sy] = proj(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
  };

  paint(() => {
    rect(p.x0, p.y0, p.x1, p.y1);
    seg(p.cx, p.y0, p.cx, p.y1);
    arcPath(p.cx, p.cy, p.centreR, 0, Math.PI * 2);
    spot(p.cx, p.cy);
    for (const side of [-1, 1]) {
      const gx = side < 0 ? p.x0 : p.x1;
      const dir = -side;
      const bx = side < 0 ? p.x0 : p.x1 - p.boxDepth;
      rect(bx, p.cy - p.boxHalf, bx + p.boxDepth, p.cy + p.boxHalf);
      const ax = side < 0 ? p.x0 : p.x1 - p.areaDepth;
      rect(ax, p.cy - p.areaHalf, ax + p.areaDepth, p.cy + p.areaHalf);
      const spotX = gx + dir * p.spotDist;
      const a0 = side < 0 ? -Math.PI / 3.2 : Math.PI - Math.PI / 3.2;
      const a1 = side < 0 ? Math.PI / 3.2 : Math.PI + Math.PI / 3.2;
      arcPath(spotX, p.cy, 62, a0, a1);
      spot(spotX, p.cy);
      for (const cy of [p.y0, p.y1]) {
        arcPath(gx, cy, p.cornerR, side < 0 ? 0 : Math.PI / 2, side < 0 ? Math.PI / 2 : Math.PI);
      }
    }
  });

  // Corner flags: slim pole standing at each corner, warm pennant
  // pointing infield, tiny ground shadow.
  for (const [fx, fy] of [[p.x0, p.y0], [p.x1, p.y0], [p.x0, p.y1], [p.x1, p.y1]]) {
    const [sx, sy] = proj(fx, fy);
    const s = scaleAt(fy);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.beginPath();
    ctx.ellipse(sx + 2, sy + 2, 5 * s, 2.2 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#E8ECF0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx, sy + 1);
    ctx.lineTo(sx, sy - 16 * s);
    ctx.stroke();
    const flip = fx === p.x0 ? 1 : -1;
    const fg = ctx.createLinearGradient(sx, sy - 16 * s, sx, sy - 7 * s);
    fg.addColorStop(0, '#FF7043');
    fg.addColorStop(1, '#D84315');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 16 * s);
    ctx.lineTo(sx + flip * 11 * s, sy - 12.5 * s);
    ctx.lineTo(sx, sy - 8.5 * s);
    ctx.closePath();
    ctx.fill();
  }
}

/* ------------------------------------------------------------------ */
/* Goals: true 3D box nets standing on the goal lines — two upright    */
/* posts, a crossbar joining their tops, a net box receding outward.   */
/* ------------------------------------------------------------------ */

export function drawGoals(ctx) {
  const p = PITCH;
  for (const side of [-1, 1]) {
    const gx = side < 0 ? p.x0 : p.x1;
    const out = side; // outward in logical x (away from the pitch)
    const A = proj(gx, p.goalTop);      // far post base
    const B = proj(gx, p.goalBottom);   // near post base
    const H = 56 * scaleAt(p.cy);       // post height on screen
    const A2 = proj(gx + out * p.goalDepth, p.goalTop);
    const B2 = proj(gx + out * p.goalDepth, p.goalBottom);
    const up = ([x, y]) => [x, y - H];
    const A2s = [A2[0], A2[1] - H * 0.94];
    const B2s = [B2[0], B2[1] - H * 0.94];

    // Ground shadow of the net box.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
    quad(ctx, A, B, [B2[0] + 3, B2[1] + 4], [A2[0] + 3, A2[1] + 4]);
    ctx.fill();

    // Net faces: back, roof and the camera-facing side panel.
    ctx.fillStyle = 'rgba(235, 243, 250, 0.16)';
    quad(ctx, A2, B2, B2s, A2s);
    ctx.fill();
    quad(ctx, up(A), up(B), B2s, A2s);
    ctx.fill();
    ctx.fillStyle = 'rgba(235, 243, 250, 0.20)';
    quad(ctx, B, B2, B2s, up(B));
    ctx.fill();
    // Mesh: interpolated lines on the back and side faces.
    ctx.strokeStyle = 'rgba(238, 245, 250, 0.45)';
    ctx.lineWidth = 1;
    const mesh = (a, b, c, d, n) => {
      ctx.beginPath();
      for (let i = 1; i < n; i++) {
        const t = i / n;
        ctx.moveTo(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t);
        ctx.lineTo(d[0] + (c[0] - d[0]) * t, d[1] + (c[1] - d[1]) * t);
        ctx.moveTo(a[0] + (d[0] - a[0]) * t, a[1] + (d[1] - a[1]) * t);
        ctx.lineTo(b[0] + (c[0] - b[0]) * t, b[1] + (c[1] - b[1]) * t);
      }
      ctx.stroke();
    };
    mesh(A2, B2, B2s, A2s, 5);
    mesh(B, B2, B2s, up(B), 4);
    // Back frame.
    ctx.strokeStyle = 'rgba(215, 225, 235, 0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(A2[0], A2[1]); ctx.lineTo(A2s[0], A2s[1]);
    ctx.moveTo(B2[0], B2[1]); ctx.lineTo(B2s[0], B2s[1]);
    ctx.moveTo(A2s[0], A2s[1]); ctx.lineTo(B2s[0], B2s[1]);
    ctx.stroke();

    // Front posts + crossbar: white cylinders along the goal line.
    const post = (base) => {
      const g = ctx.createLinearGradient(base[0] - 2.5, 0, base[0] + 2.5, 0);
      g.addColorStop(0, '#AEB9C2');
      g.addColorStop(0.45, '#FFFFFF');
      g.addColorStop(1, '#C7D0D8');
      ctx.fillStyle = g;
      ctx.fillRect(base[0] - 2.4, base[1] - H, 4.8, H);
      ctx.beginPath();
      ctx.arc(base[0], base[1] - H, 2.4, 0, Math.PI * 2);
      ctx.fill();
    };
    post(A);
    post(B);
    ctx.strokeStyle = '#EDF1F4';
    ctx.lineWidth = 4.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(A[0], A[1] - H);
    ctx.lineTo(B[0], B[1] - H);
    ctx.stroke();
    ctx.lineCap = 'butt';
  }
}

export { roundRect, shade };
