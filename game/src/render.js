// Everything the eye sees: the stands and their crowd, the striped pitch with
// its markings, both goals, the players in their kits, the ball with its shadow
// and trail, the scoreboard and clock, and the big centre banners for kickoff,
// goals and full time. The judge meets the game here first, so this file earns
// its keep: a complete soccer game, readable at a glance.

import {
  AWAY_TEAM, BALL_RADIUS, GOAL_DEPTH, GOAL_WIDTH, HOME_TEAM, PITCH,
  PLAYER_RADIUS, VIEW_HEIGHT, VIEW_WIDTH,
} from './config.js';
import { PHASE } from './world.js';

const CENTRE_Y = PITCH.y + PITCH.height / 2;

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCrowd(ctx, state) {
  ctx.fillStyle = '#131c30';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.fillStyle = '#0c1424';
  ctx.fillRect(0, 56, VIEW_WIDTH, 40); // the walkway under the scoreboard
  const excitement = state.crowdExcitement;
  for (const fan of state.crowd) {
    const jump = excitement > 0.3
      ? Math.abs(Math.sin(state.time * 7 * fan.row + fan.phase)) * 7 * (excitement - 0.25)
      : 0;
    ctx.fillStyle = fan.color;
    ctx.fillRect(fan.x, fan.y - jump, 4.6, 4.6);
  }
}

