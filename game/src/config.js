// NUSA WINGS — flight tuning, course layout and scoring.
// One job: every number the rest of the game agrees on lives here.

export const FLIGHT_CONFIG = {
  // Speeds are knots; the sim converts to m/s internally (1 kt = 0.51444 m/s).
  minFlySpeedKt: 55,
  stallSpeedKt: 62,
  cruiseSpeedKt: 130,
  maxSpeedKt: 175,
  landingMaxSpeedKt: 95,
  // Throttle 0..100 maps to this speed band; drag pulls back toward it.
  speedAtFullThrottleKt: 175,
  speedAtIdleKt: 42,
  accelPerSecond: 14,
  // Pitch and roll limits, degrees.
  maxPitchDeg: 25,
  maxRollDeg: 48,
  pitchRateDegPerSec: 26,
  rollRateDegPerSec: 70,
  // A banked turn: heading change grows with bank and speed.
  turnFactor: 0.42,
  // Fuel: percent drained per second at full throttle; cruise sips less.
  fuelDrainFullThrottle: 0.22,
  fuelDrainIdle: 0.05,
  startFuelPercent: 100,
  lowFuelPercent: 22,
  // Landing: gentle means vertical speed above this (m/s, negative = down).
  gentleTouchdownMs: -4.0,
  hardTouchdownMs: -7.0,
  // Rings and scoring.
  ringRadiusM: 26,
  ringPassWindowM: 14,
  ringPoints: 100,
  landingPoints: 200,
  // Camera: chase distance behind the plane, height above it.
  chaseDistanceM: 24,
  chaseHeightM: 7,
  // World scale: the island spans about 2.8 km across.
  terrainHalfSizeM: 1400,
  terrainStepM: 100,
  seaLevelM: 0,
};

export const RUNWAY = {
  name: 'Pantai Nusa',
  // Flat strip along the X axis at the south coast, heading east (090).
  centerX: 0,
  centerZ: 520,
  lengthM: 380,
  widthM: 26,
  elevationM: 4,
  headingDeg: 90,
};

// The ring course: take off east, loop the volcano, come home from the west.
export const RING_COURSE = [
  { x: 330, y: 95, z: 430, name: 'RING 1' },
  { x: 680, y: 165, z: 80, name: 'RING 2' },
  { x: 340, y: 225, z: -380, name: 'RING 3' },
  { x: -450, y: 170, z: -80, name: 'RING 4' },
  { x: -120, y: 110, z: 390, name: 'RING 5' },
];

export const START_STATE = {
  x: -150,
  y: 4.5,
  z: 520,
  headingDeg: 90,
  pitchDeg: 0,
  rollDeg: 0,
  speedKt: 0,
  throttle: 0,
};

export const SCORE = {
  ring: 100,
  landing: 200,
  missionComplete: 150,
};
