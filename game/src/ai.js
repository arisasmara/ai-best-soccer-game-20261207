// ai.js — how every player who is not under human control plays.
// One job per function: the goalkeeper, the carrier, the support runs,
// the press, and the chase for a loose ball.

import {
  PITCH, PITCH_CY, GOAL_MOUTH_HALF, TEAMS, GK_REACTION_TIME,
} from './config.js';
import { shootBall, passBall } from './world.js';

/** Steer a player toward a point; stand still once there. */
function setMove(player, tx, ty, sprint) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 10) {
    player.moveX = 0;
    player.moveY = 0;
  } else {
    player.moveX = dx / d;
    player.moveY = dy / d;
  }
  player.wantSprint = !!sprint;
}

/** The goal the team defends, and the one it attacks. */
function ownGoalX(team) {
  return team === 0 ? PITCH.x : PITCH.x + PITCH.w;
}
function attackGoalX(team) {
  return team === 0 ? PITCH.x + PITCH.w : PITCH.x;
}

/** The goalkeeper: hold the line, track the ball, dive at an incoming shot. */
function goalkeeperMove(world, gk) {
  const ball = world.ball;
  const homeX = ownGoalX(gk.team) + (gk.team === 0 ? 30 : -30);
  const homeY = PITCH_CY + Math.max(-GOAL_MOUTH_HALF - 20,
    Math.min(GOAL_MOUTH_HALF + 20, ball.y - PITCH_CY)) * 0.7;
  // A loose ball near the box is the keeper's to collect.
  if (!ball.owner) {
    const d = Math.hypot(ball.x - gk.x, ball.y - gk.y);
    const ballSpeed = Math.hypot(ball.vx, ball.vy);
    if (d < 130 && ballSpeed < 420 && ball.z < 20) {
      setMove(gk, ball.x + ball.vx * 0.2, ball.y + ball.vy * 0.2, true);
      return;
    }
  }
  // A fast ball heading for this goal: dive to cut it off — after a beat
  // to react, and never quite to the perfect spot.
  if (!ball.owner && ball.z < 40 && ball.flightTime > GK_REACTION_TIME) {
    const towardGoal = gk.team === 0 ? ball.vx < -260 : ball.vx > 260;
    const nearGoal = Math.abs(ball.x - ownGoalX(gk.team)) < 380;
    if (towardGoal && nearGoal) {
      const t = (ownGoalX(gk.team) - ball.x) / (ball.vx || 1);
      const interceptY = ball.y + ball.vy * Math.max(0, t) + (ball.shotError || 0);
      setMove(gk, ownGoalX(gk.team) + (gk.team === 0 ? 14 : -14),
        Math.max(PITCH_CY - GOAL_MOUTH_HALF - 30,
          Math.min(PITCH_CY + GOAL_MOUTH_HALF + 30, interceptY)), true);
      return;
    }
  }
  setMove(gk, homeX, homeY, false);
}

/** The carrier: drive at goal, shoot when close, pass when pressed. */
function carrierMove(world, p) {
  const ball = world.ball;
  const goalX = attackGoalX(p.team);
  const goalY = PITCH_CY;
  const dx = goalX - p.x;
  const dy = goalY - p.y;
  const distGoal = Math.hypot(dx, dy);

  // Nearest opponent breathing down their neck?
  let nearestDef = null;
  let nearestD = Infinity;
  for (const o of world.players) {
    if (o.team === p.team) continue;
    const d = Math.hypot(o.x - p.x, o.y - p.y);
    if (d < nearestD) {
      nearestD = d;
      nearestDef = o;
    }
  }
  // Pressed and a teammate is open: pass instead of forcing it.
  if (nearestD < 48 && p.kickCooldown <= 0) {
    let bestMate = null;
    let bestSpace = -1;
    for (const mate of world.players) {
      if (mate.team !== p.team || mate === p || mate.isGK) continue;
      let space = Infinity;
      for (const o of world.players) {
        if (o.team === p.team) continue;
        space = Math.min(space, Math.hypot(o.x - mate.x, o.y - mate.y));
      }
      if (space > bestSpace) {
        bestSpace = space;
        bestMate = mate;
      }
    }
    if (bestMate && bestSpace > 70) {
      passBall(world, p,
        bestMate.x + bestMate.vx * 0.25,
        bestMate.y + bestMate.vy * 0.25);
      return;
    }
  }
  // In range: shoot at the far corner of the mouth.
  if (distGoal < 300 && p.kickCooldown <= 0) {
    const aimY = PITCH_CY + (world.rng() - 0.5) * GOAL_MOUTH_HALF * 1.2;
    shootBall(world, p, goalX - p.x, aimY - p.y);
    return;
  }
  // Dribble at goal, sidestepping the nearest defender.
  let mx = dx / (distGoal || 1);
  let my = dy / (distGoal || 1);
  if (nearestDef && nearestD < 100) {
    const awayX = p.x - nearestDef.x;
    const awayY = p.y - nearestDef.y;
    const al = Math.hypot(awayX, awayY) || 1;
    const push = (100 - nearestD) / 100;
    mx += (awayX / al) * push * 0.7;
    my += (awayY / al) * push * 0.7;
    const ml = Math.hypot(mx, my) || 1;
    mx /= ml;
    my /= ml;
  }
  p.moveX = mx;
  p.moveY = my;
  p.wantSprint = distGoal > 340 && p.stamina > 40 && nearestD > 60;
}

