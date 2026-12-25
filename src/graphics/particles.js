"use strict";

// Pipe centres in body space, matching coupe.js, models.js and japan.js.
const exhaustTips = [
  [-0.802, -0.628, 0.628, 0.802],
  [-0.794, -0.59, 0.59, 0.794],
  [-0.692],
  [-0.692],
  [-0.794, -0.59, 0.59, 0.794],
  [-0.692],
  [-0.774, -0.634],
  [-0.829, -0.622, 0.622, 0.829],
  [-0.671, 0.671],
];
const sparkPool = [], hotPoints = [];
let sparkSeed = 617;
function sparkNoise() {
  sparkSeed = (Math.imul(sparkSeed, 1664525) + 1013904223) >>> 0;
  return sparkSeed / 4294967296;
}

// Reuse the additive car-light batch for both the road reflection and main pass.
function hotPoint(index) {
  const v = (hotPoints[index] ??= new Array(8));
  carLights.push(v);
  return v;
}
function particleLights(dt) {
  let index = 0;
  if (car.exhaust > 0) {
    const power = car.exhaust / 0.15,
      z = modelId === 0 ? 2.51 : 2.48;
    for (const x of exhaustTips[modelId]) {
      const length = (0.35 + sparkNoise() * 0.23) * power;
      for (let j = 0; j < 9; j++) {
        const v = hotPoint(index++), t = j / 8;
        transformPoint(localPose.body, x, 0.26 + t * t * 0.04, z + length * t, v);
        v[3] = j < 2 ? 0.27 : 1;
        v[4] = j < 2 ? 0.61 : 0.86 - 0.59 * t;
        v[5] = j < 2 ? 1 : 0.12;
        v[6] = (0.48 - 0.23 * t) * (0.64 + 0.36 * power);
        v[7] = (1.18 - t * 0.62) * power;
      }
    }
    car.exhaust = max(0, car.exhaust - dt);
  }

  // Integrate in world space so hot fragments fall behind the moving body.
  for (let i = car.sparkCount - 1; i >= 0; i--) {
    const s = sparkPool[i];
    s.life -= dt;
    if (s.life <= 0) {
      sparkPool[i] = sparkPool[--car.sparkCount];
      sparkPool[car.sparkCount] = s;
      continue;
    }
    s.x += s.vx * dt;
    s.z += s.vz * dt;
    s.vy -= 12 * dt;
    s.y += s.vy * dt;
    if (s.y < 0.02) {
      s.y = 0.02;
      s.vy = -s.vy * 0.42;
      s.vx *= 0.7;
      s.vz *= 0.7;
    }
  }

  const c = car.scrape;
  if (c.energy) {
    const count = min(72 - car.sparkCount, 4 + round(c.energy * 12));
    for (let i = 0; i < count; i++) {
      const s = (sparkPool[car.sparkCount++] ??= {}),
        along = c.tangent * (sparkNoise() * 0.48 + 0.07) + (sparkNoise() - 0.5) * 9,
        away = 0.5 + sparkNoise() * 3.5;
      s.x = c.x;
      s.z = c.z;
      s.y = 0.19 + sparkNoise() * 0.37;
      s.vx = c.nz * along + c.nx * away;
      s.vz = -c.nx * along + c.nz * away;
      s.vy = (sparkNoise() - 0.38) * 5.3;
      s.life = s.duration = 0.18 + 0.29 * sparkNoise();
    }
    c.energy = 0;
  }
  for (let i = 0; i < car.sparkCount; i++) {
    const s = sparkPool[i], heat = s.life / s.duration;
    for (let j = 0; j < 8 && j * 0.0025 <= s.duration - s.life; j++) {
      const v = hotPoint(index++), tail = j * 0.0025;
      v[0] = s.x - s.vx * tail;
      v[1] = max(0.02, s.y - s.vy * tail);
      v[2] = s.z - s.vz * tail;
      v[3] = 1;
      v[4] = 0.105 + 0.61 * heat;
      v[5] = 0.23 * heat;
      v[6] = 0.165 - j * 0.012;
      v[7] = heat * (1.65 - j * 0.19);
    }
  }
}
