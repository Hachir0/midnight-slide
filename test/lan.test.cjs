"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const listen = require("../server/server.cjs");

test("a private room admits two players and forwards valid states", { timeout: 8000 }, async (t) => {
  const file = path.resolve(__dirname, "..", "index.html");
  const [host, guest] = await new Promise((resolve, reject) => {
    const server = listen("127.0.0.1", 0, file, resolve);
    server.once("error", reject);
    t.after(() => {
      server.close();
      server.closeAllConnections();
    });
  });
  assert.notEqual(host, guest);
  const origin = new URL(host).origin;
  assert.equal((await fetch(origin)).status, 404);
  assert.equal((await fetch(host)).status, 200);

  async function connect(url) {
    const response = await fetch(url + "events");
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    t.after(() => reader.cancel().catch(() => {}));
    let pending = "";
    return async () => {
      while (!pending.includes("\n\n")) {
        const { done, value } = await reader.read();
        assert.equal(done, false);
        pending += value;
      }
      const end = pending.indexOf("\n\n");
      const message = pending.slice(0, end);
      pending = pending.slice(end + 2);
      return message;
    };
  }

  const nextHost = await connect(host);
  const nextGuest = await connect(guest);
  assert.equal(await nextHost(), "event: seat\ndata: 0");
  assert.equal(await nextGuest(), "event: seat\ndata: 1");
  assert.equal(await nextHost(), "event: online\ndata: 1");
  assert.equal(await nextGuest(), "event: online\ndata: 1");
  const duplicate = await connect(host);
  assert.match(await duplicate(), /event: busy/);

  const state = [1, 1, 0, 45, 0, 0, -18, 0, 0, 0, 0, 0, 2, 750, 0.5];
  async function send(url, data, from = origin) {
    const res = await fetch(url + "state", {
      method: "POST",
      headers: { Origin: from },
      body: JSON.stringify(data),
    });
    return res.status;
  }
  assert.equal(await send(host, state, "https://example.org"), 403);
  assert.equal(await send(host, [1, 2]), 400);
  assert.equal(await send(host, state), 204);
  assert.equal(await nextGuest(), "data: " + JSON.stringify(state));
  state[2] = 5.4;
  assert.equal(await send(guest, state), 204);
  assert.equal(await nextHost(), "data: " + JSON.stringify(state));
});
