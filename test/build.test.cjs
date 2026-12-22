"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { bundle } = require("../scripts/build.cjs");

test("portable HTML contains every script in order and needs no external files", () => {
  const page = bundle();
  assert.match(page, /MIT License/);
  assert.match(page, /<style>[\s\S]+<\/style>/);
  assert.doesNotMatch(page, /<(script|link|img)\b[^>]+(?:src|href)=/i);
  const source = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const files = Array.from(source.matchAll(/<script src="([^"]+)"/g), (match) => match[1]);
  const scripts = Array.from(page.matchAll(/<script>([\s\S]*?)<\/script>/g), (match) => match[1]);
  assert.ok(files.length > 0);
  assert.equal(scripts.length, files.length);
  for (const [i, file] of files.entries()) {
    const code = fs.readFileSync(path.join(__dirname, "..", file), "utf8").replace(/\r\n/g, "\n");
    assert.equal(scripts[i].trim(), code.trim());
  }
  // Also catch duplicate declarations across the shared global script scope.
  new vm.Script(scripts.join("\n"));
});
