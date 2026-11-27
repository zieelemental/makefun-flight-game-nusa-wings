// NUSA WINGS — rendering.
// One job: draw everything the pilot sees — sky, sea, island, runway, rings,
// the Nusa-1, the lit instruments and the HUD — from the plane's state.
// Canvas 2D only; no images, no network.

import { FLIGHT_CONFIG, RUNWAY } from './config.js';
import { groundColor, terrainHeight } from './world.js';

const DEG = Math.PI / 180;
const W = 1280;
const H = 720;
const FOCAL = H * 1.05;

// Mix two RGB colours by t (0 = a, 1 = b).
function mix(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
function css(c, alpha = 1) {
  return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${alpha})`;
}

// --- Camera ---------------------------------------------------------------
function makeCamera(plane, viewMode) {
  const hdg = plane.headingDeg * DEG;
  const pitch = plane.pitchDeg * DEG;
  const roll = plane.rollDeg * DEG;
  // Forward, right and up in world space, rolled by the bank angle.
  let fx = Math.sin(hdg) * Math.cos(pitch);
  let fy = Math.sin(pitch);
  let fz = Math.cos(hdg) * Math.cos(pitch);
  let rx = Math.cos(hdg);
  let rz = -Math.sin(hdg);
  let ux = -Math.sin(hdg) * Math.sin(pitch);
  let uy = Math.cos(pitch);
  let uz = -Math.cos(hdg) * Math.sin(pitch);
  const cr = Math.cos(roll);
  const sr = Math.sin(roll);
  const r2x = rx * cr - ux * sr;
  const r2y = 0 * cr - uy * sr;
  const r2z = rz * cr - uz * sr;
  const u2x = rx * sr + ux * cr;
  const u2y = 0 * sr + uy * cr;
  const u2z = rz * sr + uz * cr;
  rx = r2x; const ry = r2y; rz = r2z;
  ux = u2x; const uy2 = u2y; uz = u2z;
  // Chase camera sits behind and above the plane; cockpit sits at the nose.
  let cam;
  if (viewMode === 'cockpit') {
    cam = { x: plane.x + fx * 2.5, y: plane.y + 1.4, z: plane.z + fz * 2.5 };
  } else {
    const back = FLIGHT_CONFIG.chaseDistanceM;
    cam = {
      x: plane.x - Math.sin(hdg) * back,
      y: plane.y + FLIGHT_CONFIG.chaseHeightM,
      z: plane.z - Math.cos(hdg) * back,
    };
  }
  return { pos: cam, f: [fx, fy, fz], r: [rx, ry, rz], u: [ux, uy2, uz] };
}

function project(cam, x, y, z) {
  const dx = x - cam.pos.x;
  const dy = y - cam.pos.y;
  const dz = z - cam.pos.z;
  const cx = dx * cam.r[0] + dy * cam.r[1] + dz * cam.r[2];
  const cy = dx * cam.u[0] + dy * cam.u[1] + dz * cam.u[2];
  const cz = dx * cam.f[0] + dy * cam.f[1] + dz * cam.f[2];
  if (cz < 2) return null;
  return { x: W / 2 + (cx / cz) * FOCAL, y: H * 0.52 - (cy / cz) * FOCAL, d: cz, s: FOCAL / cz };
}

// --- Sky, sun and the ground below the horizon -----------------------------
// The horizon line is where a far point at the camera's own height projects.
// Above it is sky; below it the camera sees the earth or the sea it flies
// over — this also covers the ground the terrain mesh cannot draw when the
// camera sits almost on it (takeoff roll, parked on the runway).
function drawBackdrop(ctx, cam) {
  const far = project(cam, cam.pos.x + cam.f[0] * 5000, cam.pos.y, cam.pos.z + cam.f[2] * 5000);
  const horizonY = far ? far.y : H * 0.52;
  const g = ctx.createLinearGradient(0, 0, 0, Math.max(1, horizonY));
  g.addColorStop(0, '#1d5fae');
  g.addColorStop(0.75, '#6fb3e8');
  g.addColorStop(1, '#cfe8f7');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, Math.max(1, horizonY));
  // Below the horizon: earth or sea, whichever the camera flies over.
  const under = terrainHeight(cam.pos.x, cam.pos.z);
  if (under > 0.5) {
    const gg = ctx.createLinearGradient(0, horizonY, 0, H);
    gg.addColorStop(0, '#c9b183');
    gg.addColorStop(0.4, '#7ba05b');
    gg.addColorStop(1, '#4a6b35');
    ctx.fillStyle = gg;
  } else {
    const gg = ctx.createLinearGradient(0, horizonY, 0, H);
    gg.addColorStop(0, '#3fa7c9');
    gg.addColorStop(1, '#0a4a72');
    ctx.fillStyle = gg;
  }
  ctx.fillRect(0, Math.max(0, horizonY), W, H - Math.max(0, horizonY));
  // Sun, low in the west.
  const sunDir = [-0.62, 0.34, -0.42];
  const sx = cam.pos.x + sunDir[0] * 4000;
  const sy = cam.pos.y + sunDir[1] * 4000;
  const sz = cam.pos.z + sunDir[2] * 4000;
  const sp = project(cam, sx, sy, sz);
  if (sp) {
    const glow = ctx.createRadialGradient(sp.x, sp.y, 4, sp.x, sp.y, 130);
    glow.addColorStop(0, 'rgba(255,244,200,0.95)');
    glow.addColorStop(0.25, 'rgba(255,226,140,0.55)');
    glow.addColorStop(1, 'rgba(255,226,140,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sp.x - 140, sp.y - 140, 280, 280);
    ctx.fillStyle = '#fff6cf';
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, 17, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Deterministic per-quad variation so the terrain never reads as flat paint.
function quadJitter(x, z) {
  const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return (s - Math.floor(s)) * 0.14 - 0.07;
}

// --- Terrain ---------------------------------------------------------------
function drawTerrain(ctx, cam, grid) {
  const quads = [];
  for (let r = 0; r < grid.length - 1; r++) {
    for (let c = 0; c < grid[r].length - 1; c++) {
      const a = grid[r][c];
      const b = grid[r][c + 1];
      const d = grid[r + 1][c + 1];
      const e = grid[r + 1][c];
      const mx = (a.x + d.x) / 2;
      const mz = (a.z + d.z) / 2;
      const my = (a.y + b.y + d.y + e.y) / 4;
      const dx = mx - cam.pos.x;
      const dz = mz - cam.pos.z;
      quads.push({ a, b, d, e, dist: dx * dx + dz * dz, h: my, jx: mx, jz: mz });
    }
  }
  quads.sort((p, q) => q.dist - p.dist);
  const haze = [207, 232, 247];
  for (const q of quads) {
    const pa = project(cam, q.a.x, q.a.y, q.a.z);
    const pb = project(cam, q.b.x, q.b.y, q.b.z);
    const pc = project(cam, q.d.x, q.d.y, q.d.z);
    const pd = project(cam, q.e.x, q.e.y, q.e.z);
    if (!pa || !pb || !pc || !pd) continue;
    let col;
    if (q.h < 0.5) {
      // Shallow water over the sea floor: turquoise near shore, deep blue out.
      const t = Math.min(1, Math.max(0, -q.h / 24));
      col = mix([64, 199, 196], [16, 96, 158], t);
    } else {
      const slope = Math.abs(q.a.y - q.d.y) / 140;
      col = groundColor(q.h, slope);
      const shade = 0.92 + Math.min(0.16, slope * 0.5);
      col = [col[0] * shade, col[1] * shade, col[2] * shade];
      if (q.h >= 205) {
        // Mottle the bare rock with scrub so the volcano never reads as a wall.
        const mottle = (quadJitter(q.jx + 31, q.jz + 17) + 0.07) / 0.14;
        col = mix(col, [96, 112, 74], mottle * 0.45);
      }
    }
    const jit = 1 + quadJitter(q.jx, q.jz);
    col = [col[0] * jit, col[1] * jit, col[2] * jit];
    const hazeT = Math.min(0.55, Math.sqrt(q.dist) / 5200);
    col = mix(col, haze, hazeT);
    ctx.fillStyle = css(col);
    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y);
    ctx.lineTo(pb.x, pb.y);
    ctx.lineTo(pc.x, pc.y);
    ctx.lineTo(pd.x, pd.y);
    ctx.closePath();
    ctx.fill();
  }
}

// Scattered palms and jungle trees on the green lowland.
function drawTrees(ctx, cam, grid) {
  for (let r = 1; r < grid.length - 1; r += 2) {
    for (let c = 1; c < grid[r].length - 1; c += 2) {
      const p0 = grid[r][c];
      if (p0.y < 8 || p0.y > 130) continue;
      const hsh = Math.sin(p0.x * 3.7 + p0.z * 9.1) * 43758.5453;
      if ((hsh - Math.floor(hsh)) > 0.16) continue;
      const base = project(cam, p0.x, p0.y, p0.z);
      const top = project(cam, p0.x, p0.y + 9, p0.z);
      if (!base || !top || base.d > 1600) continue;
      const s = Math.max(1, 700 / base.d);
      ctx.strokeStyle = '#5d4126';
      ctx.lineWidth = Math.max(1, 1.6 * s);
      ctx.beginPath();
      ctx.moveTo(base.x, base.y);
      ctx.lineTo(top.x, top.y);
      ctx.stroke();
      ctx.fillStyle = '#2c7a3e';
      ctx.beginPath();
      ctx.moveTo(top.x, top.y - 7 * s);
      ctx.lineTo(top.x - 5 * s, top.y + 2 * s);
      ctx.lineTo(top.x + 5 * s, top.y + 2 * s);
      ctx.closePath();
      ctx.fill();
    }
  }
}

// --- Runway -----------------------------------------------------------------
function drawRunway(ctx, cam) {
  const y = RUNWAY.elevationM + 0.35;
  const hw = RUNWAY.widthM / 2;
  const hl = RUNWAY.lengthM / 2;
  const cx = RUNWAY.centerX;
  const cz = RUNWAY.centerZ;
  // The strip in short segments: a segment whose end sits behind the camera
  // is skipped on its own, so the strip never vanishes wholesale when the
  // camera sits on it (takeoff roll, parked after landing).
  ctx.fillStyle = '#33383e';
  for (let x0 = -hl; x0 < hl; x0 += 47.5) {
    const x1 = Math.min(hl, x0 + 47.5);
    const corners = [
      project(cam, cx + x0, y, cz - hw), project(cam, cx + x1, y, cz - hw),
      project(cam, cx + x1, y, cz + hw), project(cam, cx + x0, y, cz + hw),
    ];
    if (corners.some((p) => !p)) continue;
    ctx.beginPath();
    corners.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.fill();
  }
  // Edge lines along the strip.
  for (const dz of [-hw + 1, hw - 1]) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    let started = false;
    for (let x = -hl; x <= hl; x += 20) {
      const p = project(cam, cx + x, y + 0.05, cz + dz);
      if (!p) continue;
      if (!started) { ctx.moveTo(p.x, p.y); started = true; } else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }
  // Centreline dashes.
  ctx.strokeStyle = '#f5f5f0';
  ctx.lineWidth = 3;
  for (let x = -hl + 18; x < hl - 10; x += 36) {
    const a = project(cam, x, y + 0.1, cz);
    const b = project(cam, x + 20, y + 0.1, cz);
    if (a && b) {
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }
  // Threshold bars at the west end and the big "09".
  for (const dz of [-8, -3, 3, 8]) {
    const a = project(cam, cx - hl + 6, y + 0.1, cz + dz);
    const b = project(cam, cx - hl + 26, y + 0.1, cz + dz);
    if (a && b) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }
  // Edge lights, warm amber dots.
  for (let x = -hl; x <= hl; x += 38) {
    for (const dz of [-hw - 2, hw + 2]) {
      const p = project(cam, x, y + 1, cz + dz);
      if (p && p.d < 1400) {
        ctx.fillStyle = '#ffb347';
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(1.5, 260 / p.d), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // Windsock, hangar and palms beside the strip.
  drawWindsock(ctx, cam, cx - 90, y, cz - hw - 26);
  drawPalm(ctx, cam, cx + 130, y, cz - hw - 18, 1);
  drawPalm(ctx, cam, cx + 165, y, cz - hw - 24, 0.8);
  drawHangar(ctx, cam, cx + 120, y, cz + hw + 34);
}

function drawWindsock(ctx, cam, x, y, z) {
  const base = project(cam, x, y, z);
  const top = project(cam, x, y + 9, z);
  if (!base || !top) return;
  ctx.strokeStyle = '#dfe3e6';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(base.x, base.y);
  ctx.lineTo(top.x, top.y);
  ctx.stroke();
  ctx.strokeStyle = '#ff7a1a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(top.x, top.y);
  ctx.lineTo(top.x + 14, top.y + 3);
  ctx.stroke();
}

function drawPalm(ctx, cam, x, y, z, s) {
  const base = project(cam, x, y, z);
  const top = project(cam, x, y + 11 * s, z);
  if (!base || !top) return;
  ctx.strokeStyle = '#6b4a2a';
  ctx.lineWidth = 3 * s;
  ctx.beginPath();
  ctx.moveTo(base.x, base.y);
  ctx.lineTo(top.x, top.y);
  ctx.stroke();
  ctx.strokeStyle = '#2f8f4e';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.4;
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(top.x + Math.cos(a) * 10 * s, top.y + Math.sin(a) * 5 * s + 3);
    ctx.stroke();
  }
}

function drawHangar(ctx, cam, x, y, z) {
  const a = project(cam, x - 14, y, z);
  const b = project(cam, x + 14, y, z);
  const c = project(cam, x + 14, y + 9, z);
  const d = project(cam, x - 14, y + 9, z);
  if (!a || !b || !c || !d) return;
  ctx.fillStyle = '#c8ccd0';
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(c.x, c.y);
  ctx.lineTo(d.x, d.y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e2572b';
  ctx.beginPath();
  ctx.moveTo(d.x, d.y);
  ctx.lineTo(c.x, c.y);
  ctx.lineTo((c.x + d.x) / 2, Math.min(c.y, d.y) - 8);
  ctx.closePath();
  ctx.fill();
}

// --- Rings and clouds -------------------------------------------------------
function drawRings(ctx, cam, rings, nextIndex, timeSec) {
  rings.forEach((ring, i) => {
    const p = project(cam, ring.x, ring.y, ring.z);
    if (!p || p.d < 8) return;
    const rPx = Math.max(3, (ring.radius * p.s) | 0);
    const isNext = i === nextIndex;
    const passed = ring.passed;
    const pulse = isNext ? 0.75 + 0.25 * Math.sin(timeSec * 4) : 1;
    if (isNext) {
      // A shaft of light marks the next ring from far away.
      const top = project(cam, ring.x, ring.y + 170, ring.z);
      if (top) {
        const g = ctx.createLinearGradient(p.x, p.y, top.x, top.y);
        g.addColorStop(0, 'rgba(255,176,66,0.5)');
        g.addColorStop(1, 'rgba(255,176,66,0)');
        ctx.strokeStyle = g;
        ctx.lineWidth = Math.max(2, rPx * 0.16);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(top.x, top.y);
        ctx.stroke();
      }
    }
    ctx.save();
    ctx.globalAlpha = passed ? 0.55 : pulse;
    ctx.strokeStyle = passed ? '#3ddc84' : isNext ? '#ffb042' : '#ff8c2e';
    ctx.lineWidth = Math.max(2.5, rPx * 0.14);
    ctx.shadowColor = passed ? '#3ddc84' : '#ff9a1f';
    ctx.shadowBlur = isNext ? 22 : 10;
    ctx.beginPath();
    ctx.arc(p.x, p.y, rPx, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    if (isNext && rPx > 26) {
      ctx.fillStyle = '#fff3d6';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(ring.name, p.x, p.y - rPx - 10);
    }
  });
}

function drawClouds(ctx, cam, clouds, timeSec) {
  for (const c of clouds) {
    const x = c.x + timeSec * c.drift;
    const p = project(cam, x, c.y, c.z);
    if (!p || p.d < 20) continue;
    const s = p.s * 34 * c.scale;
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    for (const [ox, oy, r] of [[-1.4, 0.2, 0.9], [0, 0, 1.25], [1.4, 0.25, 0.85], [0.5, -0.45, 0.8]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * s, p.y + oy * s, r * s, r * s * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawBirds(ctx, cam, birds, timeSec) {
  for (const b of birds) {
    const a = b.angle + timeSec * b.speed;
    const x = 60 + Math.cos(a) * b.radius;
    const z = -140 + Math.sin(a) * b.radius;
    const p = project(cam, x, b.height, z);
    if (!p || p.d < 30 || p.d > 900) continue;
    const s = Math.max(2, 900 / p.d);
    const flap = Math.sin(timeSec * 7 + b.angle * 5) * s * 0.7;
    ctx.strokeStyle = 'rgba(30,30,30,0.85)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(p.x - s * 2.2, p.y - flap);
    ctx.lineTo(p.x, p.y);
    ctx.lineTo(p.x + s * 2.2, p.y - flap);
    ctx.stroke();
  }
}

// --- The Nusa-1 ---------------------------------------------------------------
function drawPlane(ctx, plane, timeSec, viewMode) {
  if (viewMode === 'cockpit') {
    drawCockpitNose(ctx, plane, timeSec);
    return;
  }
  const cx = W / 2;
  const cy = H * 0.66 + plane.pitchDeg * 1.1;
  const roll = plane.rollDeg * DEG;
  const propAngle = timeSec * (6 + plane.speedKt * 0.35);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(roll * 0.85);
  // Wings, wide and slightly swept.
  ctx.fillStyle = '#f4ead2';
  ctx.strokeStyle = '#0f766e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-168, 26);
  ctx.lineTo(-30, 6);
  ctx.lineTo(30, 6);
  ctx.lineTo(168, 26);
  ctx.lineTo(150, 44);
  ctx.lineTo(-150, 44);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Fuselage, tail near the camera, nose away.
  const body = ctx.createLinearGradient(0, 62, 0, -96);
  body.addColorStop(0, '#fbf3dd');
  body.addColorStop(1, '#e8d9ae');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-24, 62);
  ctx.quadraticCurveTo(-30, -10, -13, -88);
  ctx.quadraticCurveTo(0, -98, 13, -88);
  ctx.quadraticCurveTo(30, -10, 24, 62);
  ctx.quadraticCurveTo(0, 72, -24, 62);
  ctx.fill();
  ctx.strokeStyle = '#0f766e';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Teal cheatlines along the fuselage.
  ctx.strokeStyle = '#0f766e';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-19, 40);
  ctx.quadraticCurveTo(-22, -20, -11, -72);
  ctx.moveTo(19, 40);
  ctx.quadraticCurveTo(22, -20, 11, -72);
  ctx.stroke();
  ctx.strokeStyle = '#e2572b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-15, 30);
  ctx.quadraticCurveTo(-17, -20, -9, -64);
  ctx.moveTo(15, 30);
  ctx.quadraticCurveTo(17, -20, 9, -64);
  ctx.stroke();
  // Tailplane and fin.
  ctx.fillStyle = '#f4ead2';
  ctx.strokeStyle = '#0f766e';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-64, 44);
  ctx.lineTo(-12, 34);
  ctx.lineTo(12, 34);
  ctx.lineTo(64, 44);
  ctx.lineTo(56, 56);
  ctx.lineTo(-56, 56);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#0f766e';
  ctx.beginPath();
  ctx.moveTo(-8, 58);
  ctx.lineTo(0, 8);
  ctx.lineTo(8, 58);
  ctx.closePath();
  ctx.fill();
  // Propeller disc at the nose, spinning.
  ctx.save();
  ctx.translate(0, -88);
  ctx.fillStyle = 'rgba(40,44,52,0.16)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 30, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(propAngle);
  ctx.fillStyle = 'rgba(30,32,38,0.75)';
  ctx.fillRect(-2, -30, 4, 60);
  ctx.fillRect(-30, -2, 60, 4);
  ctx.restore();
  ctx.fillStyle = '#e2572b';
  ctx.beginPath();
  ctx.arc(0, -88, 6, 0, Math.PI * 2);
  ctx.fill();
  // Navigation lights.
  const blink = Math.sin(timeSec * 6) > 0;
  ctx.fillStyle = '#ff2e2e';
  ctx.beginPath();
  ctx.arc(-166, 34, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2eff6a';
  ctx.beginPath();
  ctx.arc(166, 34, 4, 0, Math.PI * 2);
  ctx.fill();
  if (blink) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 66, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCockpitNose(ctx, plane, timeSec) {
  const cx = W / 2;
  const baseY = H * 0.9 + plane.pitchDeg * 1.4;
  ctx.save();
  ctx.translate(cx, baseY);
  ctx.rotate(plane.rollDeg * DEG * 0.5);
  const g = ctx.createLinearGradient(0, -150, 0, 40);
  g.addColorStop(0, '#e8d9ae');
  g.addColorStop(1, '#8a7a52');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-140, 30);
  ctx.quadraticCurveTo(-115, -110, 0, -150);
  ctx.quadraticCurveTo(115, -110, 140, 30);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#0f766e';
  ctx.lineWidth = 3;
  ctx.stroke();
  // Propeller, seen from the cockpit.
  const propAngle = timeSec * (6 + plane.speedKt * 0.35);
  ctx.save();
  ctx.translate(0, -118);
  ctx.fillStyle = 'rgba(40,44,52,0.14)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 78, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(propAngle);
  ctx.fillStyle = 'rgba(30,32,38,0.6)';
  ctx.fillRect(-2.5, -78, 5, 156);
  ctx.fillRect(-78, -2.5, 156, 5);
  ctx.restore();
  ctx.fillStyle = '#e2572b';
  ctx.beginPath();
  ctx.arc(0, -118, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// --- Instruments ------------------------------------------------------------
function drawDial(ctx, x, y, r, label, valueText, needleAngle, minA, maxA) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#0b1118';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3ddc84';
  ctx.lineWidth = 2;
  ctx.shadowColor = '#3ddc84';
  ctx.shadowBlur = 8;
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#cfe8d8';
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= 10; i++) {
    const a = minA + ((maxA - minA) * i) / 10;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (r - 8), Math.sin(a) * (r - 8));
    ctx.lineTo(Math.cos(a) * (r - 2), Math.sin(a) * (r - 2));
    ctx.stroke();
  }
  ctx.strokeStyle = '#ffb042';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(needleAngle) * (r - 10), Math.sin(needleAngle) * (r - 10));
  ctx.stroke();
  ctx.fillStyle = '#eafff3';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(valueText, 0, r * 0.52);
  ctx.fillStyle = '#8fb8a2';
  ctx.font = '10px system-ui, sans-serif';
  ctx.fillText(label, 0, -r - 7);
  ctx.restore();
}

function drawAttitude(ctx, x, y, r, pitchDeg, rollDeg) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.rotate(-rollDeg * DEG);
  const off = Math.max(-r, Math.min(r, pitchDeg * 1.4));
  ctx.fillStyle = '#5fb7e8';
  ctx.fillRect(-r - 2, -r - 2 + off, r * 2 + 4, r + 2 - off);
  ctx.fillStyle = '#8a5a33';
  ctx.fillRect(-r - 2, off, r * 2 + 4, r + 2);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r, off);
  ctx.lineTo(r, off);
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#3ddc84';
  ctx.lineWidth = 2;
  ctx.shadowColor = '#3ddc84';
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;
  // Fixed aircraft symbol.
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-r * 0.55, 0);
  ctx.lineTo(-r * 0.15, 0);
  ctx.moveTo(r * 0.15, 0);
  ctx.lineTo(r * 0.55, 0);
  ctx.moveTo(0, 2);
  ctx.lineTo(0, 8);
  ctx.stroke();
  ctx.fillStyle = '#8fb8a2';
  ctx.font = '10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ATTITUDE', 0, -r - 7);
  ctx.restore();
}

function drawDashboard(ctx, plane, viewMode, timeSec) {
  const panelH = viewMode === 'cockpit' ? 168 : 138;
  const y0 = H - panelH;
  const g = ctx.createLinearGradient(0, y0, 0, H);
  g.addColorStop(0, '#1b2634');
  g.addColorStop(1, '#0a0f16');
  ctx.fillStyle = g;
  ctx.fillRect(0, y0, W, panelH);
  ctx.fillStyle = '#3ddc84';
  ctx.fillRect(0, y0, W, 2);

  const cy = y0 + panelH / 2 + 6;
  // Throttle lever, far left.
  ctx.fillStyle = '#0b1118';
  ctx.fillRect(28, y0 + 22, 16, panelH - 44);
  ctx.fillStyle = '#3ddc84';
  ctx.shadowColor = '#3ddc84';
  ctx.shadowBlur = 6;
  const leverY = y0 + panelH - 26 - (plane.throttle / 100) * (panelH - 48);
  ctx.fillRect(24, leverY - 5, 24, 10);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#8fb8a2';
  ctx.font = '10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('THR', 36, y0 + 14);
  ctx.fillText(`${plane.throttle | 0}%`, 36, H - 8);

  // Attitude, airspeed, altimeter, vertical speed.
  drawAttitude(ctx, 250, cy, 46, plane.pitchDeg, plane.rollDeg);
  const spdA = -Math.PI * 0.75 + (Math.min(180, plane.speedKt) / 180) * Math.PI * 1.5;
  drawDial(ctx, 380, cy, 40, 'AIRSPEED kt', `${plane.speedKt | 0}`, spdA, -Math.PI * 0.75, Math.PI * 0.75);
  const altFt = plane.y * 3.28084;
  const altA = -Math.PI * 0.75 + (((altFt % 1000) / 1000) * Math.PI * 1.5);
  drawDial(ctx, 490, cy, 40, 'ALTIMETER ft', `${altFt | 0}`, altA, -Math.PI * 0.75, Math.PI * 0.75);
  const vsiA = -Math.PI * 0.75 + ((Math.max(-10, Math.min(10, plane.verticalSpeedMs)) + 10) / 20) * Math.PI * 1.5;
  drawDial(ctx, 590, cy, 32, 'VERT m/s', `${plane.verticalSpeedMs >= 0 ? '+' : ''}${plane.verticalSpeedMs.toFixed(1)}`, vsiA, -Math.PI * 0.75, Math.PI * 0.75);

  // Fuel gauge and RPM, right side.
  const fx = 700;
  ctx.fillStyle = '#8fb8a2';
  ctx.font = '10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('FUEL', fx, y0 + 16);
  ctx.fillStyle = '#0b1118';
  ctx.fillRect(fx, y0 + 22, 150, 14);
  const fuelCol = plane.fuelPercent < FLIGHT_CONFIG.lowFuelPercent ? '#ff5a3c' : '#3ddc84';
  ctx.fillStyle = fuelCol;
  ctx.shadowColor = fuelCol;
  ctx.shadowBlur = 6;
  ctx.fillRect(fx, y0 + 22, 150 * (plane.fuelPercent / 100), 14);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#eafff3';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(`${plane.fuelPercent.toFixed(0)}%`, fx + 158, y0 + 34);
  ctx.fillStyle = '#8fb8a2';
  ctx.font = '10px system-ui, sans-serif';
  ctx.fillText('RPM', fx, y0 + 56);
  ctx.fillStyle = '#0b1118';
  ctx.fillRect(fx, y0 + 62, 150, 10);
  ctx.fillStyle = '#ffb042';
  ctx.fillRect(fx, y0 + 62, 150 * (0.25 + (plane.throttle / 100) * 0.7), 10);

  // Warning lights.
  const warnY = y0 + 92;
  const warn = (x, label, on, color) => {
    ctx.fillStyle = on ? color : '#22303e';
    ctx.shadowColor = on ? color : 'transparent';
    ctx.shadowBlur = on ? 12 : 0;
    ctx.beginPath();
    ctx.arc(x, warnY, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#8fb8a2';
    ctx.font = '10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, x, warnY + 22);
  };
  const stallBlink = plane.stalled && Math.sin(timeSec * 10) > 0;
  warn(fx + 12, 'STALL', stallBlink, '#ff2e2e');
  warn(fx + 72, 'LOW FUEL', plane.fuelPercent < FLIGHT_CONFIG.lowFuelPercent, '#ffb042');
  warn(fx + 132, 'ENGINE', plane.engineOut, '#ff2e2e');

  // Score block, far right.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#8fb8a2';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('SCORE', W - 30, y0 + 20);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`${plane.score}`, W - 30, y0 + 52);
  ctx.fillStyle = '#eafff3';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(`RINGS ${plane.ringsPassed}/${plane.rings.length}`, W - 30, y0 + 80);
  ctx.fillStyle = '#8fb8a2';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText(`TIME ${Math.floor(plane.flightTimeSec / 60)}:${String(Math.floor(plane.flightTimeSec % 60)).padStart(2, '0')}`, W - 30, y0 + 100);
}

// --- HUD ----------------------------------------------------------------------
function drawCompass(ctx, plane) {
  const cx = W / 2;
  const y = 14;
  ctx.fillStyle = 'rgba(8,14,22,0.55)';
  ctx.fillRect(cx - 190, y, 380, 30);
  ctx.strokeStyle = 'rgba(61,220,132,0.7)';
  ctx.lineWidth = 1;
  ctx.strokeRect(cx - 190, y, 380, 30);
  const labels = [[0, 'N'], [45, 'NE'], [90, 'E'], [135, 'SE'], [180, 'S'], [225, 'SW'], [270, 'W'], [315, 'NW']];
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const [deg, name] of labels) {
    let rel = ((deg - plane.headingDeg + 540) % 360) - 180;
    const x = cx + rel * 2.1;
    if (x < cx - 185 || x > cx + 185) continue;
    ctx.fillStyle = deg % 90 === 0 ? '#ffd23e' : '#cfe8d8';
    ctx.fillText(name, x, y + 19);
  }
  // Centre marker and digital heading.
  ctx.fillStyle = '#ffb042';
  ctx.beginPath();
  ctx.moveTo(cx - 6, y + 30);
  ctx.lineTo(cx + 6, y + 30);
  ctx.lineTo(cx, y + 38);
  ctx.closePath();
  ctx.fill();
}

function drawHud(ctx, plane, ringInfo, timeSec) {
  // Top bar: altitude, speed, heading.
  ctx.fillStyle = 'rgba(8,14,22,0.55)';
  ctx.fillRect(16, 12, 250, 66);
  ctx.strokeStyle = 'rgba(61,220,132,0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(16, 12, 250, 66);
  ctx.textAlign = 'left';
  const altFt = plane.y * 3.28084;
  const rows = [
    ['ALT', `${altFt.toFixed(0)} ft`],
    ['SPD', `${plane.speedKt.toFixed(0)} kt`],
    ['HDG', `${String(Math.round(plane.headingDeg)).padStart(3, '0')}°`],
  ];
  rows.forEach(([label, val], i) => {
    const y = 32 + i * 20;
    ctx.fillStyle = '#8fb8a2';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(label, 28, y);
    ctx.fillStyle = '#eafff3';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(val, 78, y);
  });
  drawCompass(ctx, plane);

  // Next-ring beacon, top right.
  if (ringInfo) {
    const arrow = ringInfo.relativeBearingDeg < -25 ? '◀◀' : ringInfo.relativeBearingDeg > 25 ? '▶▶' : '▲';
    ctx.fillStyle = 'rgba(8,14,22,0.55)';
    ctx.fillRect(W - 266, 12, 250, 44);
    ctx.strokeStyle = 'rgba(255,176,66,0.7)';
    ctx.strokeRect(W - 266, 12, 250, 44);
    ctx.fillStyle = '#ffb042';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${arrow} ${ringInfo.name}  •  ${ringInfo.distanceM} m`, W - 254, 40);
  } else {
    ctx.fillStyle = 'rgba(8,14,22,0.55)';
    ctx.fillRect(W - 266, 12, 250, 44);
    ctx.strokeStyle = 'rgba(61,220,132,0.7)';
    ctx.strokeRect(W - 266, 12, 250, 44);
    ctx.fillStyle = '#3ddc84';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('✓ ALL RINGS — LAND NOW', W - 254, 40);
  }

  // Centre flight-path marker.
  const cx = W / 2;
  const cy = H * 0.42;
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 10, 0, Math.PI * 2);
  ctx.moveTo(cx - 16, cy);
  ctx.lineTo(cx - 8, cy);
  ctx.moveTo(cx + 8, cy);
  ctx.lineTo(cx + 16, cy);
  ctx.moveTo(cx, cy - 16);
  ctx.lineTo(cx, cy - 8);
  ctx.moveTo(cx, cy + 8);
  ctx.lineTo(cx, cy + 16);
  ctx.stroke();
  void timeSec;
}

