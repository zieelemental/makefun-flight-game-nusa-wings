// NUSA WINGS — the game loop and the game states.
// One job: own the canvas, the state machine (menu, flying, paused, landed,
// crashed), the staged screenshot scenes (?shot=1..4) and the frame loop.
// The flying lives in physics.js, the drawing in render.js.

import { FLIGHT_CONFIG, START_STATE } from './config.js';
import { buildTerrainGrid, buildClouds, buildBirds } from './world.js';
import { createPlane, updatePlane, nextRingInfo } from './physics.js';
import { createInput, pollInput, bindFlightControls } from './input.js';
import { renderScene } from './render.js';
import {
  createFlightAudio,
  startFlightAudio,
  updateFlightAudio,
  playRingChime,
  playTouchdown,
  playCrashSound,
} from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const world = {
  grid: buildTerrainGrid(),
  clouds: buildClouds(),
  birds: buildBirds(),
};

let plane = createPlane();
let input = createInput();
let audio = createFlightAudio();
let state = 'menu'; // menu | flying | paused | landed | crashed
let viewMode = 'chase'; // chase | cockpit
let lastTime = performance.now();
let timeSec = 0;
let ringsBefore = 0;

// Staged scenes for the entry screenshots: ?shot=1..4 jumps straight to a
// moment of the flight, using the game's own code and physics.
function applyShotPreset(n) {
  const p = plane;
  if (n === 1) {
    // Cover: takeoff roll on the runway, ring 1 glowing ahead, volcano beyond.
    Object.assign(p, { x: -80, y: 5, z: 520, headingDeg: 90, pitchDeg: 0, rollDeg: 0, speedKt: 70, throttle: 100, fuelPercent: 98 });
    input.throttle = 100;
    state = 'flying';
  } else if (n === 2) {
    // Ring run: threading ring 3 beside the volcano, island below.
    p.rings[0].passed = true;
    p.rings[1].passed = true;
    p.ringsPassed = 2;
    p.score = 200;
    Object.assign(p, { x: 560, y: 205, z: -60, headingDeg: 215, pitchDeg: -2, rollDeg: 10, speedKt: 142, throttle: 82, fuelPercent: 78 });
    input.throttle = 82;
    state = 'flying';
  } else if (n === 3) {
    // Cockpit view, low over the turquoise sea toward the island.
    viewMode = 'cockpit';
    Object.assign(p, { x: -420, y: 48, z: 700, headingDeg: 130, pitchDeg: 2, rollDeg: -8, speedKt: 118, throttle: 70, fuelPercent: 88 });
    input.throttle = 70;
    state = 'flying';
  } else if (n === 4) {
    // Mission complete: parked on the runway, score panel up.
    p.rings.forEach((r) => { r.passed = true; });
    p.ringsPassed = 5;
    p.score = 760;
    p.fuelPercent = 61;
    Object.assign(p, { x: 60, y: 4.4, z: 520, headingDeg: 90, pitchDeg: 0, rollDeg: 0, speedKt: 0, throttle: 0 });
    p.landed = true;
    p.missionComplete = true;
    state = 'landed';
  }
}

function resetFlight() {
  plane = createPlane();
  input.throttle = 0;
  input.mouseActive = false;
  ringsBefore = 0;
  state = 'flying';
}

function startFlying() {
  startFlightAudio(audio);
  if (state === 'menu' || state === 'landed' || state === 'crashed') resetFlight();
  else if (state === 'paused') state = 'flying';
}

bindFlightControls(input, canvas, { onFirstGesture: () => startFlightAudio(audio) });

function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  timeSec += dt;

  // Edge-triggered keys.
  if (input.pressedStart) {
    input.pressedStart = false;
    if (state === 'menu' || state === 'landed' || state === 'crashed') startFlying();
    else if (state === 'paused') state = 'flying';
  }
  if (input.pressedPause) {
    input.pressedPause = false;
    if (state === 'flying') state = 'paused';
    else if (state === 'paused') state = 'flying';
  }
  if (input.pressedRestart) {
    input.pressedRestart = false;
    resetFlight();
  }
  if (input.pressedView) {
    input.pressedView = false;
    viewMode = viewMode === 'chase' ? 'cockpit' : 'chase';
  }
  if (input.pressedMute) {
    input.pressedMute = false;
    audio.muted = !audio.muted;
  }

  if (state === 'flying') {
    pollInput(input, dt);
    ringsBefore = plane.ringsPassed;
    updatePlane(plane, input, dt);
    if (plane.ringsPassed > ringsBefore) playRingChime(audio);
    if (plane.landed) {
      playTouchdown(audio);
      state = 'landed';
    } else if (plane.crashed) {
      playCrashSound(audio);
      state = 'crashed';
    }
    updateFlightAudio(audio, plane);
  }

  const ringInfo = state === 'flying' || state === 'paused' ? nextRingInfo(plane) : null;
  renderScene(ctx, world, plane, viewMode, state, ringInfo, timeSec);
  requestAnimationFrame(frame);
}

// A staged screenshot scene starts flying at once; otherwise the menu waits.
const shotParam = Number(new URLSearchParams(window.location.search).get('shot') || 0);
if (shotParam >= 1 && shotParam <= 4) applyShotPreset(shotParam);
requestAnimationFrame(frame);

// Test hook: the play-test driver reads the live state from here.
window.__nusa = {
  get plane() { return plane; },
  get state() { return state; },
  get viewMode() { return viewMode; },
  start: () => startFlying(),
  reset: () => resetFlight(),
};
