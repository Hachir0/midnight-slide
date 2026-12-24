"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

// Exercise the game's lot placement and physical footprints without WebGL.
function town(worldId) {
  const context = vm.createContext({ worldId, blocks: [], islands: [], box() {}, tube() {}, tri() {}, quad() {} });
  for (const file of ["math", "world/routes", "world/streets", "world/towns"]) {
    const filename = path.join(__dirname, "..", "src", file + ".js");
    vm.runInContext(fs.readFileSync(filename, "utf8"), context, { filename });
  }
  return vm.runInContext(`
    let local = id;
    townAtlas = () => {};
    makeTowns(() => {}, () => {});
    const site = townLandmark(townSites());
    const landmark = mat(tr(site.x, 0, site.z), ry(-site.yaw));
    const [, x, z, yaw] = streetPlans[worldId].stops[0];
    const ahead = (landmark[12] - x) * sin(yaw) - (landmark[14] - z) * cos(yaw);
    const facing = (x - landmark[12]) * landmark[8] + (z - landmark[14]) * landmark[10];
    function blocked(a, b) {
      const [u, , v] = transform(landmark, [a, 0, b]);
      return blocks.some(([cx, cz, w, d]) => abs(u - cx) < w + 1.04 && abs(v - cz) < d + 1.04);
    }
    ({ blocks, islands, sites: townSites(), roadWidth, streetDistance, ahead, facing, blocked })
  `, context);
}

test("towns face the arrival streets and leave room for both lanes and shoulders", () => {
  for (const id of [1, 2, 3]) {
    const { blocks, islands, sites, roadWidth, streetDistance, ahead, facing } = town(id);
    assert.ok(blocks.length >= sites.length && sites.length > 0);
    assert.ok(ahead > 0 && ahead < 65 && facing > 0);
    assert.ok(islands.length > 0);
    for (const [x, z, radius] of islands) {
      assert.ok(radius > 0 && streetDistance(x, z) > 9.8);
      assert.ok(blocks.every(([a, b, w, d]) => Math.abs(x - a) > w + radius || Math.abs(z - b) > d + radius));
    }
    for (const [x, z, w, d] of blocks) {
      for (const dx of [-w, 0, w])
        for (const dz of [-d, 0, d])
          assert.ok(streetDistance(x + dx, z + dz) > roadWidth / 2 + 1);
    }
  }
});

test("a car can enter the rodeo, but the rails stop it on all three sides", () => {
  const { blocked } = town(3);
  for (let z = 10; z >= 0; z--) assert.equal(blocked(0, z), false);
  for (const side of [-1, 1]) {
    assert.ok(blocked(side * 7.5, 0));
    assert.ok(blocked(side * 6, 6.5));
  }
  assert.ok(blocked(0, -6.5));
});
