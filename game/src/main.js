// Kickoff Kings — the boot and the heartbeat: build the match, wire the human
// to one Ember FC player at a time, run the fixed-step loop of brains, control
// and physics, and paint every frame. With ?shot=<scene> in the address it
// stages one frozen moment instead, for the maker's screenshots.

import { BALL_RADIUS, PLAYER_RADIUS, STEAL_RANGE, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { createRng } from './random.js';
import { createInput } from './input.js';
import { createMatch, nearestPlayer, PHASE } from './world.js';
import { decideActions } from './ai.js';
import { stepMatch } from './physics.js';
import { renderMatch } from './render.js';
import { playGoalCheer, playKick, playWhistle, unlockAudio } from './audio.js';
import { applyShotScene, parseShotRequest } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const shotRequest = parseShotRequest(window.location.search);

let seed = shotRequest ? shotRequest.seed : (Date.now() % 100000) + 1;
let state = null;
let slideCooldown = 0;

function wireMatch() {
  state.onGoal = () => playGoalCheer();
  state.onWhistle = () => playWhistle(state.phase === PHASE.FULLTIME);
  state.onKick = () => playKick(0.6);
}

function freshMatch() {
  state = createMatch(createRng(seed));
  wireMatch();
}

freshMatch();
const input = createInput(canvas);
canvas.addEventListener('pointerdown', unlockAudio);
window.addEventListener('keydown', unlockAudio);

if (shotRequest) {
  applyShotScene(state, shotRequest.shot);
  renderMatch(ctx, state);
  window.__shotReady = true;
} else {
  requestAnimationFrame(loop);
}

// The human wears the boots of the Ember player who matters most right now:
// the carrier when Ember have the ball, else the outfielder nearest it.
function pickControlled() {
  const ball = state.ball;
  let choice = null;
  if (ball.owner && ball.owner.teamId === 'home' && ball.owner.role !== 'GK') {
    choice = ball.owner;
  } else {
    choice = nearestPlayer(state, ball, (p) => p.teamId === 'home' && p.role !== 'GK');
  }
  if (state.controlled !== choice) {
    if (state.controlled) state.controlled.isHuman = false;
    state.controlled = choice;
    if (choice) choice.isHuman = true;
    state.charging = false;
    state.charge = 0;
  }
  return choice;
}

function bestPassMate(player, aim) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of state.players) {
    if (mate.teamId !== 'home' || mate === player || mate.role === 'GK') continue;
    const dx = mate.x - player.x;
    const dy = mate.y - player.y;
    const dist = Math.hypot(dx, dy) || 1;
    const toward = (dx / dist) * aim.x + (dy / dist) * aim.y;
    const score = toward * 2 + (dx > 0 ? 0.35 : 0) - dist * 0.0006;
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  return best;
}

function controlHuman(dt) {
  const player = pickControlled();
  if (!player) return;
  const move = input.moveVector();
  player.intent.moveX = move.x;
  player.intent.moveY = move.y;
  player.intent.sprint = input.sprinting();
  const ball = state.ball;
  const mouse = input.mouse;
  const aim = { x: mouse.x - player.x, y: mouse.y - player.y };
  const aimLength = Math.hypot(aim.x, aim.y) || 1;
  aim.x /= aimLength;
  aim.y /= aimLength;

  if (ball.owner === player) {
    player.facing = aim; // the carrier faces where the human is aiming
    if (mouse.down) {
      state.charging = true;
      state.charge = Math.min(1, state.charge + dt / 0.72);
    } else if (state.charging) {
      state.charging = false;
      player.wantKick = {
        kind: 'shoot',
        angle: Math.atan2(aim.y, aim.x),
        power: 0.25 + state.charge * 0.75,
      };
      playKick(state.charge);
      state.charge = 0;
    }
    if (input.takePass()) {
      const mate = bestPassMate(player, aim);
      if (mate) {
        player.wantKick = { kind: 'pass', target: mate };
        playKick(0.35);
      }
    }
  } else {
    state.charging = false;
    state.charge = 0;
    input.takePass();
    // A slide: E, or a click while defending, lunges the boots at the ball.
    slideCooldown = Math.max(0, slideCooldown - dt);
    const wantsSlide = input.takeSlide() || (mouse.down && slideCooldown <= 0);
    if (wantsSlide && ball.owner && ball.owner.teamId === 'away') {
      slideCooldown = 1.1;
      const dist = Math.hypot(ball.x - player.x, ball.y - player.y);
      if (dist < 150) {
        player.vx = ((ball.x - player.x) / (dist || 1)) * 590;
        player.vy = ((ball.y - player.y) / (dist || 1)) * 590;
        player.stun = 0.12;
        if (dist < STEAL_RANGE + PLAYER_RADIUS) {
          ball.owner = player;
          ball.heldTime = 0;
          player.kickCooldown = 0.25;
        }
      }
    }
  }
}

let lastStamp = 0;
let lastStatus = '';
function loop(stamp) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.033, lastStamp ? (stamp - lastStamp) / 1000 : 0.016);
  lastStamp = stamp;
  // A restart tap only counts at full time; drain the queue every frame so a
  // click made during play can never fire a stale restart later.
  const restartAsked = input.takeRestart();
  if (restartAsked && state.phase === PHASE.FULLTIME) {
    seed = (Date.now() % 100000) + 1;
    freshMatch();
  }
  if (state.phase === PHASE.PLAY) {
    decideActions(state, dt);
    controlHuman(dt);
  }
  stepMatch(state, dt / 2);
  stepMatch(state, dt / 2);
  renderMatch(ctx, state);
  const line = `Ember FC ${state.score.home}, Teal Wave ${state.score.away}, `
    + `${Math.ceil(state.clock)} seconds left, phase ${state.phase}`;
  if (line !== lastStatus) {
    lastStatus = line;
    status.textContent = line;
  }
}

export { VIEW_WIDTH, VIEW_HEIGHT, BALL_RADIUS };
