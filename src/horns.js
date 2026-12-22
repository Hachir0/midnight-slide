"use strict";
// Short synthesized signals. No audio assets are fetched and no microphone is used.
let hornOutput,
  nextHornAt = 0,
  hornCounter = 0,
  hornEvent = 0,
  hornUntil = 0,
  heardEvent = 0,
  lastDistant = -1000;
let audition = null;
function playSignal(id, level = 1, pan = 0, preview = false) {
  if (!ac || !hornOutput || !sound || !volume || document.hidden || level <= 0) return;
  const t = ac.currentTime + 0.012;
  const stereo = ac.createStereoPanner();
  stereo.pan.value = clamp(pan, -1, 1);
  stereo.connect(hornOutput);
  const mixBus = gain(stereo, level * 0.46);
  if (preview) {
    if (audition) audition.gain.setTargetAtTime(0, t, 0.009);
    audition = mixBus;
  }
  let duration = 0;
  function voice(start, span, from, to, amp, wave = "triangle", bend = 0) {
    const at = t + start,
      end = at + span,
      o = ac.createOscillator(),
      v = gain(mixBus, 0);
    o.type = wave;
    o.frequency.setValueAtTime(from, at);
    if (bend) o.frequency.exponentialRampToValueAtTime(bend, at + span * 0.38);
    o.frequency.exponentialRampToValueAtTime(to, end);
    v.gain.setValueAtTime(0, at);
    v.gain.linearRampToValueAtTime(amp, at + 0.009);
    v.gain.linearRampToValueAtTime(amp * 0.82, end - 0.039);
    v.gain.exponentialRampToValueAtTime(0.0001, end);
    o.connect(v);
    o.start(at);
    o.stop(end + 0.01);
    duration = max(duration, start + span);
  }
  if (id === 0) {
    for (let start of [0, 0.181])
      for (let f of [395, 493]) {
        voice(start, start ? 0.31 : 0.138, f * 0.95, f, 0.33, "sawtooth", f * 1.01);
        voice(start, start ? 0.31 : 0.138, f * 2, f * 2, 0.124);
      }
  } else if (id === 1) {
    for (let k = 0; k < 2; k++) {
      const r = k ? 0.86 : 1;
      voice(0.203 * k, 0.177, 417 * r, 315 * r, 0.48, "sawtooth", 615 * r);
      voice(0.203 * k, 0.177, 831 * r, 589 * r, 0.24, "triangle", 1225 * r);
    }
  } else if (id === 2) {
    for (let f of [146.8, 184.9, 220, 293.7]) {
      voice(0, 0.82, f * 0.89, f * 0.97, 0.26, "sawtooth", f);
      voice(0.034, 0.785, f * 2, f * 1.94, 0.18, "triangle", f * 2.013);
    }
  } else if (id === 3) {
    [523, 784, 1046, 1318, 1568].forEach((f, i) =>
      voice(i * 0.071, i === 4 ? 0.238 : 0.082, f, f, 0.37, "square"),
    );
  } else if (id === 4) {
    voice(0, 0.202, 681, 410, 0.49, "square", 914);
    voice(0.19, 0.35, 478, 173, 0.68, "triangle", 549);
    voice(0.194, 0.339, 952, 345, 0.26, "sine", 1098);
  } else {
    [392, 494, 587, 784, 659, 784].forEach((f, i) => {
      voice(0.128 * i, i === 5 ? 0.326 : 0.127, f * 0.962, f, 0.386, "sawtooth", f);
      voice(0.128 * i + 0.031, i === 5 ? 0.29 : 0.093, 1.5 * f, 1.5 * f, 0.274);
    });
  }
  setTimeout(
    () => {
      mixBus.disconnect();
      stereo.disconnect();
      if (audition === mixBus) audition = null;
    },
    duration * 1000 + 270,
  );
  return duration;
}
function selectHorn(delta) {
  horns[modelId] = (horns[modelId] + delta + hornLabels.length) % hornLabels.length;
  storeSetting("horn" + slotKey(modelId), horns[modelId]);
  refreshMenu();
  previewHorn();
}
function previewHorn() {
  initAudio();
  audio();
  if (!sound || volume === 0) {
    txt("hornName", "Звук выкл.");
    setTimeout(() => txt("hornName", hornLabels[horns[modelId]]), 940);
    return;
  }
  playSignal(horns[modelId], 0.84, 0, true);
}
function honk() {
  const now = performance.now();
  if (mode !== "play" || now < nextHornAt) return;
  initAudio();
  audio();
  const id = horns[modelId];
  playSignal(id);
  nextHornAt = now + [395, 355, 735, 505, 461, 875][id];
  hornEvent = ++hornCounter * 8 + id;
  hornUntil = now + 320;
  $("honk").classList.add("sounding");
  setTimeout(() => $("honk").classList.remove("sounding"), 270);
  sendState();
}
function hearSignal(event, x, z) {
  if (event === heardEvent) return;
  heardEvent = event;
  const now = performance.now();
  if (mode !== "play" || now - lastDistant < 215) return;
  lastDistant = now;
  const dx = x - car.x,
    dz = z - car.z,
    dist = hypot(dx, dz);
  const angle = (camMode === 2 ? car.yaw : camYaw) + lookYaw;
  const side = (dx * cos(angle) + dz * sin(angle)) / max(6, dist);
  playSignal(event % 8, (0.91 * clamp(1 - dist / 170)) / (1 + dist / 48), side * 0.91);
}
