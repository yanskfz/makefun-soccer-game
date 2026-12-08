// Kickoff Kings — every constant the match is built from: the view, the pitch,
// the two teams, the timing of a match and the feel of the ball.

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 800;

// The pitch sits inside the stands; the scoreboard lives in the band above it.
export const PITCH = { x: 120, y: 132, width: 1040, height: 576 };
export const GOAL_WIDTH = 170; // the mouth of each goal, centred on the goal line
export const GOAL_DEPTH = 30; // how far the net box sticks out beyond the line

export const MATCH_SECONDS = 120; // one two-minute match, then full time
export const KICKOFF_PAUSE_SECONDS = 1.15; // held at the centre spot before play
export const GOAL_PAUSE_SECONDS = 2.6; // celebration time after a goal

export const PLAYER_RADIUS = 13;
export const BALL_RADIUS = 8;

export const WALK_SPEED = 252; // px/s for a player at full stride
export const SPRINT_SPEED = 336; // px/s while sprinting, paid for in stamina
export const GK_SPEED = 300;
export const DRIBBLE_PUSH = PLAYER_RADIUS + BALL_RADIUS + 3; // ball rides this far ahead
export const BALL_FRICTION = 0.42; // fraction of ball speed kept after one second... see physics
export const PASS_SPEED = 560;
export const SHOT_BASE_SPEED = 520;
export const SHOT_EXTRA_SPEED = 620; // added at full charge
export const STEAL_RANGE = 30;

// Ember FC play left to right in their red; Teal Wave defend the other goal.
export const HOME_TEAM = {
  id: 'home',
  name: 'EMBER FC',
  tag: 'EMB',
  shirt: '#e2483d',
  trim: '#ffd23f',
  shorts: '#57130d',
  socks: '#f5efe0',
};

export const AWAY_TEAM = {
  id: 'away',
  name: 'TEAL WAVE',
  tag: 'WAV',
  shirt: '#14a08e',
  trim: '#eafaf7',
  shorts: '#0a3d37',
  socks: '#123c36',
};

// Formation slots in unit pitch space: u runs from a team's own goal (0) to the
// other goal (1), v from the top touchline (0) to the bottom one (1).
export const FORMATION = [
  { role: 'GK', u: 0.045, v: 0.5 },
  { role: 'DEF', u: 0.26, v: 0.26 },
  { role: 'DEF', u: 0.26, v: 0.74 },
  { role: 'MID', u: 0.47, v: 0.5 },
  { role: 'FWD', u: 0.68, v: 0.44 },
];
