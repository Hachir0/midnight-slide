"use strict";

// Keep standing objects in road order in a single buffer. A knocked-down object
// leaves a gap in that draw range and uses the small shared part meshes instead.
function makeRoadside() {
  const winter = worldId === 1,
    samples = routes[worldId].samples,
    items = [];
  function reflector() {
    const band = winter ? 0xd52736 : worldId === 2 ? 0x12608b : 0x30292b;
    // Stack the bands so distant reflectors cannot flicker through the white post.
    box(0, 0.43, 0, 0.16, 0.86, 0.19, 0xf6f6ed);
    box(0, 0.94, 0, 0.16, 0.16, 0.19, band);
    box(0, 1.08, 0, 0.16, 0.12, 0.19, winter ? 0xfffef3 : 0xffb02c, 1);
    box(0, 1.20, 0, 0.16, 0.12, 0.19, band);
  }
  function snowball(r) {
    for (let j = -2; j < 2; j++) {
      const a = (j * PI) / 4,
        b = ((j + 1) * PI) / 4;
      tube([0, r * sin(a), 0], [0, r * sin(b), 0], r * cos(a), 0xf4fbff, 0, 10, r * cos(b), false);
    }
  }
  function torso() {
    snowball(0.44);
    for (const s of [-1, 1]) {
      tube([s * 0.31, 0, 0], [s * 0.91, 0.36, 0], 0.045, 0x74402d, 0, 5, 0.023);
      tube([s * 0.73, 0.25, 0], [s * 0.74, 0.43, 0], 0.025, 0x74402d, 0, 5);
      box(0, s * 0.11, 0.406, 0.087, 0.087, 0.068, 0x172437);
    }
    tube([0, 0.21, 0], [0, 0.36, 0], 0.412, 0xe72935, 1, 10, 0.33);
    box(0.21, 0.025, 0.394, 0.15, 0.53, 0.064, 0xe72935, 1, rz(0.22));
  }
  function head() {
    snowball(0.33);
    for (const s of [-1, 1]) box(s * 0.12, 0.08, 0.293, 0.072, 0.072, 0.052, 0x11151e);
    tube([0, 0, 0.29], [0, -0.024, 0.61], 0.078, 0xff7c14, 1, 7, 0.008);
    tube([0, 0.21, 0], [0, 0.27, 0], 0.4, 0x162336, 0, 10);
    tube([0, 0.27, 0], [0, 0.58, 0], 0.244, 0x162336, 0, 10);
    tube([0, 0.28, 0], [0, 0.36, 0], 0.25, 0xe72935, 1, 10);
  }
  const post = [{ y: 0, radius: 0.1, build: reflector }],
    snowman = [
      { y: 0.52, radius: 0.56, build: () => snowball(0.56) },
      { y: 1.34, radius: 0.44, build: torso },
      { y: 1.91, radius: 0.33, build: head },
    ];
  function pair(cx, cz, yaw, snowSide, shortcut = false) {
    for (const side of [-1, 1]) {
      const snowy = winter && side === snowSide,
        offset = side * (roadWidth / 2 + (snowy ? 0.97 : 0.65)),
        x = cx + offset * cos(yaw),
        z = cz + offset * sin(yaw);
      if (streetDistance(x, z) < roadWidth / 2 + (snowy ? 0.67 : 0.25)) continue;
      if (shortcut && items.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 36)) continue;
      const angle = -yaw - (snowy ? side * 0.66 : 0),
        parts = snowy ? snowman : post,
        first = verts.length / 12;
      if (snowy) {
        local = tr(x, 0, z);
        tube([0, 0.01, 0], [0, 0.13, 0], 0.67, 0xb5cce4, 1, 10, 0.4);
      }
      for (const part of parts) {
        local = mat(tr(x, part.y, z), ry(angle));
        part.build();
      }
      items.push({ x, z, angle, parts, snowy, first, end: verts.length / 12, flight: null });
    }
  }
  for (let j = 2; j < samples.length; j += 2) {
    if (j % 22 === 0) continue; // Leave the gate banners clear.
    const [x0, z0] = samples[j - 1],
      [x1, z1] = atLoop(samples, j + 1),
      snowSide = j % 16 === 2 ? (j % 32 === 2 ? 1 : -1) : 0;
    pair(...samples[j], atan2(x1 - x0, z0 - z1), snowSide);
  }
  // Continue the reflectors on open shortcuts, leaving town frontages clear.
  const sites = townSites();
  for (const [x, z, u, v] of streetPlans[worldId].links) {
    const yaw = atan2(u - x, z - v),
      count = floor(hypot(u - x, v - z) / 22);
    for (let j = 1; j < count; j++) {
      const cx = mix(x, u, j / count), cz = mix(z, v, j / count);
      if (sites.some((p) => (p.x - cx) ** 2 + (p.z - cz) ** 2 < 32 ** 2)) continue;
      pair(cx, cz, yaw, j % 6 === 2 ? (j % 12 === 2 ? 1 : -1) : 0, true);
    }
  }
  local = id;
  const mesh = packMesh(),
    parts = winter ? post.concat(snowman) : post;
  for (const part of parts) {
    part.build();
    part.mesh = packMesh();
    delete part.build; // Only data can be transferred from the map worker.
  }
  return { mesh, parts, items, fallen: [] };
}

