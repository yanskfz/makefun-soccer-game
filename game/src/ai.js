// The computer players' brains: goalkeepers guard their line, carriers dribble,
// pass under pressure and shoot in range, team-mates make supporting runs and
// the defending side presses the ball. Decisions are re-thought a few times a
// second per player, so the match feels alive rather than scripted.

import {
  GOAL_WIDTH, PITCH, PLAYER_RADIUS, SPRINT_SPEED, STEAL_RANGE, WALK_SPEED,
} from './config.js';
import {
  attackedGoalX, attackDirection, nearestPlayer, ownGoalX, playersOf, slotPosition,
} from './world.js';

function moveToward(player, tx, ty, sprint = false) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 6) {
    player.intent.moveX = 0;
    player.intent.moveY = 0;
    player.intent.sprint = false;
    return dist;
  }
  player.intent.moveX = dx / dist;
  player.intent.moveY = dy / dist;
  player.intent.sprint = sprint && dist > 90;
  return dist;
}

function slotShiftedByBall(state, player) {
  // A team's shape breathes with the ball: slots lean toward wherever play is.
  const ballU = (state.ball.x - PITCH.x) / PITCH.width;
  const ballV = (state.ball.y - PITCH.y) / PITCH.height;
  const u = player.teamId === 'home' ? ballU : 1 - ballU;
  const shifted = {
    u: Math.min(0.95, Math.max(0.05, player.slot.u + (u - 0.5) * 0.55)),
    v: Math.min(0.92, Math.max(0.08, player.slot.v + (ballV - 0.5) * 0.22)),
  };
  return slotPosition(player.teamId, shifted);
}

