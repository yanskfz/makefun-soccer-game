// The step of the world: players run where their brains (or the human) told
// them, kicks are struck, the ball rolls, rises, bounces off posts and walls,
// keepers catch, defenders steal, and goals are registered with confetti.

import {
  BALL_FRICTION, BALL_RADIUS, DRIBBLE_PUSH, GOAL_DEPTH, GOAL_PAUSE_SECONDS,
  GOAL_WIDTH, KICKOFF_PAUSE_SECONDS, PASS_SPEED, PITCH, PLAYER_RADIUS,
  SHOT_BASE_SPEED, SHOT_EXTRA_SPEED, STEAL_RANGE, WALK_SPEED,
} from './config.js';
import { PHASE, ownGoalX, pitchCentre, resetKickoff } from './world.js';
import { topSpeed } from './ai.js';

const CENTRE_Y = PITCH.y + PITCH.height / 2;

function clampPlayerToPitch(player) {
  const inMouthBand = Math.abs(player.y - CENTRE_Y) < GOAL_WIDTH / 2 + 14;
  const extra = inMouthBand ? GOAL_DEPTH - 8 : 0;
  player.x = Math.max(PITCH.x - extra + 4, Math.min(PITCH.x + PITCH.width + extra - 4, player.x));
  player.y = Math.max(PITCH.y + PLAYER_RADIUS - 2, Math.min(PITCH.y + PITCH.height - PLAYER_RADIUS + 2, player.y));
}

function stepPlayer(state, player, dt) {
  player.kickCooldown = Math.max(0, player.kickCooldown - dt);
  player.stealCooldown = Math.max(0, player.stealCooldown - dt);
  player.stun = Math.max(0, player.stun - dt);
  const intent = player.intent;
  const moving = Math.hypot(intent.moveX, intent.moveY) > 0.01;
  const sprinting = moving && intent.sprint && player.stamina > 0.04 && player.stun <= 0;
  const speed = player.stun > 0 ? 0 : (sprinting ? topSpeed(player) : WALK_SPEED);
  const wantX = player.stun > 0 ? 0 : intent.moveX * speed;
  const wantY = player.stun > 0 ? 0 : intent.moveY * speed;
  const accel = 1500 * dt;
  player.vx += Math.max(-accel, Math.min(accel, wantX - player.vx));
  player.vy += Math.max(-accel, Math.min(accel, wantY - player.vy));
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  const pace = Math.hypot(player.vx, player.vy);
  player.stride += pace * dt * 0.055;
  if (sprinting && pace > 40) player.stamina = Math.max(0, player.stamina - 0.26 * dt);
  else player.stamina = Math.min(1, player.stamina + (pace > 40 ? 0.07 : 0.13) * dt);
  if (pace > 24) {
    player.facing = { x: player.vx / pace, y: player.vy / pace };
  }
  clampPlayerToPitch(player);
}

function separatePlayers(state) {
  const players = state.players;
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const min = PLAYER_RADIUS * 2 - 2;
      if (dist > 0.01 && dist < min) {
        const push = (min - dist) / 2;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
        clampPlayerToPitch(a);
        clampPlayerToPitch(b);
      }
    }
  }
}

function strikeBall(state, player, kick) {
  const ball = state.ball;
  let angle;
  let speed;
  let lift = 0;
  if (kick.kind === 'pass' && kick.target) {
    const target = kick.target;
    const dist = Math.hypot(target.x - ball.x, target.y - ball.y);
    const lead = Math.min(0.45, dist / PASS_SPEED) * 0.85;
    angle = Math.atan2(target.y + target.vy * lead - ball.y, target.x + target.vx * lead - ball.x);
    speed = Math.max(330, Math.min(680, dist * 2.3));
    lift = dist > 300 ? 130 : 0;
  } else if (kick.kind === 'clear') {
    angle = kick.angle;
    speed = 720;
    lift = 320;
  } else { // shoot
    angle = kick.angle;
    speed = SHOT_BASE_SPEED + kick.power * SHOT_EXTRA_SPEED;
    lift = kick.power > 0.5 ? (kick.power - 0.5) * 640 : 0;
  }
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.vz = lift;
  ball.z = 0;
  ball.owner = null;
  ball.heldTime = 0;
  player.kickCooldown = 0.45;
  state.lastTouch = player;
  if (state.onKick) state.onKick();
}

