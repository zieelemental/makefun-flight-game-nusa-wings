// NUSA WINGS — the world: Kepulauan Nusa.
// One job: terrain height, the volcano island, the runway pad, the ring
// course, the clouds and the birds. Nothing here draws or flies.

import { FLIGHT_CONFIG, RUNWAY, RING_COURSE } from './config.js';

const TAU = Math.PI * 2;

// Small deterministic wobble so hills never look like perfect cones.
function hillNoise(x, z) {
  return (
    Math.sin(x * 0.011 + 1.7) * Math.cos(z * 0.013 - 0.6) * 26 +
    Math.sin(x * 0.031 - z * 0.017) * 9 +
    Math.cos((x + z) * 0.007) * 14
  );
}

// Height of the ground in metres at (x, z). Below zero is sea floor.
export function terrainHeight(x, z) {
  // Island dome, centred slightly north so the south side is a flat coast.
  const dVolcano = Math.hypot(x - 60, z + 140);
  const dIsland = Math.hypot(x * 0.9, (z + 180) * 0.95);
  const dIsletE = Math.hypot(x - 1050, z - 150);
  const dIsletW = Math.hypot(x + 1100, z + 100);

  // Main island: a broad dome that falls away to the sea.
  let h = 200 * Math.exp(-(dIsland * dIsland) / (2 * 430 * 430)) - 30;
  // Gunung Nusa, the volcano cone on the island's north shoulder.
  h += 240 * Math.exp(-(dVolcano * dVolcano) / (2 * 230 * 230));
  // Two little green islets off the coast.
  h += 34 * Math.exp(-(dIsletE * dIsletE) / (2 * 150 * 150));
  h += 28 * Math.exp(-(dIsletW * dIsletW) / (2 * 130 * 130));
  h += hillNoise(x, z) * Math.max(0, Math.min(1, h / 60 + 0.4));

  // Flat coastal plain along the south shore (z 380..720), so the airstrip
  // sits on level beach, not on a hillside — then it gives way to open sea.
  const plain = smoothstep(380, 520, z) * (1 - smoothstep(700, 900, z));
  h = h * (1 - plain) + 3 * plain;

  // Flatten the ground under the runway so the strip sits level.
  const rx = Math.abs(x - RUNWAY.centerX);
  const rz = Math.abs(z - RUNWAY.centerZ);
  if (rx < RUNWAY.lengthM / 2 + 60 && rz < RUNWAY.widthM / 2 + 60) {
    const edge = Math.max(
      rx / (RUNWAY.lengthM / 2 + 60),
      rz / (RUNWAY.widthM / 2 + 60),
    );
    const blend = Math.min(1, Math.max(0, (edge - 0.55) / 0.45));
    h = RUNWAY.elevationM + (h - RUNWAY.elevationM) * blend;
  }
  return h;
}

function smoothstep(a, b, v) {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export function isWater(x, z) {
  return terrainHeight(x, z) < 0;
}

// Colour of the ground at a height, before distance haze.
export function groundColor(heightM, slope) {
  if (heightM < 6) return [224, 196, 138]; // sand beach
  if (heightM < 55) return [96, 158, 74]; // lowland green
  if (heightM < 130) return [62, 128, 62]; // jungle
  if (heightM < 205) return [104, 116, 88]; // high scrub
  if (heightM < 265) return [96, 92, 88]; // volcanic rock
  return [70, 66, 64]; // crater rock
}

// The terrain mesh the renderer draws: a grid of heights.
export function buildTerrainGrid() {
  const step = FLIGHT_CONFIG.terrainStepM;
  const half = FLIGHT_CONFIG.terrainHalfSizeM;
  const points = [];
  for (let gz = -half; gz <= half; gz += step) {
    const row = [];
    for (let gx = -half; gx <= half; gx += step) {
      row.push({ x: gx, z: gz, y: terrainHeight(gx, gz) });
    }
    points.push(row);
  }
  return points;
}

// The five glowing rings, in course order, with live state.
export function buildRings() {
  return RING_COURSE.map((r, i) => ({
    index: i,
    name: r.name,
    x: r.x,
    y: r.y,
    z: r.z,
    radius: FLIGHT_CONFIG.ringRadiusM,
    passed: false,
    flash: 0,
  }));
}

// Clouds drift slowly across the sky; the renderer draws them as soft puffs.
export function buildClouds() {
  const seeds = [
    [-900, 300, -700, 1.4], [200, 340, -950, 1.8], [900, 290, -500, 1.2],
    [-500, 330, 250, 1.6], [750, 360, 500, 1.5], [-1100, 310, 900, 1.3],
    [100, 320, 900, 1.7], [1150, 300, 100, 1.1], [-250, 350, -1100, 1.9],
    [550, 315, -800, 1.25], [-750, 345, -250, 1.45], [350, 295, 1100, 1.2],
    [-100, 325, 650, 1.5], [1000, 335, 950, 1.35],
  ];
  return seeds.map(([x, y, z, s]) => ({ x, y, z, scale: s, drift: 2.2 + s }));
}

// A few frigate birds circling the volcano's thermal.
export function buildBirds() {
  const birds = [];
  for (let i = 0; i < 7; i++) {
    birds.push({ angle: (i / 7) * TAU, radius: 120 + (i % 3) * 45, height: 250 + (i % 4) * 18, speed: 0.11 + (i % 3) * 0.02 });
  }
  return birds;
}
