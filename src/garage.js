"use strict";
let tuning = false,
  previewZoom = 1,
  previewLift = 0,
  lookYaw = 0,
  lookPitch = 0,
  viewZoom = 1;
function resetView() {
  lookYaw = lookPitch = previewLift = 0;
  previewZoom = viewZoom = 1;
  drag = null;
}
function cameraInput() {
  cv.addEventListener("pointerdown", (e) => {
    if (mode === "pause" || e.button > 2 || e.button === 1) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener("contextmenu", (e) => e.preventDefault());
  cv.addEventListener("pointermove", (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    drag.x = e.clientX;
    drag.y = e.clientY;
    if (mode === "menu") {
      orbit = wrap(orbit - dx * 0.009);
      previewLift = clamp(previewLift + dy * 0.018, -0.63, 3.8);
    }
    if (mode === "play") {
      lookYaw = wrap(lookYaw + dx * 0.008);
      lookPitch = clamp(lookPitch + dy * 0.004, -0.17, 0.6);
    }
  });
  cv.addEventListener("lostpointercapture", () => (drag = null));
  cv.addEventListener(
    "wheel",
    (e) => {
      if (mode === "pause") return;
      e.preventDefault();
      const s = Math.sign(e.deltaY);
      if (mode === "menu") previewZoom = clamp(previewZoom + s * 0.07, 0.76, 1.52);
      else viewZoom = clamp(viewZoom + s * 0.08, 0.64, 1.95);
    },
    { passive: false },
  );
  cv.addEventListener("dblclick", () => {
    resetView();
    orbit = 0;
  });
}
function changeCar(by) {
  modelId = (modelId + fleet.length + by) % fleet.length;
  storeSetting("garage31", modelId);
  paintIndex = clamp(read("color" + slotKey(modelId), fleet[modelId].color) | 0, 0, paints.length - 1);
  carModel();
  refreshMenu();
  settings();
}
// The first column is the saved setup slot, independent of the display order.
const parts = [
  [0, "Мощность", ["Сток", "Stage 1", "Stage 2"]],
  [1, "Шины", ["Дрифт", "Спорт", "Слики"]],
  [5, "Задний дифф.", ["Свободный", "LSD", "100%"]],
  [2, "Антикрыло", ["Нет", "Лип", "GT"]],
  [3, "Диски", ["Хром", "Графит", "Бронза"]],
  [4, "Полосы", ["Нет", "Чёрные", "Белые"]],
];
const tyreHints = [
  "Легче сорвать заднюю ось в занос",
  "Баланс сцепления и скольжения",
  "Быстрее разгон и торможение",
];
const diffHints = [
  "Легче выровнять машину после заноса",
  "Частичная блокировка под тягой",
  "Легче удерживать занос на газу",
];
function showStance(id, unit) {
  const value = stance[modelId][id];
  $(id).value = value;
  const label = (value > 0 ? "+" : "") + value + unit;
  $(id).setAttribute("aria-valuetext", label);
  txt(id + "Value", label);
}
function refreshMenu() {
  let v = fleet[modelId],
    sp = performanceSpec(),
    loc = locationsData[worldId];
  const displayName = modelId === 2 ? "Skyline GT-R R34" : v.name;
  txt("carName", displayName);
  $("carName").classList.toggle("longModel", displayName.length > 16);
  txt("carNumber", String(modelId + 1).padStart(2, "0") + " / " + String(fleet.length).padStart(2, "0"));
  txt("hornName", hornLabels[horns[modelId]]);
  $("hornPlay").title = "Прослушать · H";
  $("hornPlay").setAttribute("aria-label", "Прослушать клаксон " + hornLabels[horns[modelId]]);
  $("honk").title = hornLabels[horns[modelId]] + " · H";
  txt("modelTitle", v.name);
  txt("mapTitle", loc.name);
  txt("worldCaption", "BAY 09 / " + loc.name);
  txt("climate", loc.climate);
  const drive = v.frontDrive ? "AWD" : "RWD";
  txt("driveType", drive);
  txt("menuDrive", drive);
  txt("menuMass", v.mass.toLocaleString("ru-RU"));
  txt("menuSpeed", sp.speed);
  txt("carType", v.type);
  txt("topSpeed", sp.speed);
  txt("carMass", v.mass + " кг");
  const front = round(v.frontWeight * 100);
  txt("weightSplit", front + " / " + (100 - front));
  txt("wheelbase", round(v.wheelbase * 1000) + " мм");
  txt("steerLock", v.maxSteer + "°");
  const tune = setup[modelId];
  parts.forEach(([j, , list]) => txt("part" + j, list[tune[j]]));
  const engine = v.turbo ? "Турбо" : "Атмосферный";
  txt("hint0", engine + " · " + v.gears.length + " передач · " + v.redline + " об/мин");
  txt("hint1", tyreHints[tune[1]]);
  txt("hint5", diffHints[tune[5]]);
  for (const { id, unit } of stanceControls) showStance(id, unit);
  $("menu").classList.toggle("day", worldId !== 0);
}
function tunePart(j, d) {
  setup[modelId][j] = (setup[modelId][j] + d + 3) % 3;
  storeSetting("tune" + slotKey(modelId), setup[modelId]);
  if (j >= 2 && j <= 4) carModel();
  refreshMenu();
}
function showGarage(open) {
  tuning = open;
  $("menu").hidden = open;
  $("garage").hidden = !open;
  (open ? $("finishColors") : document.querySelector(".paint")).append($("samples"));
  resetView();
  focusGame();
  refreshMenu();
}
function openLocations() {
  openSheet("locations");
  let guest = netUp && netRole === 1;
  $("destinations").replaceChildren();
  locationsData.forEach((loc, i) => {
    const b = document.createElement("button");
    b.style.setProperty("--accent", loc.color);
    b.classList.toggle("current", worldId === i);
    b.innerHTML =
      '<span class="caption">0' +
      (i + 1) +
      " / " +
      loc.climate +
      '</span><canvas width="434" height="224"></canvas><strong>' +
      loc.name +
      "</strong><small>" +
      loc.road +
      " · " +
      (routes[i].length / 1000).toFixed(2) +
      " км</small>";
    trackGraphic(b.querySelector("canvas"), i);
    b.disabled = guest;
    if (!guest && i && i !== worldId) {
      b.onpointerenter = b.onfocus = () => {
        if (!b.disabled) prepareMap(i);
      };
    }
    b.onclick = async () => {
      if (worldId === i) return closeSheet();
      let prepared = null;
      if (i) {
        const job = prepareMap(i);
        for (const button of $("destinations").children) button.disabled = true;
        txt("locHelp", "Загрузка · " + loc.name);
        prepared = await job.ready;
        if (job !== mapJob) return;
      }
      closeSheet();
      if (netUp && netRole === 1) return;
      endRace();
      useWorld(i, true, prepared);
      sendState();
    };
    $("destinations").append(b);
  });
  txt(
    "locHelp",
    guest
      ? "Карту для обоих выбирает создатель комнаты."
      : netUp
        ? "Друг переедет на эту карту вместе с тобой."
        : "По каждой карте можно свободно ездить или пройти круг на время.",
  );
}
function initGarage() {
  cameraInput();
  $("hornPrev").onclick = () => selectHorn(-1);
  $("hornNext").onclick = () => selectHorn(1);
  $("hornPlay").onclick = previewHorn;
  $("honk").onclick = honk;
  $("prevCar").onclick = () => changeCar(-1);
  $("nextCar").onclick = () => changeCar(1);
  $("garageOpen").onclick = $("carName").onclick = () => showGarage(true);
  $("garageClose").onclick = $("garageDone").onclick = () => showGarage(false);
  $("chooseMap").onclick = $("mapSwap").onclick = openLocations;
  $("closeLoc").onclick = closeSheet;
  $("volume").oninput = () => {
    volume = Number($("volume").value);
    storeSetting("volume", volume);
    if (volume > 0 && !sound) {
      sound = true;
      storeSetting("audio", sound);
    }
    settings();
    audio();
  };
  for (const { id, label, min, max, step, unit } of stanceControls) {
    const row = document.createElement("div");
    row.className = "stanceRow";
    row.innerHTML = `<label for="${id}">${label}</label><input type="range">
      <output id="${id}Value" for="${id}"></output>`;
    const slider = row.querySelector("input");
    Object.assign(slider, { id, min, max, step });
    slider.oninput = () => {
      stance[modelId][id] = slider.valueAsNumber;
      storeSetting("stance" + slotKey(modelId), stance[modelId]);
      showStance(id, unit);
    };
    $("tuneRows").append(row);
  }
  parts.forEach(([j, label]) => {
    const row = document.createElement("div");
    row.className = "partRow";
    row.innerHTML =
      "<span>" +
      label +
      '</span><button aria-label="' +
      label +
      ' назад">‹</button><b aria-live="polite" id="part' +
      j +
      '"></b><button aria-label="' +
      label +
      ' вперёд">›</button>';
    if (j === 0 || j === 1 || j === 5) {
      const hint = document.createElement("small");
      hint.id = "hint" + j;
      row.append(hint);
    }
    row.querySelectorAll("button").forEach((el, k) => (el.onclick = () => tunePart(j, k ? 1 : -1)));
    $("tuneRows").append(row);
  });
  refreshMenu();
}
function easeCamera(dt) {
  if (!drag && mode === "play") {
    lookYaw = damp(lookYaw, 0, 5.6, dt);
    lookPitch = damp(lookPitch, 0, 5.6, dt);
  }
}
