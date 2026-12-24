"use strict";
// The map texture is rebuilt only on location changes. Draw moving objects at
// display resolution so arrows, navigation and compass remain sharp at any zoom.
let mapBase = null;
const chartSize = 1120,
  navAccent = "#d0ff36",
  peerAccent = "#55efff";
function disk(ctx, x, z, r, fill, edge, width = 1) {
  ctx.beginPath();
  ctx.arc(x, z, r, 0, T);
  ctx.fillStyle = fill;
  ctx.fill();
  if (edge) {
    ctx.strokeStyle = edge;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}
function roadLine(c, width, color) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}
function bakeMap() {
  const c = sheet(1792);
  c.scale(1.6, 1.6);
  c.translate(560, 560);
  const tint = ["#172339", "#1a3043", "#103634", "#352439"][worldId];
  c.fillStyle = "#094364";
  c.fillRect(-560, -560, 1120, 1120);
  c.fillStyle = worldId ? tint : "#435777";
  c.fillRect(-532, -532, 1064, 1064);
  if (!worldId) {
    // Arterial roads and lane lines.
    for (let j = 0; j < 2; j++) {
      for (let x = -512; x <= 512; x += 128) {
        c.fillStyle = x === 0 ? "#677f9c" : "#506888";
        c.fillRect(x - 14, -531, 28, 1062);
        c.setLineDash([6, 7]);
        c.beginPath();
        c.moveTo(x, -531);
        c.lineTo(x, 531);
        roadLine(c, 1.1, "#e1efff77");
      }
      c.rotate(PI / 2);
    }
    c.rotate(PI);
    c.setLineDash([]);
    c.fillStyle = "#7686ac";
    c.fillRect(-470, -270, 940, 28);
    c.fillStyle = "#9cdaf6";
    c.fillRect(-470, -257, 940, 2);
    c.beginPath();
    c.roundRect(-108, -108, 216, 216, 16);
    c.fillStyle = "#273957";
    c.fill();
    roadLine(c, 2, "#8097bb");
  } else {
    if (worldId === 2) {
      c.fillStyle = "#106583";
      c.fillRect(-532, -532, 111, 1064);
    }
    for (let [x, z, r] of islands) {
      if (r < 1) disk(c, x, z, 3.8, "#a4ced12a");
      else disk(c, x, z, r, "#10192c71", "#adddff32", 1.3);
    }
    c.lineJoin = "round";
    streetPath(c);
    roadLine(c, roadWidth + 5, "#0b1325");
    roadLine(c, roadWidth + 2, "#abc1d5");
    roadLine(c, roadWidth, "#51647c");
    c.setLineDash([8, 10]);
    roadLine(c, 1.6, "#d4e5f6");
    c.setLineDash([]);
  }
  for (let [x, z, w, d, color] of blocks) {
    if (worldId === 2 && x === -477) continue;
    c.beginPath();
    c.roundRect(x - w, z - d, w * 2, d * 2, 4);
    c.fillStyle = tint;
    c.fill();
    roadLine(c, 1.8, "#819aba");
    if (worldId) continue;
    c.save();
    c.translate(x, z);
    const blockTone = "#" + color.toString(16).padStart(6, "0");
    c.fillStyle = blockTone + "29";
    c.fillRect(-42, -42, 84, 84);
    if (x === -192 && z === -192) {
      disk(c, 0, 0, 34, "#183648", "#51d7d4", 2);
      disk(c, 0, 0, 17, "#123449", "#408caa", 2);
    } else {
      const port = x > 245 && z > 12;
      const cols = port ? 4 : 2,
        rows = port ? 1 : 2;
      for (let u = 0; u < cols; u++)
        for (let v = 0; v < rows; v++) {
          const dx = 80 / cols,
            dz = 80 / rows,
            px = u * dx - 37,
            pz = v * dz - 37;
          const inset = port ? 0 : (((x + z) / 128 + u + 2 * v + 12) % 3) * 3;
          c.fillStyle = "#12213a";
          c.fillRect(px, pz, dx - 6 - inset, dz - 6);
          c.fillStyle = blockTone + "82";
          c.fillRect(px, pz, dx - 6 - inset, 2);
          c.fillStyle = blockTone + "23";
          c.fillRect(px + 3, pz + 6, dx - 12 - inset, dz - 15);
        }
    }
    c.restore();
  }
  if (!worldId)
    for (let [x, z, r, col] of islands) {
      if (r < 1) continue;
      disk(c, x, z, r, "#0a1c33", "#" + col.toString(16).padStart(6, "0"), 2.1);
      disk(c, x, z, 2.1, "#b8e3ff");
    }
  c.strokeStyle = "#c7ddff18";
  c.lineWidth = 0.85;
  for (let j = -512; j <= 512; j += 64) {
    c.beginPath();
    c.moveTo(j, -532);
    c.lineTo(j, 532);
    c.moveTo(-532, j);
    c.lineTo(532, j);
    c.stroke();
  }
  c.strokeStyle = "#97d5ff";
  c.lineWidth = 2;
  c.strokeRect(-532, -532, 1064, 1064);
  mapBase = c.canvas;
}
function driverIcon(c, x, z, ang, color, r) {
  c.save();
  c.translate(x, z);
  c.rotate(ang);
  disk(c, 0, 0, r * 1.4, color + "26", color + "81", 2);
  c.shadowBlur = 15;
  c.shadowColor = color;
  c.beginPath();
  c.moveTo(0, -r * 1.17);
  c.lineTo(r * 0.83, r * 0.9);
  c.lineTo(0, r * 0.58);
  c.lineTo(-r * 0.83, r * 0.9);
  c.closePath();
  c.fillStyle = color;
  c.fill();
  c.lineJoin = "round";
  roadLine(c, 4, "#081527");
  c.restore();
}
function mapLabel(c, x, z, label, fill, color, r) {
  disk(c, x, z, r, fill, "#0b1629", 3);
  c.fillStyle = color;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.font = "800 " + round(r * 1.28) + "px Segoe UI";
  c.fillText(label, x, z - 1);
}
function routeLayer(c, mini) {
  if (!drivingRace()) return;
  c.save();
  c.lineJoin = "round";
  c.lineCap = "round";
  routePath(c);
  roadLine(c, mini ? 8 : 11, "#091a2b");
  roadLine(c, mini ? 4.8 : 6, "#d4fc49");
  const gates = routes[worldId].gates;
  for (let j = 0; j < gates.length; j++) {
    const [x, z] = gates[j];
    if (j === 0 || j === race.index + 1) continue;
    disk(c, x, z, mini ? 4.5 : 9, j <= race.index ? "#759595" : "#effcdb", "#1a3240", 2.5);
  }
  const [x, z] = gates[0];
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++) {
      c.fillStyle = (j + i) % 2 ? "#0c1527" : "white";
      c.fillRect(x + i * 6 - 12, z + j * 6 - 12, 6, 6);
    }
  c.restore();
}
// When driving side by side the two arrows would otherwise overlap.
function peerArrow(c, u, v, angle, size) {
  const d = hypot(u, v);
  if (d < size * 3.1) {
    const a = Math.atan2(v, u);
    disk(c, u, v, 4, peerAccent);
    u = cos(a) * size * 3.1;
    v = sin(a) * size * 3.1;
  }
  driverIcon(c, u, v, angle, peerAccent, size);
}
function minimap() {
  if (!mapBase) bakeMap();
  const c = $("map").getContext("2d"),
    direction = (camMode === 2 ? car.yaw : camYaw) + lookYaw;
  const scale = 1.49 - 0.34 * clamp(car.speed / 64);
  c.clearRect(0, 0, 600, 600);
  c.save();
  c.translate(300, 300);
  disk(c, 0, 0, 295, "#071326df", "#859fc2ba", 2);
  c.save();
  disk(c, 0, 0, 268, "#0b3651", "#99b8d5", 2);
  c.clip();
  c.save();
  c.rotate(-direction);
  c.scale(scale, scale);
  c.translate(-car.x, -car.z);
  c.drawImage(mapBase, -560, -560, chartSize, chartSize);
  routeLayer(c, true);
  if (arcLeader && arcAmount > 0.06) {
    const [x, z, r] = arcLeader;
    c.beginPath();
    c.arc(x, z, r + 4, -PI / 2, -PI / 2 + arcAmount * T);
    roadLine(c, 3, navAccent);
  }
  for (let i = max(0, skids.length - 86); i < skids.length; i++) {
    const [x, , z] = skids[i][0];
    disk(c, x, z, 0.96, "#e4faff50");
  }
  c.restore();
  let grad = c.createRadialGradient(0, 0, 145, 0, 0, 268);
  grad.addColorStop(0, "#02092100");
  grad.addColorStop(1, "#01092299");
  c.fillStyle = grad;
  c.fillRect(-270, -270, 540, 540);
  // Faint field of view projected onto the road ahead.
  let beam = c.createLinearGradient(0, 0, 0, -184);
  beam.addColorStop(0, "#f1ff97a8");
  beam.addColorStop(1, "#eeff5600");
  c.fillStyle = beam;
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(-90, -184);
  c.lineTo(90, -184);
  c.closePath();
  c.fill();
  const projected = (x, z, limit) => {
    const u = x - car.x,
      v = z - car.z,
      l = min(scale, limit / (hypot(u, v) || 1));
    return [
      (u * cos(direction) + v * sin(direction)) * l,
      (v * cos(direction) - u * sin(direction)) * l,
    ];
  };
  if (!drivingRace()) {
    spots.forEach(([, x, z], i) => {
      const d = hypot(x - car.x, z - car.z) * scale;
      if (d > 45 && d < 241) {
        const [u, v] = projected(x, z, 245);
        mapLabel(c, u, v, i + 1, "#e0ebff", "#172539", 17);
      }
    });
  } else {
    const [gx, gz] = nextGate(),
      [x, y] = projected(gx, gz, 233);
    disk(c, x, y, 24 + 3 * sin(time * 6), "#c9ff3655", navAccent, 2);
    mapLabel(c, x, y, race.index + 1, navAccent, "#0a192a", 18);
  }
  if (otherCar) {
    const [u, v] = projected(otherCar.x, otherCar.z, 241);
    peerArrow(c, u, v, otherCar.yaw - direction, 14);
  }
  driverIcon(c, 0, 0, car.yaw - direction, navAccent, 23);
  c.restore();
  for (let i = 0; i < 72; i++) {
    const a = (i * T) / 72 - direction,
      m = i % 9 === 0 ? 13 : 6;
    c.beginPath();
    c.moveTo(sin(a) * 273, -cos(a) * 273);
    c.lineTo(sin(a) * (273 + m), -cos(a) * (273 + m));
    roadLine(c, m === 13 ? 4 : 2, m === 13 ? "#dceaff" : "#b3c9df7a");
  }
  mapLabel(c, -sin(direction) * 274, -cos(direction) * 274, "N", "#eff6ff", "#0b1326", 21);
  c.restore();
}
function renderMap() {
  if (!mapBase) bakeMap();
  const c = $("whole").getContext("2d");
  c.save();
  c.scale(880 / chartSize, 880 / chartSize);
  c.translate(560, 560);
  c.drawImage(mapBase, -560, -560, chartSize, chartSize);
  routeLayer(c, false);
  if (drivingRace()) {
    const [x, z] = nextGate();
    mapLabel(c, x, z, race.index + 1, navAccent, "#09182d", 30);
  } else {
    spots.forEach(([, x, z], i) => {
      const near = hypot(x - car.x, z - car.z) < 68;
      mapLabel(c, x, z + (near ? -65 : 0), i + 1, "#bddbff", "#0b1c33", 25);
    });
  }
  if (otherCar) {
    c.save();
    c.translate(car.x, car.z);
    peerArrow(c, otherCar.x - car.x, otherCar.z - car.z, otherCar.yaw, 20);
    c.restore();
  }
  driverIcon(c, car.x, car.z, car.yaw, navAccent, 28);
  c.restore();
  $("peerKey").hidden = !otherCar;
  $("meet").hidden = !otherCar || drivingRace();
  $("mapSwap").hidden = $("places").hidden = drivingRace();
  txt("mapMeters", round(car.speed * 3.6) + " км/ч");
  txt("travelTitle", drivingRace() ? "Гонка · R вернёт к последним воротам" : "Быстрое перемещение");
}
