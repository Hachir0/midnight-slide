"use strict";

// User preferences are local to the browser. Solo play also works without storage.
let mode = "menu",
  time = 0,
  rideTime = 0,
  entry = 0,
  paintIndex = 0,
  quality = 1,
  sound = true,
  music = false,
  acc = 0,
  last = 0;
const paints = [
    0xe7f0ff, 0xb7ff0c, 0xff3d16, 0xbe66ff, 0x129fff, 0x272a3b, 0xffb620, 0x10e4b7, 0xff6815,
  ],
  paintNames = ["Жемчуг", "Лайм", "Закат", "Сирень", "Лазурь", "Графит", "Янтарь", "Бирюза", "Мандарин"];
function storeSetting(k, v) {
  try {
    localStorage.setItem("MS.1." + k, JSON.stringify(v));
  } catch {}
}
function read(k, d) {
  try {
    return JSON.parse(localStorage.getItem("MS.1." + k)) ?? d;
  } catch {
    return d;
  }
}
paintIndex = read("paint", 0);
let volume = clamp(Number(read("volume", 65)), 0, 100);
const previousSlot = read("model", 0) | 0;
modelId = clamp(
  read("garage31", [2, 3].includes(previousSlot) ? 0 : previousSlot) | 0,
  0,
  fleet.length - 1,
);
for (let i = 0; i < fleet.length; i++) {
  horns[i] = clamp(read("horn" + slotKey(i), horns[i]) | 0, 0, hornLabels.length - 1);
  const chassis = read("stance" + slotKey(i), null);
  for (const { id, min, max, step } of stanceControls) {
    const value = chassis?.[id];
    if (Number.isFinite(value)) stance[i][id] = clamp(round(value / step) * step, min, max);
  }
  const saved = read("tune" + slotKey(i), []);
  if (Array.isArray(saved))
    for (let j = 0; j < setup[i].length; j++)
      if (Number.isInteger(saved[j])) setup[i][j] = clamp(saved[j], 0, 2);
}
paintIndex = clamp(
  read("color" + slotKey(modelId), modelId ? fleet[modelId].color : paintIndex) | 0,
  0,
  paints.length - 1,
);
best = read("chain", 0);
record = read("score", 0);
quality = read("quality", 1);
sound = read("audio", true);
music = read("music", false);
assist = read("assist", 1);
camMode = read("cam", 0);
