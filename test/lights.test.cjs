"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function scene() {
  const ctx = vm.createContext({ car: {} });
  for (const name of ["math", "fleet", "graphics/coupe", "graphics/japan", "graphics/frame"]) {
    const filename = path.join(__dirname, "..", "src", name + ".js");
    vm.runInContext(fs.readFileSync(filename, "utf8"), ctx, { filename });
  }
  return vm.runInContext(`({
    localPose, peerPose,
    update(state = {}, climate = 0, remote = false) {
      worldId = climate;
      const p = remote ? {} : car;
      Object.assign(p, { x: 0, z: 0, yaw: 0, pitch: 0, roll: 0, turn: 0,
        vx: 0, vz: 0, brake: 0, spin: 0, rear: 0 }, state);
      carLights.length = 0;
      vehiclePose(p, remote ? peerPose : localPose);
    }
  })`, ctx);
}

test("headlights turn with the wheels and adjust range for speed, pitch and daylight", () => {
  const { update, localPose } = scene();
  const { beam, lights } = localPose;
  update();
  const parked = beam[1];
  assert.equal(beam[0], 0);
  update({ vz: -40, turn: 0.3 });
  const range = beam[1], intensity = beam[2];
  assert.ok(beam[0] > 0 && range > parked);
  assert.ok(lights[5][7] > lights[2][7]);
  update({ vz: -40, turn: -0.3, pitch: -0.04 });
  assert.ok(beam[0] < 0 && beam[1] < range);
  assert.ok(lights[2][7] > lights[5][7]);
  update({ vz: -40 }, 2);
  assert.ok(beam[2] > 0 && beam[2] < intensity * 0.2);
});

test("remote brake and reverse lamps follow the peer's own heading and clear on exit", () => {
  const { update, localPose, peerPose } = scene();
  const { lampOrigin, lampAxis, lights } = peerPose;
  update({ yaw: Math.PI / 2, vx: 15 }, 0, true);
  const idle = lights[1][7];
  update({ yaw: Math.PI / 2, vx: -4, brake: 1 }, 0, true);
  assert.ok(lampAxis[0] > 0.99 && lampAxis[1] === 1);
  assert.ok(lampOrigin[1] === 1 && lights[1][7] > idle && lights[0][5] > 0.9);
  update({ vz: 4, gear: 1 });
  assert.equal(localPose.lampAxis[1], 0);
  assert.equal(localPose.lampOrigin[1], 0);
  update({ vz: 4, gear: -1 });
  assert.equal(localPose.lampAxis[1], 1);
  update({ vz: 4, r: 3 }, 0, true);
  assert.equal(lampAxis[1], 0);
  update({ yaw: Math.PI / 2, vx: 4 }, 0, true);
  assert.ok(lampAxis[1] === 0 && lights[0][5] < 0.1 && lights[1][7] === idle);
});
