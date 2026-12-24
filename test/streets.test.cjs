"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

const context = vm.createContext({});
for (const name of ["math", "world/routes", "world/streets"]) {
  const filename = path.join(__dirname, "..", "src", name + ".js");
  vm.runInContext(fs.readFileSync(filename, "utf8"), context, { filename });
}
const run = (s) => vm.runInContext(s, context);

test("both grid positions stay in their own lanes under full straight-line acceleration", () => {
  for (const index of [1, 2, 3]) {
    context.worldId = index;
    const [[x, z, yaw], [u, v]] = run("routes[worldId].gates");
    const length = Math.hypot(u - x, v - z);
    for (const offset of [-2.75, 2.75]) {
      for (let d = 0; d < length; d += 2) {
        const a = x + d * Math.sin(yaw) + offset * Math.cos(yaw),
          b = z - d * Math.cos(yaw) + offset * Math.sin(yaw);
        assert.ok(context.streetDistance(a, b) < 2.76);
      }
    }
  }
});

test("each new street connects at both ends and has a continuous, driveable surface", () => {
  for (const index of [1, 2, 3]) {
    context.worldId = index;
    const { links, segments, stops } = run("streetPlans[worldId]");
    assert.ok(links.length >= 12);
    assert.ok(run("sideStreetMesh().every(Number.isFinite)"));
    const start = segments.length - links.length;
    for (const [k, [x, z, u, v]] of links.entries()) {
      for (const [a, b] of [[x, z], [u, v]]) {
        const connected = segments.some(([cx, cz, dx, dz, inv], j) => {
          if (j === start + k) return false;
          const t = Math.max(0, Math.min(1, ((a - cx) * dx + (b - cz) * dz) * inv));
          return Math.hypot(a - cx - dx * t, b - cz - dz * t) < 0.001;
        });
        assert.ok(connected, "unconnected endpoint on " + [index, a, b]);
      }
      assert.ok(context.streetDistance((x + u) / 2, (z + v) / 2) < 0.001);
    }
    for (const [, x, z, yaw] of stops) {
      for (const d of [-2.7, 2.7]) {
        assert.ok(context.streetDistance(x + d * Math.cos(yaw), z + d * Math.sin(yaw)) < 3);
      }
    }
  }
  assert.equal(run("streetPlans[0]"), null);
});
