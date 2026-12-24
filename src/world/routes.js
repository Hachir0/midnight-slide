"use strict";
// Coordinates in the horizontal X/Z plane. Each route wraps back to its first point.
const roadWidth = 15.5;
const locationsData = [
  {
    name: "Токийский залив",
    race: "Ночное кольцо",
    climate: "Ночной город",
    road: "Мокрый асфальт",
    color: "#c8ff36",
    nodes: [
      [0, 350],
      [0, 256],
      [128, 256],
      [256, 256],
      [256, 128],
      [256, 0],
      [384, 0],
      [384, -128],
      [384, -256],
      [256, -256],
      [128, -256],
      [0, -256],
      [-128, -256],
      [-256, -256],
      [-256, -128],
      [-256, 0],
      [-256, 128],
      [-256, 256],
      [-256, 384],
      [-128, 384],
      [0, 384],
    ],
  },
  {
    name: "Снежный перевал",
    race: "Северная петля",
    climate: "Альпы · Снегопад",
    road: "Укатанный снег",
    color: "#90dfff",
    nodes: [
      [-302, 210],
      [-302, 40],
      [-386, -105],
      [-355, -265],
      [-205, -367],
      [-50, -312],
      [25, -110],
      [154, -132],
      [235, -320],
      [370, -276],
      [419, -88],
      [338, 52],
      [118, 64],
      [49, 170],
      [174, 256],
      [323, 220],
      [365, 345],
      [230, 421],
      [-80, 381],
      [-264, 335],
    ],
    names: ["Лыжная база", "Лесной вираж", "Ледник", "Долина елей", "Шале у склона"],
  },
  {
    name: "Лазурный берег",
    race: "Гонка у маяка",
    climate: "Побережье · Полдень",
    road: "Сухой асфальт",
    color: "#55f5cc",
    nodes: [
      [-364, 181],
      [-373, -50],
      [-320, -280],
      [-194, -366],
      [-8, -342],
      [142, -255],
      [295, -321],
      [387, -271],
      [397, -136],
      [314, -16],
      [381, 151],
      [294, 338],
      [172, 291],
      [86, 69],
      [-55, 70],
      [-85, 287],
      [-217, 380],
      [-350, 319],
    ],
    names: ["Марина", "Белые виллы", "Маяк", "Пляжная дуга", "Пальмовая аллея"],
  },
  {
    name: "Красный каньон",
    race: "Ралли на закате",
    climate: "Пустыня · Закат",
    road: "Пыльный асфальт",
    color: "#ffad5c",
    nodes: [
      [-390, 267],
      [-390, 47],
      [-389, -202],
      [-283, -353],
      [-133, -321],
      [-89, -155],
      [-194, -43],
      [-103, 72],
      [46, -17],
      [115, -223],
      [248, -377],
      [392, -282],
      [383, -71],
      [227, 99],
      [312, 201],
      [417, 281],
      [305, 402],
      [74, 309],
      [-62, 345],
      [-269, 407],
    ],
    names: ["Ред-Рок", "Каменные врата", "Змейка", "Высокое плато", "Песчаная долина"],
  },
];
const atLoop = (a, i) => a[(i + a.length) % a.length];
function curvePoint(nodes, i, t) {
  let [a, b, c, d] = [-1, 0, 1, 2].map((j) => atLoop(nodes, i + j));
  // Both grid lanes follow the first gate heading. Match the incoming and
  // outgoing spline tangents to that straight, keeping the adjoining turns smooth.
  if (nodes !== locationsData[0].nodes) {
    if (i === 0) return b.map((v, k) => mix(v, c[k], t));
    if (i === nodes.length - 1) d = b.map((v, k) => v + 2 * (d[k] - c[k]));
    if (i === 1) a = c.map((v, k) => v - 2 * (b[k] - a[k]));
  }
  return b.map(
    (v, k) =>
      v +
      0.5 *
        t *
        (c[k] - a[k] + t * (2 * a[k] - 5 * v + 4 * c[k] - d[k] + t * (-a[k] + 3 * v - 3 * c[k] + d[k]))),
  );
}
function makeRoute(loc, i) {
  let samples = [],
    gates = [],
    length = 0;
  let n = i ? 22 : 1;
  loc.nodes.forEach((v, j) => {
    for (let k = 0; k < n; k++) samples.push(curvePoint(loc.nodes, j, k / n));
  });
  for (let j = 0; j < samples.length; j++) {
    const [x, z] = samples[j],
      [u, v] = atLoop(samples, j + 1),
      [a, b] = atLoop(samples, j - 1);
    length += hypot(x - u, z - v);
    if (j % n === 0) gates.push([x, z, atan2(u - a, b - v)]);
  }
  const first = gates[0],
    next = gates[1];
  first[2] = atan2(next[0] - first[0], first[1] - next[1]);
  return { samples, gates, length };
}
const routes = locationsData.map(makeRoute);
let originalCity,
  landscape = null;
