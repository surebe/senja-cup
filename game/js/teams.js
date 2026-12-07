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

// Kick-off shape: GK, 2 defenders, 2 midfielders, 1 forward. The forward
// stands on the centre spot with the ball; the other forward waits just
// behind on the opponent's half for the team kicking off.
function formation(teamId, kickingOff) {
  const t = TEAMS[teamId];
  const dir = teamId === 'senja' ? 1 : -1; // senja lines up on the left
  const mx = (x) => (teamId === 'senja' ? x : 1280 - x);
  // The kicking-off forward stands on the centre spot; the other forward
  // waits outside the centre circle on his own half, staggered off the
  // midfield line so he never stacks on the midfielder.
  const fw = kickingOff
    ? { x: teamId === 'senja' ? 628 : 652, y: 360 }
    : { x: teamId === 'senja' ? 560 : 720, y: teamId === 'senja' ? 300 : 420 };
  const spots = [
    { role: 'GK', x: 150, y: 360 },
    { role: 'DF', x: 330, y: 238 },
    { role: 'DF', x: 330, y: 482 },
    { role: 'MF', x: 500, y: 360 },
    { role: 'FW', x: fw.x, y: fw.y, noMirror: true },
  ];
  return spots.map((s, i) => ({
    team: teamId,
    index: i,
    role: s.role,
    number: teamId === 'senja' ? [1, 4, 5, 8, 9][i] : [1, 2, 3, 6, 11][i],
    x: s.noMirror ? s.x : mx(s.x),
    y: s.y,
    homeX: mx(s.x),
    homeY: s.y,
    vx: 0, vy: 0,
    fx: dir, fy: 0, // facing toward the opponent goal
    stamina: 100,
    speed: s.role === 'FW' ? 238 : s.role === 'MF' ? 228 : 222,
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
