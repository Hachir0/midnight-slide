"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function generator() {
  const context = vm.createContext({ setTimeout, clearTimeout });
  for (const name of [
    "math", "graphics/geometry", "graphics/coupe", "world/arena", "world/city",
    "world/routes", "world/streets", "world/towns", "world/roadside", "world/scenery", "world/preload",
  ]) {
    const filename = path.join(__dirname, "..", "src", name + ".js");
    vm.runInContext(fs.readFileSync(filename, "utf8"), context, { filename });
  }
  return context;
}

test("worker and fallback generate identical meshes, colliders and scenery on every landscape", () => {
  const game = generator();
  const source = game.landscapeWorkerSource();
  for (const index of [1, 2, 3]) {
    game.worldId = index;
    const data = vm.runInContext(`({
      index: worldId, seed: landscapeSeed(worldId), locationsData, route: routes[worldId]
    })`, game);
    let result;
    const self = {
      postMessage(value, transfer) {
        result = structuredClone(value, { transfer });
        assert.ok(transfer.every((buffer) => buffer.byteLength === 0));
      },
    };
    vm.runInNewContext(source, { self });
    self.onmessage({ data: structuredClone(data) });
    const fallback = vm.runInContext(`
      islands.length = blocks.length = 0;
      seed = landscapeSeed(worldId);
      ({ ...landscapeGeometry(), blocks, islands })
    `, game);
    assert.deepEqual(result, structuredClone(fallback));
    assert.ok(result.roadside.items.length && result.blocks.length && result.islands.length);
  }
});

test("browsers without workers can fall back to the synchronous generator", async () => {
  const game = generator();
  const job = game.prepareMap(1);
  assert.equal(await job.ready, null);
  assert.equal(game.prepareMap(1), job);
  game.cancelMapJob();
  assert.notEqual(game.prepareMap(1), job);
});

test("only the latest map job can finish and cancelling releases the worker", async () => {
  const game = generator();
  const workers = [];
  game.Blob = Blob;
  game.URL = URL;
  game.Worker = class {
    postMessage() { workers.push(this); }
    terminate() { this.terminated = true; }
  };
  const first = game.prepareMap(1);
  const second = game.prepareMap(2);
  assert.equal(await first.ready, null);
  assert.ok(workers[0].terminated);
  workers[0].onmessage({ data: "stale" });
  assert.equal(game.prepareMap(2), second);
  game.cancelMapJob();
  assert.equal(await second.ready, null);
  assert.ok(workers[1].terminated);
});
