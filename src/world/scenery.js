"use strict";
// Each pair of vertices spans the road. Interpolate lateral and longitudinal
// distances in metres so the paint stays sharp even close to the camera.
function roadStrip(nodes) {
  const steps = 144,
    halfWidth = roadWidth / 2 + 2, // Include the shoulders and their transition into the terrain.
    points = [],
    distances = [0];
  for (let i = 0; i < nodes.length; i++) {
    for (let j = 0; j < steps; j++) points.push(curvePoint(nodes, i, j / steps));
  }
  const count = points.length;
  for (let i = 0; i < count; i++) {
    const [x, z] = points[i],
      [u, v] = atLoop(points, i + 1);
    distances.push(distances[i] + hypot(u - x, v - z));
  }
  // Fit whole dash periods to the loop. The gantry sits about 21 m before spawn.
  const length = distances[count],
    scale = (12 * round(length / 12)) / length,
    start = distances.findIndex((s) => s >= length - 21),
    data = new Float32Array((count + 1) * 8);
  let gantry;
  for (let i = 0; i <= count; i++) {
    const [x, z] = atLoop(points, i),
      [a, b] = atLoop(points, i - 1),
      [u, v] = atLoop(points, i + 1),
      angle = atan2(u - a, b - v),
      dx = halfWidth * cos(angle),
      dz = halfWidth * sin(angle),
      along = (distances[i] - distances[start]) * scale;
    if (i === start) gantry = [x, z, angle];
    data.set([x - dx, z - dz, -halfWidth, along, x + dx, z + dz, halfWidth, along], i * 8);
  }
  return { data, gantry };
}

