// render.js — everything the eye sees: pitch, goals, players, ball, HUD,
// banners and confetti. It only reads the world; it never changes it.

import {
  CANVAS_W, CANVAS_H, SCOREBAR_H, PITCH, PITCH_CX, PITCH_CY,
  GOAL_MOUTH_HALF, GOAL_DEPTH, PLAYER_RADIUS, BALL_RADIUS,
  MATCH_SECONDS, TEAMS, COLORS,
} from './config.js';

/** Clock as M:SS from seconds left. */
export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** The striped green pitch and every white marking on it. */
function drawPitch(ctx) {
  const stripes = 10;
  const stripeW = PITCH.w / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? COLORS.pitchA : COLORS.pitchB;
    ctx.fillRect(PITCH.x + i * stripeW, PITCH.y, stripeW + 1, PITCH.h);
  }
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 3;
  // Boundary.
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH_CX, PITCH.y);
  ctx.lineTo(PITCH_CX, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH_CX, PITCH_CY, 92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = COLORS.line;
  ctx.beginPath();
  ctx.arc(PITCH_CX, PITCH_CY, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, goal areas and spots, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(
      side === 0 ? x0 : x0 - 168, PITCH_CY - 168, 168, 336,
    );
    ctx.strokeRect(
      side === 0 ? x0 : x0 - 64, PITCH_CY - 104, 64, 208,
    );
    ctx.beginPath();
    ctx.arc(x0 + dir * 112, PITCH_CY, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Corner arcs.
  ctx.lineWidth = 2;
  for (const [cx, cy, a0, a1] of [
    [PITCH.x, PITCH.y, 0, Math.PI / 2],
    [PITCH.x + PITCH.w, PITCH.y, Math.PI / 2, Math.PI],
    [PITCH.x + PITCH.w, PITCH.y + PITCH.h, Math.PI, Math.PI * 1.5],
    [PITCH.x, PITCH.y + PITCH.h, Math.PI * 1.5, Math.PI * 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 18, a0, a1);
    ctx.stroke();
  }
}

/** The two goals: white posts and a net box outside the pitch. */
function drawGoals(ctx) {
  for (const side of [0, 1]) {
    const lineX = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const outerX = side === 0 ? lineX - GOAL_DEPTH : lineX;
    // Net box.
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(outerX, PITCH_CY - GOAL_MOUTH_HALF, GOAL_DEPTH, GOAL_MOUTH_HALF * 2);
    ctx.strokeStyle = COLORS.net;
    ctx.lineWidth = 1;
    for (let gx = outerX; gx <= outerX + GOAL_DEPTH; gx += 8) {
      ctx.beginPath();
      ctx.moveTo(gx, PITCH_CY - GOAL_MOUTH_HALF);
      ctx.lineTo(gx, PITCH_CY + GOAL_MOUTH_HALF);
      ctx.stroke();
    }
    for (let gy = PITCH_CY - GOAL_MOUTH_HALF; gy <= PITCH_CY + GOAL_MOUTH_HALF; gy += 8) {
      ctx.beginPath();
      ctx.moveTo(outerX, gy);
      ctx.lineTo(outerX + GOAL_DEPTH, gy);
      ctx.stroke();
    }
    // Posts.
    ctx.fillStyle = COLORS.post;
    ctx.fillRect(lineX - 3, PITCH_CY - GOAL_MOUTH_HALF - 3, 6, 8);
    ctx.fillRect(lineX - 3, PITCH_CY + GOAL_MOUTH_HALF - 5, 6, 8);
  }
}

/** One player: shirt circle, number, facing tick; the human's has a ring. */
function drawPlayer(ctx, world, p) {
  const team = TEAMS[p.team];
  // Soft shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + PLAYER_RADIUS * 0.75, PLAYER_RADIUS * 0.9, PLAYER_RADIUS * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring.
  if (p === world.controlled) {
    ctx.strokeStyle = COLORS.controlledRing;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_RADIUS + 5, 0, Math.PI * 2);
    ctx.stroke();
    // Stamina bar above the controlled player.
    const bw = 36;
    const bx = p.x - bw / 2;
    const by = p.y - PLAYER_RADIUS - 14;
    ctx.fillStyle = COLORS.staminaBg;
    ctx.fillRect(bx, by, bw, 5);
    ctx.fillStyle = p.stamina < 25 ? COLORS.staminaLow : COLORS.staminaFill;
    ctx.fillRect(bx, by, bw * (p.stamina / 100), 5);
  }
  // Shirt.
  ctx.fillStyle = p.isGK ? team.gkShirt : team.shirt;
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Facing tick.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x + p.faceX * (PLAYER_RADIUS - 3), p.y + p.faceY * (PLAYER_RADIUS - 3));
  ctx.lineTo(p.x + p.faceX * (PLAYER_RADIUS + 4), p.y + p.faceY * (PLAYER_RADIUS + 4));
  ctx.stroke();
  // Shirt number.
  ctx.fillStyle = p.isGK ? '#1c1c1c' : team.number;
  ctx.font = 'bold 11px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + 0.5);
}

function drawPlayers(ctx, world) {
  for (const p of world.players) drawPlayer(ctx, world, p);
}

/** The ball: motion trail, ground shadow, white with dark patches. */
function drawBall(ctx, world) {
  const b = world.ball;
  // Trail, oldest faintest.
  for (let i = 0; i < b.trail.length; i++) {
    const t = b.trail[i];
    const a = (i / b.trail.length) * 0.30;
    ctx.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(t.x, t.y, BALL_RADIUS * (0.4 + 0.6 * (i / b.trail.length)), 0, Math.PI * 2);
    ctx.fill();
  }
  // Ground shadow shrinks as the ball rises.
  const shadowScale = Math.max(0.45, 1 - b.z / 160);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 3, BALL_RADIUS * shadowScale, BALL_RADIUS * 0.45 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  // The ball itself, lifted by its height.
  const by = b.y - b.z;
  ctx.fillStyle = COLORS.ball;
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(b.x, by, BALL_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Dark patches, a pentagon and its neighbours.
  ctx.fillStyle = COLORS.ballPatch;
  ctx.beginPath();
  ctx.arc(b.x, by, 2.6, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.5;
    ctx.beginPath();
    ctx.arc(b.x + Math.cos(a) * 5.4, by + Math.sin(a) * 5.4, 1.7, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The top bar: team names, score, and the match clock. */
function drawScoreboard(ctx, world) {
  ctx.fillStyle = COLORS.scorebar;
  ctx.fillRect(0, 0, CANVAS_W, SCOREBAR_H);
  ctx.textBaseline = 'middle';
  // Left team.
  ctx.textAlign = 'left';
  ctx.fillStyle = TEAMS[0].shirt;
  ctx.font = 'bold 24px Arial, sans-serif';
  ctx.fillText(TEAMS[0].name.toUpperCase(), 24, SCOREBAR_H / 2);
  // Right team.
  ctx.textAlign = 'right';
  ctx.fillStyle = TEAMS[1].shirt;
  ctx.fillText(TEAMS[1].name.toUpperCase(), CANVAS_W - 24, SCOREBAR_H / 2);
  // Score, centred on the clock.
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.scorebarText;
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.fillText(`${world.score[0]}  -  ${world.score[1]}`, CANVAS_W / 2 - 90, SCOREBAR_H / 2);
  // Clock.
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillText(formatClock(world.timeLeft), CANVAS_W / 2 + 110, SCOREBAR_H / 2);
  // Small label under the clock.
  ctx.font = '11px Arial, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fillText(`${MATCH_SECONDS / 60}-MIN MATCH`, CANVAS_W / 2 + 110, SCOREBAR_H - 12);
}

/** Confetti pieces, falling and spinning. */
function drawConfetti(ctx, world) {
  for (const c of world.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
    ctx.restore();
  }
}

/** The title screen: what the game is and how to play it. */
function drawTitleScreen(ctx, world) {
  ctx.fillStyle = 'rgba(8,20,12,0.62)';
  ctx.fillRect(0, SCOREBAR_H, CANVAS_W, CANVAS_H - SCOREBAR_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 58px Arial, sans-serif';
  ctx.fillText('KOMODO  vs  GARUDA', CANVAS_W / 2, 210);
  ctx.font = '22px Arial, sans-serif';
  ctx.fillStyle = COLORS.accent;
  ctx.fillText('5-a-side soccer  •  2-minute match  •  most goals wins', CANVAS_W / 2, 252);
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px Arial, sans-serif';
  const lines = [
    'WASD or Arrow keys — move your player (yellow ring)',
    'SHIFT — sprint (drains stamina, shown above your player)',
    'SPACE — shoot toward the mouse (aim with the mouse)',
    'MOUSE CLICK — pass toward the click',
    'M — mute sound    •    R — restart at full time',
  ];
  lines.forEach((line, i) => ctx.fillText(line, CANVAS_W / 2, 320 + i * 34));
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillStyle = COLORS.accent;
  ctx.fillText('Press ENTER or click to kick off', CANVAS_W / 2, 540);
}

/** The GOAL! banner with the scorer and the crowd's reaction. */
function drawGoalBanner(ctx, world) {
  ctx.fillStyle = 'rgba(8,20,12,0.35)';
  ctx.fillRect(0, SCOREBAR_H, CANVAS_W, CANVAS_H - SCOREBAR_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.banner;
  ctx.font = 'bold 92px Arial, sans-serif';
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = 8;
  ctx.strokeText('GOAL!', CANVAS_W / 2, 330);
  ctx.fillText('GOAL!', CANVAS_W / 2, 330);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.fillText(`${TEAMS[world.goalScorer].name} score!`, CANVAS_W / 2, 396);
  ctx.font = '22px Arial, sans-serif';
  ctx.fillStyle = COLORS.crowd;
  ctx.fillText(world.crowdText, CANVAS_W / 2, 436);
}

/** Full time: the final score and who won. */
function drawFullTime(ctx, world) {
  ctx.fillStyle = 'rgba(8,20,12,0.68)';
  ctx.fillRect(0, SCOREBAR_H, CANVAS_W, CANVAS_H - SCOREBAR_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 56px Arial, sans-serif';
  ctx.fillText('FULL TIME', CANVAS_W / 2, 230);
  ctx.font = 'bold 64px Arial, sans-serif';
  ctx.fillText(`${TEAMS[0].short}  ${world.score[0]} - ${world.score[1]}  ${TEAMS[1].short}`, CANVAS_W / 2, 320);
  const result = world.score[0] > world.score[1]
    ? 'Komodo FC win the match!'
    : world.score[1] > world.score[0]
      ? 'Garuda FC win the match!'
      : "It's a draw!";
  ctx.font = '28px Arial, sans-serif';
  ctx.fillStyle = COLORS.accent;
  ctx.fillText(result, CANVAS_W / 2, 392);
  ctx.fillStyle = '#ffffff';
  ctx.font = '22px Arial, sans-serif';
  ctx.fillText('Press R to play again', CANVAS_W / 2, 452);
}

/** The in-game help line, small and out of the way. */
function drawHelpLine(ctx) {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '13px Arial, sans-serif';
  ctx.fillText('WASD move  •  SHIFT sprint  •  SPACE shoot  •  CLICK pass  •  M mute', 44, CANVAS_H - 10);
}

/** Draw one frame of the game, whatever state it is in. */
export function drawGame(ctx, world) {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.fillStyle = '#17351d';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  drawScoreboard(ctx, world);
  drawPitch(ctx);
  drawGoals(ctx);
  drawPlayers(ctx, world);
  drawBall(ctx, world);
  drawConfetti(ctx, world);
  if (world.state === 'playing') drawHelpLine(ctx);
  if (world.state === 'title') drawTitleScreen(ctx, world);
  if (world.state === 'goal') drawGoalBanner(ctx, world);
  if (world.state === 'fulltime') drawFullTime(ctx, world);
}
