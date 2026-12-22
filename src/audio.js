"use strict";

// Web Audio engine. The context starts on user interaction.
let ac,
  bus,
  motor,
  osc = [],
  tyre,
  skidNoise,
  wind,
  beatBus,
  beat = 0,
  nextNote = 0,
  noiseBuf,
  rumble,
  filterMotor,
  lastGear = 1;
function gain(out, v) {
  let a = ac.createGain();
  a.gain.value = v;
  a.connect(out);
  return a;
}
function coloredNoise(out, type, hz, q = 1) {
  let n = ac.createBufferSource(),
    f = ac.createBiquadFilter();
  n.buffer = noiseBuf;
  n.loop = true;
  f.type = type;
  f.frequency.value = hz;
  f.Q.value = q;
  n.connect(f);
  f.connect(out);
  n.start(0, random() * 0.7);
  return f;
}
function initAudio() {
  try {
    if (ac) {
      if (ac.state === "suspended") ac.resume();
      return;
    }
    ac = new AudioContext();
    let lim = ac.createDynamicsCompressor();
    lim.threshold.value = -10;
    lim.ratio.value = 7;
    lim.connect(ac.destination);
    bus = gain(lim, 0);
    hornOutput = gain(lim, 0);
    beatBus = gain(bus, 0);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    let buf = noiseBuf.getChannelData(0);
    for (let i = 0; i < buf.length; i++) buf[i] = random() * 2 - 1;
    motor = gain(bus, 0);
    tyre = gain(bus, 0);
    wind = gain(bus, 0);
    rumble = gain(bus, 0);
    filterMotor = ac.createBiquadFilter();
    filterMotor.type = "lowpass";
    filterMotor.Q.value = 1.7;
    filterMotor.connect(motor);
    for (let [k, v, w] of [
      [0.5, 0.51, "triangle"],
      [1, 0.51, "sawtooth"],
      [1.012, 0.21, "triangle"],
      [2, 0.19, "sawtooth"],
      [3.007, 0.106, "sine"],
      [4, 0.068, "triangle"],
    ]) {
      let o = ac.createOscillator();
      o.type = w;
      o.connect(gain(filterMotor, v));
      o.start();
      osc.push([o, k]);
    }
    coloredNoise(motor, "lowpass", 286);
    coloredNoise(wind, "bandpass", 540, 0.73);
    skidNoise = coloredNoise(tyre, "bandpass", 1550, 3.8);
    coloredNoise(tyre, "highpass", 3400);
    coloredNoise(rumble, "lowpass", 230, 1.8);
  } catch (err) {
    console.warn("Звук недоступен", err);
    ac = null;
  }
}
function tone(freq, duration, volume, type, start, output, endFreq = freq, attack = 0.012) {
  let o = ac.createOscillator(),
    g = gain(output, 0.00001);
  o.type = type;
  o.frequency.setValueAtTime(freq, start);
  o.frequency.exponentialRampToValueAtTime(endFreq, start + duration);
  o.connect(g);
  g.gain.setValueAtTime(0.00001, start);
  g.gain.linearRampToValueAtTime(volume, start + attack);
  g.gain.exponentialRampToValueAtTime(0.00001, start + duration);
  o.start(start);
  o.stop(start + duration + 0.01);
}
function impact(force) {
  if (!ac || mode !== "play") return;
  let t = ac.currentTime;
  rumble.gain.cancelScheduledValues(t);
  rumble.gain.setValueAtTime(min(0.84, 0.05 * force), t);
  rumble.gain.exponentialRampToValueAtTime(0.00001, t + 0.26);
  tone(103, 0.24, min(0.32, force * 0.027), "triangle", t, bus, 37);
}
function soundtrack(t) {
  if (nextNote < t) nextNote = t + 0.02;
  while (nextNote < t + 0.18) {
    let i = beat % 16,
      bar = floor(beat / 16) % 8,
      root = [55, 43.654, 65.406, 48.999, 55, 43.654, 65.406, 48.999][bar],
      n = nextNote,
      minor = bar % 4 == 0;
    if (i % 4 === 0) tone(134, 0.37, 0.31, "sine", n, beatBus, 28, 0.004);
    if (i % 2 === 0)
      tone(root * (i == 6 || i == 14 ? 2 : 1), 0.31, 0.15, "triangle", n + 0.013, beatBus);
    if (i === 0)
      for (let k of [1, minor ? 1.189 : 1.26, 1.498, 2.245])
        tone(root * 4 * k, 3.16, 0.038, "sine", n, beatBus, root * 4 * k * 1.003, 0.39);
    if (i % 2 === 1 && i !== 7) {
      let f = root * 4 * [2, 1.5, 2, 1.5, minor ? 2.378 : 2.52, 2.245, 1.5, 2][floor(i / 2)];
      tone(f, 0.66, 0.044, "sine", n, beatBus, f * 0.997);
      tone(f, 0.64, 0.015, "sine", n + 0.278, beatBus);
    }
    if (i % 4 === 2 || i % 8 === 4) {
      let a = ac.createBufferSource(),
        g = gain(beatBus, 0.001),
        f = ac.createBiquadFilter();
      a.buffer = noiseBuf;
      f.type = "highpass";
      f.frequency.value = i % 8 === 4 ? 1800 : 7500;
      a.connect(f);
      f.connect(g);
      g.gain.setValueAtTime(i % 8 === 4 ? 0.077 : 0.042, n);
      g.gain.exponentialRampToValueAtTime(0.0001, n + 0.16);
      a.start(n);
      a.stop(n + 0.18);
    }
    beat++;
    nextNote += 60 / 96 / 4;
  }
}
function audio() {
  if (!ac) return;
  let t = ac.currentTime,
    p = car,
    r = (p.rpm / 60) * fleet[modelId].tone,
    a = abs(p.gas),
    set = (param, v, s = 0.045) => param.setTargetAtTime(v, t, s);
  set(bus.gain, sound && mode === "play" && !document.hidden ? 0.75 * (volume / 100) ** 1.4 : 0);
  set(beatBus.gain, music ? 0.82 : 0);
  set(
    hornOutput.gain,
    sound && (mode === "play" || tuning) && !document.hidden ? (volume / 100) ** 1.4 : 0,
    0.022,
  );
  if (mode !== "play" || !sound) return;
  for (let [o, k] of osc) set(o.frequency, r * k * (1 + sin(t * 19) * 0.003), 0.028);
  set(filterMotor.frequency, 245 + r * 2.52 + a * 275);
  set(motor.gain, 0.122 + 0.13 * a + 0.02 * sin(t * 56));
  set(wind.gain, 0.24 * clamp(p.speed / 32));
  set(tyre.gain, p.scrub * 0.104);
  set(skidNoise.frequency, 1230 + 282 * sin(t * 12) + 12 * p.speed, 0.029);
  if (p.gear > lastGear && lastGear > 0) tone(96, 0.128, 0.139, "triangle", t, bus, 42);
  lastGear = p.gear;
  if (music) soundtrack(t);
}
