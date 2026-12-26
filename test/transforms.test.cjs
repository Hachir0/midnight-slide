"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function scene() {
  const context = vm.createContext({});
  for (const name of [
    "math", "fleet", "graphics/geometry", "graphics/coupe", "graphics/japan", "graphics/frame",
  ]) {
    const filename = path.join(__dirname, "..", "src", name + ".js");
    vm.runInContext(fs.readFileSync(filename, "utf8"), context, { filename });
  }
  return (code) => vm.runInContext(code, context);
}

test("city projection and depth buffer distinguish a sign from its backing at 200 m", () => {
  const run = scene();
  const { bits, vp } = run(`
    let bits;
    const gl = {
      DEPTH_COMPONENT16: 16, DEPTH_COMPONENT24: 24,
      createTexture() {}, bindTexture() {}, texImage2D() {}, texParameteri() {},
      createFramebuffer() {}, bindFramebuffer() {}, framebufferTexture2D() {},
      createRenderbuffer() {}, bindRenderbuffer() {}, framebufferRenderbuffer() {},
      renderbufferStorage(target, format) { bits = format; },
    };
    target(1280, 720, true);
    ({ bits, vp: camera(zero, [0, 0, -1], up, PI / 3, 16 / 9).vp })
  `);
  // The Shinjuku gantry's sign sits 5.5 cm in front of its support.
  // Leave a few depth steps between them for interpolation and rounding.
  const depth = (d) => (1 - vp[10] + vp[14] / d) * 0.5 * (2 ** bits - 1);
  assert.ok(depth(200.055) - depth(200) >= 3);
});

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
    const oldest = smoke[0], originalPoint = oldest.point;
    effects(1);
    tires[0][0] = 9;
    emitSmoke(tires, car, 0.5);
    const first = smoke[2], second = smoke[3];
    effects(0.6);
  `);
  assert.ok(run("smokeCount === 2 && smoke[0] === first && smoke[1] === second"));
  assert.ok(run("smokeData[0] === first.point && first.point[0] !== tires[0][0]"));
  run("emitSmoke(tires, car, 1)");
  assert.ok(run("smoke.length === 4 && smoke[2] === oldest && oldest.point === originalPoint"));
  assert.ok(run("oldest.life === 0 && originalPoint[0] === 9 && originalPoint[1] === 0.23"));
  run("effects(2)");
  assert.equal(run("smokeCount"), 0);
});

test("ride height moves the body and lamp anchors, leaving wheel contact and peer pose alone", () => {
  const run = scene();
  run(`
    const car = { x: 0, z: 0, yaw: 0, pitch: 0.02, roll: -0.01, turn: 0, spin: 0, rear: 0, brake: 0 };
    const cones = [];
    transforms();
    const expectedY = bodyMat[13], headY = carLights[2][1], originalWheels = JSON.stringify(wheels);
    stance[0].rideHeight = -40;
    transforms();
    vehiclePose({ ...car, style: 0 }, peerPose);
  `);
  assert.ok(run("Math.abs(bodyMat[13] - expectedY + 0.04) < 1e-9"));
  assert.ok(run("Math.abs(carLights[2][1] - headY + 0.04) < 1e-9"));
  assert.ok(run("peerPose.body[13] === expectedY && originalWheels === JSON.stringify(wheels)"));
});

test("camber tilts both wheels inward before steering and keeps the inner tread at ground level", () => {
  const run = scene();
  const ok = run(`
    const car = { x: 0, z: 0, yaw: 0, pitch: 0, roll: 0, turn: 0.52, spin: 9, rear: 4, brake: 0 };
    const cones = [];
    [-10, -6, 0].every(angle => {
      stance[0].camber = angle;
      transforms();
      return wheels.every((wheel, i) => {
        const side = i < 2 ? -1 : 1, steer = i % 2 ? 0 : -car.turn;
        const expected = mat(ry(steer), mat(rz(-side * angle * D), rx(i % 2 ? car.rear : car.spin)));
        const oriented = side === 1 ? expected : mat(expected, ry(PI));
        const bottom = wheel[13] - 0.128 * wheel[1] - 0.36 * hypot(wheel[5], wheel[9]);
        return abs(bottom - (hub - 0.36)) < 1e-9 &&
          oriented.slice(0, 12).every((v, j) => abs(wheel[j] - v) < 1e-9);
      });
    })
  `);
  assert.ok(ok);
});
