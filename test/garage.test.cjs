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

test("garage feedback matches the selected power, tyre and differential presets on every car", () => {
  const game = vm.createContext({});
  for (const file of ["math", "fleet", "garage"]) {
    const filename = path.join(__dirname, "..", "src", file + ".js");
    vm.runInContext(fs.readFileSync(filename, "utf8"), game, { filename });
  }
  const fleet = vm.runInContext("fleet", game);
  const setup = vm.runInContext("setup", game);
  for (const [i, car] of fleet.entries()) {
    const factory = game.tuningFeedback(i);
    assert.equal(factory[0][0], "Тяга 100%");
    assert.equal(factory[1][0], "Сцепление 100%");
    const style = game.styleCode(i);
    for (const level of [0, 1, 2]) {
      setup[i][0] = level;
      setup[i][1] = 2 - level;
      setup[i][5] = (level + 1) % 3;
      const feedback = game.tuningFeedback(i);
      assert.equal(feedback[0][0], ["Тяга 100%", "Тяга 110,2%", "Тяга 120,4%"][level]);
      assert.equal(feedback[1][0], "Сцепление " + [119, 100, 86][level] + "%");
      assert.equal(feedback[5][0], "Блокировка " + [60, 100, 0][level] + "%");
      if (level) assert.ok(feedback[0][1].includes("+" + (game.performanceSpec(i).speed - car.v) + " км/ч"));
      assert.equal(game.styleCode(i), style);
    }
    const handling = game.tuningFeedback(i);
    setup[i][2] = (setup[i][2] + 1) % 3;
    assert.notEqual(game.styleCode(i), style);
    assert.deepEqual(game.tuningFeedback(i), handling);
  }
});
