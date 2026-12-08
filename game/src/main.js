// main.js — the game loop and the state machine.
// Title -> playing -> goal celebration -> kickoff -> ... -> full time.
// The ?shot= URL parameter freezes the game in a deterministic state so
// screenshots can be taken of the title, a live match, a goal and full time.

import { CANVAS_W, CANVAS_H, PITCH, PITCH_CX, PITCH_CY, MATCH_SECONDS, PLAYER_RADIUS, BALL_RADIUS } from './config.js';
import { createInput } from './input.js';
import { createWorld, resetKickoff, updateWorld, shootBall, passBall, spawnConfetti } from './world.js';
import { decideMoves } from './ai.js';
import { drawGame } from './render.js';
import { createAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot'); // 'start' | 'play' | 'goal' | 'end' | null
const seed = Number(params.get('seed') || (shot ? 1 : Date.now() % 100000));

const world = createWorld(seed);
const input = createInput(canvas);
const audio = createAudio();
let frozen = false; // a ?shot= state: render it, never advance it

/** Put the match in a composed, deterministic state for a screenshot. */
function applyShotState() {
  if (!shot) return;
  frozen = true;
  if (shot === 'start') {
    world.state = 'title';
  } else if (shot === 'play') {
    resetKickoff(world, 0);
    world.state = 'playing';
    world.score = [1, 0];
    world.timeLeft = 72;
    // Spread the players out of their kickoff spots, mid-match.
    for (const p of world.players) {
      p.x = Math.max(PITCH.x + 20, Math.min(PITCH.x + PITCH.w - 20, p.x + (world.rng() - 0.5) * 260));
      p.y = Math.max(PITCH.y + 20, Math.min(PITCH.y + PITCH.h - 20, p.y + (world.rng() - 0.5) * 200));
    }
    const striker = world.players.find((p) => p.team === 0 && p.role === 'FW');
    striker.x = 850;
    striker.y = 350;
    striker.faceX = 1;
    striker.faceY = 0.1;
    world.controlled = striker;
    // The ball rides at the striker's feet (the live loop would put it
    // there; this state is frozen, so place it by hand).
    world.ball.x = striker.x + striker.faceX * (PLAYER_RADIUS + BALL_RADIUS + 2);
    world.ball.y = striker.y + striker.faceY * (PLAYER_RADIUS + BALL_RADIUS + 2);
    // A short trail behind the dribbling striker, so the ball reads in motion.
    world.ball.trail = [
      { x: 790, y: 344 }, { x: 800, y: 345 }, { x: 810, y: 346 },
      { x: 820, y: 347 }, { x: 830, y: 348 }, { x: 840, y: 349 },
    ];
  } else if (shot === 'goal') {
    resetKickoff(world, 0);
    world.state = 'goal';
    world.score = [2, 1];
    world.timeLeft = 47;
    world.goalTimer = 1.3;
    world.goalScorer = 0;
    world.crowdText = 'The crowd goes wild!';
    world.ball.owner = null;
    world.ball.x = PITCH.x + PITCH.w - 8;
    world.ball.y = PITCH_CY + 12;
    world.ball.z = 0;
    spawnConfetti(world, world.ball.x - 120, world.ball.y - 40, 150);
    // Scatter the burst through the air instead of leaving it at one point.
    for (const c of world.confetti) {
      c.y += 60 + world.rng() * 220;
      c.x += (world.rng() - 0.5) * 260;
    }
  } else if (shot === 'end') {
    resetKickoff(world, 0);
    world.state = 'fulltime';
    world.score = [3, 2];
    world.timeLeft = 0;
  }
}

function startMatch() {
  world.score = [0, 0];
  world.timeLeft = MATCH_SECONDS;
  world.elapsed = 0;
  resetKickoff(world, 0);
  world.state = 'playing';
  audio.unlock();
  audio.whistle(false);
}

function restartMatch() {
  startMatch();
}

function playEventSounds(events) {
  for (const e of events) {
    if (e.type === 'kick') audio.kick();
    else if (e.type === 'goal') {
      audio.cheer();
      audio.whistle(false);
    } else if (e.type === 'whistle') audio.whistle(true);
    else if (e.type === 'catch' || e.type === 'steal') audio.click();
    else if (e.type === 'block') audio.kick();
  }
}

/** One frame of human input, only while a match is being played. */
function handlePlayingInput() {
  const me = world.controlled;
  const move = input.moveVector();
  me.moveX = move.x;
  me.moveY = move.y;
  me.wantSprint = input.isSprinting() && (move.x !== 0 || move.y !== 0);
  if (input.pressed.has(' ')) {
    // Shoot toward the mouse; the mouse aims the shot.
    shootBall(world, me, input.mouse.x - me.x, input.mouse.y - me.y);
  }
  for (const click of input.clickQueue) {
    passBall(world, me, click.x, click.y);
  }
}

function handleMetaKeys() {
  if (input.pressed.has('m')) {
    audio.setMuted(!audio.isMuted());
  }
  if (world.state === 'title' && (input.pressed.has('enter') || input.clickQueue.length > 0)) {
    audio.click();
    startMatch();
  } else if (world.state === 'fulltime' && input.pressed.has('r')) {
    restartMatch();
  }
}

applyShotState();

let last = performance.now();

function frame(now) {
  const dt = Math.min(1 / 30, Math.max(0, (now - last) / 1000));
  last = now;
  if (!frozen) {
    if (input.pressed.size > 0 || input.clickQueue.length > 0) audio.unlock();
    handleMetaKeys();
    if (world.state === 'playing') {
      handlePlayingInput();
      decideMoves(world);
    }
    const events = updateWorld(world, dt);
    playEventSounds(events);
  }
  drawGame(ctx, world);
  input.endFrame();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
