"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

const context = vm.createContext({});
for (const name of ["math", "world/routes", "world/scenery"]) {
  const filename = path.join(__dirname, "..", "src", name + ".js");
  vm.runInContext(fs.readFileSync(filename, "utf8"), context, { filename });
}

const tracks = vm.runInContext(
  "locationsData.slice(1).map(({name,nodes}) => ({name,...roadStrip(nodes)}))",
  context,
);
for (const { name, data, gantry } of tracks) {
  test(name + " has continuous paint coordinates, including the lap seam", () => {
    const end = data.length - 8;
    assert.deepEqual(data.slice(0, 3), data.slice(end, end + 3));
    assert.deepEqual(data.slice(4, 7), data.slice(end + 4, end + 7));
    const periods = (data[end + 3] - data[3]) / 12;
    assert.ok(Math.abs(periods - Math.round(periods)) < 0.0001);
    let atStart = 0;
    for (let i = 0; i <= end; i += 8) {
      const [x, z, left, along, u, v, right, other] = data.subarray(i, i + 8);
      assert.equal(along, other);
      assert.equal(left, -right);
      assert.ok(Math.abs(Math.hypot(u - x, v - z) - (right - left)) < 0.0001);
      const cx = (x + u) / 2, cz = (z + v) / 2;
      if (along === 0) {
        atStart++;
        const [gx, gz, yaw] = gantry;
        assert.ok(Math.hypot(cx - gx, cz - gz) < 0.0001);
        assert.ok(Math.abs((v - z) * Math.cos(yaw) - (u - x) * Math.sin(yaw)) < 0.0001);
      }
      if (!i) continue;
      const dx = cx - (data[i - 8] + data[i - 4]) / 2,
        dz = cz - (data[i - 7] + data[i - 3]) / 2;
      const step = along - data[i - 5];
      assert.ok(step > 0 && Math.abs(step / Math.hypot(dx, dz) - 1) < 0.003);
      // Both edges must advance even on the inside of a hairpin.
      for (const j of [i, i + 4]) {
        assert.ok((data[j] - data[j - 8]) * dx + (data[j + 1] - data[j - 7]) * dz > 0);
      }
    }
    assert.equal(atStart, 1);
  });
}
