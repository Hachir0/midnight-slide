"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function scene() {
  const context = vm.createContext({});
  for (const name of ["math", "fleet", "graphics/coupe", "graphics/japan", "graphics/frame"]) {
    const filename = path.join(__dirname, "..", "src", name + ".js");
    vm.runInContext(fs.readFileSync(filename, "utf8"), context, { filename });
  }
  return (code) => vm.runInContext(code, context);
}

test("wheel and cone matrices preserve translation, yaw and pitch in that order", () => {
  const run = scene();
  const matches = run(`
    const out = tr();
    [0, 0.43, -1.7, PI].every(yaw => [0, -0.12, PI / 2, 328].every(pitch => {
      const composed = mat(tr(-3, 0.82, 128), mat(ry(yaw), rx(pitch)));
      placeModel(-3, 0.82, 128, yaw, pitch, out);
      return composed.every((v, i) => v === out[i]);
    }))
  `);
  assert.ok(matches);
});

test("reused poses keep both drivers independent and drop peer lights on the next solo frame", () => {
  const run = scene();
  run(`
    const car = { x: 5, z: 4, yaw: 0.3, pitch: 0.02, roll: -0.01, turn: 0.1, spin: 7, rear: 9, brake: 0 };
    const cones = [{ x: 2, z: 0, vx: 0, vz: 1, a: 0 }];
    transforms();
    const body = bodyMat, wheel = wheels[0], tail = carLights[0], cone = coneMatrices[0];
    const snapshot = JSON.stringify(localPose);
    vehiclePose({ ...car, style: 81, x: -7, brake: 1 }, peerPose);
  `);
  assert.ok(run("snapshot === JSON.stringify(localPose) && peerPose.body[12] !== body[12]"));
  assert.ok(run("carLights.length === 12 && carLights[6] !== tail"));
  run("car.x += 10; transforms()");
  assert.ok(run("carLights.length === 6 && carLights[0] === tail && coneMatrices[0] === cone"));
  assert.ok(run("bodyMat === body && wheel === wheels[0] && snapshot !== JSON.stringify(localPose)"));
  run("cones.length = 0; transforms()");
  assert.equal(run("coneMatrices.length"), 0);
});

test("smoke reuses expired particles without reordering live ones or sharing tire positions", () => {
  const run = scene();
  run(`
    let smokeCount = 0;
    const car = { scrub: 0, pan: 0, vx: 0, vz: 0 };
    let skidPrev;
    const tires = [[1, 0, 2], [3, 0, 4]];
    emitSmoke(tires, car, 1);
    const oldest = smoke[0], points = oldest.point;
    effects(1);
    tires[0][0] = 9;
    emitSmoke(tires, car, 0.5);
    const first = smoke[2], second = smoke[3];
    effects(0.6);
  `);
  assert.ok(run("smokeCount === 2 && smoke[0] === first && smoke[1] === second"));
  assert.ok(run("smokeData[0] === first.point && first.point[0] !== tires[0][0]"));
  run("emitSmoke(tires, car, 1)");
  assert.ok(run("smoke.length === 4 && smoke[2] === oldest && oldest.point === points"));
  assert.ok(run("oldest.life === 0 && points[0] === 9 && points[1] === 0.23"));
  run("effects(2)");
  assert.equal(run("smokeCount"), 0);
});
