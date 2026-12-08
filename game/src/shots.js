// Deterministic scenes for the maker's own screenshots: shots.json names a
// scene and a seed, this file stages that exact moment of a match — kickoff,
// a home attack, the second goal going in, and the full-time whistle — so the
// pictures in screenshots/ are real renders of the game's own code, framed at
// their best, and the same every time.

import { GOAL_DEPTH, GOAL_WIDTH, MATCH_SECONDS, PITCH } from './config.js';
import { PHASE, pitchCentre } from './world.js';

const CENTRE_Y = PITCH.y + PITCH.height / 2;

export function parseShotRequest(search) {
  const params = new URLSearchParams(search);
  const shot = params.get('shot');
  if (!shot) return null;
  return { shot, seed: Number(params.get('seed') ?? 1) || 1 };
}

function find(state, teamId, role, nth = 0) {
  return state.players.filter((p) => p.teamId === teamId && p.role === role)[nth];
}

function place(player, x, y, faceX = 1, faceY = 0) {
  player.x = x;
  player.y = y;
  player.vx = 0;
  player.vy = 0;
  player.facing = { x: faceX, y: faceY };
}

function scatterConfetti(state, goalX) {
  const rng = state.rng;
  const colours = ['#ffd23f', '#e2483d', '#14a08e', '#ffffff', '#5b8dd9'];
  for (let i = 0; i < 70; i++) {
    state.confetti.push({
      x: goalX + rng.range(-30, 30),
      y: CENTRE_Y + rng.range(-GOAL_WIDTH / 2, GOAL_WIDTH / 2),
      vx: rng.range(-70, 70),
      vy: rng.range(-190, -40),
      size: rng.range(3, 6),
      color: rng.pick(colours),
      life: rng.range(1.2, 2.4),
      spin: rng.range(0, Math.PI * 2),
    });
  }
}

export function applyShotScene(state, name) {
  state.time = 3.2;
  const centre = pitchCentre();
  if (name === 'kickoff') {
    state.clock = MATCH_SECONDS;
    return; // createMatch already staged this: ball on the spot, 0-0, banner up
  }
  if (name === 'attack') {
    state.phase = PHASE.PLAY;
    state.clock = 83;
    state.score.home = 1;
    const striker = find(state, 'home', 'FWD');
    place(striker, 872, 402, 1, 0.12);
    striker.stamina = 0.72;
    place(find(state, 'home', 'MID'), 742, 288, 1, 0.3);
    place(find(state, 'home', 'DEF', 0), 452, 268, 1, 0);
    place(find(state, 'home', 'DEF', 1), 468, 556, 1, 0);
    place(find(state, 'home', 'GK'), PITCH.x + 22, CENTRE_Y, 1, 0);
    place(find(state, 'away', 'GK'), PITCH.x + PITCH.width - 20, CENTRE_Y + 16, -1, 0);
    place(find(state, 'away', 'DEF', 0), 986, 348, -1, 0.25);
    place(find(state, 'away', 'DEF', 1), 1016, 486, -1, -0.2);
    place(find(state, 'away', 'MID'), 826, 528, -0.6, -0.8);
    place(find(state, 'away', 'FWD'), 596, 428, -1, 0.1);
    state.ball.owner = striker;
    state.ball.x = striker.x + 24;
    state.ball.y = striker.y + 3;
    state.ball.trail = [
      { x: 838, y: 398, z: 0 }, { x: 850, y: 400, z: 0 }, { x: 861, y: 401, z: 0 },
    ];
    state.controlled = striker;
    striker.isHuman = true;
    return;
  }
  if (name === 'goal') {
    state.phase = PHASE.GOAL;
    state.phaseTime = 0.9;
    state.clock = 47;
    state.score.home = 2;
    state.lastScorer = 'home';
    state.crowdExcitement = 1;
    const scorer = find(state, 'home', 'FWD');
    place(scorer, 1032, 388, 1, 0);
    state.lastTouch = scorer;
    place(find(state, 'home', 'MID'), 906, 300, 1, 0.2);
    place(find(state, 'home', 'DEF', 0), 470, 280, 1, 0);
    place(find(state, 'home', 'DEF', 1), 486, 540, 1, 0);
    place(find(state, 'home', 'GK'), PITCH.x + 22, CENTRE_Y, 1, 0);
    place(find(state, 'away', 'GK'), PITCH.x + PITCH.width - 34, CENTRE_Y + 74, -0.4, 0.9);
    place(find(state, 'away', 'DEF', 0), 1006, 330, -1, 0.3);
    place(find(state, 'away', 'DEF', 1), 1030, 500, -1, -0.3);
    place(find(state, 'away', 'MID'), 838, 470, -1, 0);
    place(find(state, 'away', 'FWD'), 640, 350, -1, 0);
    state.ball.owner = null;
    state.ball.x = PITCH.x + PITCH.width + GOAL_DEPTH - 13;
    state.ball.y = CENTRE_Y + 14;
    scatterConfetti(state, PITCH.x + PITCH.width + GOAL_DEPTH / 2);
    return;
  }
  if (name === 'fulltime') {
    state.phase = PHASE.FULLTIME;
    state.phaseTime = 1;
    state.clock = 0;
    state.score.home = 2;
    state.score.away = 1;
    state.ball.owner = null;
    state.ball.x = centre.x;
    state.ball.y = centre.y;
    place(find(state, 'home', 'FWD'), 700, 330, 0.3, 0.9);
    place(find(state, 'home', 'MID'), 560, 470, -0.5, 0.4);
    place(find(state, 'away', 'FWD'), 760, 520, -0.8, -0.3);
    place(find(state, 'away', 'MID'), 900, 300, 0.4, -0.8);
    for (const player of state.players) player.stamina = 0.55;
  }
}
