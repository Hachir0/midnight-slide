"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function scene() {
  const context = vm.createContext({ islands: [], worldId: 1 });
  for (const file of ["math", "world/city", "physics"]) {
    const filename = path.join(__dirname, "..", "src", file + ".js");
    vm.runInContext(fs.readFileSync(filename, "utf8"), context, { filename });
  }
  return context;
}

test("grid contacts match a full scan, including cell seams, large objects and overlapping hits", () => {
  const game = scene();
  const all = vm.runInContext(`
    const seam = 32 * cellSize - limit;
    blocks.push([seam - 2.5, 0, 2, 2], [-477, 0, 56.5, 532]);
    islands.push([seam + 1.5, 0, 1], [seam, 3, 3], [110, -22, 53], [531, 531, 0.24]);
    ({ blocks, islands, seam })
  `, game);
  game.rebuildCollisionGrid();
  const nearby = game.collisionCell;
  const hits = [];
  game.hit = (...contact) => hits.push(contact);
  function probe(lookup) {
    game.collisionCell = lookup;
    hits.length = 0;
    for (const x of [all.seam - 0.01, all.seam, all.seam + 0.01, -420, 57, 163.9, 532])
      for (const z of [-532, -22, -0.5, 0, 2, 531]) game.hitScenery(x, z, 1.34);
    return hits.slice();
  }
  const expected = probe(() => all);
  assert.ok(expected.length > 10);
  assert.deepEqual(probe(nearby), expected);
  assert.equal(nearby(300, 300), undefined);
});

test("the grid picks up new obstacles and replaces old footprints on a map change", () => {
  const game = scene();
  game.rebuildCollisionGrid();
  game.islands.push([12, 10, 2]);
  assert.equal(game.collisionCell(12, 10).islands.length, 1);
  game.islands[0] = [-90, -70, 2];
  game.rebuildCollisionGrid();
  assert.equal(game.collisionCell(12, 10), undefined);
  assert.equal(game.collisionCell(-90, -70).islands[0], game.islands[0]);
});

test("drift laps ignore small obstacles and lose progress outside the scoring radius", () => {
  const game = scene();
  game.islands.push([0, 0, 0.24], [0, 0, 1]);
  game.reset();
  const orbit = { x: 10, z: 0, vx: 0, vz: 10 };
  game.updateArcs(orbit, 0.5);
  assert.ok(vm.runInContext("arcLeader === islands[1] && arcAmount > 0", game));
  game.updateArcs({ ...orbit, x: 41 }, 0.5);
  assert.equal(vm.runInContext("arcAmount", game), 0);
  for (let i = 0; i < 13; i++) game.updateArcs(orbit, 0.5);
  assert.equal(vm.runInContext("combo", game), 1000);
});