function bestPassTarget(state, carrier) {
  const dir = attackDirection(carrier.teamId);
  let best = null;
  let bestScore = -Infinity;
  for (const mate of playersOf(state, carrier.teamId)) {
    if (mate === carrier || mate.role === 'GK') continue;
    const forward = (mate.x - carrier.x) * dir;
    let openness = Infinity;
    for (const foe of playersOf(state, carrier.teamId === 'home' ? 'away' : 'home')) {
      openness = Math.min(openness, Math.hypot(foe.x - mate.x, foe.y - mate.y));
    }
    const score = forward * 0.9 + openness * 1.1 - Math.abs(mate.y - carrier.y) * 0.12;
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  return best;
}

function decideCarrier(state, player, dt) {
  const rng = state.rng;
  const dir = attackDirection(player.teamId);
  const goalX = attackedGoalX(player.teamId);
  const goalY = PITCH.y + PITCH.height / 2;
  const distGoal = Math.hypot(goalX - player.x, goalY - player.y);
  const presser = nearestPlayer(state, player, (p) => p.teamId !== player.teamId && p.role !== 'GK');
  const pressDist = presser ? Math.hypot(presser.x - player.x, presser.y - player.y) : Infinity;

  player.thinkTime -= dt;
  if (player.thinkTime <= 0) {
    player.thinkTime = 0.22;
    if (distGoal < 330 && rng.chance(distGoal < 210 ? 0.75 : 0.4)) {
      // Shoot at the far corner from the keeper, with a little of the rng in it.
      const keeper = playersOf(state, player.teamId === 'home' ? 'away' : 'home')
        .find((p) => p.role === 'GK');
      const farSide = keeper && keeper.y < goalY ? 1 : -1;
      const aimY = goalY + farSide * GOAL_WIDTH * rng.range(0.18, 0.34);
      player.wantKick = {
        kind: 'shoot',
        angle: Math.atan2(aimY - player.y, goalX - player.x),
        power: Math.min(1, 0.55 + (330 - distGoal) / 400),
      };
      return;
    }
    if (pressDist < 78 || (distGoal > 560 && rng.chance(0.3))) {
      const target = bestPassTarget(state, player);
      if (target) {
        player.wantKick = { kind: 'pass', target };
        return;
      }
    }
  }

  // Dribble at the goal, bending away from the nearest defender.
  let aimX = goalX;
  let aimY = goalY + Math.sin(state.time * 0.7 + player.number) * 60;
  if (presser && pressDist < 120) {
    const away = player.y < presser.y ? -1 : 1;
    aimY = player.y + away * 130;
    aimX = player.x + dir * 160;
  }
  const sprint = pressDist > 130 && player.stamina > 0.35;
  moveToward(player, aimX, aimY, sprint);
}

function decideGoalkeeper(state, player, dt) {
  const ball = state.ball;
  const dir = attackDirection(player.teamId); // the way this keeper's team attacks
  const lineX = ownGoalX(player.teamId) - dir * 16; // just in front of his own line
  const centreY = PITCH.y + PITCH.height / 2;
  if (ball.owner === player) {
    player.thinkTime -= dt;
    if (player.thinkTime <= 0) {
      player.thinkTime = 0.5;
      // Punt it long toward the far wing, away from the press.
      const wingY = ball.y < centreY ? PITCH.y + PITCH.height * 0.78 : PITCH.y + PITCH.height * 0.22;
      player.wantKick = {
        kind: 'clear',
        angle: Math.atan2(wingY - player.y, (PITCH.x + PITCH.width / 2) - player.x),
        power: 0.9,
      };
    }
    moveToward(player, lineX, centreY);
    return;
  }
  const ballComing = !ball.owner
    && Math.abs(ball.x - ownGoalX(player.teamId)) < 130
    && Math.abs(ball.y - centreY) < GOAL_WIDTH;
  if (ballComing) { // rush a loose ball rolling at his goal
    moveToward(player, ball.x, ball.y, true);
    return;
  }
  const guardY = Math.max(centreY - GOAL_WIDTH * 0.62, Math.min(centreY + GOAL_WIDTH * 0.62, ball.y));
  moveToward(player, lineX, guardY, Math.abs(ball.y - player.y) > 120);
}

export function decideActions(state, dt) {
  const ball = state.ball;
  const carrier = ball.owner;
  for (const player of state.players) {
    if (player.isHuman || player.stun > 0) continue;
    if (player.role === 'GK') { decideGoalkeeper(state, player, dt); continue; }
    if (carrier === player) { decideCarrier(state, player, dt); continue; }

    if (carrier && carrier.teamId === player.teamId) {
      // Team-mate of the carrier: hold the shape, leaned toward the ball.
      const target = slotShiftedByBall(state, player);
      moveToward(player, target.x, target.y, false);
      continue;
    }
    if (carrier) {
      // Defending: the nearest two close the carrier down, the rest fall back.
      const defenders = playersOf(state, player.teamId)
        .filter((p) => p.role !== 'GK')
        .sort((a, b) => Math.hypot(a.x - carrier.x, a.y - carrier.y)
          - Math.hypot(b.x - carrier.x, b.y - carrier.y));
      if (defenders[0] === player) {
        moveToward(player, carrier.x, carrier.y, true);
      } else if (defenders[1] === player) {
        const gx = ownGoalX(player.teamId);
        moveToward(player, (carrier.x + gx) / 2, carrier.y, true);
      } else {
        const target = slotShiftedByBall(state, player);
        moveToward(player, target.x, target.y, false);
      }
      continue;
    }
    // Loose ball: each side's nearest outfielder goes for it, others hold shape.
    const chaser = nearestPlayer(state, ball, (p) => p.teamId === player.teamId && p.role !== 'GK');
    if (chaser === player) moveToward(player, ball.x, ball.y, true);
    else {
      const target = slotShiftedByBall(state, player);
      moveToward(player, target.x, target.y, false);
    }
  }
}

// Exported for the renderer and the human-control code, which both want to know
// how far a player may run this frame.
export function topSpeed(player) {
  return player.intent.sprint && player.stamina > 0.04 ? SPRINT_SPEED : WALK_SPEED;
}

export { STEAL_RANGE };
