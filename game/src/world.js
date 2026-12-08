// world.js — the match itself: players, ball, physics, goals, kickoffs.
// No drawing and no input here; main.js drives it and ai.js steers the
// players that are not under human control.

import {
  PITCH, PITCH_CX, PITCH_CY, GOAL_MOUTH_HALF, GOAL_BAR_Z,
  MATCH_SECONDS, PLAYER_RADIUS, WALK_SPEED, SPRINT_SPEED,
  PLAYER_ACCEL, PLAYER_FRICTION, STAMINA_MAX, STAMINA_DRAIN,
  STAMINA_REGEN, STAMINA_MIN_TO_SPRINT, BALL_RADIUS, BALL_FRICTION,
  BALL_AIR_FRICTION, BALL_BOUNCE, BALL_GRAVITY, BALL_TRAP_SPEED,
  BALL_TRAP_RADIUS, BALL_BLOCK_RADIUS, GK_CATCH_RADIUS, PASS_SPEED,
  SHOT_SPEED, SHOT_RISE, KICK_COOLDOWN, STEAL_RADIUS, STEAL_TIME,
  GK_HOLD_TIME, GOAL_CELEBRATION, TEAMS, FORMATION, CONFETTI_COLORS,
  CANVAS_W, CANVAS_H, PROTECT_TIME, GK_FAST_BALL, GK_FAST_CATCH_RADIUS,
  GK_REACTION_TIME,
} from './config.js';

/** A small deterministic RNG (mulberry32) so a seed replays the same match. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CROWD_LINES = [
  'The crowd goes wild!',
  'What a strike!',
  'The fans are on their feet!',
  'A goal to remember!',
];

/** Where a formation slot stands, in pitch pixels. Team 1 mirrors team 0. */
export function formationPosition(team, slot) {
  const fx = team === 0 ? slot.fx : 1 - slot.fx;
  return {
    x: PITCH.x + fx * PITCH.w,
    y: PITCH.y + slot.fy * PITCH.h,
  };
}

function makePlayer(team, slot) {
  const pos = formationPosition(team, slot);
  return {
    team,
    role: slot.role,
    num: slot.num,
    x: pos.x,
    y: pos.y,
    homeX: pos.x,
    homeY: pos.y,
    vx: 0,
    vy: 0,
    moveX: 0,
    moveY: 0,
    wantSprint: false,
    stamina: STAMINA_MAX,
    faceX: TEAMS[team].attackDir,
    faceY: 0,
    kickCooldown: 0,
    stealTimer: 0,
    protectTimer: 0,
    gkHoldTimer: 0,
    isGK: slot.role === 'GK',
  };
}

/** A fresh match: title state, players on their kickoff spots, ball at centre. */
export function createWorld(seed) {
  const rng = mulberry32(seed);
  const players = [];
  for (let team = 0; team < 2; team++) {
    for (const slot of FORMATION) players.push(makePlayer(team, slot));
  }
  const world = {
    rng,
    elapsed: 0,
    state: 'title', // 'title' | 'playing' | 'goal' | 'fulltime'
    timeLeft: MATCH_SECONDS,
    score: [0, 0],
    players,
    ball: {
      x: PITCH_CX, y: PITCH_CY, z: 0,
      vx: 0, vy: 0, vz: 0,
      owner: null, trail: [], blockedBy: null, blockedUntil: 0,
      flightTime: 0, // seconds since the ball last became loose
      shotError: 0, // a fast shot's misjudged line, fixed for its flight
    },
    controlled: players[3], // Komodo's midfielder, nearest the centre at kickoff
    switchTimer: 0,
    goalTimer: 0,
    goalScorer: null,
    crowdText: '',
    confetti: [],
    kickoffTeam: 0,
    events: [],
  };
  resetKickoff(world, 0);
  world.state = 'title';
  return world;
}

/** Line everyone up and give the ball to the kicking-off team's striker. */
export function resetKickoff(world, kickoffTeam) {
  world.kickoffTeam = kickoffTeam;
  for (const p of world.players) {
    const pos = formationPosition(p.team, FORMATION.find((s) => s.num === p.num));
    p.x = pos.x;
    p.y = pos.y;
    p.vx = 0;
    p.vy = 0;
    p.moveX = 0;
    p.moveY = 0;
    p.stealTimer = 0;
    p.gkHoldTimer = 0;
    p.kickCooldown = 0;
    p.faceX = TEAMS[p.team].attackDir;
    p.faceY = 0;
    p.stamina = Math.max(p.stamina, 55);
  }
  const striker = world.players.find((p) => p.team === kickoffTeam && p.role === 'FW');
  world.ball.x = PITCH_CX;
  world.ball.y = PITCH_CY;
  world.ball.z = 0;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.vz = 0;
  world.ball.owner = striker;
  world.ball.trail.length = 0;
  world.ball.blockedBy = null;
  world.goalTimer = 0;
  world.goalScorer = null;
  chooseControlled(world, true);
}

