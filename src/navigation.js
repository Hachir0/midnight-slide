"use strict";

// Spawn selection, live navigation overlay and meeting a friend.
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
  if (drivingRace()) return;
  stopAt = i;
  hideMap();
  respawn(...seatAt(i));
  info(spots[i][0]);
}
function meetDriver() {
  if (drivingRace()) return;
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
    hideMap();
    respawn(...options[0]);
    info("Рядом с другом");
  }
}
// A driving overlay keeps the clock, keys, audio and network state live.
let mapOpen = false;
function hideMap() {
  if (!mapOpen) return;
  mapOpen = false;
  $("cityMap").hidden = true;
  $("hud").classList.remove("readingMap");
  document.activeElement?.blur();
}
function toggleMap() {
  if (mapOpen) {
    hideMap();
    return;
  }
  if (mode !== "play" || dialog) return;
  mapOpen = true;
  $("cityMap").hidden = false;
  $("hud").classList.add("readingMap");
  renderMap();
}
function initNavigator() {
  mapBase = null;
  $("places").replaceChildren();
  $("map").onclick = $("zone").onclick = toggleMap;
  $("closeMap").onclick = hideMap;
  $("meet").onclick = meetDriver;
  spots.forEach(([n, x, z, a, desc], i) => {
    let b = document.createElement("button");
    b.innerHTML = "<b>0" + (i + 1) + "</b><span>" + n + "<small>" + desc + "</small></span>";
    b.onclick = () => travelTo(i);
    $("places").append(b);
  });
}
