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
  [5, "Дифференциал", ["Свободный", "LSD", "100%"]],
  [2, "Антикрыло", ["Нет", "Лип", "GT"]],
  [3, "Диски", ["Хром", "Графит", "Бронза"]],
  [4, "Полосы", ["Нет", "Чёрные", "Белые"]],
];

const tyreHints = [
  "Проще уйти в занос, но тормозной путь длиннее.",
  "Держат поворот, но легче скользят, чем слики.",
  "Быстрее старт и торможение. Сложнее уйти в занос.",
];
const diffHints = [
  "Колёса вращаются независимо. Занос под газом сложнее.",
  "Проще удерживать занос, добавляя газ.",
  "Оба задних колеса быстрее срываются в занос.",
];

// Compare against this car's stock setup, using the same coefficients as the simulation.
function tuningFeedback(i, spec = performanceSpec(i)) {
  const car = fleet[i],
    [boost, tyres, , , , diff] = setup[i];
  const gain = spec.speed - car.v;
  const thrust = round((1000 * spec.accel * car.mass) / car.force) / 10;
  return {
    0: [
      "Тяга " + thrust.toLocaleString("ru-RU") + "%",
      boost
        ? "Быстрее разгон и +" + gain + " км/ч к максимуму."
        : "Штатная тяга. Для быстрого разгона выбери Stage 1 или 2.",
    ],
    1: ["Сцепление " + round(spec.tyre.grip * 100) + "%", tyreHints[tyres]],
    5: ["Блокировка " + round(spec.differential.lock * 100) + "%", diffHints[diff]],
  };
}

function showStance(id, unit) {
  const value = stance[modelId][id];
  setRange($(id), value);
  const label = (value > 0 ? "+" : "") + value + unit;
  $(id).setAttribute("aria-valuetext", label);
  txt(id + "Value", label);
}

function markChoice(row, index) {
  for (const [j, button] of Array.from(row.children).entries()) {
    button.setAttribute("aria-pressed", String(j === index));
  }
}

function updateHorn() {
  const chosen = horns[modelId],
    name = hornLabels[chosen];
  txt("hornName", name);
  markChoice($("hornBank"), chosen);
  const audible = sound && volume > 0;
  txt("listenLabel", audible ? "Прослушать" : "Включить звук");
  $("hornPlay").title = audible ? "Прослушать · H" : "Включить звук и прослушать";
  $("hornPlay").setAttribute("aria-label", $("listenLabel").textContent + " · " + name);
  $("honk").title = name + " · H";
}

function selectTuneTab(tab) {
  for (const button of document.querySelectorAll(".tuneTabs button")) {
    const active = tab === button;
    button.setAttribute("aria-selected", String(active));
    button.tabIndex = active ? 0 : -1;
    $(button.getAttribute("aria-controls")).hidden = !active;
  }
  $("tuneScroll").scrollTop = 0;
}

function toggleSpecs(open) {
  $("specsButton").setAttribute("aria-expanded", String(open));
  $("garage").classList.toggle("showSpecs", open);
}

