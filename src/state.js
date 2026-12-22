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
  frame = 0,
  last = 0;
const paints = [0xe7f0ff, 0xb7ff0c, 0xff3d16, 0xbe66ff, 0x129fff, 0x272a3b],
  paintNames = ["Жемчуг", "Лайм", "Закат", "Сирень", "Лазурь", "Графит"];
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
best = read("chain", 0);
record = read("score", 0);
quality = read("quality", 1);
sound = read("audio", true);
music = read("music", false);
assist = read("assist", 1);
camMode = read("cam", 0);
