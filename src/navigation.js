"use strict";

// Spawn selection, full-screen city map and meeting a friend.
function respawn(x, z, a) {
  bank();
  const old = total;
  reset();
  total = old;
  car.x = x;
  car.z = z;
  camYaw = car.yaw = a;
  camYaw = wrap(camYaw);
  rideTime = 1.1;
  entry = 0;
  raised = 0;
  acc = 0;
  peerSkid = null;
  markCount = markIndex = 0;
  focusGame();
  hud();
  sendState();
}
function seatAt(i) {
  let [, x, z, a] = spots[i];
  if (netRole === 1 && (netUp || relay)) {
    x += cos(a) * 5.4;
    z += sin(a) * 5.4;
  }
  return [x, z, a];
}
function spawnPoint() {
  let [x, z, a] = seatAt(stopAt);
  car.x = x;
  car.z = z;
  camYaw = car.yaw = a;
  peerSkid = null;
  markCount = markIndex = 0;
}
function travelTo(i) {
  stopAt = i;
  closeSheet();
  respawn(...seatAt(i));
  info(spots[i][0]);
}
function meetDriver() {
  let p = otherCar;
  if (!p) return;
  let options = [];
  for (let r of [6.8, 11, 16])
    for (let i = 0; i < 16; i++) {
      let a = p.yaw + PI + (i * T) / 16,
        x = p.x + r * sin(a),
        z = p.z - r * cos(a);
      if (
        max(abs(x), abs(z)) > 527 ||
        blocks.some(([u, v, w, d]) => abs(x - u) < w + 3.1 && abs(z - v) < d + 3.1) ||
        islands.some(([u, v, d]) => hypot(x - u, z - v) < d + 3.1)
      )
        continue;
      options.push([x, z, p.yaw]);
    }
  if (options.length) {
    closeSheet();
    respawn(...options[0]);
    info("Рядом с другом");
  }
}
function renderMap() {
  let c = $("whole").getContext("2d");
  c.save();
  c.fillStyle = "#0a1125";
  c.fillRect(0, 0, 740, 740);
  c.translate(370, 370);
  c.scale(0.66, 0.66);
  c.fillStyle = "#485679";
  c.fillRect(-532, -532, 1064, 1064);
  for (let [x, z, w, d, col] of blocks) {
    c.fillStyle = "#131c37";
    c.fillRect(x - w, z - d, w * 2, d * 2);
    c.fillStyle = "#" + col.toString(16).padStart(6, "0") + "30";
    c.fillRect(x - w + 3, z - d + 3, w * 2 - 6, d * 2 - 6);
  }
  c.fillStyle = "#86caff65";
  c.fillRect(-470, -269, 940, 26);
  for (let [x, z, r] of islands) {
    c.beginPath();
    c.arc(x, z, r, 0, T);
    c.fillStyle = "#202949";
    c.fill();
  }
  for (let i = 0; i < spots.length; i++) {
    let [, x, z] = spots[i];
    c.beginPath();
    c.arc(x, z, 26, 0, T);
    c.fillStyle = "#0c152b";
    c.fill();
    c.strokeStyle = "#cbe9ff";
    c.lineWidth = 2;
    c.stroke();
    c.font = "bold 30px Segoe UI";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = "white";
    c.fillText(i + 1, x, z - 1);
  }
  for (let p of [otherCar, car])
    if (p) {
      c.save();
      c.translate(p.x, p.z);
      c.rotate(p.yaw);
      c.beginPath();
      c.moveTo(0, -24);
      c.lineTo(17, 19);
      c.lineTo(0, 12);
      c.lineTo(-17, 19);
      c.closePath();
      c.fillStyle = p === car ? "#d0ff36" : "#6befff";
      c.fill();
      c.strokeStyle = "#15182d";
      c.lineWidth = 3;
      c.stroke();
      c.restore();
    }
  c.restore();
  $("meet").hidden = $("peerKey").hidden = !otherCar;
}
function toggleMap() {
  if (dialog === "cityMap") {
    closeSheet();
    return;
  }
  if (mode !== "play") return;
  openSheet("cityMap");
  renderMap();
}
function initNavigator() {
  $("map").onclick = $("zone").onclick = toggleMap;
  $("closeMap").onclick = closeSheet;
  $("meet").onclick = meetDriver;
  spots.forEach(([n, x, z, a, desc], i) => {
    let b = document.createElement("button");
    b.innerHTML = "<b>0" + (i + 1) + "</b><span>" + n + "<small>" + desc + "</small></span>";
    b.onclick = () => travelTo(i);
    $("places").append(b);
  });
}
