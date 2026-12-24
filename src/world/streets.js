"use strict";

// Side streets meet the existing race route at the actual spline, even when it bends.
function planStreets(index) {
  const ring = routes[index].samples, links = [], segments = [];
  function segment(x, z, u, v) {
    const dx = u - x, dz = v - z;
    segments.push([x, z, dx, dz, 1 / (dx * dx + dz * dz)]);
  }
  for (let j = 0; j < ring.length; j++) segment(...ring[j], ...atLoop(ring, j + 1));
  function crossing(axis, level, near) {
    let best = Infinity;
    for (let j = 0; j < ring.length; j++) {
      const a = ring[j], b = atLoop(ring, j + 1);
      if ((a[axis] < level) === (b[axis] < level)) continue;
      const t = (level - a[axis]) / (b[axis] - a[axis]),
        value = mix(a[1 - axis], b[1 - axis], t);
      if (abs(value - near) < abs(best - near)) best = value;
    }
    return best;
  }
  const atZ = (z, x) => crossing(1, z, x), atX = (x, z) => crossing(0, x, z);
  function link(x, z, u, v) {
    links.push([x, z, u, v]);
    segment(x, z, u, v);
  }
  const h = (z, x, u) => link(x, z, u, z),
    v = (x, z, w) => link(x, z, x, w);
  // Stops are on actual side streets, with both multiplayer grid positions clear.
  let stops;
  if (index === 1) {
    // The old village, cable car approach, lake road and east ridge.
    for (const z of [166, 78, -8]) h(z, atZ(z, -320), -86);
    h(-104, atZ(-104, -386), atZ(-104, 35));
    v(-234, atX(-234, -370), 166);
    v(-160, -104, atX(-160, 360));
    v(-86, -104, 166);
    link(-86, 78, 118, 64);
    link(-86, 166, 174, 256);
    link(-234, -104, -50, -312);
    h(-187, atZ(-187, 190), atZ(-187, 400));
    h(-70, atZ(-70, 415), -86);
    v(265, atX(265, -320), atX(265, 55));
    v(344, -187, -70);
    link(118, 64, 230, 421);
    stops = [
      ["Ратуша", -234, 132, 0, "Старый посёлок"],
      ["Канатная дорога", -234, -241, 0, "Северный склон"],
      ["Шале", 265, -148, PI, "Восточный квартал"],
    ];
  } else if (index === 2) {
    // A long coastal promenade, parallel avenues, and a cross-island boulevard.
    for (const z of [136, 48, -42, -136, -222]) h(z, atZ(z, -365), -124);
    v(-288, -222, atX(-288, 365));
    v(-204, atX(-204, -365), 136);
    v(-124, -222, 136);
    link(-124, 136, -85, 287);
    link(-124, 48, 86, 69);
    h(-42, -124, atZ(-42, 320));
    h(-136, -124, 250);
    v(32, atX(32, -326), -42);
    v(156, atX(156, -260), 182);
    v(250, -136, atX(250, 330));
    h(56, 156, atZ(56, 350));
    h(182, 156, atZ(182, 377));
    link(250, -136, 387, -271);
    stops = [
      ["Променад", -288, 101, 0, "Кафе у моря"],
      ["Бульвар", -62, -42, PI / 2, "Через весь остров"],
      ["Курорт", 250, 142, 0, "Восточный берег"],
    ];
  } else {
    // Main Street, the trading post and a diagonal shortcut to the high desert.
    for (const z of [216, 144, 58, -28, -122]) h(z, atZ(z, -390), -234);
    v(-316, atX(-316, -323), atX(-316, 393));
    v(-234, -122, 216);
    h(216, -234, atZ(216, 330));
    h(-28, -234, atZ(-28, -192));
    link(-234, -122, -133, -321);
    link(-234, 144, -103, 72);
    v(-108, 216, atX(-108, 350));
    link(-108, 216, 46, -17);
    h(-122, atZ(-122, 84), atZ(-122, 400));
    h(-206, atZ(-206, 110), atZ(-206, 405));
    v(198, atX(198, -341), -122);
    v(292, -206, atX(292, 20));
    link(198, -122, 227, 99);
    link(227, 99, 74, 309);
    stops = [
      ["Родео", -316, 201, 0, "Улица салунов"],
      ["Торговый пост", -234, 18, PI, "Старый тракт"],
      ["Прииск", 292, -165, 0, "За перевалом"],
    ];
  }
  return { links, segments, stops, atZ };
}
const streetPlans = [null, ...[1, 2, 3].map(planStreets)];

