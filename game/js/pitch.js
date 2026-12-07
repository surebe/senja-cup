// pitch.js — draws the sunset stadium: dusk sky, tiered stands, ad
// boards, floodlights, the textured grass pitch with painted markings,
// corner flags, and both goals with box nets.
// The static layers (stadium bowl + grass) are painted once into
// offscreen canvases with a seeded RNG, so every frame — live or photo
// mode — shows the exact same artwork. No images, no network fonts.

import { PITCH } from './teams.js';
import { mulberry32 } from './util.js';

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

/* ------------------------------------------------------------------ */
/* Stadium bowl: sky, roof, tiered stands, tunnels, floodlights,       */
/* ad boards and the dark apron around the pitch. Painted once.        */
/* ------------------------------------------------------------------ */

let bowlCache = null;

function tierBand(ctx, x, y, w, h, base, horizontal) {
  const g = horizontal
    ? ctx.createLinearGradient(0, y, 0, y + h)
    : ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, shade(base, 1.25));
  g.addColorStop(0.5, base);
  g.addColorStop(1, shade(base, 0.62));
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  // Lit front edge of the tier step.
  ctx.fillStyle = 'rgba(255, 190, 120, 0.13)';
  if (horizontal) ctx.fillRect(x, y, w, 2); else ctx.fillRect(x, y, 2, h);
}

