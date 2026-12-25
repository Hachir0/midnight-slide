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
    fleet, setup, styleCode,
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

// Accelerate to 80 km/h, turn for 0.6 s, then straighten the steering.
function corner(sim, i, recover = false) {
  const p = sim.start(i);
  for (let t = 0; t < 600 && p.speed * 3.6 < 80; t++) sim.run(1, { KeyW: true });
  assert.ok(p.speed * 3.6 >= 80);
  p.speed = p.u = 80 / 3.6;
  p.vz = -p.u;
  sim.run(72, { KeyW: true, KeyD: true });
  if (recover) {
    sim.run(36, { KeyA: true });
    sim.run(84, {});
  } else sim.run(120, { KeyW: true });
  return Math.abs(p.beta);
}

test("Silvia holds a powered slide while both GT-Rs pull straighter on exit", () => {
  const sim = track();
  const silvia = corner(sim, 3);
  assert.ok(silvia > 0.45 && silvia < 1.45);
  for (const i of [2, 7]) {
    const awd = corner(sim, i);
    assert.ok(awd < silvia * 0.75);
    sim.fleet[i].frontDrive = 0;
    assert.ok(corner(sim, i) > awd + 0.1);
  }
  assert.ok(corner(sim, 3, true) < 0.15);
});

test("tires affect launch, braking distance and holding a slide", () => {
  const sim = track();
  const results = [0, 1, 2].map((tyres) => {
    sim.setup[3][1] = tyres;
    sim.start(3);
    const speed = sim.run(120, { KeyW: true }).speed;
    const p = sim.start(3, 100);
    for (let t = 0; t < 300 && p.u > 0.05; t++) sim.run(1, { KeyS: true });
    assert.ok(p.speed < 0.5);
    return { speed, distance: -p.z, slip: corner(sim, 3) };
  });
  const [drift, sport, slick] = results;
  assert.ok(drift.speed < sport.speed && sport.speed < slick.speed);
  assert.ok(drift.distance > sport.distance && sport.distance > slick.distance);
  assert.ok(drift.slip > sport.slip && sport.slip > slick.slip);
});

test("rear differential lock increases power oversteer without changing the body style", () => {
  const sim = track();
  const style = sim.styleCode(3);
  const [open, lsd, locked] = [0, 1, 2].map((diff) => {
    sim.setup[3][5] = diff;
    assert.equal(sim.styleCode(3), style);
    return corner(sim, 3);
  });
  assert.ok(open + 0.05 < lsd && lsd + 0.05 < locked);
});

test("automatic gearboxes reach every ratio, drop revs on shifts and return to reverse", () => {
  const sim = track();
  for (const [i, model] of sim.fleet.entries()) {
    const p = sim.start(i);
    const gears = new Set([1]);
    let firstChange;
    for (let t = 0; t < 1800; t++) {
      const prev = p.gear;
      sim.run(1, { KeyW: true });
      assert.ok(p.rpm > 0 && p.rpm <= model.redline, model.name);
      if (p.gear !== prev) {
        assert.equal(p.gear, prev + 1, model.name);
        assert.equal(p.shift, model.shiftTime);
        if (prev === 1) firstChange = { time: t, rpm: p.rpm };
        gears.add(p.gear);
      }
      if (firstChange && t === firstChange.time + 12) assert.ok(p.rpm < firstChange.rpm, model.name);
    }
    assert.equal(gears.size, model.gears.length, model.name);
    sim.run(600, { KeyS: true });
    assert.ok(p.gear === -1 && p.u < 0, model.name);
    sim.run(120, { KeyW: true });
    assert.ok(p.gear === 1 && p.u > 0, model.name);
  }
});

test("accelerating out of reverse brakes immediately and keeps R until nearly stopped", () => {
  const sim = track();
  for (const [i, model] of sim.fleet.entries()) {
    sim.start(i);
    const p = sim.run(480, { KeyS: true });
    const u = p.u;
    assert.ok(u < -7 && p.gear === -1, model.name);
    sim.run(1, { KeyW: true });
    assert.ok(p.brake && p.gear === -1 && p.u > u, model.name);
    for (let t = 0; t < 120 && p.u < -0.5; t++) {
      sim.run(1, { KeyW: true });
      assert.ok(p.brake && p.gear === -1 && p.boost === 0, model.name);
    }
    sim.run(60, { KeyW: true });
    assert.ok(!p.brake && p.gear === 1 && p.u > 0 && !p.exhaust, model.name);
  }
});

test("sliding backwards after a spin does not select reverse", () => {
  const sim = track();
  for (const [i, model] of sim.fleet.entries()) {
    const p = sim.start(i, 100);
    p.gear = 3;
    p.yaw = Math.PI;
    sim.run(1, {});
    assert.equal(p.gear, 3, model.name);
    sim.run(1, { KeyS: true });
    assert.ok(p.gear > 0 && p.brake, model.name);
    sim.run(240, { KeyS: true });
    assert.ok(p.gear === -1 && p.u < 0, model.name);
  }
});

test("opposing pedals hold the car still with steady brake lights", () => {
  const sim = track();
  for (const [i, model] of sim.fleet.entries()) {
    const p = sim.start(i);
    for (let t = 0; t < 120; t++) {
      sim.run(1, { KeyW: true, KeyS: true });
      assert.ok(p.brake && !p.speed && p.gear === 1, model.name);
    }
  }
});

test("boost builds under load, delays full thrust and bleeds off when lifting", () => {
  const sim = track();
  const p = sim.start(5);
  sim.run(120, { KeyW: true });
  const speed = p.speed;
  assert.ok(p.boost > 0 && p.boost < 0.8);
  sim.run(240, { KeyW: true });
  assert.ok(p.boost > 0.9);
  sim.run(100, {});
  assert.ok(p.boost < 0.05);
  sim.fleet[5].spoolTime *= 0.2;
  sim.start(5);
  assert.ok(sim.run(120, { KeyW: true }).speed > speed);
  sim.start(0);
  assert.equal(sim.run(240, { KeyW: true }).boost, 0);
});
