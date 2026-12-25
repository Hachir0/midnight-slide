"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

test("older garage saves retain their five slots and each car saves its own differential", () => {
  const saved = new Map([
    ["MS.1.garage31", "3"],
    ["MS.1.tunes15", "[1,2,0,1,2]"],
    ["MS.1.tuner34", "[0,1,1,2,0,1]"],
  ]);
  function load() {
    const game = vm.createContext({
      islands: [],
      carModel() { assert.fail("a differential change should not rebuild the car"); },
      localStorage: {
        getItem: (key) => saved.get(key) ?? null,
        setItem: (key, value) => saved.set(key, value),
      },
    });
    for (const file of ["math", "fleet", "physics", "state", "garage"]) {
      const filename = path.join(__dirname, "..", "src", file + ".js");
      vm.runInContext(fs.readFileSync(filename, "utf8"), game, { filename });
    }
    game.refreshMenu = () => {};
    return game;
  }
  const game = load();
  const before = game.styleCode();
  assert.equal(vm.runInContext("setup[3][5]", game), 2);
  game.tunePart(5, 1);
  assert.deepEqual(JSON.parse(saved.get("MS.1.tunes15")), [1, 2, 0, 1, 2, 0]);
  const reloaded = load();
  assert.equal(reloaded.styleCode(), before);
  assert.equal(vm.runInContext("setup[3][5]", reloaded), 0);
  assert.equal(vm.runInContext("setup[2][5]", reloaded), 1);
});
