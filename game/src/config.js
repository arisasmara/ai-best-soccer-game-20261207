// config.js — every number that shapes the match: pitch, teams, clock, physics.
// One place to tune the game; the other modules only read from here.

export const CANVAS_W = 1280;
export const CANVAS_H = 720;

// Scoreboard strip across the top of the canvas.
export const SCOREBAR_H = 56;

// The pitch lives below the scoreboard with a margin around it.
export const PITCH = { x: 40, y: 76, w: 1200, h: 624 };
export const PITCH_CX = PITCH.x + PITCH.w / 2;
export const PITCH_CY = PITCH.y + PITCH.h / 2;

// Goal mouths are centered on the pitch's vertical middle, on both ends.
export const GOAL_MOUTH_HALF = 62; // half the mouth height, in pixels
export const GOAL_DEPTH = 26; // how far the net box sticks out past the line
export const GOAL_BAR_Z = 50; // a ball higher than this sails over the bar, no goal

// A 2-minute match, counted down, frozen while a goal is celebrated.
export const MATCH_SECONDS = 120;

// Player size and movement.
export const PLAYER_RADIUS = 13;
export const WALK_SPEED = 178;
export const SPRINT_SPEED = 262;
export const PLAYER_ACCEL = 1400; // how fast a player reaches top speed
export const PLAYER_FRICTION = 5.5; // drag when no input, per second

// Stamina: sprint drains it, it recovers while not sprinting.
export const STAMINA_MAX = 100;
export const STAMINA_DRAIN = 30;
export const STAMINA_REGEN = 18;
export const STAMINA_MIN_TO_SPRINT = 12;

// Ball.
export const BALL_RADIUS = 8;
export const BALL_FRICTION = 1.15; // ground drag, per second (exponential)
export const BALL_AIR_FRICTION = 0.25;
export const BALL_BOUNCE = 0.55; // wall bounce keeps this much speed
export const BALL_GRAVITY = 950; // pulls a rising shot back down, px/s^2
export const BALL_TRAP_SPEED = 620; // a ball slower than this can be trapped
export const BALL_TRAP_RADIUS = 20;
export const BALL_BLOCK_RADIUS = 15; // outfield body-block on a fast ball
export const GK_CATCH_RADIUS = 26;
export const GK_FAST_BALL = 650; // a ball faster than this needs a real reaction
export const GK_FAST_CATCH_RADIUS = 20; // ...and the keeper must be right on it
export const GK_REACTION_TIME = 0.12; // seconds before a keeper reacts to a fast ball

// Kicks.
export const PASS_SPEED = 540;
export const SHOT_SPEED = 900;
export const SHOT_RISE = 170; // a shot lifts off the ground — high enough to see,
// low enough that a well-placed keeper can still reach it at the line
export const KICK_COOLDOWN = 0.45;
export const AI_SHOOT_COOLDOWN = 1.2;

// Steal: an opponent glued to the carrier for this long pops the ball loose.
// The radius sits just outside the 26px player-collision distance, so a
// defender pressed against the carrier is in stealing range.
export const STEAL_RADIUS = 30;
export const STEAL_TIME = 0.45;
// A fresh carrier cannot be stolen for this long: they need a beat to move.
export const PROTECT_TIME = 0.5;

// Goalkeeper punt after a catch.
export const GK_HOLD_TIME = 0.7;

// Goal celebration length before the next kickoff.
export const GOAL_CELEBRATION = 2.6;

// The two teams. Team 0 (Komodo, red) is the human side and attacks right;
// team 1 (Garuda, blue) attacks left. Goalkeepers wear a third colour.
export const TEAMS = [
  {
    name: 'Komodo FC',
    short: 'KOM',
    shirt: '#d23c2e',
    shorts: '#f4f1e8',
    socks: '#d23c2e',
    gkShirt: '#f2c200',
    number: '#ffffff',
    attackDir: 1, // +1 means their target goal is on the right
  },
  {
    name: 'Garuda FC',
    short: 'GAR',
    shirt: '#2456c8',
    shorts: '#f4f1e8',
    socks: '#2456c8',
    gkShirt: '#ff7a1a',
    number: '#ffffff',
    attackDir: -1,
  },
];

// Where each shirt lines up at kickoff, as fractions of the pitch.
// Team 0's numbers are written from its own goal outward; team 1 mirrors them.
export const FORMATION = [
  { role: 'GK', num: 1, fx: 0.055, fy: 0.5 },
  { role: 'DF', num: 2, fx: 0.25, fy: 0.2 },
  { role: 'DF', num: 3, fx: 0.25, fy: 0.8 },
  { role: 'MF', num: 7, fx: 0.46, fy: 0.5 },
  { role: 'FW', num: 9, fx: 0.66, fy: 0.5 },
];

// Colours for the pitch, lines, HUD and effects.
export const COLORS = {
  pitchA: '#2f8f3e',
  pitchB: '#2a8338',
  line: '#f4f7f2',
  scorebar: '#101c26',
  scorebarText: '#ffffff',
  accent: '#ffd23e',
  net: '#e8eef2',
  post: '#ffffff',
  ball: '#ffffff',
  ballPatch: '#222222',
  trail: 'rgba(255,255,255,0.35)',
  controlledRing: '#ffd23e',
  staminaBg: 'rgba(0,0,0,0.55)',
  staminaFill: '#37d67a',
  staminaLow: '#ff5a3c',
  banner: '#ffd23e',
  crowd: '#ffffff',
};

export const CONFETTI_COLORS = [
  '#ffd23e', '#ff5a3c', '#37d67a', '#3aa0ff', '#ff8fd1', '#ffffff',
];
