"use strict";

// HUD, mini-map, garage, keyboard and touch events.
let txt = (id, t) => {
    if ($(id).textContent !== String(t)) $(id).textContent = t;
  },
  fmt = (n) => floor(n).toLocaleString("ru-RU");
function hud() {
  lobbyLabel();
  txt("zoneName", district(car.x, car.z));
  let p = car;
  txt("speed", round(p.speed * 3.6));
  txt("gear", p.gear === -1 ? "R" : p.gear);
  $("rev").firstElementChild.style.width = 100 * (1 - clamp(p.rpm / fleet[modelId].redline)) + "%";
  txt("score", fmt(total + combo));
  txt("best", fmt(max(record, total + combo)));
  $("combo").hidden = combo < 1;
  if (combo > 0) {
    txt("points", "+" + fmt(combo));
    txt("mult", "×" + multi.toFixed(1));
    txt(
      "angle",
      transition > 0
        ? "Перекладка  +150"
        : p.scoring
          ? (p.pan > 0.69 && abs(p.rotation) > 0.55
              ? "Вращение   " + floor(abs(p.rotation) / D) + "°"
              : "Дрифт   " + round(abs(p.beta) / D) + "°") +
            (arcAmount > 0.3 ? "   ·   Круг " + floor(arcAmount * 100) + "%" : "")
          : "Серия",
    );
    $("fill").style.transform = "scaleX(" + clamp(chainTime / 2.65) + ")";
  }
  $("hud").classList.toggle("hit", flash > 0);
  $("tip").hidden = rideTime > 6 || combo > 0 || p.speed > 13;
  txt("toast", toastTime > 0 ? toast : "");
  if (mapOpen) renderMap();
  else minimap();
  raceHUD();
}
function setRange(input, value) {
  input.value = value;
  const percent = (100 * (value - input.min)) / (input.max - input.min);
  input.style.setProperty("--filled", percent + "%");
}
function settings() {
  setRange($("volume"), volume);
  txt("volText", volume + "%");
  $("audio").setAttribute("aria-checked", String(sound));
  $("music").setAttribute("aria-checked", String(music));
  $("assist").setAttribute("aria-checked", String(!!assist));
  txt("cam", ["Погоня", "Панорама", "Капот"][camMode]);
  txt("quality", ["Экономная", "Высокая", "Ультра"][quality]);
  txt("high", fmt(max(best, combo)));
  document
    .querySelectorAll(".audio use")
    .forEach((e) => e.setAttribute("href", sound ? "#speaker" : "#muted"));
  txt("colorTitle", paintNames[paintIndex]);
  txt("finishTitle", paintNames[paintIndex]);
  document.querySelectorAll("#samples button").forEach((el, i) => {
    el.classList.toggle("selected", paintIndex === i);
    el.setAttribute("aria-pressed", paintIndex === i);
  });
}
function toggleGuide(open) {
  $("guide").hidden = !open;
  $("guideButton").setAttribute("aria-expanded", String(open));
}
$("guideButton").onclick = () => toggleGuide($("guide").hidden);
$("closeGuide").onclick = () => toggleGuide(false);
addEventListener("pointerdown", (e) => {
  if (!$("guide").hidden && !e.target.closest("#guide, #guideButton")) toggleGuide(false);
});
function focusGame() {
  toggleGuide(false);
  document.activeElement?.blur();
  drag = null;
  keys = {};
  document.querySelectorAll(".down").forEach((e) => e.classList.remove("down"));
}
function start() {
  if (tuning) showGarage(false);
  resetView();
  initAudio();
  orbit = wrap(orbit);
  raised = 0;
  reset();
  spawnPoint();
  focusGame();
  mode = "play";
  entry = 1;
  rideTime = 0;
  acc = 0;
  $("menu").hidden = true;
  $("hud").hidden = false;
  hud();
  last = performance.now();
}
let pausedFrom;
function showPauseHelp(open) {
  $("driftGuide").hidden = !open;
  $("pauseSettings").hidden = open;
  $("pauseHelp").setAttribute("aria-pressed", String(open));
  $("pauseHelp").title = open ? "К настройкам" : "Подсказки по управлению";
  $("pauseHelp").setAttribute("aria-label", $("pauseHelp").title);
  $("pauseScroll").scrollTop = 0;
}
function pause() {
  hideMap();
  if (mode === "pause") {
    mode = pausedFrom;
    $("pause").hidden = true;
    last = performance.now();
    initAudio();
  } else {
    pausedFrom = mode;
    mode = "pause";
    $("pause").hidden = false;
    const fromMenu = pausedFrom === "menu";
    $("pause").classList.toggle("fromMenu", fromMenu);
    $("pause").classList.toggle("raceClock", drivingRace());
    txt("pauseMap", locationsData[worldId].name);
    txt("pauseMode", drivingRace() ? "Время гонки идёт" : fleet[modelId].name);
    txt("heading", fromMenu ? "Настройки" : "Пауза");
    txt("resumeText", fromMenu ? "Готово" : "Продолжить");
    $("leave").hidden = fromMenu;
    showPauseHelp(false);
    settings();
  }
  focusGame();
  audio();
}
function back() {
  hideMap();
  endRace();
  resetView();
  bank();
  orbit = 0;
  raised = 0;
  mode = "menu";
  entry = 0;
  reset();
  if (worldId) spawnPoint();
  $("pause").hidden = $("hud").hidden = true;
  $("menu").hidden = false;
  focusGame();
  audio();
}
function restart() {
  if (drivingRace()) {
    raceReset();
    return;
  }
  resetView();
  raised = 0;
  bank();
  reset();
  spawnPoint();
  rideTime = 1.1;
  entry = 0;
  info("Новый заезд", 1.25);
}
function toggleAudio() {
  setSound(!sound);
}
function setSound(enabled) {
  sound = enabled;
  if (sound && !volume) {
    volume = 45;
    storeSetting("volume", volume);
  }
  storeSetting("audio", sound);
  initAudio();
  settings();
  audio();
}
function cycleCamera(delta = 1) {
  resetView();
  camMode = (camMode + delta + 3) % 3;
  storeSetting("cam", camMode);
  settings();
  if (mode === "play") info($("cam").textContent, 1.16);
}
function fullscreen() {
  (document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen()
  ).catch(() => {});
}
$("start").onclick = start;
$("resume").onclick = $("closePause").onclick = pause;
$("pauseHelp").onclick = () => showPauseHelp($("driftGuide").hidden);
$("returnSettings").onclick = () => showPauseHelp(false);
$("leave").onclick = back;
$("cam").onclick = () => cycleCamera();
$("prevCam").onclick = () => cycleCamera(-1);
$("audio").onclick = toggleAudio;
$("assist").onclick = () => {
  assist = 1 - assist;
  storeSetting("assist", assist);
  settings();
};
$("music").onclick = () => {
  music = !music;
  if (music && !sound) toggleAudio();
  storeSetting("music", music);
  settings();
};
$("prevQuality").onclick = () => cycleQuality(-1);
$("quality").onclick = () => cycleQuality(1);
function cycleQuality(delta) {
  quality = (quality + delta + 3) % 3;
  storeSetting("quality", quality);
  adjust();
  settings();
}
for (let [s, fn] of [
  [".audio", toggleAudio],
  [".options", pause],
  [".full", fullscreen],
])
  document.querySelectorAll(s).forEach((b) => (b.onclick = fn));
