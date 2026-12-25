"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function scene() {
  const ctx = vm.createContext({
    islands: [], limit: 531, impact() {}, storeSetting() {}, hitScenery() {}, hitRoadside() {},
  });
  for (const file of ["math", "graphics/coupe", "fleet", "physics"]) {
    const filename = path.join(__dirname, "..", "src", file + ".js");
    vm.runInContext(fs.readFileSync(filename, "utf8"), ctx, { filename });
  }
  return (code) => vm.runInContext(code, ctx);
}

test("impacts mark only the struck panels in body space and a restart clears them", () => {
  const run = scene();
  run("car.vx = 8; hit(-1, 0, 0.1, 0)");
  const marks = run("car.scuffs");
  assert.ok(marks[4] > 0 && marks[4] < 1);
  run("car.yaw = PI / 2; car.vx = 27; hit(-1, 0, 0.1, 1.34)");
  assert.equal(marks[7], 1);
  run("car.yaw = 0; car.vz = 20; hit(0, -1, 0.1, -1.34)");
  assert.equal(marks[10], 1);
  assert.equal(marks.filter(Boolean).length, 3);
  run("reset(); car.vx = 0.2; hit(-1, 0, 0.1, 0)");
  assert.ok(run("!car.damaged && car.scuffs.every(v => v === 0)"));
});

test("grime accumulates faster off road, stays bounded and never builds while parked", () => {
  const run = scene();
  run("worldId = 3; let shoulder = 0; function runoff(){ return shoulder }");
  run("for (let i = 0; i < 120; i++) step(1 / 120)");
  assert.equal(run("car.dirt"), 0);
  const drive = "reset(); keys.KeyW = true; for (let i = 0; i < 400; i++) step(1 / 120); car.dirt";
  const cleanRoad = run(drive);
  const dusty = run("shoulder = 1;" + drive);
  assert.ok(dusty > cleanRoad && cleanRoad > 0);
  run("car.dirt = 1; step(1 / 120)");
  assert.equal(run("car.dirt"), 1);
  assert.equal(run("reset(); car.dirt"), 0);
});
