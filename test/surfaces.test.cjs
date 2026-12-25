"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

// Keep the initial velocity and input identical across maps, without scenery collisions.
function drive(map, { diff = 1, x = 0, z = 0, vx = 0, vz = 0, buttons = {}, steps = 240, runoff = () => 0 }) {
  const context = vm.createContext({
    runoff, map, diff, buttons, steps, initial: { x, z, vx, vz },
    islands: [], limit: 531, hitScenery() {}, hitRoadside() {}, storeSetting() {},
  });
  for (const file of ["math", "graphics/coupe", "fleet", "physics"]) {
    const filename = path.join(__dirname, "..", "src", file + ".js");
    vm.runInContext(fs.readFileSync(filename, "utf8"), context, { filename });
  }
  return vm.runInContext(
    `worldId = map;
    setup[modelId][5] = diff;
    reset();
    Object.assign(car, initial);
    keys = buttons;
    for (let i = 0; i < steps; i++) {
      step(1 / 120);
      if (keys.KeyS && car.speed < 0.8) break;
    }
    car`,
    context,
  );
}

test("braking distances increase from coast to canyon to packed snow to ice", () => {
  const brake = (map, x = 0, z = 0) => {
    const p = drive(map, { x, z, vz: -20, buttons: { KeyS: true } });
    assert.ok(p.speed < 0.8);
    return z - p.z;
  };
  const coast = brake(2), canyon = brake(3), snow = brake(1), ice = brake(1, 27, 10);
  assert.ok(coast < canyon && canyon < snow && snow < ice);
  assert.ok(ice > 1.25 * snow);
});

test("lateral slides last longer on ice than on dry asphalt", () => {
  const slide = { x: 27, z: 10, vx: 6, vz: -20, steps: 60 };
  assert.ok(drive(1, slide).vx > 1.5 * drive(2, slide).vx);
});

test("one side on the shoulder loses less speed than four tires off the road", () => {
  const speeds = [];
  for (const map of [1, 2, 3]) {
    const accelerate = (runoff) => drive(map, { runoff, buttons: { KeyW: true } }).speed;
    const road = accelerate(() => 0),
      shoulder = accelerate((x) => Number(x > 0)),
      outside = accelerate(() => 1);
    assert.ok(road > shoulder && shoulder > outside && outside > 0);
    speeds.push(outside);
  }
  const [snow, grass, sand] = speeds;
  assert.ok(snow < sand && sand < grass);
});

test("Tokyo ignores landscape masks and retains its previous acceleration", () => {
  const p = drive(0, { buttons: { KeyW: true }, runoff: () => assert.fail("unexpected mask read") });
  assert.ok(Math.abs(p.speed * 3.6 - 79.83) < 0.01);
});

test("locking the rear axle helps when only one driven wheel is on grass", () => {
  function speed(diff, runoff) {
    return drive(2, { diff, runoff, buttons: { KeyW: true } }).speed;
  }
  const split = (x) => Number(x > 0);
  assert.ok(speed(0, split) < speed(1, split) && speed(1, split) < speed(2, split));
  assert.equal(speed(0, () => 0), speed(2, () => 0));
});