function streetDistance(x, z, index = worldId) {
  let nearest = Infinity;
  for (const [a, b, u, v, inv] of streetPlans[index].segments) {
    const dx = x - a, dz = z - b,
      t = clamp((dx * u + dz * v) * inv),
      rx = dx - t * u, rz = dz - t * v;
    nearest = min(nearest, rx * rx + rz * rz);
  }
  return sqrt(nearest);
}

function streetPath(c, index = worldId) {
  routePath(c, index);
  for (const [x, z, u, v] of streetPlans[index].links) {
    c.moveTo(x, z);
    c.lineTo(u, v);
  }
}

// Degenerate triangles separate the independently oriented road strips.
function sideStreetMesh() {
  const vertices = [], width = roadWidth / 2 + 2;
  for (const [x, z, u, v] of streetPlans[worldId].links) {
    const length = hypot(u - x, v - z),
      dx = (z - v) * width / length,
      dz = (u - x) * width / length;
    const start = [x - dx, z - dz, -width, 0];
    if (vertices.length) vertices.push(...vertices.slice(-4), ...start);
    vertices.push(...start, x + dx, z + dz, width, 0,
      u - dx, v - dz, -width, length, u + dx, v + dz, width, length);
  }
  return new Float32Array(vertices);
}

// Reserve building lots before placing rocks and vegetation. Local +Z faces the street.
function townSites() {
  const plan = streetPlans[worldId];
  if (plan.lots) return plan.lots;
  const lots = [], sea = worldId === 2, desert = worldId === 3;
  function lot(x, z, yaw) {
    if (lots.some((p) => abs(x - p.x) < 19.9 && abs(z - p.z) < 19.9)) return;
    if (desert && [-427, -354].some((a) => hypot(a - x, 109 - z) < 27)) return;
    if (sea && (x < -393 || hypot(x + 407, z + 191) < 22)) return;
    if (streetDistance(x, z) < 16.8) return;
    for (const dx of [-7.8, 7.8])
      for (const dz of [-7.8, 7.8])
        if (streetDistance(x + dx, z + dz) < 9.4) return;
    lots.push({ x, z, yaw });
  }
  function avenue(x, from, to, pitch = 21) {
    for (let z = from; z <= to; z += pitch)
      for (const side of [-1, 1]) lot(x + side * 18, z, side * PI / 2);
  }
  function row(z, from, to) {
    for (let x = from; x <= to; x += 22)
      for (const side of [-1, 1]) lot(x, z + side * 18, side < 0 ? 0 : PI);
  }
  // Start straight, leaving the water side open on the Riviera.
  const [west, south] = routes[worldId].gates[0];
  for (let z = south - 12; z > -114; z -= 21) {
    const center = plan.atZ(z, west);
    for (const side of sea ? [1] : [-1, 1]) lot(center + side * 19, z, side * PI / 2);
  }
  if (worldId === 1) {
    avenue(-234, -76, 158, 22);
    avenue(-160, -75, 182, 22);
    row(78, -270, -74);
    row(-8, -285, -65);
    row(166, -262, -99);
    avenue(265, -240, 26, 26);
    row(-70, 195, 361);
  } else if (sea) {
    avenue(-288, -201, 202);
    avenue(-204, -180, 125);
    row(48, -344, -108);
    row(136, -330, -100);
    row(-136, -315, -87);
    avenue(250, -94, 227);
    row(56, 167, 317);
  } else {
    avenue(-316, -153, 237, 22);
    avenue(-234, -93, 186, 24);
    row(216, -375, -131);
    row(58, -376, -225);
    row(-122, -353, -210);
    avenue(292, -243, -48, 25);
    row(-206, 166, 357);
  }
  plan.lots = lots;
  return lots;
}
