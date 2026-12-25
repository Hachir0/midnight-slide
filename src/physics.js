"use strict";

// Fixed-step arcade handling. Velocities are in m/s, yaw is in radians and r is yaw rate.
let car,
  cones,
  combo,
  total,
  best = 0,
  record = 0,
  chainTime,
  multi,
  smokeCount,
  skids,
  skidPrev,
  camYaw,
  camMode = 0,
  assist = 1,
  keys = {},
  kick = 0,
  transition = 0,
  side = 0,
  flash = 0,
  toast = "",
  toastTime = 0;
const arcTargets = [],
  arcs = [];
let arcLeader = null,
  arcAmount = 0,
  wallTimer = 0;
function clearArcs() {
  // Trees and poles are too small to award a drift lap.
  arcTargets.length = 0;
  for (const island of islands) if (island[2] >= 1) arcTargets.push(island);
  arcs.length = arcTargets.length;
  arcs.fill(0);
  arcLeader = null;
  arcAmount = 0;
}
function updateArcs(p, dt) {
  let furthest = 0;
  for (let i = 0; i < arcTargets.length; i++) {
    let [x, z, r] = arcTargets[i],
      dx = p.x - x,
      dz = p.z - z,
      dist = hypot(dx, dz);
    if (dist > r + 39) {
      arcs[i] = 0;
      continue;
    }
    let delta = ((dx * p.vz - dz * p.vx) * dt) / (dist * dist);
    arcs[i] += delta;
    if (abs(arcs[i]) >= T) {
      combo += 1000;
      info("Круг в заносе  +1 000", 2.2);
      arcs[i] = 0;
      multi = min(5, multi + 0.5);
    }
    if (abs(arcs[i]) > furthest) {
      furthest = abs(arcs[i]);
      arcLeader = arcTargets[i];
    }
  }
  arcAmount = furthest / T;
}
function reset() {
  clearArcs();
  wallTimer = 0;
  car = {
    x: 0,
    z: 45,
    vx: 0,
    vz: 0,
    yaw: 0,
    r: 0,
    steer: 0,
    u: 0,
    beta: 0,
    speed: 0,
    turn: 0,
    gas: 0,
    brake: 0,
    drift: 0,
    roll: 0,
    pitch: 0,
    spin: 0,
    rear: 0,
    rpm: 1200,
    gear: 1,
    shift: 0,
    boost: 0,
    exhaust: 0,
    exhaustDelay: 0,
    sparkCount: 0,
    scrape: { delay: 0, energy: 0 },
    scrub: 0,
    dirt: 0,
    scuffs: new Float32Array(12),
    damaged: false,
    deep: false,
    rotation: 0,
    spins: 0,
    pan: 0,
    hold: 0,
    camX: 0,
    camZ: 0,
  };
  cones = [];
  if (!worldId)
    for (let s of [-1, 1]) {
      for (let i = -2; i <= 2; i++) cones.push({ x: s * 12.7, z: i * 19 + 4, a: 0, vx: 0, vz: 0 });
      for (let i = -2; i <= 2; i++) cones.push({ x: s * 68, z: i * 29 + 6, a: 0, vx: 0, vz: 0 });
    }
  camYaw = 0;
  combo = total = chainTime = kick = side = transition = flash = toastTime = 0;
  multi = 1;
  smokeCount = 0;
  skids = [];
  skidPrev = null;
  keys = {};
}
function info(msg, time = 1.6) {
  toast = msg;
  toastTime = time;
}
function bank(wall = false) {
  if (combo >= 1) {
    let points = floor(combo);
    total += points;
    if (points > best) {
      best = points;
      storeSetting("chain", best);
    }
    if (total > record) {
      record = total;
      storeSetting("score", total);
    }
    info((wall ? "Касание  ·  " : "Серия  ·  ") + "+" + points.toLocaleString("ru-RU"), 1.8);
  }
  combo = 0;
  chainTime = 0;
  multi = 1;
  side = 0;
  clearArcs();
}
// Three zones on each side, then three across each bumper. Convert the
// contact normal to the car's frame so the scratches stay on the struck panel.
function scuffBody(p, nx, nz, offset, impactSpeed) {
  const slide = abs(p.vx * nz - p.vz * nx),
    amount = clamp((impactSpeed - 0.7) / 13) + clamp((slide - 5) / 42) * 0.14;
  if (!amount) return;
  const right = -nx * cos(p.yaw) - nz * sin(p.yaw),
    back = nx * sin(p.yaw) - nz * cos(p.yaw),
    sideHit = abs(right) > abs(back),
    panel = sideHit ? (right < 0 ? 0 : 3) : (back < 0 ? 6 : 9),
    zone = sideHit ? -offset / 1.34 : right * 1.6,
    i = panel + 1 + round(clamp(zone, -1, 1));
  p.scuffs[i] = min(1, p.scuffs[i] + amount);
  p.damaged = true;
}
function hit(nx, nz, depth, offset, hard = true) {
  let p = car;
  p.x += nx * depth;
  p.z += nz * depth;
  let vel = p.vx * nx + p.vz * nz;
  // Record the contact before the impulse, including shallow scrapes at speed.
  if (hard && vel <= 0 && !p.scrape.delay) {
    const s = p.scrape, tangent = p.vx * nz - p.vz * nx;
    if (abs(tangent) > 4 || vel < -5) {
      s.x = clamp(p.x + sin(p.yaw) * offset - nx, -limit - 0.36, limit + 0.36);
      s.z = clamp(p.z - cos(p.yaw) * offset - nz, -limit - 0.36, limit + 0.36);
      s.nx = nx;
      s.nz = nz;
      s.tangent = tangent;
      s.energy = clamp((abs(tangent) * 0.55 - vel) / 18);
      s.delay = 0.042;
    }
  }
  if (vel < -0.005) {
    scuffBody(p, nx, nz, offset, -vel);
    let force = -vel * 1.25;
    p.vx += nx * force;
    p.vz += nz * force;
    if (force > 1.8) {
      p.r *= 0.3;
      p.vx *= 0.86;
      p.vz *= 0.86;
      kick = min(1, force * 0.046);
      flash = 0.22;
      bank(true);
      impact(force);
    }
    p.yaw += clamp(offset * (cos(p.yaw) * nx + sin(p.yaw) * nz) * depth * 0.12, -0.04, 0.04);
  }
}
// Packed snow, dry coastal asphalt and dusty tarmac. The last three coefficients
// describe the surrounding deep snow, grass and loose sand respectively.
const terrain = [
  null,
  { grip: 0.78, drive: 0.85, offGrip: 0.5, offDrive: 0.48, drag: 0.46 },
  { grip: 1.12, drive: 1, offGrip: 0.75, offDrive: 0.76, drag: 0.21 },
  { grip: 0.94, drive: 0.95, offGrip: 0.57, offDrive: 0.56, drag: 0.39 },
];
const cityContact = { front: 1, rear: 1, frontDrive: 1, rearDrive: 1, drag: 0 },
  trackContact = { ...cityContact };
