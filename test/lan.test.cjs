"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const listen = require("../server/server.cjs");

test("only Radmin VPN adapters can offer 26.x addresses for a room", () => {
  const ip = (address) => ({ family: "IPv4", internal: false, address });
  const adapters = listen.roomAdapters({
    "Radmin VPN": [ip("26.1.2.3"), { family: "IPv6", address: "::1" }],
    "Famatech Radmin VPN Ethernet Adapter": [ip("26.4.5.6")],
    Ethernet: [ip("26.2.3.4"), ip("203.0.113.8")],
    "Wi-Fi": [ip("192.168.1.8")],
    Tailscale: [ip("100.64.5.6")],
    "Radmin VPN 2": [{ ...ip("26.7.8.9"), internal: true }],
  });
  assert.deepEqual(adapters, [
    ["Radmin VPN", "26.1.2.3"],
    ["Famatech Radmin VPN Ethernet Adapter", "26.4.5.6"],
    ["Wi-Fi", "192.168.1.8"],
    ["Tailscale", "100.64.5.6"],
  ]);
});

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

  const state = [
    1, 1, 0, 45, 0, 0, -18, 0, 0, 0, 0, 0, 2, 750, 0.5, 1, 84, 16, 3, 0, 3250, 0, 5320, 5000, 13,
  ];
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
