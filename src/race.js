"use strict";
// A challenge, its acknowledgment, the countdown and results are repeated in
// snapshots. Loss or reordering of an individual packet cannot lose a button press.
let race = null,
  invite = 0,
  closedRace = 0,
  halfDelay = 0,
  peerClock = 0,
  peerClockAt = 0,
  gateMeshes = [];
const drivingRace = () => race?.phase === 3;
const raceLocked = () => race?.phase === 4 || (drivingRace() && performance.now() < race.started);
const gateHalfWidth = () => worldId ? roadWidth * 0.46 : 14.35;
const nextGate = () => atLoop(routes[worldId].gates, race.index + 1);
const timeText = (ms) =>
  floor(ms / 60000) +
  ":" +
  String(floor(ms / 1000) % 60).padStart(2, "0") +
  "." +
  String(floor(ms) % 1000).padStart(3, "0");
const circuitBest = () => read("lap" + worldId, 0);
function makeGates() {
  for (let finish of [false, true]) {
    for (let s of [-1, 1]) {
      const x = s * 14.35;
      box(x, 3, 0, 0.49, 6, 0.58, 0x141d2e, 1);
      box(x - s * 0.22, 3, 0, 0.2, 6, 0.66, finish ? white : neon, 1);
      for (let i = 0; i < 4; i++)
        box(x, 1 + i * 0.91, 0.31, 0.52, 0.34, 0.11, finish ? white : neon, 1, rz(-0.44 * s));
    }
    box(0, 6.17, 0, 29.3, 0.42, 0.68, 0x151828, 1);
    box(0, 5.93, 0, 28.5, 0.1, 0.76, finish ? white : neon, 1);
    if (finish) {
      for (let j = -19; j < 20; j++)
        for (let n = 0; n < 2; n++)
          if ((j + n) % 2) box(j * 0.749, 6.15 + n * 0.7, 0, 0.75, 0.7, 0.74, white, 1);
    } else
      for (let j = -2; j <= 2; j++)
        for (let s of [-1, 1])
          box(j * 1.56 + s * 0.304, 6.38, 0, 0.862, 0.22, 0.85, neon, 1, rz(s * 0.59));
    gateMeshes.push(makeMesh());
  }
}
function drawGates() {
  if (!drivingRace()) return;
  const [x, z, a] = nextGate();
  const pose = ry(-a);
  if (worldId) {
    pose[0] *= gateHalfWidth() / 14.35;
    pose[2] *= gateHalfWidth() / 14.35;
  }
  draw(gateMeshes[Number(race.index === routes[worldId].gates.length - 1)], mat(tr(x, 0, z), pose));
}
function raceMessage() {
  $("challenge").hidden = !invite && !(race?.phase < 3);
  $("acceptRace").hidden = !invite;
  txt(
    "challengeTitle",
    invite ? "Друг вызывает на гонку" : race?.phase === 2 ? "Подготовка старта" : "Ждём ответа друга",
  );
  txt("challengeDetail", locationsData[worldId].race + " · 1 круг");
}
function endRace(message = "") {
  if (race || invite) closedRace = race?.id || invite;
  race = null;
  invite = 0;
  raceGrip = false;
  $("goCount").hidden = $("raceHud").hidden = $("raceHint").hidden = true;
  $("hud").classList.remove("racing");
  txt("raceQuick", "Гонка · G");
  if (dialog === "raceLobby") closeSheet();
  raceMessage();
  if (message) {
    info(message, 2.4);
    if (mode === "menu") {
      txt("climate", message);
      setTimeout(refreshMenu, 2800);
    }
  }
}
function leaveRace() {
  endRace();
  sendState();
}
function dismissLobby() {
  if (race?.phase === 4) {
    leaveRace();
    return;
  }
  if (dialog === "raceLobby") closeSheet();
}
function showLobby() {
  if (dialog || mode === "pause" || tuning) return;
  openSheet("raceLobby");
  racePanel();
}
function racePanel() {
  const done = race?.phase === 4,
    ongoing = drivingRace(),
    route = routes[worldId],
    duo = race?.duo ?? netUp;
  const loc = locationsData[worldId],
    bestLap = circuitBest();
  txt("raceLabel", (duo ? "Дуэль" : "На время") + " / " + loc.name);
  txt(
    "raceTitle",
    done
      ? !duo
        ? "Финиш"
        : !race.remoteTime
          ? "Ты на финише"
          : race.result === race.remoteTime
            ? "Ничья"
            : race.result < race.remoteTime
              ? "Победа"
              : "Друг победил"
      : loc.race,
  );
  $("raceDiagram").hidden = done;
  if (!done) trackGraphic($("raceDiagram"), worldId);
  txt(
    "raceSummary",
    done
      ? "Ты  " +
          timeText(race.result) +
          (duo ? "   /   Друг  " + (race.remoteTime ? timeText(race.remoteTime) : "на трассе") : "")
      : "1 круг   /   " +
          (route.length / 1000).toFixed(2) +
          " км   /   " +
          route.gates.length +
          " ворот",
  );
  txt(
    "raceInfo",
    done
      ? duo && !race.remoteTime
        ? "Дождись второго игрока, чтобы сравнить время. Выход завершит гонку для обоих."
        : "Личный рекорд на трассе  ·  " + timeText(bestLap)
      : ongoing
        ? "R возвращает к предыдущим воротам. Секундомер идёт, пока открыто меню."
        : (duo
            ? "Отправь вызов другу. После принятия вы оба окажетесь на старте. "
            : "Для дуэли сначала подключите друга. ") +
          "Проезжай через ворота по порядку. R вернёт к последним воротам." +
          (bestLap ? " Рекорд — " + timeText(bestLap) : ""),
  );
  $("raceGo").hidden = !!(done && duo && !race.remoteTime);
  txt(
    "raceGo",
    ongoing
      ? "Продолжить"
      : duo
        ? done
          ? "Предложить реванш"
          : "Вызвать друга"
        : done
          ? "Ещё круг"
          : "Старт",
  );
  txt("raceExit", ongoing || done ? "Выйти из гонки" : "Назад");
}
function raceAction() {
  if (invite) {
    acceptChallenge();
    return;
  }
  if (race?.phase < 3) return;
  showLobby();
}
function newRace(id, phase, duo) {
  return {
    id,
    phase,
    duo,
    index: 0,
    result: 0,
    started: 0,
    remoteTime: 0,
    remoteIndex: 0,
    since: performance.now(),
    signal: 4,
  };
}
function launchRace() {
  if (dialog === "raceLobby") closeSheet();
  if (drivingRace()) return;
  if (race) endRace();
  const id = (floor(random() * 1e8) + 1) * 2 + netRole;
  race = newRace(id, 1, netUp);
  raceMessage();
  if (!netUp) beginCountdown(3400);
  sendState();
}
function acceptChallenge() {
  if (!invite || !netUp) return;
  const id = invite;
  invite = 0;
  race = newRace(id, 2, true);
  raceMessage();
  sendState();
}
function beginCountdown(wait) {
  if (dialog) closeSheet();
  if (mode === "pause") pause();
  if (tuning) showGarage(false);
  race.phase = 3;
  raceGrip = true;
  raceMessage();
  resetView();
  race.started = performance.now() + clamp(wait, 0, 4000);
  if (mode === "menu") start();
  let [x, z, a] = routes[worldId].gates[0];
  let side = race.duo ? (netRole ? 2.75 : -2.75) : 0;
  race.lastX = x + cos(a) * side;
  race.lastZ = z + sin(a) * side;
  respawn(race.lastX, race.lastZ, a);
  $("hud").classList.add("racing");
  txt("raceQuick", "Гонка · G");
  sendState();
}
function raceReset() {
  if (!drivingRace()) return;
  let [x, z, a] = routes[worldId].gates[race.index];
  if (!race.index && race.duo) {
    x += cos(a) * (netRole ? 2.75 : -2.75);
    z += sin(a) * (netRole ? 2.75 : -2.75);
  }
  race.lastX = x;
  race.lastZ = z;
  resetView();
  respawn(x, z, a);
}
function testGate(now) {
  const [x, z, a] = nextGate(),
    dx = car.x - x,
    dz = car.z - z;
  const before = (race.lastX - x) * sin(a) - (race.lastZ - z) * cos(a);
  race.lastX = car.x;
  race.lastZ = car.z;
  const nowAlong = dx * sin(a) - dz * cos(a);
  const passed = before <= 0 && nowAlong >= 0 && abs(dx * cos(a) + dz * sin(a)) < gateHalfWidth();
  if (!passed) return;
  race.index++;
  if (ac && sound) tone(750, 0.16, 0.17, "sine", ac.currentTime, bus, 1140);
  if (race.index < routes[worldId].gates.length) return;
  race.phase = 4;
  race.result = max(1, round(now - race.started));
  raceGrip = false;
  if (!circuitBest() || race.result < circuitBest()) storeSetting("lap" + worldId, race.result);
  car.vx = car.vz = car.speed = car.r = 0;
  keys = {};
  sendState();
  showLobby();
}
function raceFrame(now) {
  if (!netUp && (invite || race?.duo)) {
    endRace("Связь с другом потеряна");
    return;
  }
  if (race?.phase < 3 && now - race.since > 45000) endRace("Время ожидания истекло");
  if (race?.duo && now - max(rxAt, race.since) > 15000) endRace("Нет данных от друга");
  if (invite && now - rxAt > 12000) endRace();
}
function raceHUD() {
  $("raceHud").hidden = !drivingRace();
  if (!drivingRace()) {
    $("raceHint").hidden = $("goCount").hidden = true;
    return;
  }
  const ms = performance.now() - race.started;
  const count = Math.ceil(-ms / 1000);
  $("goCount").hidden = ms > 730;
  txt("goCount", count > 3 ? "" : count > 0 ? count : "СТАРТ");
  if (race.signal !== count && count >= 0) {
    race.signal = count;
    if (ac && sound) tone(count ? 460 : 920, 0.21, 0.23, "sine", ac.currentTime, bus);
  }
  const [x, z] = nextGate(),
    len = routes[worldId].gates.length;
  txt("raceStep", race.index === len - 1 ? "ФИНИШ" : "ВОРОТА  " + (race.index + 1) + " / " + len);
  txt("elapsed", timeText(max(0, ms)));
  txt(
    "gap",
    !race.duo
      ? "ДО ЦЕЛИ"
      : race.remoteTime
        ? "ДРУГ НА ФИНИШЕ"
        : "ДРУГ  " + race.remoteIndex + " / " + len,
  );
  const dist = hypot(car.x - x, car.z - z);
  txt("distance", round(dist) + " м");
  const course = routes[worldId].gates;
  const [px, pz] = course[race.index],
    [nx, nz] = atLoop(course, race.index + 2);
  const turn = wrap(atan2(nx - x, z - nz) - atan2(x - px, pz - z)),
    sharp = abs(turn);
  const caution = dist < max(60, car.speed * 3.1) && sharp > 0.39 && race.index < len - 1 && ms >= 0;
  $("raceHint").hidden = !caution;
  if (caution) {
    const target = (worldId === 0 ? 17 : worldId === 1 ? 22 : 26) / max(0.7, sharp * 0.74);
    const brake =
      car.speed > target && dist < (car.speed * car.speed - target * target) / 33 + car.speed * 0.64;
    const side = turn > 0 ? "Вправо ↱" : "↰ Влево";
    txt("raceHint", (brake ? "Тормози  ·  " : "") + side);
    $("raceHint").classList.toggle("brake", brake);
  }
  const a = atan2(x - car.x, car.z - z) - (camMode === 2 ? car.yaw : camYaw) - lookYaw;
  $("needle").style.transform = "rotate(" + a + "rad)";
}
function raceFields() {
  let now = performance.now();
  return [
    worldId,
    styleCode(),
    race?.duo ? race.id : closedRace,
    race?.duo ? race.phase : 0,
    race?.index || 0,
    drivingRace() ? max(0, round(race.started - now)) : 0,
    race?.result || 0,
    round(now),
    peerClock ? round(peerClock + now - peerClockAt) : 0,
  ];
}
function receiveSession(a) {
  const [mapId, style, id, phase, index, ms, result, stamp, echo] = a.slice(15);
  let now = performance.now();
  if (echo > 0 && echo <= now && now - echo < 1600) halfDelay = mix(halfDelay, (now - echo) * 0.5, 0.25);
  peerClockAt = now;
  peerClock = stamp;
  if (mapId !== worldId) {
    if (netRole === 0) return false;
    endRace();
    if (dialog === "locations") closeSheet();
    useWorld(mapId, false);
  }
  if (!id) return true;
  if (phase === 0) {
    if (invite === id || (race?.duo && race.id === id)) endRace("Гонка завершена");
    return true;
  }
  if (phase === 1 && id !== closedRace && race?.id !== id) {
    if (invite === id) return true;
    if (race?.duo && race.phase === 1 && netRole === 0) return true;
    if (race && race.phase !== 4 && race.phase !== 1) return true;
    if (race) endRace();
    invite = id;
    raceMessage();
    return true;
  }
  if (!race?.duo || race.id !== id) return true;
  if (phase === 2 && race.phase === 1) beginCountdown(3600);
  else if (phase === 3 && race.phase === 2) beginCountdown(ms - halfDelay);
  race.remoteIndex = index;
  if (result > 0 && phase === 4 && race.remoteTime !== result) {
    race.remoteTime = result;
    if (dialog === "raceLobby") racePanel();
  }
  return true;
}
function initRace() {
  makeGates();
  $("raceQuick").onclick = $("raceMenu").onclick = raceAction;
  $("raceClose").onclick = dismissLobby;
  $("raceGo").onclick = launchRace;
  $("raceExit").onclick = leaveRace;
  $("acceptRace").onclick = acceptChallenge;
  $("noRace").onclick = leaveRace;
}
