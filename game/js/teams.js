// teams.js — the two clubs of SENJA CUP: kits, roles, kick-off formations.
// All coordinates are logical canvas pixels (1280x720). SENJA attacks the
// right-hand goal, ARUS the left-hand goal.

export const PITCH = {
  x0: 100, y0: 120, x1: 1180, y1: 600,
  cx: 640, cy: 360,
  goalTop: 300, goalBottom: 420, goalDepth: 24,
  boxDepth: 132, boxHalf: 130,
  areaDepth: 58, areaHalf: 82,
  spotDist: 92, centreR: 72, cornerR: 14,
};

export const TEAMS = {
  senja: {
    id: 'senja',
    name: 'SENJA',
    full: 'SENJA FC',
    jersey: '#FFB627',
    jerseyDark: '#D18A00',
    shorts: '#3A2A12',
    socks: '#FFB627',
    ring: '#FFD76A',
    attacks: +1, // toward x1 (right goal)
    goalX: PITCH.x0, // goal it defends (left)
  },
  arus: {
    id: 'arus',
    name: 'ARUS',
    full: 'ARUS FC',
    jersey: '#0FA3A3',
    jerseyDark: '#067878',
    shorts: '#F2F5F5',
    socks: '#0FA3A3',
    ring: '#5FE3E3',
    attacks: -1, // toward x0 (left goal)
    goalX: PITCH.x1, // goal it defends (right)
  },
};

// Kick-off shape: full 11-a-side 4-4-2 — GK, a back four, a midfield
// four and two forwards. Spots are written for SENJA (lining up on the
// left) and mirrored for ARUS. `hx/hy` is the tactical home the AI
// anchors to; it differs from the kick-off spot only for the forwards,
// who start on/near the centre spot but live much higher up the pitch.
function formation(teamId, kickingOff) {
  const t = TEAMS[teamId];
  const dir = teamId === 'senja' ? 1 : -1; // senja lines up on the left
  const mx = (x) => (teamId === 'senja' ? x : 1280 - x);
  // The kicking-off striker stands on the centre spot with the ball and
  // his partner just behind him, outside the circle; the other team's
  // pair waits in its own half, also clear of the circle (r = 72).
  const st1 = kickingOff
    ? { x: teamId === 'senja' ? 628 : 652, y: 360 }
    : { x: 560, y: 315 };
  const st2 = kickingOff ? { x: 575, y: 295 } : { x: 560, y: 405 };
  const spots = [
    { role: 'GK', x: 150, y: 360, hx: 150, hy: 360 },
    { role: 'DF', x: 305, y: 185, hx: 305, hy: 185 },
    { role: 'DF', x: 275, y: 300, hx: 275, hy: 300 },
    { role: 'DF', x: 275, y: 420, hx: 275, hy: 420 },
    { role: 'DF', x: 305, y: 535, hx: 305, hy: 535 },
    { role: 'MF', x: 510, y: 175, hx: 510, hy: 175 },
    { role: 'MF', x: 480, y: 295, hx: 480, hy: 295 },
    { role: 'MF', x: 480, y: 425, hx: 480, hy: 425 },
    { role: 'MF', x: 510, y: 545, hx: 510, hy: 545 },
    { role: 'FW', x: st1.x, y: st1.y, hx: 715, hy: 320, noMirror: kickingOff },
    { role: 'FW', x: st2.x, y: st2.y, hx: 700, hy: 405 },
  ];
  const numbers = teamId === 'senja'
    ? [1, 2, 5, 3, 4, 7, 6, 8, 11, 9, 10]
    : [1, 2, 3, 4, 5, 6, 7, 8, 11, 9, 10];
  return spots.map((s, i) => ({
    team: teamId,
    index: i,
    role: s.role,
    number: numbers[i],
    x: s.noMirror ? s.x : mx(s.x),
    y: s.y,
    homeX: mx(s.hx),
    homeY: s.hy,
    vx: 0, vy: 0,
    fx: dir, fy: 0, // facing toward the opponent goal
    stamina: 100,
    speed: (s.role === 'FW' ? 240 : s.role === 'MF' ? 228 : s.role === 'DF' ? 218 : 222) + (i % 3) * 3,
    sprinting: false,
    tackleCd: 0,
    diveT: 0, // goalkeeper dive animation timer
    diveX: 0, diveY: 0,
  }));
}

export function createPlayers(kickoffTeam) {
  return [
    ...formation('senja', kickoffTeam === 'senja'),
    ...formation('arus', kickoffTeam === 'arus'),
  ];
}

export function teamOf(player) {
  return TEAMS[player.team];
}

export function opponents(teamId) {
  return teamId === 'senja' ? 'arus' : 'senja';
}
