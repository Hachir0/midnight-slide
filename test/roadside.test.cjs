"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

// A northbound road with a crossing at z = -32. Count draw ranges without WebGL.
function setup(worldId, links = [], sites = []) {
  const samples = Array.from({ length: 22 }, (_, i) => [0, -8 * i]);
  const calls = [], deleted = [], hits = [], messages = [];
  const context = vm.createContext({
    worldId,
    islands: [],
    roadWidth: 15.5,
    routes: { [worldId]: { samples } },
    streetPlans: { [worldId]: { links } },
    townSites: () => sites,
    streetDistance: (x, z) => Math.min(Math.abs(x), Math.abs(z + 32)),
    atLoop: (points, i) => points[i % points.length],
    world: { m() {} },
    gl: {
      deleteBuffer: (b) => deleted.push(b),
      drawArrays: (_, start, count) => calls.push({ start, count }),
    },
    attrib() {},
    draw: (mesh) => calls.push({ count: mesh.count }),
    impact: (value) => hits.push(value),
    info: (text) => messages.push(text),
    kick: 0,
    box() { context.verts.length += 36 * 12; },
    tube() { context.verts.length += 60 * 12; },
    packMesh() {
      const count = context.verts.length / 12;
      context.verts = [];
      return { b: {}, count };
    },
    verts: [],
    landscape: {},
  });
  for (const file of ["math", "world/city", "world/roadside"]) {
    const filename = path.join(__dirname, "..", "src", file + ".js");
    vm.runInContext(fs.readFileSync(filename, "utf8"), context, { filename });
  }
  vm.runInContext("let local = id; landscape.roadside = makeRoadside()", context);
  context.rebuildCollisionGrid(context.landscape.roadside);
  return {
    ...context.landscape.roadside,
    calls, deleted, hits, messages,
    free: context.freeRoadside,
    draw: () => context.drawRoadside({ eye: [0, 1, 0], f: [0, 0, -1] }),
    tick: (p) => context.hitRoadside(p, 1 / 120),
  };
}

test("reflectors stay off junctions, batch together and release their buffers on map changes", () => {
  for (const id of [1, 2, 3]) {
    const scene = setup(id);
    assert.ok(scene.items.length > 0);
    assert.ok(scene.items.every((o) => Math.abs(o.x) > 7.75 && Math.abs(o.z + 32) >= 8));
    assert.equal(scene.items.some((o) => o.snowy), id === 1);
    scene.draw();
    assert.deepEqual(scene.calls, [{ start: 0, count: scene.mesh.count }]);
    scene.free();
    assert.deepEqual(new Set(scene.deleted), new Set([scene.mesh.b, ...scene.parts.map((part) => part.mesh.b)]));
  }
});

test("the open road has posts on both sides and clear shop entrances", () => {
  const scene = setup(2, [[0, -32, 132, -32]], [{ x: 66, z: -50 }]);
  const posts = scene.items.filter((p) => p.x > 10);
  assert.ok(posts.some((p) => p.z < -32) && posts.some((p) => p.z > -32));
  assert.ok(posts.every((p) => Math.abs(p.x - 66) > 24));
});

test("a post responds to a bumper once and only returns when the car has left", () => {
  const scene = setup(3);
  const post = scene.items[0];
  const car = { x: post.x - 2.4, z: post.z, yaw: 0, vx: 25, vz: 0 };
  scene.tick(car);
  assert.equal(post.flight, null);
  car.yaw = Math.PI / 2;
  scene.tick(car);
  assert.ok(car.vx < 25 && car.vx > 0);
  for (let i = 0; i < 13 * 120; i++) scene.tick(car);
  assert.equal(scene.hits.length, 1);
  assert.ok(post.flight.pieces[0].x > post.x);
  assert.equal(post.flight.pieces[0].roll, Math.PI / 2);
  car.x += 60;
  scene.tick(car);
  assert.equal(post.flight, null);
});

test("winter snowmen come apart on contact and the standing model disappears", () => {
  const scene = setup(1);
  const man = scene.items.find((o) => o.snowy);
  const car = { x: man.x, z: man.z + 2.8, yaw: 0, vx: 0, vz: -20 };
  for (let i = 0; i < 30; i++) scene.tick(car);
  assert.equal(scene.messages.length, 1);
  assert.equal(scene.hits.length, 1);
  const pieces = man.flight.pieces;
  assert.equal(pieces.length, 3);
  assert.ok(pieces[1].x !== pieces[2].x && pieces[2].y > man.parts[2].y);
  scene.draw();
  const staticCalls = scene.calls.filter((call) => call.start !== undefined);
  assert.equal(staticCalls.reduce((n, call) => n + call.count, 0), scene.mesh.count - (man.end - man.first));
  assert.equal(scene.calls.length - staticCalls.length, 3);
});