/** A teammate of the carrier: push into space ahead of the ball. */
function supportMove(world, p) {
  const ball = world.ball;
  const dir = TEAMS[p.team].attackDir;
  const lane = p.role === 'FW' ? 170 : p.role === 'MF' ? 110 : 40;
  const lateral = p.num % 2 === 0 ? -90 : 90;
  const tx = Math.max(PITCH.x + 30,
    Math.min(PITCH.x + PITCH.w - 30, ball.x + dir * lane));
  const ty = Math.max(PITCH.y + 30,
    Math.min(PITCH.y + PITCH.h - 30, ball.y * 0.4 + (p.homeY + lateral) * 0.6));
  setMove(p, tx, ty, false);
}

/** Defending: the nearest presses the carrier, the second gets goal-side
 *  to cut the lane, and the rest hold a goal-side shape. */
function defendMove(world, p, carrier) {
  const mates = world.players
    .filter((m) => m.team === p.team && !m.isGK)
    .map((m) => ({ m, d: Math.hypot(m.x - carrier.x, m.y - carrier.y) }))
    .sort((a, b) => a.d - b.d);
  const rank = mates.findIndex((e) => e.m === p);
  if (rank === 0) {
    // Press, aiming well ahead of the carrier to cut them off, not chase them.
    setMove(p, carrier.x + carrier.vx * 0.45, carrier.y + carrier.vy * 0.45, true);
    return;
  }
  if (rank === 1) {
    // Second defender: get goal-side of the carrier, ahead toward our goal.
    const goalX = ownGoalX(p.team);
    const dirToGoal = goalX > carrier.x ? 1 : -1;
    setMove(p, carrier.x + dirToGoal * 110, carrier.y, true);
    return;
  }
  const goalX = ownGoalX(p.team);
  const tx = (p.homeX * 0.6 + (goalX * 0.25 + carrier.x * 0.75) * 0.4);
  const ty = (p.homeY * 0.6 + carrier.y * 0.4);
  setMove(p, tx, ty, false);
}

/** A loose ball: the nearest chases it, the rest hold their shape. */
function looseMove(world, p) {
  const ball = world.ball;
  const mates = world.players
    .filter((m) => m.team === p.team && !m.isGK)
    .map((m) => ({ m, d: Math.hypot(m.x - ball.x, m.y - ball.y) }))
    .sort((a, b) => a.d - b.d);
  const chasing = mates.length > 0 && mates[0].m === p;
  if (chasing) {
    setMove(p, ball.x + ball.vx * 0.25, ball.y + ball.vy * 0.25, true);
    return;
  }
  const tx = p.homeX * 0.8 + ball.x * 0.2;
  const ty = p.homeY * 0.8 + ball.y * 0.2;
  setMove(p, tx, ty, false);
}

/** Steer every player the human is not controlling. */
export function decideMoves(world) {
  const owner = world.ball.owner;
  for (const p of world.players) {
    if (p === world.controlled) continue;
    if (p.isGK) {
      goalkeeperMove(world, p);
    } else if (owner && owner.team === p.team) {
      if (owner === p) carrierMove(world, p);
      else supportMove(world, p);
    } else if (owner) {
      defendMove(world, p, owner);
    } else {
      looseMove(world, p);
    }
  }
}
