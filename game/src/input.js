// input.js — keyboard and mouse state, in canvas coordinates.
// The game reads this each frame; it never talks to the network or the DOM
// beyond the canvas element it is given.

import { CANVAS_W, CANVAS_H } from './config.js';

/**
 * Wires keyboard and mouse listeners to a canvas and returns the live state:
 *   keys       a Set of currently held keys, lowercased (e.g. 'w', 'arrowup', ' ')
 *   mouse      { x, y } in canvas pixels, and whether the pointer is over the canvas
 *   clickQueue clicks since the last frame, each { x, y } in canvas pixels
 *   pressed    keys pressed since the last frame (for one-shot actions like Enter)
 * Call endFrame() once per game frame to clear the one-shot queues.
 */
export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const clickQueue = [];
  const mouse = { x: CANVAS_W / 2, y: CANVAS_H / 2, inside: false };

  function canvasPoint(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = CANVAS_W / rect.width;
    const scaleY = CANVAS_H / rect.height;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  }

  function onKeyDown(e) {
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
      e.preventDefault();
    }
    if (!keys.has(key)) pressed.add(key);
    keys.add(key);
  }

  function onKeyUp(e) {
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key.toLowerCase();
    keys.delete(key);
  }

  function onMouseMove(e) {
    const p = canvasPoint(e.clientX, e.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.inside = true;
  }

  function onMouseDown(e) {
    const p = canvasPoint(e.clientX, e.clientY);
    clickQueue.push(p);
    mouse.x = p.x;
    mouse.y = p.y;
  }

  function onBlur() {
    keys.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);

  // The four movement directions, from WASD or the arrow keys.
  function moveVector() {
    let x = 0;
    let y = 0;
    if (keys.has('a') || keys.has('arrowleft')) x -= 1;
    if (keys.has('d') || keys.has('arrowright')) x += 1;
    if (keys.has('w') || keys.has('arrowup')) y -= 1;
    if (keys.has('s') || keys.has('arrowdown')) y += 1;
    if (x !== 0 && y !== 0) {
      const len = Math.hypot(x, y);
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  function isSprinting() {
    return keys.has('shift');
  }

  function endFrame() {
    pressed.clear();
    clickQueue.length = 0;
  }

  return { keys, pressed, clickQueue, mouse, moveVector, isSprinting, endFrame };
}