paints.forEach((v, i) => {
  let b = document.createElement("button");
  b.style.setProperty("--sw", "#" + v.toString(16).padStart(6, "0"));
  b.title = paintNames[i];
  b.toggleAttribute("data-dark", v === 0x272a3b);
  b.setAttribute("aria-label", b.title);
  b.onclick = () => {
    paintIndex = i;
    storeSetting("paint", i);
    storeSetting("color" + slotKey(modelId), i);
    settings();
  };
  $("samples").append(b);
});
for (let b of document.querySelectorAll("[data-code]")) {
  b.onpointerdown = (e) => {
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    keys[b.dataset.code] = true;
    b.classList.add("down");
  };
  b.onlostpointercapture = () => {
    keys[b.dataset.code] = false;
    b.classList.remove("down");
  };
}
addEventListener("keydown", (e) => {
  let k = e.code;
  if (k === "Escape" && !$("guide").hidden) {
    toggleGuide(false);
    $("guideButton").focus();
    return;
  }
  if (mapOpen && k === "Escape") {
    e.preventDefault();
    hideMap();
    return;
  }
  if (tuning && k === "KeyH") {
    if (!e.repeat) previewHorn();
    return;
  }
  if (tuning) {
    if (k === "Escape" && $("garage").classList.contains("showSpecs")) {
      toggleSpecs(false);
      return;
    }
    if (k === "KeyV") $("previewReset").click();
    if (k === "Escape" || (k === "Enter" && e.target.tagName !== "BUTTON")) showGarage(false);
    return;
  }
  if (k === "KeyH" && mode === "play") {
    if (!e.repeat) honk();
    return;
  }
  if (!dialog && mode === "menu" && (k === "ArrowLeft" || k === "ArrowRight")) {
    e.preventDefault();
    if (!e.repeat) changeCar(k === "ArrowLeft" ? -1 : 1);
    return;
  }
  if (e.target.type === "range" && k.startsWith("Arrow")) return;
  if (k === "KeyG" && !dialog && !e.repeat && mode !== "pause") {
    raceAction();
    return;
  }
  if (k === "KeyV") {
    resetView();
    orbit = 0;
  }
  if (dialog) {
    if (k === "Escape") {
      e.preventDefault();
      if (dialog === "raceLobby") dismissLobby();
      else closeSheet();
    }
    return;
  }
  if (k === "Tab" && mode === "play") {
    e.preventDefault();
    if (!e.repeat) toggleMap();
    return;
  }
  if (mode === "pause" && k === "Escape" && !$("driftGuide").hidden) {
    if (!e.repeat) showPauseHelp(false);
    return;
  }
  if (mode === "pause" && k === "Space" && e.target.tagName === "BUTTON") return;
  if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(k)) e.preventDefault();
  if (e.repeat) return;
  if (k === "KeyF") fullscreen();
  if (k === "KeyM") toggleAudio();
  if (k === "KeyC") cycleCamera();
  if (k === "Escape" || k === "KeyP") {
    pause();
    return;
  }
  if (k === "Enter" && e.target.tagName === "BUTTON") return;
  if (mode === "pause") {
    if (k === "Enter") pause();
    return;
  }
  let launchSpace = mode === "menu" && k === "Space";
  if (mode === "menu") {
    if (["Enter", "Space", "KeyW", "ArrowUp"].includes(k)) start();
    else return;
  }
  if (mode === "play") {
    if (k === "KeyR") restart();
    else if (!launchSpace) keys[k] = true;
  }
});
addEventListener("keyup", (e) => (keys[e.code] = false));
function lose() {
  if (mode === "play" && !drivingRace()) pause();
  drag = null;
  keys = {};
}
addEventListener("blur", () => {
  lose();
  sendState();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) lose();
});
addEventListener("pagehide", () => {
  if (total + combo > record) storeSetting("score", floor(total + combo));
  if (combo > best) storeSetting("chain", floor(combo));
});
let drag = null;
function adjust() {
  resize();
  if (mode === "pause") {
    mode = dialog ? returnMode : pausedFrom;
    render();
    mode = "pause";
  }
}
addEventListener("resize", adjust);
