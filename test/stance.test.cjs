"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

test("per-car suspension settings survive a reload without changing legacy tunes or network style", () => {
  const saved = new Map([
    ["MS.1.tunes15", "[1,0,1,2,2]"],
    ["MS.1.stancer34", '{"rideHeight":-999,"camber":2}'],
  ]);
  function load() {
    const context = vm.createContext({
      best: 0, record: 0, assist: 1, camMode: 0,
      localStorage: {
        getItem: (key) => saved.get(key) ?? null,
        setItem: (key, value) => saved.set(key, value),
      },
    });
    for (const name of ["math", "fleet", "state"]) {
      const filename = path.join(__dirname, "..", "src", name + ".js");
      vm.runInContext(fs.readFileSync(filename, "utf8"), context, { filename });
    }
    return vm.runInContext("({ stance, styleCode, slotKey, storeSetting })", context);
  }
  const before = load();
  assert.equal(before.stance[3].rideHeight, 0);
  assert.equal(before.stance[3].camber, 0);
  before.storeSetting("stance" + before.slotKey(3), { rideHeight: 20, camber: -8 });
  const after = load();
  assert.equal(after.stance[3].rideHeight, 20);
  assert.equal(after.stance[3].camber, -8);
  assert.equal(after.stance[2].rideHeight, -40);
  assert.equal(after.stance[2].camber, 0);
  assert.equal(after.styleCode(3), before.styleCode(3));
  assert.equal(saved.get("MS.1.tunes15"), "[1,0,1,2,2]");
});
