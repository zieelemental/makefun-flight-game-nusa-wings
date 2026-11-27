// NUSA WINGS — the flight model.
// One job: move the plane, spend fuel, pass rings, land or crash.
// Pure state and numbers; it never touches the canvas or the keyboard.

import { FLIGHT_CONFIG, RUNWAY, START_STATE, SCORE } from './config.js';
import { terrainHeight, buildRings } from './world.js';

const KT_TO_MS = 0.51444;
const DEG = Math.PI / 180;

export function createPlane() {
  return {
    x: START_STATE.x,
    y: START_STATE.y,
    z: START_STATE.z,
    headingDeg: START_STATE.headingDeg,
    pitchDeg: START_STATE.pitchDeg,
    rollDeg: START_STATE.rollDeg,
    speedKt: START_STATE.speedKt,
    throttle: START_STATE.throttle,
    verticalSpeedMs: 0,
    fuelPercent: FLIGHT_CONFIG.startFuelPercent,
    damage: 0,
    stalled: false,
    engineOut: false,
    airborne: false,
    ringsPassed: 0,
    score: 0,
    landed: false,
    crashed: false,
    crashReason: '',
    missionComplete: false,
    flightTimeSec: 0,
    rings: buildRings(),
  };
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

// Pilot inputs for one step: pitch/roll targets in degrees, throttle 0..100.
export function updatePlane(plane, input, dt) {
  if (plane.landed || plane.crashed) return;
  plane.flightTimeSec += dt;

  // --- Throttle and speed -------------------------------------------------
  plane.throttle = clamp(input.throttle, 0, 100);
  const engineOn = plane.fuelPercent > 0;
  plane.engineOut = !engineOn;
  const targetKt = engineOn
    ? FLIGHT_CONFIG.speedAtIdleKt +
      (plane.throttle / 100) *
        (FLIGHT_CONFIG.speedAtFullThrottleKt - FLIGHT_CONFIG.speedAtIdleKt)
    : FLIGHT_CONFIG.speedAtIdleKt * 0.6;
  const accel = FLIGHT_CONFIG.accelPerSecond * dt;
  plane.speedKt += clamp(targetKt - plane.speedKt, -accel, accel);

  // --- Pitch, roll and heading -------------------------------------------
  const pitchTarget = clamp(input.pitchDeg, -FLIGHT_CONFIG.maxPitchDeg, FLIGHT_CONFIG.maxPitchDeg);
  const rollTarget = clamp(input.rollDeg, -FLIGHT_CONFIG.maxRollDeg, FLIGHT_CONFIG.maxRollDeg);
  plane.pitchDeg += clamp(pitchTarget - plane.pitchDeg, -FLIGHT_CONFIG.pitchRateDegPerSec * dt, FLIGHT_CONFIG.pitchRateDegPerSec * dt);
  plane.rollDeg += clamp(rollTarget - plane.rollDeg, -FLIGHT_CONFIG.rollRateDegPerSec * dt, FLIGHT_CONFIG.rollRateDegPerSec * dt);

  // Stall: too slow with the nose up, the wing gives up and the nose drops.
  plane.stalled = plane.speedKt < FLIGHT_CONFIG.stallSpeedKt && plane.pitchDeg > 4 && plane.y > 12;
  if (plane.stalled) {
    plane.pitchDeg = Math.max(plane.pitchDeg - 26 * dt, -12);
  }

  // A banked turn changes heading: bank left, nose goes left.
  const turnRate = plane.rollDeg * FLIGHT_CONFIG.turnFactor * (plane.speedKt / 120);
  plane.headingDeg = (plane.headingDeg + turnRate * dt + 360) % 360;

  // --- Position ------------------------------------------------------------
  const heading = plane.headingDeg * DEG;
  const pitch = plane.pitchDeg * DEG;
  const speedMs = plane.speedKt * KT_TO_MS;
  // Climbing bleeds speed a touch, descending gives a little back.
  plane.verticalSpeedMs = Math.sin(pitch) * speedMs * 0.92;
  if (plane.stalled) plane.verticalSpeedMs -= 6;
  plane.x += Math.sin(heading) * Math.cos(pitch) * speedMs * dt;
  plane.z += Math.cos(heading) * Math.cos(pitch) * speedMs * dt;
  plane.y += plane.verticalSpeedMs * dt;

  // --- Fuel ----------------------------------------------------------------
  const drain = FLIGHT_CONFIG.fuelDrainIdle +
    (plane.throttle / 100) * (FLIGHT_CONFIG.fuelDrainFullThrottle - FLIGHT_CONFIG.fuelDrainIdle);
  plane.fuelPercent = Math.max(0, plane.fuelPercent - drain * dt);

  // --- Rings ---------------------------------------------------------------
  checkRingPass(plane);

  // --- Ground, water and the runway ---------------------------------------
  checkGroundContact(plane);
}

function checkRingPass(plane) {
  const next = plane.rings[plane.ringsPassed];
  if (!next) return;
  const dx = plane.x - next.x;
  const dy = plane.y - next.y;
  const dz = plane.z - next.z;
  const dist = Math.hypot(dx, dy, dz);
  // Close to the ring's centre while crossing its plane: flown through it.
  if (dist < next.radius + 6) {
    next.passed = true;
    next.flash = 1;
    plane.ringsPassed += 1;
    plane.score += SCORE.ring;
  }
}

function onRunway(plane) {
  return (
    Math.abs(plane.x - RUNWAY.centerX) < RUNWAY.lengthM / 2 &&
    Math.abs(plane.z - RUNWAY.centerZ) < RUNWAY.widthM / 2 + 6
  );
}

function checkGroundContact(plane) {
  const ground = terrainHeight(plane.x, plane.z);
  const overRunway = onRunway(plane);
  const groundY = overRunway ? RUNWAY.elevationM : ground;

  // Once the wheels leave the earth, the flight counts as airborne.
  if (plane.y > groundY + 6) plane.airborne = true;

  if (plane.y <= groundY + 0.4) {
    plane.y = groundY + 0.4;
    // Still on the ground (takeoff roll, taxiing): just roll along — never
    // judge a landing or a crash for touching earth you never left.
    if (!plane.airborne) return;
    if (overRunway) {
      landOnRunway(plane);
    } else if (ground < 0.5) {
      crashPlane(plane, 'Ditched in the sea — the Nusa-1 is a plane, not a boat.');
    } else {
      crashPlane(plane, 'Clipped the terrain — the volcano always wins.');
    }
  }
}

function landOnRunway(plane) {
  const gentle = plane.verticalSpeedMs > FLIGHT_CONFIG.gentleTouchdownMs;
  const slowEnough = plane.speedKt <= FLIGHT_CONFIG.landingMaxSpeedKt + 12;
  const level = Math.abs(plane.rollDeg) < 20;
  if (gentle && slowEnough && level) {
    plane.landed = true;
    plane.pitchDeg = 0;
    plane.rollDeg = 0;
    plane.verticalSpeedMs = 0;
    plane.score += SCORE.landing;
    if (plane.ringsPassed >= plane.rings.length) {
      plane.missionComplete = true;
      plane.score += SCORE.missionComplete + Math.round(plane.fuelPercent);
    }
  } else if (plane.verticalSpeedMs < FLIGHT_CONFIG.hardTouchdownMs || !level) {
    crashPlane(plane, 'Slammed into the runway — too hard, too fast, or a wing down.');
  } else {
    // Firm but survivable: bounce once, keep rolling.
    plane.y = RUNWAY.elevationM + 2;
    plane.verticalSpeedMs = 1.5;
    plane.speedKt *= 0.82;
    plane.damage += 18;
    if (plane.damage >= 100) crashPlane(plane, 'The landing gear gave up after one bounce too many.');
  }
}

function crashPlane(plane, reason) {
  plane.crashed = true;
  plane.crashReason = reason;
  plane.speedKt = 0;
}

// Distance and bearing to the next ring, for the beacon arrow.
export function nextRingInfo(plane) {
  const next = plane.rings[plane.ringsPassed];
  if (!next) return null;
  const dx = next.x - plane.x;
  const dz = next.z - plane.z;
  const dist = Math.hypot(dx, plane.y - next.y, dz);
  let bearing = (Math.atan2(dx, dz) / DEG + 360) % 360;
  let rel = ((bearing - plane.headingDeg + 540) % 360) - 180;
  return { name: next.name, distanceM: Math.round(dist), relativeBearingDeg: rel, x: next.x, y: next.y, z: next.z };
}