// CPU-only geometry. The worker and the synchronous fallback run this same generator.
function landscapeGeometry() {
  const snow = worldId === 1,
    sea = worldId === 2,
    route = routes[worldId],
    chunks = [],
    shadows = [];
  const { data, gantry } = roadStrip(locationsData[worldId].nodes),
    links = sideStreetMesh();
  function shade(x, z, r, d, h = 0) {
    shadows.push([x, z, r, d, h]);
  }
  function flush(x, z, r = 160) {
    if (verts.length) chunks.push({ x, z, r, mesh: packMesh() });
  }
  const sites = townSites();
  const styles = makeTowns(flush, shade);
  function nearTown(x, z, radius) {
    // Use the same radial clearance as townSites, including the corners of a lot.
    return sites.some((site) => hypot(site.x - x, site.z - z) < radius + 12);
  }
  const stoneColors = snow
    ? [0xb3cadc, 0x8096b4, 0x677e9e]
    : sea
      ? [0x609480, 0x698b78, 0x378985]
      : [0xbe5838, 0xd66a40, 0xb04b32];
  function rock(x, z, h, r, far = false) {
    if (!far && nearTown(x, z, r * 1.15)) return;
    let rings = snow
      ? [
          [0, 1],
          [0.39, 0.62],
          [0.62, 0.45],
          [0.8, 0.29],
          [1, 0.015],
        ]
      : sea
        ? [
            [0, 1],
            [0.3, 0.77],
            [0.7, 0.48],
            [1, 0.06],
          ]
        : [
            [0, 1],
            [0.2, 0.81],
            [0.22, 0.7],
            [0.49, 0.62],
            [0.55, 0.59],
            [0.62, 0.57],
            [0.9, 0.53],
            [1, 0.45],
          ];
    const count = 10;
    let prev;
    const radii = Array.from({ length: count }, () => rnd(0.75, 1.18)),
      heights = Array.from({ length: count }, () => rnd(0.83, 1.12));
    const col = stoneColors[floor(rnd(0, 3))];
    rings.forEach(([e, w], j) => {
      const row = radii.map((v, k) => {
        let a = (k * T) / count,
          rad = r * v * w;
        return [
          x + rad * sin(a) + h * e * 0.08,
          h * e * (snow ? heights[k] * (1 - e) + e : 0.94 + 0.06 * heights[k]) - 1,
          z + rad * cos(a),
        ];
      });
      if (prev)
        for (let k = 0; k < count; k++) {
          const next = (k + 1) % count;
          let tone = snow
            ? e >= 0.8
              ? 0xf9fcff
              : e > 0.5 && k % 3
                ? 0xd4e1f1
                : col
            : sea
              ? e > 0.7
                ? 0x60a47d
                : col
              : [0, col, 0xec9858, col, 0xa5442d, 0xda8050, col, 0xee8d53][j];
          quad(prev[k], prev[next], row[next], row[k], tone);
          if (e === 1) tri(row[k], row[next], [x + h * 0.08, h - 1, z], tone);
        }
      prev = row;
    });
    if (!far) {
      shade(x, z, r, r, h);
      islands.push([x, z, r * 0.95, 0xb86a42]);
    }
  }
  for (let i = 0; i < 42; i++) {
    const a = (T * i) / 42,
      r = rnd(848, 997);
    if (sea && (cos(a) < 0.46 || sin(a) < -0.3)) continue;
    rock(sin(a) * r, cos(a) * r, rnd(88, snow ? 354 : 186), rnd(160, 295), true);
  }
  flush(0, 0, 3000);
  function tree(x, z, h) {
    if (nearTown(x, z, 2)) return;
    if (snow) {
      tube([x, 0, z], [x, h * 0.79, z], h * 0.024, 0x594944, 0, 5, h * 0.009, false);
      for (let j = 0; j < 3; j++) {
        let y = h * (0.12 + j * 0.209),
          r = h * (0.205 - 0.035 * j);
        for (let k = 0; k < 8; k++) {
          const p = (n, m, dy) => [
            x + sin((n * T) / 8) * r * m,
            y + dy * h,
            z + cos((n * T) / 8) * r * m,
          ];
          const b = p(0, 0, 0.47);
          tri(p(k, 1, 0), p(k + 1, 1, 0), b, j % 2 ? 0x23505b : 0x17424a);
          tri(
            p(k, 0.94, 0.055 + 0.026 * (k % 2)),
            p(k + 1, 0.94, 0.055 + 0.026 * ((k + 1) % 2)),
            p(0, 0, 0.49),
            k % 3 === 0 ? 0xc1dbef : 0xf4faff,
          );
        }
      }
    } else if (sea) {
      const lean = h * rnd(-0.16, 0.16);
      tube([x, 0, z], [x + lean, h, z], 0.28, 0x925c3b, 0, 7, 0.14, false);
      for (let j = 0; j < 11; j++) {
        let a = (T * j) / 11,
          dh = rnd(0.3, 1.9),
          r = rnd(0.28, 0.48) * h;
        const p = (t, w, y) => [
          x + lean + r * t * cos(a) + w * sin(a),
          h + y,
          z + r * t * sin(a) - w * cos(a),
        ];
        for (let s of [-1, 1]) {
          let col = s > 0 ? 0x449448 : 0x197856;
          quad(p(0, 0, 0), p(0.55, 0, dh), p(0.56, 0.64 * s, dh - 0.28), p(0.14, 0.28 * s, 0.12), col);
          tri(p(0.55, 0, dh), p(0.56, 0.64 * s, dh - 0.28), p(1, 0, dh - 1.6), col);
        }
      }
    } else {
      const green = 0x5c7945;
      tube([x, 0, z], [x, h, z], 0.21, green, 0, 7, 0.15);
      for (let s of [-1, 1]) {
        const y = h * (s > 0 ? 0.34 : 0.53);
        tube([x, y, z], [x + s * 0.74, y + 0.23, z], 0.139, green, 0, 6);
        tube([x + s * 0.74, y + 0.12, z], [x + s * 0.74, y + h * 0.32, z], 0.141, green, 0, 6, 0.119);
      }
    }
    shade(x, z, h * 0.14, h * 0.105, h);
    islands.push([x, z, 0.24, 0x477963]);
  }
  function house(x, z) {
    if (nearTown(x, z, 10)) return;
    const col = snow ? 0x864531 : sea ? 0xffffef : 0xe79860;
    box(x, 2.4, z, 11, 4.8, 8, col);
    if (!snow) box(x, 4.9, z, 11.55, 0.46, 8.5, sea ? 0xe0f3f6 : 0x7d3623);
    for (let s of [-1, 1]) {
      if (snow) {
        box(x, 5.97, z + s * 2.33, 12.6, 0.47, 5.44, white, 0, rx(s * 0.48));
        tri([x + s * 5.5, 4.8, z - 4], [x + s * 5.5, 4.8, z + 4], [x + s * 5.5, 7, z], col);
      }
      for (let j = -1; j < 2; j++) {
        box(x + j * 3.5, 2.46, z + s * 4.05, 2.3, 1.97, 0.1, snow ? 0xffb84f : 0x175268, 1);
        box(x + j * 3.5, 2.46, z + s * 4.12, 0.1, 2.05, 0.08, 0x36393b);
      }
      box(x + s * 5.53, 2.5, z, 0.12, 2.8, 4, 0x293d54);
    }
    box(x + 3.1, 5.9, z + 1, 1, 3, 1, col);
    blocks.push([x, z, 5.6, 4.2, col]);
    shade(x, z, 7, 5, 4);
  }
  function towerBySea(x, z) {
    for (let j = 0; j < 6; j++)
      tube(
        [x, j * 5, z],
        [x, (j + 1) * 5, z],
        5.8 - j * 0.47,
        j % 2 ? 0xf54930 : 0xfff7e7,
        0,
        18,
        5.8 - (j + 1) * 0.47,
      );
    for (let y of [30, 34.4]) tube([x, y, z], [x, y + 0.6, z], 4.7, 0x263344, 0, 20);
    tube([x, 30.5, z], [x, 34.5, z], 3.1, 0xffd058, 1, 16);
    tube([x, 35, z], [x, 38, z], 4.3, 0xcd3125, 0, 16, 0.12);
    for (let i = 0; i < 10; i++)
      box(x + sin((i * T) / 10) * 3.1, 32, z + cos((i * T) / 10) * 3.1, 0.22, 4.4, 0.22, 0x263344);
    islands.push([x, z, 5.8, 0xdf5242]);
    shade(x, z, 5, 5, 34);
  }
  if (sea) {
    towerBySea(449, -226);
    towerBySea(-407, -191);
    // Row of marina palms, a stone seawall and two piers. The wall also delimits the drivable coast.
    for (let j = 0; j < 20; j++) {
      let z = 320 - j * 28;
      if (streetDistance(-402, z) > 21 && abs(z + 191) > 18) tree(-402, z, 10 + sin(j * 3.8) * 1.8);
      if (streetDistance(-331, z) > 22) tree(-331, z, 12 + sin(j * 1.7) * 1.5);
    }
    const edge = -421;
    box(edge, 0.57, 0, 1.3, 1.28, 1063, 0xf5ecd1);
    box(edge, 0.81, 0, 1.38, 0.13, 1063, 0x127e93);
    blocks.push([-477, 0, 56.5, 532, 0x0086a4]);
    for (let z of [65, 216, -279]) {
      box(-449, 0.37, z, 54, 0.56, 6, 0xc88955);
      for (let j = 0; j < 8; j++)
        for (let s of [-1, 1]) box(-425 - j * 7, 0.67, z + s * 2.9, 0.45, 1.56, 0.45, 0x283c4d);
    }

    for (let i = 0; i < 29; i++) {
      let a = rnd(0, T),
        x = i < 9 ? -495 - 24 * sin(i * 3) : sin(a) * 645,
        z = i < 9 ? 300 - 78 * i : cos(a) * 645;
      tube([x - 9, 1, z], [x + 9, 1, z], 1.7, white, 0, 6);
      box(x, 13, z, 0.34, 26, 0.34, 0x334a6a);
      tri([x, 25, z], [x - 8, 3, z], [x, 3, z], white);
      tri([x + 0.5, 21, z], [x + 9, 3, z], [x + 0.5, 3, z], i % 2 ? 0xf98c48 : 0xfff4db);
    }
  } else if (snow) {
    for (let i = -5; i <= 5; i++) {
      let x = i * 100;
      box(x, 19, -458, 1, 38, 1, 0x374865);
      box(x, 38, -458, 1, 0.65, 9, 0x405274);
      for (let s of [-1, 1]) {
        box(x + 50, 38, -458 + s * 3.5, 100, 0.16, 0.16, 0x1e375c);
        box(x + s * 24, 36, -458 + s * 3.5, 0.18, 4, 0.18, black);
        box(x + s * 24, 33, -458 + s * 3.5, 4.5, 3.8, 3.6, 0xe03128);
        box(x + s * 24, 33.6, -458 + s * 3.5, 4.6, 1.66, 3.77, 0x243650);
      }
      islands.push([x, -458, 0.68, 0x375273]);
    }
  } else {
    for (let x of [-435, -340, -260, -201, 32, 89]) rock(x, -461, rnd(42, 112), 27);
    for (let x of [-427, -354]) rock(x, 109, 42, 12);
    tube([-427, 36, 109], [-354, 40, 109], 7, 0xc46038, 0, 8, 7.6);
  }
  flush(0, 0, 2000);
  // Place solid objects only outside the track and its shoulder.
  for (let i = -4; i < 4; i++)
    for (let j = -4; j < 4; j++) {
      const midX = i * 128 + 64,
        midZ = j * 128 + 64;
      const count = snow ? 22 : sea ? 8 : 6;
      for (let a = 0; a < count; a++) {
        let x = midX + rnd(-61, 61),
          z = midZ + rnd(-61, 61);
        if (sea && (max(abs(x), abs(z)) > 478 || x < -401)) continue;
        const d = streetDistance(x, z);
        if (d < 22) continue;
        if (a === 0 && d > 89 && abs(x) < 287 && (!sea || abs(x) < 185) && rnd() < 0.57)
          rock(x, z, rnd(34, snow ? 123 : 94), min(d * 0.47, 53));
        else if (a <= 1 && d > 40 && d < 105 && rnd() < 0.71) house(x, z);
        else if (d < 144) tree(x, z, snow ? rnd(6, 21) : sea ? rnd(8, 16) : rnd(2, 5));
      }
      flush(midX, midZ);
    }
  // Foreground clusters for a stronger sense of speed along the straights.
  if (snow)
    for (let j = 0; j < 40; j++) {
      let x = -302 + (j % 2 ? 1 : -1) * rnd(26, 42),
        z = 287 - j * 9;
      if (streetDistance(x, z) > 22) tree(x, z, rnd(10, 18));
    }
  if (!sea && !snow) {
    for (let j = 0; j < 52; j++) {
      let x = -390 + (j % 2 ? 1 : -1) * rnd(26, 68),
        z = 288 - j * 10;
      if (streetDistance(x, z) < 24) continue;
      if (j % 4 === 0) rock(x, z, rnd(6, 23), rnd(4, 8));
      else tree(x, z, rnd(2, 5));
    }
  }
  flush(-355, 0, 470);
  // Banners stand outside the shoulder, clear of intersections.
  for (let j = 0; j < route.samples.length; j += 22) {
    const [x, z] = route.samples[j],
      [u, v] = atLoop(route.samples, j + 1),
      [a, b] = atLoop(route.samples, j - 1),
      ang = atan2(u - a, b - v);
    local = mat(tr(x, 0, z), ry(-ang));
    for (let s of [-1, 1]) {
      if (streetDistance(x + s * 9.25 * cos(ang), z + s * 9.25 * sin(ang)) < 8.6) continue;
      box(s * 9.25, 2, 0, 0.105, 4, 0.105, black);
      box(
        s * 9.25,
        2.6,
        0,
        0.12,
        2.8,
        0.98,
        snow ? 0xe13529 : sea ? 0x076690 : 0x303342,
        0,
        ry(-s * 0.42),
      );
    }
    local = id;
  }
  // Roadside arrows on the outside of tight bends.
  for (let j = 0; j < route.samples.length; j += 5) {
    const a = route.samples[j],
      [u, v] = atLoop(route.samples, j + 7),
      [m, n] = atLoop(route.samples, j - 7);
    const inbound = atan2(a[0] - m, n - a[1]),
      outbound = atan2(u - a[0], a[1] - v),
      angle = wrap(outbound - inbound);
    if (abs(angle) < 0.47) continue;
    const dir = inbound + angle * 0.5,
      sign = Math.sign(angle);
    const x = a[0] - sign * 9.6 * cos(dir), z = a[1] - sign * 9.6 * sin(dir);
    if (streetDistance(x, z) < 9.3) continue;
    local = mat(
      tr(x, 0, z),
      ry(-inbound - sign * 0.14),
    );
    box(0, 1.7, 0, 0.18, 3.4, 0.15, 0x374458);
    box(0, 2.52, 0, 3.15, 2.22, 0.14, 0xffcb38, 1);
    for (let k of [-1, 1])
      for (let s of [-1, 1])
        box(0.64 * k, 0.396 * s + 2.52, 0.083, 0.46, 1.34, 0.08, 0x191c24, 1, rz(sign * s * 0.694));
    local = id;
  }
  const [sx, sz, sa] = gantry;
  local = mat(tr(sx, 0, sz), ry(-sa));
  for (let s of [-1, 1]) box(s * 8.15, 4, 0, 0.77, 8, 1.28, 0x222938);
  // Build the beam out of tiles so the flag never fights an underlying face for depth.
  const tile = 17.1 / 21;
  for (let j = -10; j <= 10; j++)
    for (let n = 0; n < 2; n++)
      box(j * tile, 7.6 + n * 0.8, 0, tile, 0.8, 1.31, (j + n) % 2 ? 0xf6f7f9 : 0x182338, 1);
  local = id;
  flush(0, 0, 2000);
  return { data, links, chunks, shadows, styles, roadside: makeRoadside() };
}