function freeRoadside() {
  const { mesh, parts } = landscape.roadside;
  gl.deleteBuffer(mesh.b);
  for (const part of parts) gl.deleteBuffer(part.mesh.b);
}

function hitRoadside(p, dt) {
  // Debris keeps moving and can respawn even after the car leaves its cell.
  const { fallen } = landscape.roadside;
  for (let i = fallen.length - 1; i >= 0; i--) {
    const item = fallen[i], flight = item.flight;
    flight.age += dt;
    if (flight.age > 12 && (item.x - p.x) ** 2 + (item.z - p.z) ** 2 > 50 * 50) {
      item.flight = null;
      fallen.splice(i, 1);
      continue;
    }
    if (flight.age > 5) continue;
    for (const part of flight.pieces) {
      part.x += sin(part.dir) * part.speed * dt;
      part.z += cos(part.dir) * part.speed * dt;
      part.speed *= 1 - dt * 1.65;
      part.vy -= 14 * dt;
      part.y += part.vy * dt;
      if (part.y < part.radius) {
        part.y = part.radius;
        part.vy = part.vy < -1 ? -part.vy * 0.35 : 0;
      }
      part.roll = item.snowy ? part.roll + part.speed * dt / part.radius : min(PI / 2, part.roll + 7 * dt);
    }
  }

  const items = collisionCell(p.x, p.z)?.items;
  if (!items?.length) return;
  const c = cos(p.yaw), s = sin(p.yaw);
  for (const item of items) {
    if (item.flight) continue;
    const dx = item.x - p.x, dz = item.z - p.z;
    if (abs(dx) > roadsideReach || abs(dz) > roadsideReach) continue;
    // Closest point on the oriented car footprint, including glancing hits.
    const across = max(0, abs(dx * c + dz * s) - 0.98),
      along = max(0, abs(dx * s - dz * c) - 2.37);
    if (hypot(across, along) > item.parts[0].radius) continue;
    const speed = hypot(p.vx, p.vz);
    if (speed < 0.05) continue;
    item.flight = {
      age: 0,
      pieces: item.parts.map((part, i) => ({
        mesh: part.mesh,
        radius: part.radius,
        x: item.x,
        y: part.y,
        z: item.z,
        dir: atan2(p.vx, p.vz) + [0, -0.42, 0.43][i],
        speed: clamp(speed * (0.48 + i * 0.11), 1.8, 24),
        vy: min(4, speed * 0.16) + i * 0.9,
        roll: 0,
      })),
    };
    fallen.push(item);
    const retained = item.snowy ? 0.975 : 0.95;
    p.vx *= retained;
    p.vz *= retained;
    kick = max(kick, min(0.27, speed * 0.012));
    impact(min(6, 1 + speed * 0.16));
    if (item.snowy) info("Снеговик сбит!", 1.1);
  }
}

function drawRoadside(cam) {
  const { items, mesh, fallen } = landscape.roadside;
  world.m("model", id);
  attrib(mesh.b, 4);
  let start = 0;
  for (const item of items) {
    const dx = item.x - cam.eye[0],
      dz = item.z - cam.eye[2];
    if (!item.flight && dx * cam.f[0] + dz * cam.f[2] > -3 && dx * dx + dz * dz < 300 * 300) continue;
    if (item.first > start) gl.drawArrays(gl.TRIANGLES, start, item.first - start);
    start = item.end;
  }
  if (mesh.count > start) gl.drawArrays(gl.TRIANGLES, start, mesh.count - start);
  for (const item of fallen) {
    if (hypot(item.x - cam.eye[0], item.z - cam.eye[2]) > 120) continue;
    for (const part of item.flight.pieces) {
      const roll = mat(ry(part.dir), mat(rx(part.roll), ry(item.angle - part.dir)));
      draw(part.mesh, mat(tr(part.x, part.y, part.z), roll));
    }
  }
}
