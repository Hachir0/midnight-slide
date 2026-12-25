"use strict";

// One unit is one metre. Blocks share a footprint between rendering, navigation and collisions.
let landmarks,
  street,
  shopTex,
  civic,
  blocks = [],
  lots = [],
  stopAt = 0,
  streetsVisible = [];
const limit = 531,
  spots = [
    ["Синдзюку", -4, 350, 0],
    ["Дрифт-парк", 0, 45, 0],
    ["Колесо обозрения", -128, -139, -1.23],
    ["Эстакада", -356, -256, PI / 2],
    ["Порт", 304, 192, PI / 2],
    ["Набережная", -512, 395, 0],
    ["Технопарк", 384, -335, PI],
  ];
function asphalt() {
  const c = sheet(2048);
  c.fillStyle = "#000";
  c.fillRect(0, 0, 2048, 2048);
  c.scale(16, 16);
  c.translate(64, 64);
  const line = roadMarker(c);
  for (let i = 0; i < 4; i++) {
    let wh = "#e7e7ed",
      amber = "#ffb03d";
    c.save();
    c.rotate((i * PI) / 2);
    for (let s of [-1, 1]) {
      let z = s * 64;
      line(26, z - s * 0.22, 64, z - s * 0.22, 0.19, amber);
      for (let j of [5.4, 10.8]) line(24, z - s * j, 64, z - s * j, 0.17, wh, [3, 4]);
      line(17.6, z - s * 16.8, 64, z - s * 16.8, 0.26, wh);
      for (let j = 1; j < 12; j++) {
        let y = z - s * (j * 1.35);
        line(18.5, y, 22.2, y, 0.72, wh);
      }
      line(24, z - s * 0.5, 24, z - s * 16, 0.39, wh);
      for (let j of [2.67, 8.1, 13.55]) {
        let y = z - s * j;
        line(s > 0 ? 33 : 31, y, s > 0 ? 38 : 36, y, 0.38, wh);
        c.fillStyle = wh;
        c.beginPath();
        c.moveTo(s > 0 ? 31 : 38, y);
        c.lineTo(34.5 - s * 0.4, y - 1.08);
        c.lineTo(34.5 - s * 0.4, y + 1.08);
        c.fill();
      }
    }
    c.restore();
  }
  street = upload(c.canvas);
  let a = sheet(2048),
    names = [
      "NIGHT MARKET",
      "夜の喫茶",
      "湾岸モーター",
      "ゲームセンター",
      "KITSUNE",
      "ラーメン",
      "ホテル  88",
      "TOKYO  NIGHTS",
      "星空書店",
      "SOUND LAB",
      "ターボ",
      "COFFEE",
      "電気街",
      "桜  食堂",
      "BAY  WORKS",
      "レコード",
    ];
  for (let i = 0; i < 16; i++) {
    let x = (i % 4) * 512,
      y = floor(i / 4) * 512,
      ink = ["#49dafc", "#ff567b", "#ffad62", "#cb92ff", "#a7ffcf"][i % 5];
    a.save();
    a.translate(x, y);
    a.fillStyle = "#14162c";
    a.fillRect(0, 0, 512, 512);
    a.fillStyle = "#080e1f";
    a.fillRect(8, 10, 496, 139);
    a.fillStyle = ink;
    a.textAlign = "center";
    a.textBaseline = "middle";
    a.font = '900 72px "Yu Gothic","Segoe UI",sans-serif';
    a.shadowColor = ink;
    a.shadowBlur = 14;
    a.fillText(names[i], 256, 76, 460);
    a.shadowBlur = 0;
    a.fillRect(8, 144, 496, 7);
    for (let k = 0; k < 6; k++) {
      let w = 78,
        l = 9 + k * 83,
        g = a.createLinearGradient(0, 160, 0, 506);
      g.addColorStop(0, ink);
      g.addColorStop(0.4, "#474669");
      g.addColorStop(0.99, "#10172a");
      a.fillStyle = g;
      a.fillRect(l, 166, w, 330);
      for (let j = 0; j < 4; j++) {
        let top = 231 + j * 63;
        a.fillStyle = "#11182c";
        a.fillRect(l, top, w, 6);
        for (let n = 0; n < 6; n++) {
          a.fillStyle = n % 3 ? ink : "#efffff";
          a.globalAlpha = rnd(0.06, 0.49);
          let b = rnd(13, 44);
          a.fillRect(l + 4 + n * 12, top - b, 8, b);
        }
        a.globalAlpha = 1;
      }
      a.fillStyle = "#090e20";
      a.fillRect(l, 176, w, 5);
      a.fillRect(l, 449, w, 56);
      a.fillRect(l + 62, 166, 4, 335);
    }
    a.restore();
  }
  shopTex = upload(a.canvas);
}
function streetTower(x, z, w, h, d, c) {
  let i = floor(rnd(0, 8)),
    u = (i % 4) * 0.25 + 0.002,
    v = floor(i / 4) * 0.25 + 0.002;
  for (let s of [-1, 1]) {
    let a = x + (w * s) / 2,
      b = z + (d * s) / 2;
    for (let y = h; y > 6; y -= 48) {
      let end = max(6, y - 48),
        du = min(0.245, w * 0.006),
        dv = (y - end) * 0.0051;
      quad([x - w / 2, y, b], [x + w / 2, y, b], [x + w / 2, end, b], [x - w / 2, end, b], 0xd4e6ff, 3, [
        u,
        v,
        u + du,
        v + dv,
      ]);
      quad([a, y, z - d / 2], [a, y, z + d / 2], [a, end, z + d / 2], [a, end, z - d / 2], 0x869ace, 3, [
        u,
        v,
        u + min(0.245, d * 0.006),
        v + dv,
      ]);
    }
    if (i % 3 == 0) box(a, h * 0.5 + 3, b, 0.2, h - 6, 0.2, c, 1);
  }
  box(x, h, z, w + 0.1, 0.33, d + 0.1, i % 2 ? c : 0x28334b, i % 2 ? 1 : 0);
  if (i === 2 || i === 6) {
    box(x, h + 1.4, z, w * 0.67, 3, d * 0.7, 0x293248);
    box(x, h + 5, z, 0.23, 9, 0.23, gray);
    box(x, h + 9.6, z, 0.43, 0.58, 0.43, pink, 1);
  }
}
function frontage(x, z, a, c, theme) {
  local = mat(tr(x, 0, z), ry(a));
  let base = 41.68;
  for (let i = -2; i <= 2; i++) {
    let n = (theme * 3 + i + 18 + floor(rnd(0, 7))) % 16,
      u = (n % 4) * 0.25 + 0.001,
      v = floor(n / 4) * 0.25 + 0.001;
    let l = i * 16 - 7.73,
      r = l + 15.48;
    quad([l, 6.6, base], [r, 6.6, base], [r, 0.45, base], [l, 0.45, base], 0xdcdbff, 9, [
      u,
      v,
      u + 0.248,
      v + 0.248,
    ]);
    box(l - 0.24, 3.54, base + 0.04, 0.48, 6.4, 0.51, deep);
    box(i * 16, 4.69, base + 0.29, 15.95, 0.084, 0.67, i % 2 ? c : icy, 1);
  }
  box(0, 6.83, 41.57, 84, 0.46, 1.66, 0x26314f);
  box(0, 7.13, 42.37, 83, 0.145, 0.12, c, 1);
  for (let s of [-1, 1]) {
    let u = 31 * s;
    box(u, 4.5, 44.86, 0.13, 9, 0.13, 0x57608a);
    box(u, 9.03, 46.94, 0.18, 0.18, 4.36, gray);
    box(u, 8.86, 49, 0.92, 0.17, 1.98, icy, 1);
    let p = transform(local, [u, 8.69, 49]);
    glowing(...p, icy, 8, 0.95);
  }
  let n = (theme + floor(rnd(0, 5))) % 8;
  if (theme % 3 !== 2) {
    box(18, 13.2, 41.7, 14, 9.9, 0.45, black);
    sign(18, 13.2, 41.98, 13.5, 9.35, 0, [0, 1, 2, 7, 5, 4, 10, 13][n], 1.28);
    box(-31, 16, 42, 3, 16, 0.56, deep);
    for (let i = 0; i < 4; i++)
      sign(-31, 10 + i * 3.86, 42.38, 2.88, 3.67, 0, [11, 15, 12, 8][(i + n) % 4], 1.18);
  }
  box(-43, 3.53, 43, 0.16, 7.08, 0.16, gray);
  box(-46, 7, 43, 6, 0.16, 0.17, gray);
  box(-49, 6.67, 43, 1.57, 0.65, 0.38, black);
  for (let i = -1; i <= 1; i++) {
    let on = theme % 2 ? -1 : 1,
      clr = i === on ? (on < 0 ? pink : 0x48ffac) : 0x352734;
    box(-49 + i * 0.49, 6.68, 43.2, 0.32, 0.32, 0.046, clr, 1);
  }
  local = id;
}
function district(x, z) {
  if (worldId) return locationsData[worldId].name;
  return abs(x) < 111 && abs(z) < 111
    ? "Дрифт-парк"
    : max(abs(x), abs(z)) > 485
      ? "Набережная"
      : abs(z + 256) < 24
        ? "Эстакада"
        : x < -130 && z < 0
          ? "Парк огней"
          : x > 245 && z > 12
            ? "Порт"
            : z > 120
              ? "Синдзюку"
              : z < -175
                ? "Технопарк"
                : "Деловой центр";
}
function town() {
  asphalt();
  for (let i = -4; i < 4; i++)
    for (let j = -4; j < 4; j++) {
      if ((i === -1 || i === 0) && (j === -1 || j === 0)) continue;
      let x = 128 * i + 64,
        z = 128 * j + 64,
        theme = (17 + i * 3 + j + 32) % 8;
      let port = x > 245 && z > 12,
        park = x === -192 && z === -192;
      if (port && i === 2 && j === 1) continue;
      let c = port
        ? 0xff9638
        : z < -128
          ? [blue, 0x68fedd, 0x418cff][abs(i + j) % 3]
          : [pink, blue, 0xae6aff, 0xff5767][abs(i + 2 * j) % 4];
      blocks.push([x, z, 46, 46, c]);
      let from = lightList.length;
      // Stack the neon cap on the curb so their visible faces never overlap.
      box(x, 0.11, z, 92, 0.22, 92, 0x63627c);
      box(x, 0.26, z, 92, 0.08, 92, c, 1);
      if (park) {
        for (let s of [-1, 1]) {
          box(x, 1.17, z + s * 43, 84, 1.76, 0.58, deep);
          box(x, 2.07, z + s * 43, 84, 0.09, 0.63, pink, 1);
          box(x + s * 43, 1.17, z, 0.58, 1.76, 84, deep);
          box(x + s * 43, 2.07, z, 0.64, 0.09, 84, blue, 1);
        }
        for (let i = 0; i < 20; i++) {
          let a = (T * i) / 20;
          let u = x + cos(a) * 41,
            v = z + sin(a) * 41;
          box(u, 3.22, v, 0.32, 6, 0.32, gray);
          box(u, 5.23, v, 0.68, 2, 0.68, i % 2 ? pink : blue, 1);
        }
      } else if (port) {
        for (let a = -3; a <= 3; a++)
          for (let b = -3; b <= 3; b++) {
            if ((a * b) % 3 === 0 && abs(a) < 3 && abs(b) < 3) continue;
            let h = floor(rnd(1, 5)) * 3.2;
            let u = x + a * 11.88,
              v = z + b * 11.88;
            box(
              u,
              0.3 + h / 2,
              v,
              11.67,
              h,
              11.58,
              [0x286385, 0xb03253, 0x426067, 0x434259, 0xce7643][floor(rnd(0, 5))],
            );
            for (let m = 3.1; m < h; m += 3.2) box(u, m + 0.22, v, 11.77, 0.16, 11.77, deep);
            if (abs(b) == 3)
              sign(u, h - 1.28, v + Math.sign(b) * 5.82, 6.34, 2.4, b > 0 ? 0 : PI, 6, 0.8);
          }
        box(x, 17, z, 9, 34, 8, 0x8c5141);
        box(x - 10, 32, z, 6, 6, 6, deep);
        box(x, 35, z, 106, 2.25, 4, 0xba6540);
        box(x, 36.16, z, 106, 0.18, 4, c, 1);
        for (let s of [-1, 1]) {
          tube([x, 44, z], [x + s * 48, 36, z], 0.081, gray, 0, 3);
          box(x + s * 52, 36.62, z, 0.62, 0.68, 0.62, pink, 1);
        }
        box(x, 40, z, 2, 10, 2, 0xbc6341);
      } else {
        box(x, 3.51, z, 83.23, 6.44, 83.23, 0x232441);
        for (let a of [-1, 1])
          for (let b of [-1, 1]) {
            let h = rnd(24, 92) * (i <= -1 && j <= -1 ? 0.69 : 1);
            if (theme % 2 && a === b) h *= 1.35;
            streetTower(x + a * 20.55, z + b * 20.55, rnd(32, 40.5), h, rnd(31, 40.5), c);
          }
        for (let k = 0; k < 4; k++) frontage(x, z, k * PI * 0.5, c, theme + k);
      }
      lots.push({ x, z, mesh: makeMesh(), lights: lightList.splice(from) });
    }
  // North expressway and the waterfront belt
  for (let z of [-266, -246]) {
    box(0, 12, z, 940, 1.46, 15, 0x22273d);
    for (let s of [-1, 1]) {
      box(0, 12.97, z + s * 7.27, 940, 1.1, 0.42, gray);
      box(0, 12.11, z + s * 7.51, 940, 0.16, 0.12, blue, 1);
    }
    for (let x = -452; x < 467; x += 16) {
      box(x, 11.1, z, 0.65, 0.45, 14, 0x37334a);
      box(x, 10.84, z, 1.52, 0.11, 4.2, 0xffba70, 1);
      glowing(x, 10.68, z, 0xff9543, 10, 0.89);
    }
  }
  for (let x = -448; x < 461; x += 128)
    for (let s of [-1, 1]) {
      box(x, 5.9, -256 + s * 20.2, 5.8, 11.8, 3.27, gray);
      box(x, 10.8, -256 + s * 14.5, 6.2, 1.21, 16.3, gray);
      box(x, 4.6, -256 + s * 18.52, 4.5, 0.27, 0.12, blue, 1);
    }
  for (let j = 0; j < 4; j++) {
    local = ry((j * PI) / 2);
    box(0, 0.61, -532, 1065, 1.22, 1, 0x414463);
    box(0, 1.18, -531.44, 1064, 0.14, 0.12, j % 2 ? blue : pink, 1);
    for (let i = -512; i <= 512; i += 32) {
      box(i, 1.51, -532, 0.16, 1.23, 0.16, gray);
      box(i, 1.97, -532, 32, 0.1, 0.1, gray);
      if (i % 128 === 0) sign(i, 2.51, -531.41, 12, 2.66, 0, j % 2 ? 8 : 9, 1.33);
    }
  }
  local = id;
  for (let s of [-1, 1])
    for (let i = -1; i <= 1; i++) {
      let x = s * 104,
        z = i * 43;
      lamp(x, z, PI * 0.5, s > 0 ? pink : blue, 10);
      box(x, 3.39, z, 0.36, 5.8, 0.36, gray);
      sign(x, 5.41, z, 11, 5, PI * 0.5, i + 1, 1.15);
      islands.push([x, z, 0.44, s > 0 ? pink : blue]);
    }
  for (let s of [-1, 1]) {
    box(s * 19, 5, 184, 0.62, 10, 0.62, gray);
    box(s * 19, 6, 184, 0.68, 7, 0.68, pink, 1);
    sign(s * 8.15, 9.38, 184.41, 14.73, 3.88, 0, s === 1 ? 4 : 6, 1.15);
  }
  box(0, 9.13, 184, 39, 4.75, 0.71, deep);
  box(0, 7, 184.41, 39, 0.2, 0.13, blue, 1);
  civic = makeMesh();
  rebuildCollisionGrid();
  clearArcs();
}
function blocksPass() {
  draw(landmarks);
  world.f("facade", 1);
  draw(civic);
  for (let lot of streetsVisible) draw(lot.mesh);
  world.f("facade", 0);
}
let cityLights = [];
function visibleStreets(cam) {
  let [a, , b] = cam.eye;
  streetsVisible = [];
  cityLights = lightList.filter((v) => abs(v[0] - a) + abs(v[2] - b) < 360);
  for (let lot of lots) {
    let x = lot.x - a,
      z = lot.z - b,
      d = hypot(x, z);
    if (d > 520 || x * cam.f[0] + z * cam.f[2] < -87) continue;
    streetsVisible.push(lot);
    if (d < 215) cityLights.push(...lot.lights);
  }
  streetsVisible.sort((u, v) => hypot(u.x - a, u.z - b) - hypot(v.x - a, v.z - b));
}
// Expand static footprints by the radius of the car probes. Breakable objects
// use the full vehicle reach because they are tested against its center.
// A single cell lookup then preserves the original order without duplicates.
const probePadding = 1.1,
  roadsideReach = 3.3,
  cellSize = 16,
  cellsAcross = Math.ceil((2 * limit) / cellSize),
  cellIndex = (v) => clamp(floor((v + limit) / cellSize), 0, cellsAcross - 1);
