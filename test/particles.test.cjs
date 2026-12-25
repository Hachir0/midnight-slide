"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function scene() {
  const game = vm.createContext({ islands: [], impact() {}, storeSetting() {} });
  for (const name of [
    "math", "world/city", "fleet", "physics", "graphics/coupe", "graphics/japan",
    "graphics/frame", "graphics/particles",
  ]) {
    const filename = path.join(__dirname, "..", "src", name + ".js");
    vm.runInContext(fs.readFileSync(filename, "utf8"), game, { filename });
  }
  return (code) => vm.runInContext(code, game);
}

test("an upshift on throttle fires at the body-mounted pipes and fades without retriggering", () => {
  const run = scene();
  run(`
    modelId = 3;
    keys = { KeyW: true };
    const firstShift = fleet[modelId].gears[0] * 0.96;
    for (let i = 0; i < 400 && car.speed * 3.6 < firstShift; i++) step(1 / 120);
  `);
  assert.ok(run("car.gear === 1 && car.exhaust === 0"));
  run(`
    step(1 / 120);
    const before = seed;
    transforms();
    effects(1 / 60);
    const tip = transform(localPose.body, [-0.692, 0.26, 2.48]);
  `);
  assert.ok(run("car.gear === 2 && car.exhaust > 0 && seed === before"));
  assert.ok(run("carLights.length > 6 && tip.every((v, i) => carLights[6][i] === v)"));
  run(`
    for (let i = 0; i < 24; i++) {
      step(1 / 120);
      transforms();
      effects(1 / 120);
    }
    // Simulate a quick second upshift while the exhaust is still cooling.
    car.vz = -27;
    step(1 / 120);
    transforms();
    effects(1 / 60);
  `);
  assert.ok(run("car.gear === 3 && car.exhaust === 0 && carLights.length === 6"));
  run("for (let i = 0; i < 24; i++) step(1 / 120); car.vz = -17; step(1 / 120)");
  assert.ok(run("car.gear === 2 && car.exhaust === 0"));
  run("keys = {}; for (let i = 0; i < 24; i++) step(1 / 120); car.vz = -27; step(1 / 120)");
  assert.ok(run("car.gear === 3 && car.exhaust === 0"));
});

test("glancing contact throws a bounded burst that reflects off the ground and recycles", () => {
  const run = scene();
  run(`
    car.vz = -23;
    hit(1, 0, 0.01, -1.34);
    transforms();
    effects(1 / 60);
    const count = car.sparkCount, first = sparkPool[0], point = hotPoints[0];
  `);
  assert.ok(run("count > 0 && first.x < car.x && first.z > car.z && car.scrape.energy === 0"));
  run("hit(1, 0, 0.01, -1.34); first.y = 0.025; first.vy = -3; transforms(); effects(1 / 60)");
  assert.ok(run("first.vy > 0 && first.y >= 0.02 && car.sparkCount === count"));
  run(`
    for (let i = 0; i < 30; i++) {
      car.scrape.delay = 0;
      hit(1, 0, 0.01, 0);
      transforms();
      effects(1 / 60);
    }
  `);
  assert.ok(run("sparkPool.length <= 72 && hotPoints[0] === point"));
  run("transforms(); effects(0.6)");
  assert.ok(run("car.sparkCount === 0 && carLights.length === 6"));
  run("car.scrape.delay = 0; hit(1, 0, 0.01, 0); transforms(); effects(1 / 60); reset(); transforms()");
  assert.ok(run("car.sparkCount === 0 && carLights.length === 6 && car.scrape.energy === 0"));
});

test("slow nudges and contact with trees do not produce sparks", () => {
  const run = scene();
  run("car.vx = -1; hit(1, 0, 0.01, 0)");
  assert.equal(run("car.scrape.energy"), 0);
  run("worldId = 1; islands.push([0, 0, 0.24]); car.vx = -12; hitScenery(1.2, 0, 0)");
  assert.ok(run("car.vx > 0 && car.scrape.energy === 0"));
});
