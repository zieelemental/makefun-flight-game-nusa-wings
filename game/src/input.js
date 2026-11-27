// NUSA WINGS — controls.
// One job: turn keyboard and mouse into pilot inputs (pitch, roll, throttle)
// and the menu keys (start, pause, view, mute, restart). No flight maths here.

import { FLIGHT_CONFIG } from './config.js';

export function createInput() {
  return {
    keys: new Set(),
    // Mouse steering: -1..1 across each axis, 0 when the mouse is centred.
    mouseX: 0,
    mouseY: 0,
    mouseActive: false,
    mouseIdleSec: 0,
    throttle: 0,
    pitchDeg: 0,
    rollDeg: 0,
    // Edge-triggered actions, consumed by main.js each frame.
    pressedStart: false,
    pressedPause: false,
    pressedRestart: false,
    pressedView: false,
    pressedMute: false,
  };
}

// Read the held keys and the mouse into pitch/roll/throttle targets.
export function pollInput(input, dt) {
  const k = input.keys;
  let pitch = 0;
  let roll = 0;
  // Arcade stick: Up climbs, Down descends, Left banks left, Right banks right.
  if (k.has('ArrowUp')) pitch += FLIGHT_CONFIG.maxPitchDeg;
  if (k.has('ArrowDown')) pitch -= FLIGHT_CONFIG.maxPitchDeg;
  if (k.has('ArrowLeft')) roll -= FLIGHT_CONFIG.maxRollDeg;
  if (k.has('ArrowRight')) roll += FLIGHT_CONFIG.maxRollDeg;

  // Mouse steering takes over only while no arrow key is held, and only
  // while the mouse has moved recently — otherwise it would fight the keys.
  input.mouseIdleSec += dt;
  if (input.mouseActive && input.mouseIdleSec < 2.5 && pitch === 0 && roll === 0) {
    roll = input.mouseX * FLIGHT_CONFIG.maxRollDeg;
    pitch = -input.mouseY * FLIGHT_CONFIG.maxPitchDeg;
  }

  if (k.has('KeyW') || k.has('ShiftLeft') || k.has('ShiftRight')) {
    input.throttle = Math.min(100, input.throttle + 55 * dt);
  }
  if (k.has('KeyS') || k.has('ControlLeft') || k.has('ControlRight')) {
    input.throttle = Math.max(0, input.throttle - 55 * dt);
  }
  input.pitchDeg = pitch;
  input.rollDeg = roll;
}

export function bindFlightControls(input, canvas, hooks) {
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (e.repeat) return;
    input.keys.add(e.code);
    if (e.code === 'Enter' || e.code === 'Space') input.pressedStart = true;
    if (e.code === 'KeyP') input.pressedPause = true;
    if (e.code === 'KeyR') input.pressedRestart = true;
    if (e.code === 'KeyC') input.pressedView = true;
    if (e.code === 'KeyM') input.pressedMute = true;
    if (hooks && hooks.onFirstGesture) hooks.onFirstGesture();
  });
  window.addEventListener('keyup', (e) => input.keys.delete(e.code));
  window.addEventListener('blur', () => input.keys.clear());

  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1));
    input.mouseY = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1));
    input.mouseActive = true;
    input.mouseIdleSec = 0;
    if (hooks && hooks.onFirstGesture) hooks.onFirstGesture();
  });
  canvas.addEventListener('pointerdown', () => {
    input.pressedStart = true;
    if (hooks && hooks.onFirstGesture) hooks.onFirstGesture();
  });
}
