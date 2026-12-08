// The match state: two five-a-side teams on the pitch, one ball, a score, a
// clock and the crowd in the stands. Everything the other modules read or move
// lives here, created fresh for each match.

import {
  AWAY_TEAM, BALL_RADIUS, FORMATION, GOAL_WIDTH, HOME_TEAM, MATCH_SECONDS,
  PITCH, PLAYER_RADIUS,
} from './config.js';

export const PHASE = {
  KICKOFF: 'kickoff',
  PLAY: 'play',
  GOAL: 'goal',
  FULLTIME: 'fulltime',
};

// Where a formation slot sits on the real pitch for a team. Home play left to
// right; away are mirrored on both axes so the two shapes face each other.
export function slotPosition(teamId, slot) {
  const u = teamId === 'home' ? slot.u : 1 - slot.u;
  const v = teamId === 'home' ? slot.v : 1 - slot.v;
  return { x: PITCH.x + u * PITCH.width, y: PITCH.y + v * PITCH.height };
}

// +1 when the team attacks the right-hand goal, -1 for the left-hand one.
export function attackDirection(teamId) {
  return teamId === 'home' ? 1 : -1;
}

// The x of the goal line a team attacks (the far one) or defends (its own).
export function attackedGoalX(teamId) {
  return teamId === 'home' ? PITCH.x + PITCH.width : PITCH.x;
}
export function ownGoalX(teamId) {
  return teamId === 'home' ? PITCH.x : PITCH.x + PITCH.width;
}
export function pitchCentre() {
  return { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2 };
}

function makePlayer(team, slot, number, rng) {
  const pos = slotPosition(team.id, slot);
  return {
    team,
    teamId: team.id,
    role: slot.role,
    slot,
    number,
    x: pos.x,
    y: pos.y,
    vx: 0,
    vy: 0,
    facing: { x: attackDirection(team.id), y: 0 },
    stamina: 1,
    kickCooldown: 0,
    stealCooldown: 0,
    pressTime: 0,
    stun: 0,
    stride: rng.range(0, Math.PI * 2), // dealt from the match seed, never Math.random
    intent: { moveX: 0, moveY: 0, sprint: false },
    wantKick: null,
    thinkTime: 0,
  };
}

// The crowd: a fixed grid of dots in the stands around the pitch, each with its
// own colour and bounce phase, dealt once from the match seed.
function makeCrowd(rng) {
  const colours = ['#f2c14e', '#e2483d', '#14a08e', '#e8e4da', '#5b8dd9', '#d97b29', '#b565a7'];
  const crowd = [];
  const dot = (x, y) => crowd.push({
    x, y,
    color: rng.pick(colours),
    phase: rng.range(0, Math.PI * 2),
    row: rng.range(0.85, 1.15),
  });
  for (let x = 26; x < 1254; x += 17) { // top stands, above the scoreboard band
    for (let y = 76; y < 112; y += 15) dot(x + rng.range(-3, 3), y + rng.range(-2, 2));
  }
  for (let x = 26; x < 1254; x += 17) { // bottom stands
    for (let y = PITCH.y + PITCH.height + 18; y < 788; y += 15) dot(x + rng.range(-3, 3), y + rng.range(-2, 2));
  }
  for (let y = 140; y < 700; y += 16) { // side stands
    for (let x = 22; x < 96; x += 17) dot(x + rng.range(-2, 2), y + rng.range(-3, 3));
    for (let x = 1168; x < 1242; x += 17) dot(x + rng.range(-2, 2), y + rng.range(-3, 3));
  }
  return crowd;
}

export function createMatch(rng) {
  const state = {
    rng,
    time: 0,
    phase: PHASE.KICKOFF,
    phaseTime: 0,
    clock: MATCH_SECONDS,
    score: { home: 0, away: 0 },
    players: [],
    ball: null,
    crowd: makeCrowd(rng),
    crowdExcitement: 0.25,
    confetti: [],
    lastScorer: null,
    controlled: null,
    charge: 0,
    charging: false,
  };
  for (const team of [HOME_TEAM, AWAY_TEAM]) {
    FORMATION.forEach((slot, i) => state.players.push(makePlayer(team, slot, i + 1, rng)));
  }
  state.ball = {
    x: 0, y: 0, vx: 0, vy: 0, z: 0, vz: 0,
    owner: null, heldTime: 0, trail: [],
  };
  resetKickoff(state, 'home');
  return state;
}

// Everyone back to their slots, the ball on the centre spot with the team that
// is to restart, and the match held in the kickoff phase for a beat.
export function resetKickoff(state, restartTeamId) {
  for (const player of state.players) {
    const pos = slotPosition(player.teamId, player.slot);
    player.x = pos.x;
    player.y = pos.y;
    player.vx = 0;
    player.vy = 0;
    player.facing = { x: attackDirection(player.teamId), y: 0 };
    player.stamina = Math.min(1, player.stamina + 0.35);
    player.kickCooldown = 0;
    player.stealCooldown = 0;
    player.pressTime = 0;
    player.stun = 0;
    player.wantKick = null;
    player.intent = { moveX: 0, moveY: 0, sprint: false };
  }
  const centre = pitchCentre();
  const taker = state.players.find((p) => p.teamId === restartTeamId && p.role === 'MID');
  taker.x = centre.x - attackDirection(restartTeamId) * (PLAYER_RADIUS + BALL_RADIUS + 6);
  taker.y = centre.y;
  taker.facing = { x: attackDirection(restartTeamId), y: 0 };
  Object.assign(state.ball, {
    x: centre.x, y: centre.y, vx: 0, vy: 0, z: 0, vz: 0,
    owner: taker, heldTime: 0, trail: [],
  });
  state.phase = PHASE.KICKOFF;
  state.phaseTime = 0;
  state.charge = 0;
  state.charging = false;
}

export function playersOf(state, teamId) {
  return state.players.filter((p) => p.teamId === teamId);
}

export function nearestPlayer(state, point, filter) {
  let best = null;
  let bestDist = Infinity;
  for (const player of state.players) {
    if (filter && !filter(player)) continue;
    const d = Math.hypot(player.x - point.x, player.y - point.y);
    if (d < bestDist) { bestDist = d; best = player; }
  }
  return best;
}