// --- Overlays -------------------------------------------------------------------
function drawPanel(ctx, title, lines, accent) {
  const w = 640;
  const h = 150 + lines.length * 30;
  const x = (W - w) / 2;
  const y = (H - h) / 2 - 40;
  ctx.fillStyle = 'rgba(6,12,20,0.82)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = accent;
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, W / 2, y + 52);
  ctx.fillStyle = '#eafff3';
  ctx.font = '17px system-ui, sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, W / 2, y + 96 + i * 30));
}

export function drawOverlay(ctx, state, plane) {
  ctx.fillStyle = 'rgba(4,10,18,0.45)';
  ctx.fillRect(0, 0, W, H);
  if (state === 'menu') {
    drawPanel(ctx, 'NUSA WINGS', [
      'Island Hopper — Kepulauan Nusa',
      'Take off, fly all 5 rings around the volcano, then land on the runway.',
      '↑ ↓ pitch   •   ← → bank   •   W / S throttle   •   Mouse steers too',
      'C cockpit view   •   P pause   •   M mute   •   R restart',
      '— PRESS ENTER OR CLICK TO FLY —',
    ], '#3ddc84');
  } else if (state === 'paused') {
    drawPanel(ctx, 'PAUSED', ['Take a breath. The island will wait.', 'P to resume  •  R to restart'], '#ffb042');
  } else if (state === 'landed') {
    const bonus = plane.missionComplete ? 'MISSION COMPLETE — all 5 rings + a clean landing!' : 'Landed clean. Fly the rings first next time for the full mission.';
    drawPanel(ctx, plane.missionComplete ? 'MISSION COMPLETE!' : 'LANDED!', [
      bonus,
      `Score ${plane.score}   •   Rings ${plane.ringsPassed}/${plane.rings.length}   •   Fuel ${plane.fuelPercent.toFixed(0)}% left`,
      'Press R to fly again.',
    ], '#3ddc84');
  } else if (state === 'crashed') {
    drawPanel(ctx, 'CRASHED', [
      plane.crashReason || 'The Nusa-1 is down.',
      `Score ${plane.score}   •   Rings ${plane.ringsPassed}/${plane.rings.length}`,
      'Press R to try again — the volcano is patient, and so is the runway.',
    ], '#ff5a3c');
  }
}

// --- Main scene ---------------------------------------------------------------
export function renderScene(ctx, world, plane, viewMode, state, ringInfo, timeSec) {
  const cam = makeCamera(plane, viewMode);
  drawBackdrop(ctx, cam);
  drawTerrain(ctx, cam, world.grid);
  drawTrees(ctx, cam, world.grid);
  drawRunway(ctx, cam);
  drawClouds(ctx, cam, world.clouds, timeSec);
  drawRings(ctx, cam, plane.rings, plane.ringsPassed, timeSec);
  drawBirds(ctx, cam, world.birds, timeSec);
  drawPlane(ctx, plane, timeSec, viewMode);
  if (state === 'flying' || state === 'paused') {
    drawHud(ctx, plane, ringInfo, timeSec);
    drawDashboard(ctx, plane, viewMode, timeSec);
  }
  if (state !== 'flying') drawOverlay(ctx, state, plane);
}