let collisionGrid;
function rebuildCollisionGrid(roadside = null) {
  const cells = new Array(cellsAcross * cellsAcross);
  function insert(kind, shape, x, z, w, d) {
    const right = cellIndex(x + w), bottom = cellIndex(z + d);
    for (let j = cellIndex(z - d); j <= bottom; j++) {
      for (let i = cellIndex(x - w); i <= right; i++) {
        const cell = (cells[j * cellsAcross + i] ??= { blocks: [], islands: [], items: [] });
        cell[kind].push(shape);
      }
    }
  }
  for (const b of blocks) insert("blocks", b, b[0], b[1], b[2] + probePadding, b[3] + probePadding);
  for (const c of islands) insert("islands", c, c[0], c[1], c[2] + probePadding, c[2] + probePadding);
  if (roadside)
    for (const item of roadside.items)
      insert("items", item, item.x, item.z, roadsideReach, roadsideReach);
  collisionGrid = { cells, roadside, blockCount: blocks.length, islandCount: islands.length };
}
function collisionCell(x, z) {
  if (
    !collisionGrid ||
    collisionGrid.blockCount !== blocks.length ||
    collisionGrid.islandCount !== islands.length
  )
    rebuildCollisionGrid(collisionGrid?.roadside);
  return collisionGrid.cells[cellIndex(z) * cellsAcross + cellIndex(x)];
}
function hitScenery(x, z, offset) {
  const cell = collisionCell(x, z);
  if (!cell) return;
  for (let [a, b, w, d] of cell.blocks) {
    if (abs(x - a) > w + probePadding || abs(z - b) > d + probePadding) continue;
    let dx = x - clamp(x, a - w, a + w),
      dz = z - clamp(z, b - d, b + d),
      r = hypot(dx, dz);
    if (r > 0 && r < 1.035) hit(dx / r, dz / r, 1.035 - r, offset);
  }
  for (let [a, b, r] of cell.islands) {
    let dx = x - a,
      dz = z - b;
    if (abs(dx) > r + probePadding || abs(dz) > r + probePadding) continue;
    let d = hypot(dx, dz) || 0.01;
    // Outside the city the circular colliders include trees and shrubs.
    if (d < r + 1.037) hit(dx / d, dz / d, r + 1.037 - d, offset, !worldId);
  }
}
