"use strict";

// Packets carry sequence, state, pose, velocity, steering, paint, score, tire slip, race progress and horn events.
function sendState() {
  if (!netUp) return;
  let p = car,
    playing = mode === "play",
    active = playing || !$("hud").hidden;
  let values = [
    ++netSeq,
    active ? (playing ? 1 : 2) : 0,
    p.x,
    p.z,
    wrap(p.yaw),
    playing ? p.vx : 0,
    playing ? p.vz : 0,
    playing ? p.r : 0,
    p.turn,
    p.pitch,
    p.roll,
    p.brake,
    paintIndex,
    floor(total + combo),
    playing ? p.scrub : 0,
    ...raceFields(),
    playing && performance.now() < hornUntil ? hornEvent : 0,
  ];
  let raw = JSON.stringify(values.map((n) => round(n * 1000) / 1000));
  if (link?.readyState === "open" && link.bufferedAmount < 32768) link.send(raw);
  else if (stream && pending < 4) {
    pending++;
    fetch("state", { method: "POST", body: raw, cache: "no-store", signal: AbortSignal.timeout(2500) })
      .catch(() => {})
      .finally(() => pending--);
  }
}
function receive(raw) {
  if (typeof raw !== "string" || raw.length > 560) return;
  let a;
  try {
    a = JSON.parse(raw);
  } catch {
    return;
  }
  if (
    !Array.isArray(a) ||
    a.length !== 25 ||
    !a.every(Number.isFinite) ||
    a[0] <= remoteSeq ||
    abs(a[2]) > 535 ||
    abs(a[3]) > 535 ||
    a[1] < 0 ||
    a[1] > 2 ||
    !Number.isInteger(a[12]) ||
    !paints[a[12]] ||
    !a.slice(15).every((v) => Number.isSafeInteger(v) && v >= 0) ||
    a[15] >= locationsData.length ||
    a[16] >= fleet.length * 27 ||
    a[18] > 4 ||
    a[19] > routes[a[15]].gates.length ||
    a[20] > 4000 ||
    a[21] > 86400000 ||
    (a[24] !== 0 && (a[24] < 8 || a[24] % 8 >= hornLabels.length))
  )
    return;
  remoteSeq = a[0];
  rxAt = performance.now();
  lastPeerState = a[1];
  if (!receiveSession(a)) return;
  if (!a[1]) {
    otherCar = latest = null;
    return;
  }
  if (a[24] && a[1] === 1) hearSignal(a[24], a[2], a[3]);
  latest = {
    x: a[2],
    z: a[3],
    yaw: wrap(a[4]),
    style: a[16],
    vx: clamp(a[5], -105, 105),
    vz: clamp(a[6], -105, 105),
    r: clamp(a[7], -7, 7),
    turn: clamp(a[8], -0.75, 0.75),
    pitch: clamp(a[9], -0.1, 0.1),
    roll: clamp(a[10], -0.1, 0.1),
    brake: clamp(a[11]),
    paint: a[12],
    score: clamp(floor(a[13]), 0, 1e9),
    scrub: clamp(a[14]),
  };
}
function updatePeer(dt, now) {
  if (netUp && now - txAt >= (relay ? 48 : 32)) {
    txAt = now;
    sendState();
  }
  let age = max(0, (now - rxAt) / 1000);
  peerModel = null;
  if (!netUp || age > 5 || !latest) {
    otherCar = null;
    peerSkid = null;
    return;
  }
  if (mode !== "play") {
    otherCar = null;
    return;
  }
  let v = latest;
  if (!otherCar || hypot(otherCar.x - v.x, otherCar.z - v.z) > 10) {
    otherCar = { ...v, spin: 0, rear: 0 };
    peerSkid = null;
  }
  let p = otherCar,
    t = min(0.125, age),
    s = 1 - exp(-19 * dt);
  p.x = mix(p.x, v.x + t * v.vx, s);
  p.z = mix(p.z, v.z + t * v.vz, s);
  p.yaw += wrap(v.yaw + t * v.r - p.yaw) * s;
  for (let k of ["vx", "vz", "turn", "brake", "pitch", "roll", "paint", "score", "scrub", "style"])
    p[k] = v[k];
  let speed = age > 0.4 ? 0 : hypot(v.vx, v.vz);
  p.spin -= (dt * speed) / hub;
  p.rear -= dt * (speed / hub + v.scrub * 45);
  if (hypot(p.x - car.x, p.z - car.z) > 325) return;
  let prevBase = baseMat,
    prevBody = bodyMat,
    prevW = wheels,
    prevLight = carLights;
  vehiclePose(p);
  peerModel = { body: bodyMat, wheels, paint: p.paint, parts: vehicleMesh(p.style, 1) };
  if (age < 0.4 && p.scrub > 0.14) {
    let u = [-1, 1].map((side) => transform(baseMat, [side * 0.895, 0.022, 1.39]));
    if (!peerSkid || hypot(...sub(peerSkid[0], u[0])) > 0.28) {
      if (peerSkid && hypot(...sub(peerSkid[0], u[0])) < 4)
        for (let i = 0; i < 2; i++) addMark(peerSkid[i], u[i]);
      peerSkid = u;
      if (skids.length > 1650) skids.splice(0, 100);
    }
    if (now - peerSmokeAt > 24) {
      peerSmokeAt = now;
      for (let pt of u)
        smoke.push({
          x: pt[0],
          y: 0.23,
          z: pt[2],
          vx: rnd(-1, 1) + v.vx * 0.12,
          vz: rnd(-1, 1) + v.vz * 0.12,
          life: 0,
          f: p.scrub * 0.82,
        });
    }
  } else peerSkid = null;
  prevLight.push(...carLights);
  carLights = prevLight;
  baseMat = prevBase;
  bodyMat = prevBody;
  wheels = prevW;
}
function drawPeer() {
  if (!peerModel) return;
  world.v("paint", co(paints[peerModel.paint]));
  draw(peerModel.parts.body, peerModel.body);
  for (let w of peerModel.wheels) draw(peerModel.parts.wheel, w);
}
function lobbyLabel() {
  let b = $("netBadge");
  b.hidden = !(netUp || relay || flow);
  if (!b.hidden)
    b.textContent = !netUp
      ? "Ждём друга…"
      : otherCar
        ? "●  " +
          (lastPeerState === 2 ? "Пауза" : "Друг") +
          "   ·   " +
          round(hypot(otherCar.x - car.x, otherCar.z - car.z)) +
          " м    /    " +
          fmt(otherCar.score) +
          " очк."
        : lastPeerState
          ? "Ожидание данных…"
          : "●  Друг в гараже";
}
function peerMarker(cam) {
  let el = $("peerMarker");
  el.hidden = true;
  if (!peerModel || !otherCar || mode !== "play") return;
  let delta = sub([otherCar.x, 2.34, otherCar.z], cam.eye),
    depth = dot(delta, cam.f);
  if (depth < 3 || depth > 115) return;
  let x = (1 + cam.shift + dot(delta, cam.r) / depth / cam.sx) * 50;
  let y = (1 - dot(delta, cam.u) / depth / cam.sy) * 50;
  if (x < 6 || x > 94 || y < 17 || y > 88) return;
  for (let [a, b, w, d] of blocks) {
    let low = 0,
      high = 1;
    for (let [k, u, r] of [
      [0, a, w],
      [2, b, d],
    ]) {
      let p = u - cam.eye[k],
        v = delta[k] || 0.00001,
        q = (p - r) / v,
        t = (p + r) / v;
      low = max(low, min(q, t));
      high = min(high, max(q, t));
    }
    if (low < high) return;
  }
  el.hidden = false;
  el.style.left = x + "%";
  el.style.top = y + "%";
  el.textContent =
    (lastPeerState === 2 ? "Пауза" : "Друг") +
    " · " +
    round(hypot(otherCar.x - car.x, otherCar.z - car.z)) +
    " м";
}