function roadContact(p, fx, fz, frontArm, rearArm, diff) {
  if (!worldId) return cityContact;
  // Both tires contribute to lateral grip. An open differential delivers
  // equal torque to both wheels, limited by the one with less traction.
  const ground = terrain[worldId],
    dx = -fz * 0.89,
    dz = fx * 0.89,
    xf = p.x + frontArm * fx,
    zf = p.z + frontArm * fz,
    xr = p.x - rearArm * fx,
    zr = p.z - rearArm * fz,
    front = (runoff(xf - dx, zf - dz) + runoff(xf + dx, zf + dz)) * 0.5,
    left = runoff(xr - dx, zr - dz),
    right = runoff(xr + dx, zr + dz),
    rear = (left + right) * 0.5;
  let ice = 0;
  if (worldId === 1) {
    // The snow shader uses the same fixed patches, independent of time and quality.
    const field = 0.5 + 0.5 * sin(p.x * 0.047 + p.z * 0.073) * cos(p.z * 0.057 - p.x * 0.031),
      t = clamp((field - 0.57) / 0.27);
    ice = t * t * (3 - 2 * t);
  }
  const grip = ground.grip - ice * 0.25,
    drive = ground.drive - ice * 0.18;
  trackContact.front = mix(grip, ground.offGrip, front);
  trackContact.rear = mix(grip, ground.offGrip, rear);
  trackContact.frontDrive = mix(drive, ground.offDrive, front);
  trackContact.rearDrive = mix(drive, ground.offDrive, mix(max(left, right), rear, diff.lock));
  trackContact.drag = ground.drag * (front + rear) * 0.5;
  return trackContact;
}
// Road speed selects a ratio. Wheelspin raises revs without forcing shifts
// mid-drift. Separate downshift thresholds prevent hunting near a change.
function powertrain(p, vehicle, spec, speed, backing, dt) {
  const { gears, shiftTime, redline, turbo } = vehicle,
    kmh = speed * 3.6 * (vehicle.v / spec.speed),
    throttle = max(0, p.gas);
  p.shift = max(0, p.shift - dt);
  if (backing || p.gear < 0 || speed < 1) {
    p.gear = backing ? -1 : 1;
    p.shift = 0;
  } else if (!p.shift) {
    const old = p.gear;
    if (old < gears.length && kmh >= gears[old - 1] * 0.96) p.gear++;
    else if (old > 1 && kmh < gears[old - 2] * 0.73) p.gear--;
    if (old !== p.gear) p.shift = shiftTime;
  }
  const ratio = kmh / (backing ? 43 : gears[p.gear - 1]),
    wheelspin = backing ? 0 : p.drift * throttle * (1 - vehicle.frontDrive) * 0.39,
    rev = max(1100 + abs(p.gas) * 1500, (ratio + wheelspin) * redline);
  p.rpm = damp(p.rpm, min(redline, rev), 15, dt);
  if (turbo) {
    const target = throttle * clamp((p.rpm / redline - 0.23) / 0.37);
    p.boost = damp(p.boost, target, target > p.boost ? 1 / vehicle.spoolTime : 6, dt);
  }
  // The clutch softens the torque interruption and progressively re-engages.
  const clutch = 1 - 0.72 * (p.shift / shiftTime),
    torque = p.gear <= 1 ? 1 : 0.82 + 0.18 * clamp((ratio + wheelspin - 0.4) / 0.42);
  return throttle * clutch * torque * (1 - turbo * (1 - p.boost));
}
function step(dt) {
  // Distances from the centre of mass to the axles follow from static balance.
  const vehicle = fleet[modelId],
    spec = performanceSpec(),
    rearArm = vehicle.wheelbase * vehicle.frontWeight,
    frontArm = vehicle.wheelbase - rearArm,
    steeringLock = vehicle.maxSteer * D;
  let p = car,
    go = !!(keys.KeyW || keys.ArrowUp),
    stop = !!(keys.KeyS || keys.ArrowDown),
    handbrake = !!keys.Space,
    input = Number(!!(keys.KeyD || keys.ArrowRight)) - Number(!!(keys.KeyA || keys.ArrowLeft));
  let steer = (p.steer = damp(p.steer, input, input * p.steer < 0 ? 15 : input ? 8.2 : 10, dt));
  let fx = sin(p.yaw),
    fz = -cos(p.yaw),
    rx = -fz,
    rz = fx;
  const diff = spec.differential,
    split = vehicle.frontDrive,
    contact = roadContact(p, fx, fz, frontArm, rearArm, diff),
    brakingGrip = (contact.front + contact.rear) * 0.5 * spec.tyre.brake;
  // Project world motion onto the forward and right axes before applying tire forces.
  let u = p.vx * fx + p.vz * fz,
    l = p.vx * rx + p.vz * rz,
    speed = hypot(u, l);
  let beta = atan2(-l, u),
    slip = abs(beta),
    sideSlip = atan2(-l, max(0.6, abs(u)));
  let spinning = clamp((abs(p.r) - 0.95) / 1.8);
  // A backwards slide is not a request for reverse. Select R with the
  // brake near a standstill and keep it while slowing down from reverse.
  const previousGear = p.gear,
    reversing = previousGear < 0 && u < -0.5,
    braking =
      (go && stop) ||
      (stop && !reversing && speed > 0.65) ||
      (go && (reversing || (u < -0.65 && speed < 7 && spinning < 0.1))),
    backing = reversing || (stop && !braking),
    gas = braking ? 0 : go ? 1 : stop ? -1 : 0;
  p.gas = damp(p.gas, gas, gas ? 11 : 15, dt);
  p.brake = braking || handbrake ? 1 : 0;
  let accel = powertrain(p, vehicle, spec, speed, backing, dt),
    lock = abs(steer),
    rolling = clamp((speed - 1) / 5);
  p.exhaustDelay = max(0, p.exhaustDelay - dt);
  if (p.gear > previousGear && previousGear > 0 && go && p.gas > 0.48 && !p.brake && !p.exhaustDelay) {
    p.exhaust = 0.15;
    p.exhaustDelay = 0.38;
  }
  let counter = clamp(steer * Math.sign(l)) * clamp(abs(l) * 0.45);
  let demand = clamp((lock - 0.29) * 2) * clamp((speed - 4) / 6);
  let spin = clamp((abs(l - rearArm * p.r) - 1.4) / 4);
  const rearLoad = (1 - split) * diff.breakaway;
  let slide = clamp(max(handbrake ? rolling : 0, accel * rearLoad * max(demand, spin), spin * 0.55));
  p.drift = damp(p.drift, slide, slide > p.drift ? 7.4 : 3.9, dt);
  // Local contact velocity at each axle, projected onto the tire normals.
  let front =
    steer * steeringLock * (1 / (1 + speed * 0.058) + 0.26 * p.drift) -
    assist * clamp(sideSlip, -0.78, 0.78) * 0.24 * rolling;
  front = clamp(front, -steeringLock, steeringLock);
  p.turn = damp(p.turn, front, 18, dt);
  let frontV = (l + frontArm * p.r) * cos(front) - u * sin(front),
    backV = l - rearArm * p.r;
  let fSlip = atan2(-frontV, max(3.1, abs(u * cos(front) + (l + frontArm * p.r) * sin(front)))),
    rSlip = atan2(-backV, max(3.1, abs(u)));
  let loose = clamp((slip - 0.98) / 0.81) * clamp((abs(p.r) - 0.72) / 1.03);
  let gripF = 9.4 - 3.45 * clamp((abs(fSlip) - 0.21) / 0.85),
    gripR = handbrake
      ? 1.05
      : 9.25 - 6.78 * p.drift + counter * 2.35 + (1 - lock) * (assist ? 3.78 : 2.64) * p.drift;
  let fast = clamp((speed - 16) / 20);
  let tire = spec.traction * (1 + fast * 0.56 + (raceGrip ? 0.48 : 0));
  // Keep the original coupe as the reference for the axle force curves.
  gripF *= tire * contact.front * (vehicle.frontWeight / 0.53);
  gripR *= tire * contact.rear * ((1 - vehicle.frontWeight) / 0.47);
  // Acceleration on loose dust breaks the rear tires free earlier.
  if (worldId === 3) gripR *= 1 - 0.08 * accel * rolling;
  if (!handbrake) {
    const powerSlip = (diff.breakaway - 1) * 5 * accel * (1 - split);
    gripR += p.drift *
      (fast * (raceGrip ? 4.6 : 1.75) + spec.tyre.slideGrip - powerSlip + (raceGrip ? 1.7 : 0));
    gripR = max(0.25, gripR);
  }
  let F = gripF * Math.tanh(fSlip * 6.4),
    R = gripR * Math.tanh(rSlip * 6.1);
  // Resolve the front share along the steered wheels. The handbrake
  // disconnects drive so an AWD car can still initiate a slide.
  const launch = mix(spec.tyre.launch, 1, clamp((speed - 12) / 19)),
    thrust = p.gas > 0
      ? accel * (spec.accel + p.drift * 1.4) * launch
      : p.gas * max(0, 7.5 + min(0, u) * 0.73),
    frontDrive = braking || handbrake ? 0 : thrust * split * contact.frontDrive,
    frontSide = F * cos(front) + frontDrive * sin(front);
  let drive = thrust * (1 - split) * contact.rearDrive + frontDrive * cos(front);
  if (braking) drive = -Math.sign(u) * min(abs(u) / dt, (21 + fast * 6) * brakingGrip);
  if (handbrake) drive = -Math.sign(u) * min(abs(u) / dt, 4.2 * contact.rear * spec.tyre.brake);
  const vmax = spec.speed / 3.6;
  let resist =
    ((spec.accel - 0.018 * vmax) * speed) / (vmax * vmax) +
    (gas ? 0.018 : 0.064) +
    contact.drag * (1 + speed * 0.018) +
    p.drift * 0.027;
  let ax = drive * (1 - 0.63 * loose * clamp((speed - 4) / 6)) - F * sin(front),
    ay = (frontSide + R) * (1 - 0.42 * loose);
  if (!gas && !handbrake && !braking) ax -= clamp(u * 3, -1.7, 1.7);
  p.vx += (fx * ax + rx * ay - p.vx * resist) * dt;
  p.vz += (fz * ax + rz * ay - p.vz * resist) * dt;
  // F and R are forces per kg. Convert their moments to yaw acceleration.
  let torque = ((frontSide * frontArm - R * rearArm) * vehicle.mass) / vehicle.yawInertia;
  let drag = 1.02 + 0.56 * assist + counter * 1.9;
  let gripTurn = (steer * steeringLock * u) / (vehicle.wheelbase * (1.3 + abs(u) * 0.088));
  let weight = max(spinning, clamp((speed + abs(p.r) * 1.2 - 1.6) / 4.5));
  let powerOversteer = steer * p.drift * (handbrake ? 3.9 * rolling : accel * (1.15 + loose * 2.8));
  if (!handbrake) powerOversteer *= rearLoad * (1 - fast * 0.72);
  let damping = drag * (1 - 0.62 * loose * p.drift);
  let angular = torque * (1 - 0.97 * loose) + powerOversteer - p.r * damping;
  let burnout = handbrake ? 0 : spinning * clamp(1.7 - speed * 0.137) * accel * lock;
  angular = mix(angular, steer * 4.85 - p.r * 1.08, burnout);
  if (burnout > 0.02) {
    // Limit outward creep once the tires have settled into a tight donut.
    let grip = burnout * clamp((abs(p.r) - 2.5) * 0.8) * 1.95;
    p.vx -= (p.vx - rx * (-1.02 * p.r) - fx * 1.85) * grip * dt;
    p.vz -= (p.vz - rz * (-1.02 * p.r) - fz * 1.85) * grip * dt;
  }
  // With the steering unwound, the front tires regain grip at low speeds.
  let bite = clamp((11 - speed) / 4) * clamp((abs(p.r) - 0.95) / 1.15);
  angular -= p.r * bite * (1 - lock) * 3.95;
  p.r += dt * mix((gripTurn - p.r) * 10, angular, weight);
  p.r = clamp(p.r, -6.8, 6.8);
  p.yaw += p.r * dt;

  p.x += p.vx * dt;
  p.z += p.vz * dt;
  p.scrape.delay = max(0, p.scrape.delay - dt);
  for (let offset of [-1.34, 0, 1.34]) {
    let x = p.x + fx * offset,
      z = p.z + fz * offset;
    if (abs(x) > limit) hit(-Math.sign(x), 0, abs(x) - limit, offset);
    if (abs(z) > limit) hit(0, -Math.sign(z), abs(z) - limit, offset);
    hitScenery(x, z, offset);
  }
  if (worldId) hitRoadside(p, dt);
  for (let c of cones) {
    let x = c.x - p.x,
      z = c.z - p.z;
    if (!c.a && abs(x * rx + z * rz) < 1.2 && abs(x * fx + z * fz) < 2.57) {
      c.a = 0.01;
      c.vx = p.vx * 0.57 + x;
      c.vz = p.vz * 0.57 + z;
      impact(2);
    }
    if (c.a > 0) {
      c.a = min(PI / 2, c.a + dt * 6.5);
      c.x += c.vx * dt;
      c.z += c.vz * dt;
      c.vx *= 1 - dt * 1.94;
      c.vz *= 1 - dt * 1.94;
    }
  }
  p.speed = hypot(p.vx, p.vz);
  p.u = p.vx * sin(p.yaw) - p.vz * cos(p.yaw);
  let lateral = p.vx * cos(p.yaw) + p.vz * sin(p.yaw);
  p.beta = p.speed > 0.33 ? atan2(-lateral, p.u) : 0;
  p.roll = damp(p.roll, clamp(ay * 0.0055, -0.076, 0.076), 8, dt);
  p.pitch = damp(p.pitch, clamp(ax * 0.0035, -0.055, 0.046), 9, dt);
  p.spin -= (dt * (u * cos(front) + (l + frontArm * p.r) * sin(front))) / hub;
  if (!handbrake) p.rear -= dt * (max(-9, u) / hub + p.drift * accel * rearLoad * 60);
  let rate = abs(p.r),
    angle = abs(p.beta),
    wheelSpeed = abs(lateral - rearArm * p.r);
  p.scrub =
    clamp((wheelSpeed - 1) * 0.19 + (handbrake ? 0.64 : 0) + p.drift * accel * 0.27) *
    clamp((p.speed + rate * 1.6 - 1.5) / 4);
  // Distance-based spray. The existing drag term records how far the
  // tires have left the road, so no extra surface probes are needed.
  const dust = worldId === 1 ? 0.00085 : worldId === 3 ? 0.00072 : 0.00032;
  p.dirt = min(1, p.dirt + dt * p.speed * (dust + contact.drag * 0.015 + p.scrub * 0.0007));
  // Count an actual revolution with deep slip, separately from orbiting an island.
  let turning = (!backing || !stop) && rate > 1.05 && (p.speed > 3.1 || rate > 2.65) && flash === 0;
  let drifting =
    (angle > 0.21 && angle < 1.68 && p.speed > 6.5 && !backing) || (turning && p.scrub > 0.46);
  if (turning) {
    if (p.rotation * p.r < 0) {
      p.rotation = 0;
      p.deep = false;
    }
    p.rotation += p.r * dt;
    if (angle > 1.22 || rate > 3.6) p.deep = true;
    if (abs(p.rotation) >= T && p.deep) {
      p.rotation -= Math.sign(p.rotation) * T;
      p.deep = false;
      p.spins++;
      combo += 750;
      chainTime = 2.65;
      multi = min(5, multi + 0.42);
      info((p.spins > 1 ? "360°  ×" + p.spins : "Разворот 360°") + "   +750", 1.14);
    }
  } else {
    p.rotation = 0;
    p.deep = false;
    p.spins = 0;
  }
  if (drifting) {
    if (p.speed > 6.5 && angle < 1.57) updateArcs(p, dt);
    if (angle < 1.35 && abs(lateral) > 1.8) {
      if (side && side !== Math.sign(p.beta) && chainTime > 0 && p.r * p.beta > 0) {
        transition = 0.86;
        combo += 150;
      }
      side = Math.sign(p.beta);
    }
    multi = min(5, multi + dt * 0.32);
    combo += dt * (p.speed * (1.9 + min(angle, 1.57) * 9) + rate * 19) * multi;
    chainTime = 2.65;
  } else if (chainTime > 0) {
    chainTime -= dt;
    if (chainTime <= 0) bank();
  }
  p.scoring = drifting;
  wallTimer = go && !stop && p.speed < 2 && abs(u) < 2 && !handbrake ? wallTimer + dt : 0;
  if (wallTimer > 1.4) info("Задний ход — S    ·    На старт — R", 0.5);
  kick = damp(kick, 0, 6, dt);
  flash = max(0, flash - dt);
  transition = max(0, transition - dt);
  toastTime = max(0, toastTime - dt);
  // Let the body turn through the shot. At low speed a chase camera following
  // the heading during a donut would spin faster than the player can track.
  if (rate > 2.55 || (rate > 1.65 && angle > 0.78)) p.hold = 0.32;
  else p.hold = max(0, p.hold - dt);
  p.pan = damp(p.pan, p.hold > 0 ? 1 : 0, p.hold > 0 ? 6.6 : 3.3, dt);
  let centering = p.pan * clamp((9 - p.speed) / 3) * clamp((rate - 2) / 1.8);
  p.camX = damp(p.camX, (-p.vz * Math.sign(p.r) * centering) / max(rate, 2.4), 9, dt);
  p.camZ = damp(p.camZ, (p.vx * Math.sign(p.r) * centering) / max(rate, 2.4), 9, dt);
  let travel = atan2(p.vx, -p.vz),
    offset = clamp(p.beta, -1.23, 1.23) * (camMode === 1 ? 0.92 : 0.76) * clamp((p.speed - 3) / 6);
  let follow = wrap(p.yaw - (backing ? 0 : offset) - camYaw) * (camMode === 1 ? 4.6 : 5.5);
  let look = wrap(travel - camYaw) * 2 * clamp((p.speed - 7) / 6);
  camYaw += dt * mix(clamp(follow, -2.68, 2.68), clamp(look, -0.78, 0.78), p.pan);
}
reset();
