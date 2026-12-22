"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

// Run the production simulation without the DOM, audio device or WebGL.
function simulation() {
  const context = vm.createContext({ impact() {}, storeSetting() {} });
  for (const file of ["math", "world/arena", "world/city", "graphics/coupe", "fleet", "physics"]) {
    const filename = path.join(__dirname, "..", "src", file + ".js");
    vm.runInContext(fs.readFileSync(filename, "utf8"), context, { filename });
  }
  return vm.runInContext(
    `({
    count:fleet.length,
    choose(i, stage, tires=1) {
     modelId=i;setup[i][0]=stage;setup[i][1]=tires;reset();car.x=-512;car.z=478;
    },
    drive(frames, buttons) {
      keys = buttons;
      for (let i = 0; i < frames; i++) step(1 / 120);
      return { ...car, score: combo + total, camera: camYaw };
    },
    addBlock(x, z, width, depth) { blocks.push([x, z, width / 2, depth / 2]); }
  })`,
    context,
  );
}

test("straight-line acceleration in the drift park", () => {
  const sim = simulation();
  const car = sim.drive(240, { KeyW: true });
  assert.ok(car.speed * 3.6 > 76 && car.speed * 3.6 < 86);
  assert.equal(car.x, 0);
  assert.equal(car.score, 0);
});

for (const key of ["KeyA", "KeyD"]) {
  test("a half-second handbrake tap starts a full spin with " + key, () => {
    const sim = simulation();
    sim.drive(240, { KeyW: true });
    sim.drive(60, { KeyW: true, [key]: true, Space: true });
    const car = sim.drive(420, { KeyW: true, [key]: true });
    assert.ok(car.spins >= 1);
    assert.ok(car.score >= 750);
    assert.ok(Math.abs(car.yaw) > 2 * Math.PI);
    assert.ok(Math.abs(car.camera) < Math.PI, "the camera should not spin with the car");
  });
}

test("countersteering recovers a shallow slide", () => {
  const sim = simulation();
  sim.drive(240, { KeyW: true });
  const drift = sim.drive(79, { KeyW: true, KeyD: true });
  assert.ok(Math.abs(drift.beta) > 0.3);
  sim.drive(47, { KeyA: true });
  const car = sim.drive(70, {});
  assert.ok(Math.abs(car.beta) < 0.15);
  assert.ok(car.speed > 5);
});

test("a solid block stops the front of the car", () => {
  const sim = simulation();
  sim.addBlock(0, 10, 20, 10);
  const car = sim.drive(480, { KeyW: true });
  assert.ok(car.z >= 17 && car.z < 20);
  assert.ok(car.speed < 2);
});

test("each stock car passes 200 km/h on the waterfront and Stage 2 raises its speed", () => {
  const sim = simulation();
  for (let i = 0; i < sim.count; i++) {
    sim.choose(i, 0);
    const stock = sim.drive(1200, { KeyW: true }).speed;
    sim.choose(i, 2);
    const tuned = sim.drive(1200, { KeyW: true }).speed;
    assert.ok(stock * 3.6 > 200);
    assert.ok(tuned > stock + 4);
  }
});