function rememberCity() {
  originalCity = { spots: spots.slice(), blocks: blocks.slice(), islands: islands.slice() };
}
function runoff(x, z) {
  const ax = floor(x + 533),
    az = floor(z + 533);
  if (ax < 0 || ax >= 1066 || az < 0 || az >= 1066) return 1;
  return 1 - landscape.roadMask[az * 1066 + ax] / 255;
}
function useWorld(i, remember = true) {
  if (!locationsData[i] || i === worldId) return;
  hideMap();
  resetView();
  orbit = 0;
  if (landscape) {
    for (let chunk of landscape.chunks) gl.deleteBuffer(chunk.mesh.b);
    freeRoadside();
    gl.deleteBuffer(landscape.strip.b);
    gl.deleteTexture(landscape.texture);
    gl.deleteTexture(landscape.townTexture);
    if (landscape.wear) gl.deleteTexture(landscape.wear);
    landscape = null;
  }
  worldId = i;
  stopAt = 0;
  spots.length = blocks.length = islands.length = 0;
  if (!i) {
    spots.push(...originalCity.spots);
    blocks.push(...originalCity.blocks);
    islands.push(...originalCity.islands);
  } else {
    const loc = locationsData[i];
    loc.names.forEach((name, j) => {
      let [x, z, yaw] = routes[i].gates[floor((j * loc.nodes.length) / loc.names.length)];
      spots.push([name, x - 2.7 * cos(yaw), z - 2.7 * sin(yaw), yaw, j ? loc.road : "Старт гонки"]);
    });
    for (const [name, x, z, yaw, desc] of streetPlans[i].stops) {
      spots.push([name, x - 2.7 * cos(yaw), z - 2.7 * sin(yaw), yaw, desc]);
    }
    const saved = seed;
    seed = 1209 + worldId * 71;
    landscape = makeLandscape();
    seed = saved;
  }
  if (remember) storeSetting("world", worldId);
  reset();
  if (worldId || mode === "play" || !$("hud").hidden) spawnPoint();
  markCount = markIndex = 0;
  peerModel = peerSkid = latest = otherCar = null;
  smokeData = [];
  initNavigator();
  refreshMenu();
  focusGame();
  transforms();
  entry = 0;
  rideTime = 3;
  if (mode === "play") info(locationsData[i].name);
  last = performance.now();
}
function routePath(c, idx = worldId) {
  c.beginPath();
  for (let [x, z] of routes[idx].samples) c.lineTo(x, z);
  c.closePath();
}
function trackGraphic(canvas, i) {
  const c = canvas.getContext("2d"),
    w = canvas.width,
    h = canvas.height;
  c.save();
  c.clearRect(0, 0, w, h);
  c.translate(w / 2, h / 2);
  c.scale(h / 970, h / 970);
  c.lineJoin = "round";
  if (i) {
    streetPath(c, i);
    c.lineWidth = 12;
    c.strokeStyle = locationsData[i].color + "99";
    c.stroke();
  }
  routePath(c, i);
  c.lineWidth = 42;
  c.strokeStyle = "#091225";
  c.stroke();
  c.lineWidth = 17;
  c.strokeStyle = locationsData[i].color;
  c.stroke();
  const [x, z] = routes[i].gates[0];
  c.fillStyle = "white";
  c.fillRect(x - 33, z - 33, 66, 66);
  c.restore();
}
