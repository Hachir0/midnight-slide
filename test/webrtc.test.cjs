"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../src/network/session.js"), "utf8");
const offer = {
  type: "offer",
  sdp: [
    "a=fingerprint:sha-256 AB:CD:EF",
    "a=candidate:1 1 udp 123 host.local 50100 typ host generation 0",
    "a=candidate:2 1 UDP 123 wifi.local 50101 typ host",
    "a=candidate:3 1 tcp 123 host.local 9 typ host tcptype active",
    "a=candidate:4 1 udp 123 192.0.2.1 50102 typ host",
    "a=candidate:5 1 udp 123 relay.local 50103 typ relay",
  ].join("\r\n"),
};

function tab(localDescription, remoteDescription, lan = true) {
  const added = [];
  const peer = {
    localDescription, remoteDescription,
    async addIceCandidate({ candidate }) { added.push(candidate); },
  };
  const context = vm.createContext({
    location: { pathname: "/" }, peer, lan,
    BroadcastChannel: class {
      constructor(name) { this.name = name; }
      postMessage(data) { this.sent = data; }
      close() { this.closed = true; }
    },
  });
  const run = (code) => vm.runInContext(code, context);
  run(source);
  const signal = run("lanOnly = lan; pc = peer; trySameBrowser(pc); tabSignal");
  return { run, signal, added };
}

test("only matching LAN tabs add loopback routes, keeping the original mDNS offer", () => {
  const host = tab(offer);
  const guest = tab({ type: "answer" }, offer);
  assert.equal(host.signal.name, guest.signal.name);
  assert.equal(guest.signal.sent, "probe");
  assert.deepEqual(guest.added, []);
  host.signal.onmessage({ data: guest.signal.sent });
  assert.equal(host.signal.sent, "ready");
  guest.signal.onmessage({ data: host.signal.sent });
  assert.deepEqual(guest.added, [
    "candidate:1 1 udp 123 127.0.0.1 50100 typ host",
    "candidate:2 1 UDP 123 127.0.0.1 50101 typ host",
  ]);
  assert.ok(guest.signal.closed);
  assert.ok(offer.sdp.includes("host.local"));
  assert.deepEqual(host.added, []);
});

test("other offers, changed ports, old sessions and internet mode cannot trigger the local route", () => {
  const host = tab(offer);
  for (const sdp of [offer.sdp.replace("AB:CD", "FA:CE"), offer.sdp.replace("50100", "50200")]) {
    const other = tab({ type: "answer" }, { type: "offer", sdp });
    assert.notEqual(host.signal.name, other.signal.name);
  }
  const guest = tab({ type: "answer" }, offer);
  guest.run("pc = null; stopTabSignal()");
  guest.signal.onmessage({ data: "ready" });
  assert.ok(guest.signal.closed);
  assert.deepEqual(guest.added, []);
  assert.equal(tab(offer, null, false).signal, null);
  assert.equal(tab({ ...offer, sdp: offer.sdp.replaceAll(".local", ".example") }).signal, null);
  guest.run("BroadcastChannel = undefined; trySameBrowser(peer)");
  assert.equal(guest.run("tabSignal"), null);
});

test("LAN hints distinguish missing ICE pairs from unanswered checks without exposing addresses", async () => {
  const { run } = tab(offer);
  const check = run("lanCheck");
  const hint = (...stats) => check({ getStats: async () => stats });
  const checking = { type: "candidate-pair", requestsSent: 3, responsesReceived: 0 };
  assert.match(await hint({ type: "local-candidate" }), /пару адресов/);
  assert.equal(await hint(checking), "Запросы по UDP остались без ответа.");
  assert.equal(await hint({ ...checking, requestsSent: 0 }), "");
  assert.equal(await hint(checking, { ...checking, responsesReceived: 1 }), "");
  assert.equal(await hint({ type: "candidate-pair" }), "");
});
