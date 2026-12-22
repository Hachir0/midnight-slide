"use strict";

// HUD, mini-map, garage, keyboard and touch events.
const map = $("map").getContext("2d");
function minimap() {
  let c = map,
    p = car;
  c.clearRect(0, 0, 360, 360);
  c.save();
  c.translate(180, 180);
  function disc(x, y, r, color) {
    c.beginPath();
    c.arc(x, y, r, 0, T);
    c.fillStyle = color;
    c.fill();
  }
  disc(0, 0, 171, "#05091caf");
  c.strokeStyle = "#e3edff60";
  c.lineWidth = 2;
  c.stroke();
  c.clip();
  let direction = camMode === 2 ? p.yaw : camYaw;
  c.rotate(-direction);
  c.scale(1.12, 1.12);
  c.translate(-p.x, -p.z);
  c.fillStyle = "#b8c5ef18";
  c.fillRect(-532, -532, 1064, 1064);
  c.lineWidth = 2.1;
  c.strokeStyle = "#e1ecffbb";
  c.strokeRect(-532, -532, 1064, 1064);
  for (let [x, z, w, d, k] of blocks) {
    c.fillStyle = "#19203e";
    c.fillRect(x - w, z - d, w * 2, d * 2);
    c.strokeStyle = "#596780";
    c.strokeRect(x - w, z - d, w * 2, d * 2);
  }
  for (let [x, z, r, col] of islands) {
    disc(x, z, r, "#" + col.toString(16).padStart(6, "0"));
    if (r > 1.6) disc(x, z, r - 1.6, "#162040");
  }
  if (arcLeader && arcAmount > 0.06) {
    let [x, z, r] = arcLeader;
    c.beginPath();
    c.arc(x, z, r + 4, -PI / 2, -PI / 2 + arcAmount * T);
    c.lineWidth = 2.4;
    c.strokeStyle = "#d0ff36";
    c.stroke();
  }
  if (otherCar) {
    let x = otherCar.x - p.x,
      z = otherCar.z - p.z,
      h = clamp(hypot(x, z), 25, 138) / (hypot(x, z) || 1);
    disc(p.x + x * h, p.z + z * h, 10, "#0e2036");
    disc(p.x + x * h, p.z + z * h, 7, "#58eeff");
  }
  for (let s of skids.slice(-102)) disc(s[0][0], s[0][2], 0.96, "#ffffff3b");
  c.restore();
  c.save();
  c.translate(180, 180);
  c.rotate(p.yaw - direction);
  c.translate(-180, -180);
  c.beginPath();
  c.moveTo(180, 159);
  c.lineTo(195, 199);
  c.lineTo(180, 192);
  c.lineTo(165, 199);
  c.closePath();
  c.fillStyle = "#d0ff36";
  c.fill();
  c.strokeStyle = "#131527";
  c.lineWidth = 2;
  c.stroke();
  c.restore();
}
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
  $("rev").firstElementChild.style.width = 100 - p.rpm / 84 + "%";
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
  minimap();
}
function settings() {
  let flag = (b) => (b ? "Вкл" : "Выкл");
  txt("audio", flag(sound));
  txt("music", flag(music));
  txt("assist", assist ? "Лёгкая" : "Выкл");
  txt("cam", ["Погоня", "Панорама", "Капот"][camMode]);
  txt("quality", ["Экономная", "Высокая", "Ультра"][quality]);
  txt("high", fmt(max(best, combo)));
  document
    .querySelectorAll(".audio use")
    .forEach((e) => e.setAttribute("href", sound ? "#speaker" : "#muted"));
  document.querySelectorAll(".samples button").forEach((el, i) => {
    el.classList.toggle("selected", paintIndex === i);
    el.setAttribute("aria-pressed", paintIndex === i);
  });
}
function focusGame() {
  document.activeElement?.blur();
  keys = {};
  document.querySelectorAll(".down").forEach((e) => e.classList.remove("down"));
}
function start() {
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
function pause() {
  if (mode === "pause") {
    mode = pausedFrom;
    $("pause").hidden = true;
    last = performance.now();
    initAudio();
  } else {
    pausedFrom = mode;
    mode = "pause";
    $("pause").hidden = false;
    let garage = pausedFrom === "menu";
    txt("heading", garage ? "Настройки" : "Пауза");
    txt("resume", garage ? "Готово" : "Продолжить");
    $("leave").hidden = garage;
    settings();
  }
  focusGame();
  audio();
}
function back() {
  bank();
  orbit = 0;
  raised = 0;
  mode = "menu";
  entry = 0;
  reset();
  $("pause").hidden = $("hud").hidden = true;
  $("menu").hidden = false;
  focusGame();
  audio();
}
function restart() {
  raised = 0;
  bank();
  reset();
  spawnPoint();
  rideTime = 1.1;
  entry = 0;
  info("Новый заезд", 1.25);
}
function toggleAudio() {
  sound = !sound;
  storeSetting("audio", sound);
  initAudio();
  settings();
  audio();
}
function cycleCamera() {
  camMode = (camMode + 1) % 3;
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
$("resume").onclick = pause;
$("leave").onclick = back;
$("cam").onclick = cycleCamera;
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
$("quality").onclick = () => {
  quality = (quality + 1) % 3;
  storeSetting("quality", quality);
  adjust();
  settings();
};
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
  b.setAttribute("aria-label", b.title);
  b.onclick = () => {
    paintIndex = i;
    storeSetting("paint", i);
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
  if (dialog) {
    if (k === "Escape" || (dialog === "cityMap" && k === "Tab")) {
      e.preventDefault();
      closeSheet();
    }
    return;
  }
  if (k === "Tab" && mode === "play") {
    e.preventDefault();
    if (!e.repeat) toggleMap();
    return;
  }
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
  if (mode === "play") pause();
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
cv.addEventListener("pointerdown", (e) => {
  if (mode === "menu") {
    drag = e.clientX;
    cv.setPointerCapture(e.pointerId);
  }
});
cv.addEventListener("pointermove", (e) => {
  if (drag !== null && mode === "menu") {
    orbit = wrap(orbit - (e.clientX - drag) * 0.009);
    drag = e.clientX;
  }
});
cv.addEventListener("lostpointercapture", () => (drag = null));
function adjust() {
  resize();
  if (mode === "pause") {
    mode = dialog ? returnMode : pausedFrom;
    render();
    mode = "pause";
  }
}
addEventListener("resize", adjust);