function buildBowl() {
  const cv = makeCanvas(1280, 720);
  const ctx = cv.getContext('2d');

  // --- Sunset sky strip above the roof line. ---
  const sky = ctx.createLinearGradient(0, 0, 0, 34);
  sky.addColorStop(0, '#1D1430');
  sky.addColorStop(0.55, '#5C2340');
  sky.addColorStop(1, '#C65A35');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1280, 34);
  // Low sun, half hidden behind the roof, with its glow.
  const glow = ctx.createRadialGradient(1064, 30, 4, 1064, 30, 190);
  glow.addColorStop(0, 'rgba(255, 176, 92, 0.55)');
  glow.addColorStop(1, 'rgba(255, 176, 92, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(830, 0, 470, 120);
  ctx.fillStyle = '#FFC978';
  ctx.beginPath();
  ctx.arc(1064, 31, 15, Math.PI, 0);
  ctx.fill();
  // Cloud silhouettes drifting in the dusk.
  ctx.fillStyle = 'rgba(24, 14, 36, 0.75)';
  for (const [cx, cy, s] of [[180, 10, 1], [430, 6, 0.7], [760, 12, 0.85], [90, 20, 0.6]]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, 52 * s, 7 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 30 * s, cy + 2, 34 * s, 5 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Roof band with a warm rim light along its lower edge.
  ctx.fillStyle = '#120D1E';
  ctx.fillRect(0, 24, 1280, 10);
  ctx.fillStyle = 'rgba(255, 158, 84, 0.55)';
  ctx.fillRect(0, 33, 1280, 1.5);

  // --- Top stand: four tiers behind the crowd rows. ---
  for (let i = 0; i < 4; i++) {
    tierBand(ctx, 0, 34 + i * 20, 1280, 20, i % 2 ? '#252C40' : '#2A3249', true);
  }
  // --- Bottom stand (far side, a touch more shade). ---
  for (let i = 0; i < 4; i++) {
    tierBand(ctx, 0, 612 + i * 20, 1280, 20, i % 2 ? '#1E2436' : '#232A3E', true);
  }
  ctx.fillStyle = '#141927';
  ctx.fillRect(0, 692, 1280, 28);
  // --- Side stands: four columns each side. ---
  for (let i = 0; i < 4; i++) {
    tierBand(ctx, 6 + i * 20, 114, 20, 492, i % 2 ? '#222839' : '#283046', false);
    tierBand(ctx, 1194 + i * 20, 114, 20, 492, i % 2 ? '#283046' : '#222839', false);
  }
  // Stair aisles cutting the top and bottom stands into sections.
  ctx.fillStyle = 'rgba(8, 10, 16, 0.5)';
  for (const ax of [196, 452, 708, 964]) {
    ctx.fillRect(ax, 34, 15, 80);
    ctx.fillRect(ax + 128, 612, 15, 80);
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  for (const ax of [196, 452, 708, 964]) {
    for (let y = 40; y < 110; y += 10) ctx.fillRect(ax + 2, y, 11, 1.5);
  }
  // Player tunnels in both side stands, level with the goal mouths:
  // a recessed bay with a lamplit doorway, not a black hole.
  for (const tx of [6, 1194]) {
    ctx.fillStyle = '#0D1119';
    ctx.fillRect(tx, 300, 80, 120);
    const tg = ctx.createLinearGradient(0, 312, 0, 408);
    tg.addColorStop(0, '#6B4A1F');
    tg.addColorStop(0.35, '#3A2A12');
    tg.addColorStop(1, '#120D07');
    ctx.fillStyle = tg;
    ctx.fillRect(tx + 14, 312, 52, 96);
    // Lamplight spilling from the top of the doorway + step lines.
    const spill = ctx.createRadialGradient(tx + 40, 314, 2, tx + 40, 314, 52);
    spill.addColorStop(0, 'rgba(255, 196, 100, 0.5)');
    spill.addColorStop(1, 'rgba(255, 196, 100, 0)');
    ctx.fillStyle = spill;
    ctx.fillRect(tx + 8, 306, 64, 70);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    for (let y = 336; y < 404; y += 17) ctx.fillRect(tx + 14, y, 52, 2);
    ctx.strokeStyle = 'rgba(255, 176, 92, 0.30)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(tx + 14, 312, 52, 96);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.10)';
    ctx.strokeRect(tx + 3, 303, 74, 114);
  }
  // --- Floodlight pylons in the four corners. ---
  for (const [fx, fy] of [[18, 16], [1262, 16], [18, 704], [1262, 704]]) {
    const fg = ctx.createRadialGradient(fx, fy, 2, fx, fy, 64);
    fg.addColorStop(0, 'rgba(255, 233, 176, 0.35)');
    fg.addColorStop(1, 'rgba(255, 233, 176, 0)');
    ctx.fillStyle = fg;
    ctx.fillRect(fx - 64, fy - 64, 128, 128);
    ctx.fillStyle = '#0B0E16';
    ctx.fillRect(fx - 2, fy - 4, 4, 12);
    roundRect(ctx, fx - 13, fy - 15, 26, 13, 3);
    ctx.fillStyle = '#131826';
    ctx.fill();
    ctx.fillStyle = '#FFE9B0';
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 3; c++) {
        ctx.beginPath();
        ctx.arc(fx - 7 + c * 7, fy - 11 + r * 6, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // --- Apron: deep-green run-off ring hugging the pitch. ---
  const p = PITCH;
  const ap = ctx.createLinearGradient(p.x0, p.y0, p.x1, p.y1);
  ap.addColorStop(0, '#2C5A2E');
  ap.addColorStop(1, '#224A26');
  ctx.fillStyle = ap;
  ctx.fillRect(p.x0 - 9, p.y0 - 9, (p.x1 - p.x0) + 18, (p.y1 - p.y0) + 18);

  // --- Ad boards between stands and pitch. ---
  const boards = [
    { bg: ['#FFC53D', '#F0A202'], fg: '#3A2403', text: 'SENJA CUP' },
    { bg: ['#171D2B', '#0B0E15'], fg: '#FFB627', text: 'SENJA FC' },
    { bg: ['#0FA3A3', '#07706F'], fg: '#FFFFFF', text: 'ARUS FC' },
    { bg: ['#F2F5F7', '#D5DBE1'], fg: '#16222E', text: 'PIALA SENJA' },
  ];
  const drawBoard = (x, y, w, h, b, vertical) => {
    const g = vertical
      ? ctx.createLinearGradient(x, 0, x + w, 0)
      : ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, b.bg[0]);
    g.addColorStop(1, b.bg[1]);
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    if (vertical) ctx.fillRect(x, y, 1.5, h); else ctx.fillRect(x, y, w, 1.5);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    if (vertical) ctx.fillRect(x + w - 1.5, y, 1.5, h); else ctx.fillRect(x, y + h - 1.5, w, 1.5);
    ctx.fillStyle = b.fg;
    ctx.font = 'bold 10.5px Arial, "Helvetica Neue", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (vertical) {
      ctx.save();
      ctx.translate(x + w / 2, y + h / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText(b.text, 0, 0.5);
      ctx.restore();
    } else {
      ctx.fillText(b.text, x + w / 2, y + h / 2 + 0.5);
    }
  };
  // Top and bottom boards: eight segments across the pitch width.
  for (let i = 0; i < 8; i++) {
    drawBoard(96 + i * 136, 105, 136, 15, boards[i % 4], false);
    drawBoard(96 + i * 136, 600, 136, 15, boards[(i + 2) % 4], false);
  }
  // Side boards in the two stretches clear of the goals.
  for (const [sy, b] of [[120, boards[0]], [206, boards[1]], [428, boards[2]], [514, boards[3]]]) {
    drawBoard(86, sy, 14, 86, b, true);
    drawBoard(1180, sy, 14, 86, boards[(boards.indexOf(b) + 2) % 4], true);
  }
  return cv;
}

export function drawStands(ctx) {
  if (!bowlCache) bowlCache = buildBowl();
  ctx.drawImage(bowlCache, 0, 0);
}

/* ------------------------------------------------------------------ */
/* Grass: mowing stripes over a seeded blade texture, warm dusk        */
/* light from the upper left, gentle wear at the busy spots.           */
/* ------------------------------------------------------------------ */

let grassCache = null;

function buildGrass() {
  const p = PITCH;
  const cv = makeCanvas(1280, 720);
  const ctx = cv.getContext('2d');
  const rng = mulberry32(0x67a55);
  const W = p.x1 - p.x0, H = p.y1 - p.y0;

  // Soft shadow the pitch casts on the apron.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.20)';
  ctx.fillRect(p.x0 - 4, p.y0 + 5, W + 8, H + 4);

  // Mowing stripes, each with its own light falloff.
  const bands = 10;
  const bw = W / bands;
  for (let i = 0; i < bands; i++) {
    const base = i % 2 === 0 ? '#58A647' : '#4C9040';
    const g = ctx.createLinearGradient(0, p.y0, 0, p.y1);
    g.addColorStop(0, shade(base, 1.06));
    g.addColorStop(0.5, base);
    g.addColorStop(1, shade(base, 0.94));
    ctx.fillStyle = g;
    ctx.fillRect(p.x0 + i * bw, p.y0, bw + 1, H);
  }

  // Blade texture: short seeded strokes at whisper alpha — enough for
  // the surface to read as turf up close, soft enough that the JPEG
  // screenshots keep their structure (see notes/AUDIT-HD.md).
  for (let i = 0; i < 2100; i++) {
    const x = p.x0 + rng() * W;
    const y = p.y0 + rng() * H;
    const l = 2 + rng() * 3;
    const tone = rng();
    ctx.strokeStyle = tone < 0.5
      ? `rgba(24, 62, 20, ${(0.03 + rng() * 0.05).toFixed(3)})`
      : `rgba(168, 224, 130, ${(0.03 + rng() * 0.05).toFixed(3)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rng() - 0.5) * 1.6, y - l);
    ctx.stroke();
  }
  // Broad tonal blotches: uneven growth across the surface.
  for (let i = 0; i < 110; i++) {
    const x = p.x0 + rng() * W;
    const y = p.y0 + rng() * H;
    const r = 24 + rng() * 60;
    const dark = rng() < 0.55;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, dark ? 'rgba(30, 70, 26, 0.07)' : 'rgba(190, 230, 140, 0.05)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Wear at the centre spot and both goal mouths.
  for (const [x, y, rx, ry] of [[p.cx, p.cy, 60, 26], [p.x0 + 26, p.cy, 44, 52], [p.x1 - 26, p.cy, 44, 52]]) {
    const g = ctx.createRadialGradient(x, y, 2, x, y, rx);
    g.addColorStop(0, 'rgba(96, 84, 44, 0.10)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    ctx.translate(-x, -y);
    ctx.fillStyle = g;
    ctx.fillRect(x - rx, y - rx, rx * 2, rx * 2);
    ctx.restore();
  }
  // Dusk light: warm wash from the upper left, cool shade lower right.
  const warm = ctx.createLinearGradient(p.x0, p.y0, p.x1, p.y1);
  warm.addColorStop(0, 'rgba(255, 186, 92, 0.10)');
  warm.addColorStop(0.45, 'rgba(255, 186, 92, 0)');
  warm.addColorStop(1, 'rgba(24, 32, 74, 0.09)');
  ctx.fillStyle = warm;
  ctx.fillRect(p.x0, p.y0, W, H);
  // Centre spotlight vignette.
  const vig = ctx.createRadialGradient(p.cx, p.cy, 130, p.cx, p.cy, 640);
  vig.addColorStop(0, 'rgba(255, 246, 200, 0.05)');
  vig.addColorStop(1, 'rgba(0, 0, 0, 0.12)');
  ctx.fillStyle = vig;
  ctx.fillRect(p.x0, p.y0, W, H);
  return cv;
}

export function drawPitch(ctx) {
  if (!grassCache) grassCache = buildGrass();
  ctx.drawImage(grassCache, 0, 0);
  const p = PITCH;

  // Painted markings: a soft ground shadow pass under crisp white paint.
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

  paint(() => {
    ctx.strokeRect(p.x0, p.y0, p.x1 - p.x0, p.y1 - p.y0);
    ctx.beginPath();
    ctx.moveTo(p.cx, p.y0);
    ctx.lineTo(p.cx, p.y1);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.cx, p.cy, p.centreR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.cx, p.cy, 4, 0, Math.PI * 2);
    ctx.fill();
    for (const side of [-1, 1]) {
      const gx = side < 0 ? p.x0 : p.x1;
      const dir = -side;
      const bx = side < 0 ? p.x0 : p.x1 - p.boxDepth;
      ctx.strokeRect(bx, p.cy - p.boxHalf, p.boxDepth, p.boxHalf * 2);
      const ax = side < 0 ? p.x0 : p.x1 - p.areaDepth;
      ctx.strokeRect(ax, p.cy - p.areaHalf, p.areaDepth, p.areaHalf * 2);
      const spotX = gx + dir * p.spotDist;
      ctx.beginPath();
      const a0 = side < 0 ? -Math.PI / 3.2 : Math.PI - Math.PI / 3.2;
      const a1 = side < 0 ? Math.PI / 3.2 : Math.PI + Math.PI / 3.2;
      ctx.arc(spotX, p.cy, 62, a0, a1, side > 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(spotX, p.cy, 4, 0, Math.PI * 2);
      ctx.fill();
      for (const cy of [p.y0, p.y1]) {
        ctx.beginPath();
        ctx.arc(gx, cy, p.cornerR, side < 0 ? 0 : Math.PI / 2, side < 0 ? Math.PI / 2 : Math.PI);
        ctx.stroke();
      }
    }
  });

  // Corner flags: slim pole, warm pennant, tiny ground shadow.
  for (const [fx, fy] of [[p.x0, p.y0], [p.x1, p.y0], [p.x0, p.y1], [p.x1, p.y1]]) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.beginPath();
    ctx.ellipse(fx + 2, fy + 2, 5, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#E8ECF0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(fx, fy + 1);
    ctx.lineTo(fx, fy - 15);
    ctx.stroke();
    const flip = fx === p.x0 ? 1 : -1;
    const fg = ctx.createLinearGradient(fx, fy - 15, fx, fy - 6);
    fg.addColorStop(0, '#FF7043');
    fg.addColorStop(1, '#D84315');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(fx, fy - 15);
    ctx.lineTo(fx + flip * 11, fy - 11.5);
    ctx.lineTo(fx, fy - 7.5);
    ctx.closePath();
    ctx.fill();
  }
}

/* ------------------------------------------------------------------ */
/* Goals: box nets with a shaded mesh, cylindrical posts and a soft    */
/* shadow thrown onto the grass behind the line.                       */
/* ------------------------------------------------------------------ */

export function drawGoals(ctx) {
  const p = PITCH;
  for (const side of [-1, 1]) {
    const gx = side < 0 ? p.x0 : p.x1;
    const nx = side < 0 ? gx - p.goalDepth : gx;
    const top = p.goalTop, bot = p.goalBottom, d = p.goalDepth;

    // Shadow of the net box on the apron/grass.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
    ctx.fillRect(nx + 3, top + 4, d, bot - top);

    // Net body: pale wash, denser mesh, darker at the back for depth.
    ctx.fillStyle = 'rgba(235, 243, 250, 0.20)';
    ctx.fillRect(nx, top, d, bot - top);
    const backX = side < 0 ? nx : nx + d;
    const bg = ctx.createLinearGradient(nx, 0, nx + d, 0);
    if (side < 0) {
      bg.addColorStop(0, 'rgba(10, 14, 20, 0.20)');
      bg.addColorStop(1, 'rgba(10, 14, 20, 0)');
    } else {
      bg.addColorStop(0, 'rgba(10, 14, 20, 0)');
      bg.addColorStop(1, 'rgba(10, 14, 20, 0.20)');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(nx, top, d, bot - top);
    ctx.strokeStyle = 'rgba(238, 245, 250, 0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let y = top + 6; y < bot; y += 6) { ctx.moveTo(nx, y); ctx.lineTo(nx + d, y); }
    for (let x = nx + 5; x < nx + d; x += 5) { ctx.moveTo(x, top); ctx.lineTo(x, bot); }
    ctx.stroke();
    // Frame: back line plus the two side rails, so the net reads as a box.
    ctx.strokeStyle = 'rgba(215, 225, 235, 0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(backX, top);
    ctx.lineTo(backX, bot);
    ctx.moveTo(gx, top);
    ctx.lineTo(backX, top);
    ctx.moveTo(gx, bot);
    ctx.lineTo(backX, bot);
    ctx.stroke();

    // Posts + crossbar along the goal line: white cylinders with a
    // shaded lower edge and a bright top highlight.
    const post = (x, y) => {
      const g = ctx.createRadialGradient(x - 1.5, y - 1.5, 0.5, x, y, 4.6);
      g.addColorStop(0, '#FFFFFF');
      g.addColorStop(0.7, '#EDF1F4');
      g.addColorStop(1, '#AEB9C2');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, 4.4, 0, Math.PI * 2);
      ctx.fill();
    };
    ctx.strokeStyle = '#DDE4EA';
    ctx.lineWidth = 4.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(gx, top);
    ctx.lineTo(gx, bot);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(gx - 1.2, top + 3);
    ctx.lineTo(gx - 1.2, bot - 3);
    ctx.stroke();
    ctx.lineCap = 'butt';
    post(gx, top);
    post(gx, bot);
  }
}

export { roundRect };
