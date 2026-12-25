"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

// An empty test track. Drive the production fixed step with identical inputs.
function track() {
  const context = vm.createContext({
    islands: [], limit: 1e6, hitScenery() {}, hitRoadside() {}, storeSetting() {},
  });
  for (const file of ["math", "graphics/coupe", "fleet", "physics"]) {
    const filename = path.join(__dirname, "..", "src", file + ".js");
    vm.runInContext(fs.readFileSync(filename, "utf8"), context, { filename });
  }
  return vm.runInContext(`({
    fleet, setup,
    start(index, kmh = 0) {
      modelId = index;
      reset();
      cones = [];
      car.speed = car.u = kmh / 3.6;
      car.vz = -car.u;
      car.z = 0;
      return car;
    },
    run(ticks, buttons) {
      keys = buttons;
      for (let t = 0; t < ticks; t++) step(1 / 120);
      return car;
    }
  })`, context);
}

test("each steering rack reaches its own lock and mass scales acceleration", () => {
  const sim = track();
  for (const [i, model] of sim.fleet.entries()) {
    sim.start(i);
    const p = sim.run(300, { KeyD: true });
    assert.ok(Math.abs(p.turn * 180 / Math.PI - model.maxSteer) < 0.01);
    assert.equal(p.r, 0);
  }
  sim.start(0);
  const speed = sim.run(120, { KeyW: true }).speed;
  sim.fleet[0].mass *= 1.25;
  sim.start(0);
  assert.ok(sim.run(120, { KeyW: true }).speed < speed * 0.9);
});

test("higher yaw inertia slows the response to the same steering input", () => {
  const sim = track();
  function turn() {
    sim.start(3, 80);
    return sim.run(18, { KeyD: true }).r;
  }
  const baseline = turn();
  sim.fleet[3].yawInertia *= 1.5;
  assert.ok(baseline > 0 && turn() < baseline * 0.9);
});