// Canvas rasterization and WebGL resources stay on the main thread.
function makeLandscape(prepared) {
  if (prepared) {
    blocks.push(...prepared.blocks);
    islands.push(...prepared.islands);
  }
  const { data, links, chunks, shadows, styles, roadside } = prepared || landscapeGeometry();
  for (const chunk of chunks) chunk.mesh = uploadMesh(chunk.mesh);
  roadside.mesh = uploadMesh(roadside.mesh);
  for (const part of roadside.parts) part.mesh = uploadMesh(part.mesh);
  const strip = { b: gl.createBuffer(), count: data.length / 4, sideCount: links.length / 4 };
  gl.bindBuffer(gl.ARRAY_BUFFER, strip.b);
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength + links.byteLength, gl.STATIC_DRAW);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
  gl.bufferSubData(gl.ARRAY_BUFFER, data.byteLength, links);

  // R is the union of all drivable strips, G counts overlaps, B stores shadows.
  const c = sheet(3072);
  c.scale(3072 / 1066, 3072 / 1066);
  c.translate(533, 533);
  c.fillStyle = "#000";
  c.fillRect(-533, -533, 1066, 1066);
  c.lineJoin = c.lineCap = "round";
  streetPath(c);
  function trace(width, color) {
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  }
  trace(roadWidth + 2.5, "#740000");
  trace(roadWidth, "#ff0000");
  const low = sheet(1066);
  low.drawImage(c.canvas, 0, 0, 1066, 1066);
  const rgba = low.getImageData(0, 0, 1066, 1066).data;
  const roadMask = new Uint8Array(1066 ** 2);
  for (let i = 0; i < roadMask.length; i++) roadMask[i] = rgba[4 * i];
  // Count the closed circuit once, even where its first and last strokes meet.
  c.globalCompositeOperation = "lighten";
  routePath(c);
  trace(roadWidth + 6, "#006000");
  // Suppress paint and kerbs only where separate roads overlap.
  c.globalCompositeOperation = "lighter";
  for (const [x, z, u, v] of streetPlans[worldId].links) {
    c.beginPath();
    c.moveTo(x, z);
    c.lineTo(u, v);
    trace(roadWidth + 6, "#006000");
  }
  c.fillStyle = "rgba(0,0,255,.52)";
  for (const [x, z, r, d, h] of shadows) {
    c.beginPath();
    c.ellipse(x - h * 0.29, z + h * 0.22, r, d + h * 0.34, 0.78, 0, T);
    c.fill();
  }
  const townTexture = townAtlas(styles);
  const wear = worldId === 3 ? upload(canyonWear()) : null;
  return { texture: upload(c.canvas), townTexture, strip, chunks, roadMask, wear, roadside };
}
function drawLandscape(cam) {
  world.tex("shops", 4, landscape.townTexture);
  world.f("facade", 1);
  for (let { x, z, r, mesh } of landscape.chunks) {
    const dx = x - cam.eye[0],
      dz = z - cam.eye[2];
    if (dx * cam.f[0] + dz * cam.f[2] < -r || hypot(dx, dz) > 490 + r) continue;
    draw(mesh);
  }
  world.f("facade", 0);
  drawRoadside(cam);
}
const flakes = [];
function snowfall(cam, height) {
  if (worldId !== 1) return;
  const [x, , z] = cam.eye;
  const mod = (a, m) => a - m * floor(a / m);
  for (let i = 0; i < 720; i++) {
    const flake = (flakes[i] ??= [0, 0, 0, 1, 1, 1, 0.056 + 0.013 * (i % 4), 0.84]);
    flake[0] = x + (mod(i * 191.277 + time * 0.76 - x, 44) - 22);
    flake[1] = mod(i * 8.373 - time * (1.9 + (i % 3) * 0.45), 16);
    flake[2] = z + (mod(i * 97.321 + time * 0.48 - z, 44) - 22);
  }
  points(cam, flakes, false, height);
}