function spawnConfetti(state, goalX) {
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

function registerGoal(state, scorerTeamId, goalX) {
  state.score[scorerTeamId] += 1;
  state.lastScorer = scorerTeamId;
  state.phase = PHASE.GOAL;
  state.phaseTime = 0;
  state.crowdExcitement = 1;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.vz = 0;
  spawnConfetti(state, goalX);
  if (state.onGoal) state.onGoal(scorerTeamId);
}

function stepBall(state, dt) {
  const ball = state.ball;
  if (ball.owner) {
    ball.heldTime += dt;
    const owner = ball.owner;
    ball.x = owner.x + owner.facing.x * DRIBBLE_PUSH;
    ball.y = owner.y + owner.facing.y * DRIBBLE_PUSH;
    ball.vx = owner.vx;
    ball.vy = owner.vy;
    ball.z = 0;
    ball.vz = 0;
    return;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const keep = Math.pow(BALL_FRICTION, dt);
  ball.vx *= keep;
  ball.vy *= keep;
  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= 1650 * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = Math.abs(ball.vz) > 150 ? -ball.vz * 0.42 : 0;
    }
  }
  // Posts: a small hard circle at each corner of each mouth.
  for (const lineX of [PITCH.x, PITCH.x + PITCH.width]) {
    for (const postY of [CENTRE_Y - GOAL_WIDTH / 2, CENTRE_Y + GOAL_WIDTH / 2]) {
      const dx = ball.x - lineX;
      const dy = ball.y - postY;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.01 && dist < BALL_RADIUS + 5 && ball.z < 30) {
        const nx = dx / dist;
        const ny = dy / dist;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx = (ball.vx - 2 * dot * nx) * 0.72;
          ball.vy = (ball.vy - 2 * dot * ny) * 0.72;
          ball.x = lineX + nx * (BALL_RADIUS + 5);
          ball.y = postY + ny * (BALL_RADIUS + 5);
        }
      }
    }
  }
  // Touchlines: the ball bounces back into play (indoor rules keep it live).
  if (ball.y < PITCH.y + BALL_RADIUS) { ball.y = PITCH.y + BALL_RADIUS; ball.vy = Math.abs(ball.vy) * 0.72; }
  if (ball.y > PITCH.y + PITCH.height - BALL_RADIUS) {
    ball.y = PITCH.y + PITCH.height - BALL_RADIUS;
    ball.vy = -Math.abs(ball.vy) * 0.72;
  }
  // Goal lines: inside the mouth it is a goal, outside it the wall keeps it
  // live. Goals only register while the ball is in play — during the goal
  // celebration the ball rests in the net and must not score again.
  const inMouth = Math.abs(ball.y - CENTRE_Y) < GOAL_WIDTH / 2 - 2;
  if (state.phase === PHASE.PLAY && ball.x < PITCH.x - GOAL_DEPTH + BALL_RADIUS + 4 && inMouth) {
    registerGoal(state, 'away', PITCH.x - GOAL_DEPTH / 2);
    return;
  }
  if (state.phase === PHASE.PLAY && ball.x > PITCH.x + PITCH.width + GOAL_DEPTH - BALL_RADIUS - 4 && inMouth) {
    registerGoal(state, 'home', PITCH.x + PITCH.width + GOAL_DEPTH / 2);
    return;
  }
  if (!inMouth || ball.z > 46) {
    if (ball.x < PITCH.x + BALL_RADIUS) { ball.x = PITCH.x + BALL_RADIUS; ball.vx = Math.abs(ball.vx) * 0.72; }
    if (ball.x > PITCH.x + PITCH.width - BALL_RADIUS) {
      ball.x = PITCH.x + PITCH.width - BALL_RADIUS;
      ball.vx = -Math.abs(ball.vx) * 0.72;
    }
  } else {
    // Rolling through the mouth plane but not yet deep enough: let it travel.
    if (ball.x < PITCH.x - GOAL_DEPTH + BALL_RADIUS) ball.x = PITCH.x - GOAL_DEPTH + BALL_RADIUS;
    if (ball.x > PITCH.x + PITCH.width + GOAL_DEPTH - BALL_RADIUS) {
      ball.x = PITCH.x + PITCH.width + GOAL_DEPTH - BALL_RADIUS;
    }
  }
  // Trail for fast balls, so a rising shot reads at speed.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 300) {
    ball.trail.unshift({ x: ball.x, y: ball.y, z: ball.z });
    if (ball.trail.length > 12) ball.trail.pop();
  } else if (ball.trail.length > 0) {
    ball.trail.pop();
  }
}

