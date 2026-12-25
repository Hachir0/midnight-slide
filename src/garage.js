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
const parts = [
  ["Мощность", ["Сток", "Stage 1", "Stage 2"]],
  ["Шины", ["Дрифт", "Спорт", "Слики"]],
  ["Антикрыло", ["Нет", "Лип", "GT"]],
  ["Диски", ["Хром", "Графит", "Бронза"]],
  ["Полосы", ["Нет", "Чёрные", "Белые"]],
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
  txt("carName", modelId === 2 ? "Skyline GT-R R34" : v.name);
  txt("carNumber", String(modelId + 1).padStart(2, "0") + " / " + String(fleet.length).padStart(2, "0"));
  txt("hornName", hornLabels[horns[modelId]]);
  $("hornPlay").title = "Прослушать · H";
  $("hornPlay").setAttribute("aria-label", "Прослушать клаксон " + hornLabels[horns[modelId]]);
  $("honk").title = hornLabels[horns[modelId]] + " · H";
  txt("modelTitle", v.name);
  txt("mapTitle", loc.name);
  txt("worldCaption", "BAY 09 / " + loc.name);
  txt("climate", loc.climate + " · Свободный дрифт");
  $("carStats").innerHTML = "<span>" + v.type + "</span><span><b>" + sp.speed + "</b> км/ч</span>";
  for (const { id, unit } of stanceControls) showStance(id, unit);
  parts.forEach(([, list], j) => txt("part" + j, list[setup[modelId][j]]));
  $("menu").classList.toggle("day", worldId !== 0);
}
function tunePart(j, d) {
  setup[modelId][j] = (setup[modelId][j] + d + 3) % 3;
  storeSetting("tune" + slotKey(modelId), setup[modelId]);
  if (j >= 2) carModel();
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
  parts.forEach(([label], j) => {
    const row = document.createElement("div");
    row.className = "partRow";
    row.innerHTML =
      "<span>" +
      label +
      '</span><button aria-label="' +
      label +
      ' назад">‹</button><b id="part' +
      j +
      '"></b><button aria-label="' +
      label +
      ' вперёд">›</button>';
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