/** Who the human plays: the carrier when Komodo has the ball, else the
 *  nearest Komodo outfield player to it, with a little stickiness. */
export function chooseControlled(world, force) {
  const ball = world.ball;
  const outfield = world.players.filter((p) => p.team === 0 && !p.isGK);
  if (ball.owner && ball.owner.team === 0 && !ball.owner.isGK) {
    world.controlled = ball.owner;
    return;
  }
  let best = outfield[0];
  let bestD = Infinity;
  for (const p of outfield) {
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (force) {
    world.controlled = best;
    return;
  }
  const curD = Math.hypot(world.controlled.x - ball.x, world.controlled.y - ball.y);
  if (best !== world.controlled && bestD + 40 < curD) world.controlled = best;
}

/** Give the ball to a player; it sticks to their feet from now on. */
export function givePossession(world, player) {
  world.ball.owner = player;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.vz = 0;
  world.ball.z = 0;
  world.ball.trail.length = 0;
  player.stealTimer = 0;
  player.protectTimer = PROTECT_TIME;
  world.ball.flightTime = 0;
  if (player.isGK) player.gkHoldTimer = GK_HOLD_TIME;
  if (player.team === 0) chooseControlled(world, true);
}

/** Knock the ball loose with a velocity, for steals, blocks and punts. */
export function looseBall(world, vx, vy, vz) {
  world.ball.owner = null;
  world.ball.vx = vx;
  world.ball.vy = vy;
  world.ball.vz = vz;
  world.ball.trail.length = 0;
  world.ball.flightTime = 0;
  // A fast shot is misjudged by a fixed amount for its whole flight.
  world.ball.shotError = Math.abs(vx) > GK_FAST_BALL ? (world.rng() - 0.5) * 36 : 0;
}

/** Shoot toward a direction: fast, and rising off the ground. */
export function shootBall(world, player, dirX, dirY) {
  if (world.ball.owner !== player || player.kickCooldown > 0) return false;
  const len = Math.hypot(dirX, dirY) || 1;
  looseBall(world, (dirX / len) * SHOT_SPEED, (dirY / len) * SHOT_SPEED, SHOT_RISE);
  player.kickCooldown = KICK_COOLDOWN;
  player.faceX = dirX / len;
  player.faceY = dirY / len;
  world.events.push({ type: 'kick' });
  return true;
}

/** Pass toward a point on the pitch, along the ground. */
export function passBall(world, player, tx, ty) {
  if (world.ball.owner !== player || player.kickCooldown > 0) return false;
  const dx = tx - player.x;
  const dy = ty - player.y;
  const len = Math.hypot(dx, dy) || 1;
  looseBall(world, (dx / len) * PASS_SPEED, (dy / len) * PASS_SPEED, 0);
  player.kickCooldown = KICK_COOLDOWN;
  player.faceX = dx / len;
  player.faceY = dy / len;
  world.events.push({ type: 'kick' });
  return true;
}

/** A goal when the ball crosses a goal line inside the mouth and under the bar. */
function detectGoal(world) {
  const b = world.ball;
  if (b.owner || b.z >= GOAL_BAR_Z) return -1;
  const inMouth = Math.abs(b.y - PITCH_CY) < GOAL_MOUTH_HALF;
  if (!inMouth) return -1;
  if (b.x - BALL_RADIUS < PITCH.x) return 1; // into Komodo's goal: Garuda score
  if (b.x + BALL_RADIUS > PITCH.x + PITCH.w) return 0; // into Garuda's goal: Komodo score
  return -1;
}

function celebrateGoal(world, team) {
  world.score[team] += 1;
  world.state = 'goal';
  world.goalTimer = GOAL_CELEBRATION;
  world.goalScorer = team;
  world.crowdText = CROWD_LINES[Math.floor(world.rng() * CROWD_LINES.length)];
  world.ball.owner = null;
  spawnConfetti(world, world.ball.x, world.ball.y, 150);
  world.events.push({ type: 'goal', team });
}

/** Confetti burst for a goal, in the scoring team's colours and the rest. */
export function spawnConfetti(world, x, y, n) {
  for (let i = 0; i < n; i++) {
    world.confetti.push({
      x: x + (world.rng() - 0.5) * 120,
      y: y + (world.rng() - 0.5) * 60,
      vx: (world.rng() - 0.5) * 260,
      vy: -world.rng() * 260 - 40,
      rot: world.rng() * Math.PI * 2,
      vr: (world.rng() - 0.5) * 12,
      w: 5 + world.rng() * 5,
      h: 3 + world.rng() * 4,
      color: CONFETTI_COLORS[Math.floor(world.rng() * CONFETTI_COLORS.length)],
      life: 1.6 + world.rng() * 1.2,
    });
  }
}

function updateConfetti(world, dt) {
  for (const c of world.confetti) {
    c.vy += 420 * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.rot += c.vr * dt;
    c.life -= dt;
  }
  world.confetti = world.confetti.filter((c) => c.life > 0 && c.y < CANVAS_H + 20);
}

function updatePlayers(world, dt) {
  for (const p of world.players) {
    if (p.kickCooldown > 0) p.kickCooldown -= dt;
    if (p.protectTimer > 0) p.protectTimer -= dt;
    const sprinting = p.wantSprint && p.stamina > 0;
    if (p.wantSprint && p.stamina > 0) {
      p.stamina = Math.max(0, p.stamina - STAMINA_DRAIN * dt);
    } else {
      p.stamina = Math.min(STAMINA_MAX, p.stamina + STAMINA_REGEN * dt);
    }
    const top = sprinting ? SPRINT_SPEED : WALK_SPEED;
    const wantX = p.moveX * top;
    const wantY = p.moveY * top;
    const accel = PLAYER_ACCEL * dt;
    p.vx += Math.max(-accel, Math.min(accel, wantX - p.vx));
    p.vy += Math.max(-accel, Math.min(accel, wantY - p.vy));
    if (p.moveX === 0 && p.moveY === 0) {
      const drag = Math.max(0, 1 - PLAYER_FRICTION * dt);
      p.vx *= drag;
      p.vy *= drag;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    const moving = Math.hypot(p.vx, p.vy) > 12;
    if (moving) {
      const len = Math.hypot(p.vx, p.vy);
      p.faceX = p.vx / len;
      p.faceY = p.vy / len;
    }
    // Players stay on the pitch.
    p.x = Math.max(PITCH.x + PLAYER_RADIUS, Math.min(PITCH.x + PITCH.w - PLAYER_RADIUS, p.x));
    p.y = Math.max(PITCH.y + PLAYER_RADIUS, Math.min(PITCH.y + PITCH.h - PLAYER_RADIUS, p.y));
    // A goalkeeper holding the ball punts it upfield after a beat.
    // A real clearance: fast and high, so it cannot be trapped at their feet.
    if (p.isGK && world.ball.owner === p) {
      p.gkHoldTimer -= dt;
      if (p.gkHoldTimer <= 0) {
        const dir = TEAMS[p.team].attackDir;
        const spread = (world.rng() - 0.5) * 260;
        looseBall(world, dir * 780, spread, 360);
        world.events.push({ type: 'kick' });
      }
    }
  }
  separatePlayers(world);
}

/** Players are solid: overlapping shirts push each other apart, so a
 *  defender can body a carrier instead of running straight through them. */
function separatePlayers(world) {
  const ps = world.players;
  const min = PLAYER_RADIUS * 2;
  for (let i = 0; i < ps.length; i++) {
    for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i];
      const b = ps[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
  for (const p of ps) {
    p.x = Math.max(PITCH.x + PLAYER_RADIUS, Math.min(PITCH.x + PITCH.w - PLAYER_RADIUS, p.x));
    p.y = Math.max(PITCH.y + PLAYER_RADIUS, Math.min(PITCH.y + PITCH.h - PLAYER_RADIUS, p.y));
  }
}

function updateBall(world, dt) {
  const b = world.ball;
  if (b.owner) {
    const o = b.owner;
    b.x = o.x + o.faceX * (PLAYER_RADIUS + BALL_RADIUS + 2);
    b.y = o.y + o.faceY * (PLAYER_RADIUS + BALL_RADIUS + 2);
    b.z = 0;
    b.vx = 0;
    b.vy = 0;
    b.vz = 0;
    return;
  }
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.z += b.vz * dt;
  b.vz -= BALL_GRAVITY * dt;
  b.flightTime += dt;
  if (b.z <= 0) {
    b.z = 0;
    if (b.vz < -160) b.vz = -b.vz * 0.4;
    else b.vz = 0;
  }
  const drag = Math.exp(-(b.z > 0 ? BALL_AIR_FRICTION : BALL_FRICTION) * dt);
  b.vx *= drag;
  b.vy *= drag;
  // Trail, for the ball to read at speed.
  b.trail.push({ x: b.x, y: b.y });
  if (b.trail.length > 10) b.trail.shift();

  const speed = Math.hypot(b.vx, b.vy);
  // Goal first, then the walls: outside the mouth the line plays like a wall.
  const scorer = detectGoal(world);
  if (scorer >= 0) {
    celebrateGoal(world, scorer);
    return;
  }
  if (b.x - BALL_RADIUS < PITCH.x) {
    b.x = PITCH.x + BALL_RADIUS;
    b.vx = Math.abs(b.vx) * BALL_BOUNCE;
  }
  if (b.x + BALL_RADIUS > PITCH.x + PITCH.w) {
    b.x = PITCH.x + PITCH.w - BALL_RADIUS;
    b.vx = -Math.abs(b.vx) * BALL_BOUNCE;
  }
  if (b.y - BALL_RADIUS < PITCH.y) {
    b.y = PITCH.y + BALL_RADIUS;
    b.vy = Math.abs(b.vy) * BALL_BOUNCE;
  }
  if (b.y + BALL_RADIUS > PITCH.y + PITCH.h) {
    b.y = PITCH.y + PITCH.h - BALL_RADIUS;
    b.vy = -Math.abs(b.vy) * BALL_BOUNCE;
  }

  // Traps, blocks and the goalkeeper's catch. A fast ball needs a real
  // reaction: the keeper must have had time to see it, and be right on it.
  const gks = world.players.filter((p) => p.isGK);
  for (const gk of gks) {
    const d = Math.hypot(gk.x - b.x, gk.y - b.y);
    const fast = speed > GK_FAST_BALL;
    const radius = fast ? GK_FAST_CATCH_RADIUS : GK_CATCH_RADIUS;
    const reacted = !fast || b.flightTime > GK_REACTION_TIME;
    if (d < radius && b.z < 30 && reacted) {
      givePossession(world, gk);
      world.events.push({ type: 'catch' });
      return;
    }
  }
  let best = null;
  let bestD = Infinity;
  for (const p of world.players) {
    if (p.isGK) continue;
    const d = Math.hypot(p.x - b.x, p.y - b.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (best && b.z < 14) {
    if (speed < BALL_TRAP_SPEED && bestD < BALL_TRAP_RADIUS) {
      givePossession(world, best);
      return;
    }
    if (speed >= BALL_TRAP_SPEED && bestD < BALL_BLOCK_RADIUS && world.ball.blockedBy !== best) {
      // A body-block: the shot deflects and dies.
      const nx = (b.x - best.x) / (bestD || 1);
      const ny = (b.y - best.y) / (bestD || 1);
      b.vx = nx * speed * 0.35 + (world.rng() - 0.5) * 80;
      b.vy = ny * speed * 0.35 + (world.rng() - 0.5) * 80;
      b.vz = 130;
      world.ball.blockedBy = best;
      world.ball.blockedUntil = world.elapsed + 0.4;
      world.events.push({ type: 'block' });
    }
  }
  if (world.ball.blockedBy && world.elapsed > world.ball.blockedUntil) {
    world.ball.blockedBy = null;
  }
}

/** An opponent glued to the carrier pops the ball loose. */
function updateSteal(world, dt) {
  const owner = world.ball.owner;
  if (!owner || owner.protectTimer > 0) return;
  let pressured = false;
  for (const p of world.players) {
    if (p.team === owner.team) continue;
    const d = Math.hypot(p.x - owner.x, p.y - owner.y);
    if (d < STEAL_RADIUS) {
      pressured = true;
      owner.stealTimer += dt;
      if (owner.stealTimer >= STEAL_TIME) {
        const dx = owner.x - p.x;
        const dy = owner.y - p.y;
        const len = Math.hypot(dx, dy) || 1;
        looseBall(world, (dx / len) * 150, (dy / len) * 150, 70);
        owner.stealTimer = 0;
        world.events.push({ type: 'steal' });
      }
      break;
    }
  }
  if (!pressured) owner.stealTimer = Math.max(0, owner.stealTimer - dt * 2);
}

/** One simulation step. Returns the events that happened (goal, whistle, ...). */
export function updateWorld(world, dt) {
  world.events.length = 0;
  if (world.state === 'goal') {
    world.goalTimer -= dt;
    updateConfetti(world, dt);
    if (world.goalTimer <= 0) {
      // The team that conceded kicks off.
      resetKickoff(world, 1 - world.goalScorer);
      world.state = 'playing';
    }
    return world.events;
  }
  if (world.state !== 'playing') return world.events;

  world.elapsed += dt;
  world.timeLeft -= dt;
  if (world.timeLeft <= 0) {
    world.timeLeft = 0;
    world.state = 'fulltime';
    world.events.push({ type: 'whistle' });
    return world.events;
  }
  updatePlayers(world, dt);
  updateBall(world, dt);
  updateSteal(world, dt);
  updateConfetti(world, dt);
  world.switchTimer -= dt;
  if (world.switchTimer <= 0) {
    world.switchTimer = 0.25;
    chooseControlled(world, false);
  }
  return world.events;
}
