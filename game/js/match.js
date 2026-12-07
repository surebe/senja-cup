// match.js — the match itself: the 02:00 clock, goals, kick-offs after a
// goal, the final whistle, and the restart. The clock only runs while the
// ball is live (phase 'play'); a goal celebration freezes it.

import { PITCH, createPlayers } from './teams.js';
import { createBall } from './ball.js';

export const MATCH_SECONDS = 120;

export function resetMatch(state, kickoffTeam) {
  state.players = createPlayers(kickoffTeam);
  state.ball = createBall();
  state.score = { senja: 0, arus: 0 };
  state.clock = MATCH_SECONDS;
  state.phase = 'play';
  state.goalTimer = 0;
  state.goalScorer = null;
  state.restart = null;
  state.charging = false;
  state.charge = 0;
  state.stats = { shots: 0, shotsSenja: 0, passes: 0, passesOk: 0, tackles: 0, saves: 0 };
  state.winner = null;
  state.active = state.players.find((p) => p.team === kickoffTeam && p.role === 'FW');
  state.ball.owner = state.active;
  state.ball.lastTouch = kickoffTeam;
  state.toast = { text: kickoffTeam === 'senja' ? 'KICK-OFF — SENJA FC' : 'KICK-OFF — ARUS FC', t: 2.2 };
  state.crowdJump = 0;
  state.confetti = [];
  state.kickoffGrace = 1.2; // opponents hold off briefly after kick-off
  state.arusShotCd = 0;
}

export function kickoff(state, team) {
  state.players = createPlayers(team);
  state.ball = createBall();
  state.phase = 'play';
  state.goalTimer = 0;
  state.goalScorer = null;
  state.restart = null;
  state.charging = false;
  state.charge = 0;
  state.active = state.players.find((p) => p.team === team && p.role === 'FW');
  state.ball.owner = state.active;
  state.ball.lastTouch = team;
  state.toast = { text: team === 'senja' ? 'KICK-OFF — SENJA FC' : 'KICK-OFF — ARUS FC', t: 2.2 };
  state.crowdJump = 0;
  state.confetti = [];
  state.kickoffGrace = 1.2; // opponents hold off briefly after kick-off
  state.arusShotCd = 0;
}

export function updateMatch(state, dt) {
  if (state.phase === 'goal') {
    state.goalTimer -= dt;
    if (state.goalTimer <= 0) {
      // The team that conceded kicks off again.
      kickoff(state, state.goalScorer === 'senja' ? 'arus' : 'senja');
    }
    return;
  }
  if (state.phase !== 'play') return;
  state.clock -= dt;
  if (state.clock <= 0) {
    state.clock = 0;
    endMatch(state);
  }
}

export function checkGoal(state) {
  const b = state.ball;
  if (b.owner || state.phase !== 'play') return;
  const p = PITCH;
  const inMouth = b.y > p.goalTop && b.y < p.goalBottom;
  if (!inMouth) return;
  if (b.x < p.x0 - 2) onGoal(state, 'arus'); // ARUS scores in SENJA's goal
  else if (b.x > p.x1 + 2) onGoal(state, 'senja');
}

export function onGoal(state, team) {
  state.score[team]++;
  state.phase = 'goal';
  state.goalTimer = 3.0;
  state.goalScorer = team;
  state.ball.vx = 0; state.ball.vy = 0;
  state.crowdJump = 1;
  state.confetti = [];
  state.sfx.goal();
  state.announce(`${team === 'senja' ? 'SENJA FC' : 'ARUS FC'} mencetak gol. Skor ${state.score.senja} - ${state.score.arus}.`);
}

export function endMatch(state) {
  state.phase = 'end';
  state.charging = false;
  const { senja, arus } = state.score;
  state.winner = senja > arus ? 'senja' : arus > senja ? 'arus' : 'draw';
  state.sfx.whistle();
  const w = state.winner === 'draw' ? 'Hasil imbang' : `${state.winner === 'senja' ? 'SENJA FC' : 'ARUS FC'} menang`;
  state.announce(`Peluit akhir. ${w}, ${senja} - ${arus}. Tekan R untuk main lagi.`);
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}