function resolvePossession(state, dt) {
  const ball = state.ball;
  if (state.phase !== PHASE.PLAY) return;
  if (ball.owner) {
    // Pressing: a defender who stays in steal range for half a second wins it.
    if (ball.heldTime > 0.4) {
      for (const foe of state.players) {
        if (foe.teamId === ball.owner.teamId || foe.role === 'GK') continue;
        if (foe.stealCooldown > 0 || foe.stun > 0) { foe.pressTime = 0; continue; }
        const dist = Math.hypot(foe.x - ball.owner.x, foe.y - ball.owner.y);
        if (dist < STEAL_RANGE) {
          foe.pressTime += dt;
          if (foe.pressTime > 0.5) {
            const beaten = ball.owner;
            ball.owner = foe;
            ball.heldTime = 0;
            beaten.kickCooldown = 0.6;
            beaten.pressTime = 0;
            foe.stealCooldown = 1.4;
            foe.kickCooldown = 0.3;
            foe.pressTime = 0;
            break;
          }
        } else foe.pressTime = Math.max(0, foe.pressTime - dt * 2);
      }
    }
    return;
  }
  if (ball.z > 30) return; // a ball in the air belongs to nobody yet
  let closest = null;
  let closestDist = Infinity;
  for (const player of state.players) {
    if (player.kickCooldown > 0 || player.stun > 0) continue;
    const dist = Math.hypot(player.x - ball.x, player.y - ball.y);
    if (dist < closestDist) { closestDist = dist; closest = player; }
  }
  if (!closest || closestDist > PLAYER_RADIUS + BALL_RADIUS + 3) return;
  const speed = Math.hypot(ball.vx, ball.vy);
  const nearOwnGoal = Math.abs(ball.x - ownGoalX(closest.teamId)) < 130
    && Math.abs(ball.y - CENTRE_Y) < GOAL_WIDTH;
  if (closest.role === 'GK' && nearOwnGoal && speed < 1150) {
    // Keepers read shots early: even a fully charged strike (max 1140) can be
    // held if the keeper has got himself onto its line in time.
    ball.owner = closest; // the catch: he holds it, then punts from his hands
    ball.heldTime = 0;
    ball.vx = 0; ball.vy = 0;
    closest.thinkTime = 0.5;
    return;
  }
  if (speed < 470) {
    ball.owner = closest;
    ball.heldTime = 0;
    ball.vx = 0; ball.vy = 0;
    closest.kickCooldown = 0.1;
    return;
  }
  // Too hot to trap: it deflects off the player who got in the way.
  const nx = (ball.x - closest.x) / (closestDist || 1);
  const ny = (ball.y - closest.y) / (closestDist || 1);
  const dot = ball.vx * nx + ball.vy * ny;
  ball.vx = (ball.vx - 2 * dot * nx) * 0.45;
  ball.vy = (ball.vy - 2 * dot * ny) * 0.45;
  closest.kickCooldown = 0.3;
}

export function stepMatch(state, dt) {
  state.time += dt;
  state.phaseTime += dt;
  if (state.phase === PHASE.KICKOFF && state.phaseTime >= KICKOFF_PAUSE_SECONDS) {
    state.phase = PHASE.PLAY;
    state.phaseTime = 0;
    if (state.onWhistle) state.onWhistle();
  }
  if (state.phase === PHASE.GOAL && state.phaseTime >= GOAL_PAUSE_SECONDS) {
    resetKickoff(state, state.lastScorer === 'home' ? 'away' : 'home');
  }
  if (state.phase === PHASE.PLAY) {
    state.clock = Math.max(0, state.clock - dt);
    if (state.clock <= 0) {
      state.phase = PHASE.FULLTIME;
      state.phaseTime = 0;
      // The whistle ends it: nobody keeps running on a stale instruction.
      for (const player of state.players) {
        player.intent = { moveX: 0, moveY: 0, sprint: false };
        player.wantKick = null;
      }
      if (state.onWhistle) state.onWhistle();
    }
  }
  for (const player of state.players) stepPlayer(state, player, dt);
  separatePlayers(state);
  for (const player of state.players) {
    if (player.wantKick) {
      if (state.ball.owner === player && state.phase === PHASE.PLAY) strikeBall(state, player, player.wantKick);
      player.wantKick = null;
    }
  }
  stepBall(state, dt);
  resolvePossession(state, dt);
  // Confetti falls whatever the phase, and the crowd settles back down.
  for (const bit of state.confetti) {
    bit.vy += 340 * dt;
    bit.x += bit.vx * dt;
    bit.y += bit.vy * dt;
    bit.spin += dt * 5;
    bit.life -= dt;
  }
  state.confetti = state.confetti.filter((bit) => bit.life > 0);
  const ballNearGoal = Math.min(
    Math.abs(state.ball.x - PITCH.x),
    Math.abs(state.ball.x - (PITCH.x + PITCH.width)),
  ) < 250;
  const settle = ballNearGoal ? 0.55 : 0.25;
  state.crowdExcitement += (settle - state.crowdExcitement) * Math.min(1, dt * 0.8);
}