function initTuning() {
  const tabs = Array.from(document.querySelectorAll(".tuneTabs button"));
  for (const [i, tab] of tabs.entries()) {
    tab.onclick = () => selectTuneTab(tab);
    tab.onkeydown = (e) => {
      const shift = { ArrowRight: 1, ArrowLeft: -1 }[e.code];
      if (!shift) return;
      e.preventDefault();
      const next = tabs[(i + shift + tabs.length) % tabs.length];
      selectTuneTab(next);
      next.focus();
    };
  }
  $("specsButton").onclick = () =>
    toggleSpecs($("specsButton").getAttribute("aria-expanded") !== "true");
  $("previewReset").onclick = () => {
    resetView();
    orbit = 0;
  };

  for (const [j, label, list] of parts) {
    const driving = j === 0 || j === 1 || j === 5;
    const row = document.createElement("div");
    row.className = "partRow";
    const title = document.createElement("div");
    title.className = "partTitle";
    title.id = "label" + j;
    title.textContent = label;
    const options = document.createElement("div");
    options.className = "choices";
    options.id = "part" + j;
    options.setAttribute("role", "group");
    options.setAttribute("aria-labelledby", title.id);
    row.append(title, options);
    if (driving) {
      const metric = document.createElement("span");
      metric.id = "metric" + j;
      title.append(metric);
      const hint = document.createElement("small");
      hint.id = "hint" + j;
      hint.setAttribute("aria-live", "polite");
      options.setAttribute("aria-describedby", hint.id);
      row.append(hint);
    }
    for (const [index, choice] of list.entries()) {
      const button = document.createElement("button");
      button.textContent = choice;
      button.onclick = () => {
        const delta = index - setup[modelId][j];
        if (delta) tunePart(j, delta);
      };
      options.append(button);
    }
    $(driving ? "powerParts" : "bodyParts").append(row);
  }

  for (const { id, label, min, max, step, unit } of stanceControls) {
    const row = document.createElement("div");
    row.className = "stanceRow";
    row.innerHTML = '<label></label><input type="range"><output></output><small></small>';
    const caption = row.querySelector("label"),
      output = row.querySelector("output"),
      slider = row.querySelector("input"),
      hint = row.querySelector("small");
    caption.htmlFor = id;
    caption.textContent = id === "rideHeight" ? "Высота кузова" : label + " колёс";
    Object.assign(slider, { id, min, max, step });
    output.setAttribute("for", id);
    output.id = id + "Value";
    hint.id = id + "Hint";
    hint.textContent =
      id === "rideHeight"
        ? "Минус занижает кузов, плюс приподнимает."
        : "Чем ближе к −10°, тем сильнее наклон колёс внутрь.";
    slider.setAttribute("aria-describedby", hint.id);
    slider.oninput = () => {
      stance[modelId][id] = slider.valueAsNumber;
      storeSetting("stance" + slotKey(modelId), stance[modelId]);
      showStance(id, unit);
    };
    $("stanceRows").append(row);
  }

  // Decorative equalizer glyphs illustrate the rhythm of each preset.
  const patterns = [
    [3, 7, 10, 7, 3, 1, 1, 5, 10, 12, 10, 7, 3],
    [1, 4, 9, 13, 5, 2, 1, 3, 8, 10, 5, 3, 1],
    [5, 9, 11, 8, 12, 10, 13, 10, 11, 8, 9, 7, 4],
    [2, 6, 1, 8, 3, 9, 2, 10, 5, 13, 7, 4, 2],
    [3, 7, 12, 8, 4, 2, 7, 9, 7, 6, 4, 2, 1],
    [4, 9, 1, 6, 10, 1, 7, 11, 3, 10, 13, 9, 5],
  ];
  for (const [index, name] of hornLabels.entries()) {
    const button = document.createElement("button");
    button.setAttribute("aria-label", name);
    const wave = document.createElement("span");
    wave.className = "wave";
    wave.setAttribute("aria-hidden", "true");
    for (const h of patterns[index % patterns.length]) {
      const bar = document.createElement("i");
      bar.style.height = h * 7.5 + "%";
      wave.append(bar);
    }
    button.append(wave, name);
    button.onclick = () => selectHorn(index);
    $("hornBank").append(button);
  }
  $("hornPlay").onclick = () => {
    if (!sound || !volume) setSound(true);
    previewHorn();
    updateHorn();
  };
}
function refreshMenu() {
  let v = fleet[modelId],
    sp = performanceSpec(),
    loc = locationsData[worldId];
  const displayName = modelId === 2 ? "Skyline GT-R R34" : v.name;
  txt("carName", displayName);
  $("carName").classList.toggle("longModel", displayName.length > 16);
  txt("carNumber", String(modelId + 1).padStart(2, "0") + " / " + String(fleet.length).padStart(2, "0"));
  updateHorn();
  txt("modelTitle", v.name);
  $("modelTitle").classList.toggle("longModel", v.name.length > 17);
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
  const feedback = tuningFeedback(modelId, sp);
  for (const [j] of parts) {
    markChoice($("part" + j), tune[j]);
    if (feedback[j]) {
      txt("metric" + j, feedback[j][0]);
      txt("hint" + j, feedback[j][1]);
    }
  }
  txt("engineType", v.turbo ? "Турбо" : "Атмосферный");
  txt("engineDetails", v.gears.length + " передач · " + fmt(v.redline) + " об/мин");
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
  toggleSpecs(false);
  if (open) selectTuneTab($("tab-power"));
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
  initTuning();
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
  refreshMenu();
}
function easeCamera(dt) {
  if (!drag && mode === "play") {
    lookYaw = damp(lookYaw, 0, 5.6, dt);
    lookPitch = damp(lookPitch, 0, 5.6, dt);
  }
}