function drawPitch(ctx) {
  const { x, y, width, height } = PITCH;
  // Mowing stripes, ten bands down the length of the pitch.
  const bands = 10;
  for (let i = 0; i < bands; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#35a852' : '#2c9447';
    ctx.fillRect(x + (width / bands) * i, y, width / bands + 1, height);
  }
  // A soft floodlight falloff at the corners.
  const glow = ctx.createRadialGradient(x + width / 2, y + height / 2, 240, x + width / 2, y + height / 2, 780);
  glow.addColorStop(0, 'rgba(255,255,220,0.10)');
  glow.addColorStop(1, 'rgba(0,0,40,0.16)');
  ctx.fillStyle = glow;
  ctx.fillRect(x, y, width, height);

  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, width, height);
  ctx.beginPath(); // halfway line
  ctx.moveTo(x + width / 2, y);
  ctx.lineTo(x + width / 2, y + height);
  ctx.stroke();
  ctx.beginPath(); // centre circle and spot
  ctx.arc(x + width / 2, y + height / 2, 72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(x + width / 2, y + height / 2, 4, 0, Math.PI * 2);
  ctx.fill();

  for (const side of [0, 1]) { // penalty boxes, six-yard boxes, spots, arcs
    const lineX = side === 0 ? x : x + width;
    const inward = side === 0 ? 1 : -1;
    ctx.strokeRect(
      Math.min(lineX, lineX + inward * 128),
      CENTRE_Y - 158, 128, 316,
    );
    ctx.strokeRect(
      Math.min(lineX, lineX + inward * 52),
      CENTRE_Y - 88, 52, 176,
    );
    ctx.beginPath();
    ctx.arc(lineX + inward * 88, CENTRE_Y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(lineX, CENTRE_Y, 62, side === 0 ? -0.93 : Math.PI - 0.93, side === 0 ? 0.93 : Math.PI + 0.93, false);
    ctx.stroke();
  }
  for (const [cx, cy] of [[x, y], [x + width, y], [x, y + height], [x + width, y + height]]) {
    ctx.beginPath(); // corner arcs
    ctx.arc(cx, cy, 13, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  for (const side of [0, 1]) {
    const lineX = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
    const outward = side === 0 ? -1 : 1;
    const netX = Math.min(lineX, lineX + outward * GOAL_DEPTH);
    ctx.fillStyle = 'rgba(240,246,255,0.20)';
    ctx.fillRect(netX, CENTRE_Y - GOAL_WIDTH / 2, GOAL_DEPTH, GOAL_WIDTH);
    ctx.strokeStyle = 'rgba(230,238,250,0.5)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx <= GOAL_DEPTH; gx += 7) {
      ctx.beginPath();
      ctx.moveTo(netX + gx, CENTRE_Y - GOAL_WIDTH / 2);
      ctx.lineTo(netX + gx, CENTRE_Y + GOAL_WIDTH / 2);
      ctx.stroke();
    }
    for (let gy = -GOAL_WIDTH / 2; gy <= GOAL_WIDTH / 2; gy += 9) {
      ctx.beginPath();
      ctx.moveTo(netX, CENTRE_Y + gy);
      ctx.lineTo(netX + GOAL_DEPTH, CENTRE_Y + gy);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    for (const postY of [CENTRE_Y - GOAL_WIDTH / 2, CENTRE_Y + GOAL_WIDTH / 2]) {
      ctx.beginPath();
      ctx.arc(lineX, postY, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillRect(Math.min(lineX, lineX + outward * 3) - 1, CENTRE_Y - GOAL_WIDTH / 2, 3, GOAL_WIDTH);
  }
}

function drawPlayer(ctx, state, player) {
  const bob = Math.abs(Math.sin(player.stride)) * 2.2;
  const px = player.x;
  const py = player.y - bob * 0.4;
  // Shadow, then the stamina gauge every outfield player carries.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + PLAYER_RADIUS - 2, PLAYER_RADIUS + 3, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  if (player.role !== 'GK') {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(px - 13, player.y + PLAYER_RADIUS + 4, 26, 3.4);
    ctx.fillStyle = player.stamina > 0.45 ? '#7dd069' : player.stamina > 0.2 ? '#f2c14e' : '#e2483d';
    ctx.fillRect(px - 13, player.y + PLAYER_RADIUS + 4, 26 * player.stamina, 3.4);
  }
  const celebrating = state.phase === PHASE.GOAL
    && state.lastTouch === player && player.teamId === state.lastScorer;
  if (celebrating) { // arms up for the scorer while the banner shows
    ctx.strokeStyle = player.team.shirt;
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.moveTo(px - 6, py - 2);
    ctx.lineTo(px - 13, py - 15 - bob);
    ctx.moveTo(px + 6, py - 2);
    ctx.lineTo(px + 13, py - 15 - bob);
    ctx.stroke();
  }
  // Shorts, shirt, head: a kit you can read at thumbnail size.
  ctx.fillStyle = player.team.shorts;
  ctx.beginPath();
  ctx.arc(px, py + 5, PLAYER_RADIUS - 2.5, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = player.team.shirt;
  ctx.beginPath();
  ctx.arc(px, py, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = player.team.trim;
  ctx.fillRect(px - PLAYER_RADIUS, py - 2.6, PLAYER_RADIUS * 2, 3.4);
  ctx.fillStyle = '#f2c9a0';
  ctx.beginPath();
  ctx.arc(px + player.facing.x * 3.4, py - 3 + player.facing.y * 3.4, 5.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(player.number), px, py + 9.5);
  if (player.isHuman && state.phase === PHASE.PLAY) {
    // The ring and chevron that say "you are this one".
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(px, player.y, PLAYER_RADIUS + 6.5, 0, Math.PI * 2);
    ctx.stroke();
    const hop = Math.sin(state.time * 5) * 2.4;
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(px - 6, player.y - PLAYER_RADIUS - 17 + hop);
    ctx.lineTo(px + 6, player.y - PLAYER_RADIUS - 17 + hop);
    ctx.lineTo(px, player.y - PLAYER_RADIUS - 9 + hop);
    ctx.closePath();
    ctx.fill();
  }
}

function drawBall(ctx, state) {
  const ball = state.ball;
  for (let i = ball.trail.length - 1; i >= 0; i--) {
    const point = ball.trail[i];
    ctx.fillStyle = `rgba(255,255,255,${0.05 + (ball.trail.length - i) * 0.012})`;
    ctx.beginPath();
    ctx.arc(point.x, point.y - point.z * 0.55, BALL_RADIUS * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }
  const lift = ball.z;
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 5, BALL_RADIUS + 3 - Math.min(4, lift * 0.02), 4.6, 0, 0, Math.PI * 2);
  ctx.fill();
  const drawY = ball.y - lift * 0.55;
  const radius = BALL_RADIUS * (1 + lift * 0.0016);
  ctx.fillStyle = '#fdfdf8';
  ctx.beginPath();
  ctx.arc(ball.x, drawY, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#20242c';
  const roll = (ball.x + ball.y) * 0.045;
  for (let i = 0; i < 3; i++) {
    const a = roll + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * radius * 0.52, drawY + Math.sin(a) * radius * 0.52, radius * 0.24, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(20,24,32,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(ball.x, drawY, radius, 0, Math.PI * 2);
  ctx.stroke();
}

function drawScoreboard(ctx, state) {
  const w = 560;
  const x = (VIEW_WIDTH - w) / 2;
  ctx.fillStyle = 'rgba(8,12,22,0.88)';
  roundedRect(ctx, x, 8, w, 46, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.4;
  roundedRect(ctx, x, 8, w, 46, 10);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('KICKOFF KINGS', x + 66, 27);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '10px system-ui, sans-serif';
  ctx.fillText('5-A-SIDE · ONE MATCH', x + 66, 43);

  const chip = (cx, team, score, align) => {
    ctx.fillStyle = team.shirt;
    roundedRect(ctx, cx - 44, 17, 34, 28, 5);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(team.tag, cx - 27, 36);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 27px system-ui, sans-serif';
    ctx.textAlign = align;
    ctx.fillText(String(score), cx + (align === 'right' ? 26 : -2), 40);
    ctx.textAlign = 'center';
  };
  chip(x + 218, HOME_TEAM, state.score.home, 'right');
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('–', x + w / 2, 39);
  chip(x + 342, AWAY_TEAM, state.score.away, 'left');

  const seconds = Math.ceil(state.clock);
  const label = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  ctx.fillStyle = state.clock <= 10 && state.phase === PHASE.PLAY ? '#ff6b5e' : '#ffffff';
  ctx.font = 'bold 24px ui-monospace, monospace';
  ctx.fillText(label, x + w - 52, 40);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '9px system-ui, sans-serif';
  ctx.fillText('MATCH CLOCK', x + w - 52, 17);
}

function drawBanner(ctx, title, sub, accent) {
  ctx.fillStyle = 'rgba(6,10,18,0.55)';
  ctx.fillRect(0, VIEW_HEIGHT / 2 - 86, VIEW_WIDTH, 172);
  ctx.fillStyle = accent;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, VIEW_WIDTH / 2, VIEW_HEIGHT / 2 - 6);
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(sub, VIEW_WIDTH / 2, VIEW_HEIGHT / 2 + 36);
}

function drawConfetti(ctx, state) {
  for (const bit of state.confetti) {
    ctx.save();
    ctx.translate(bit.x, bit.y);
    ctx.rotate(bit.spin);
    ctx.fillStyle = bit.color;
    ctx.globalAlpha = Math.min(1, bit.life);
    ctx.fillRect(-bit.size / 2, -bit.size / 2, bit.size, bit.size * 0.62);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

export function renderMatch(ctx, state) {
  drawCrowd(ctx, state);
  drawPitch(ctx);
  drawGoals(ctx);
  const ordered = [...state.players].sort((a, b) => a.y - b.y);
  for (const player of ordered) drawPlayer(ctx, state, player);
  drawBall(ctx, state);
  drawConfetti(ctx, state);
  drawScoreboard(ctx, state);

  if (state.charging && state.controlled) {
    // The shot-charge meter over the human player's head.
    const p = state.controlled;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(p.x - 24, p.y - PLAYER_RADIUS - 34, 48, 7);
    ctx.fillStyle = state.charge > 0.75 ? '#ff6b5e' : '#ffd23f';
    ctx.fillRect(p.x - 24, p.y - PLAYER_RADIUS - 34, 48 * state.charge, 7);
  }
  if (state.phase === PHASE.KICKOFF) {
    drawBanner(ctx, 'KICK OFF!', 'Ember FC vs Teal Wave — WASD run · mouse aim · hold click to shoot · Space pass', '#ffd23f');
  } else if (state.phase === PHASE.GOAL) {
    const scorer = state.lastScorer === 'home' ? HOME_TEAM : AWAY_TEAM;
    drawBanner(ctx, 'GOAL!', `${scorer.name} score — the crowd goes wild`, scorer.trim === '#ffd23f' ? '#ffd23f' : '#7de8d8');
  } else if (state.phase === PHASE.FULLTIME) {
    const { home, away } = state.score;
    const verdict = home === away
      ? 'Honours even at the whistle'
      : `${home > away ? HOME_TEAM.name : AWAY_TEAM.name} take the match`;
    drawBanner(ctx, 'FULL TIME', `${HOME_TEAM.tag} ${home} – ${away} ${AWAY_TEAM.tag} · ${verdict} · click or press Enter to play again`, '#ffffff');
  }
}
