import test from "node:test";
import assert from "node:assert/strict";
import worker, { Room } from "../server/rooms.mjs";

const origin = "https://example.org";
const request = (role, key, code = "ABCDEFG234", from = origin) =>
  new Request(origin + "/rooms", {
    headers: {
      Origin: from, Upgrade: "websocket",
      "Sec-WebSocket-Protocol": ["slide-v1", role, code, key.repeat(32)].join(", "),
    },
  });

test("reject unknown origins and malformed room handshakes before opening a room", () => {
  for (const req of [
    request("guest", "a", "ABCDEFG234", "https://example.net"),
    request("host", "a", "short"),
    request("host", "z"),
    request("player", "a"),
  ]) assert.equal(worker.fetch(req, {}).status, 403);
});

// Model the Worker-only WebSocketPair and 101 response in Node.
function setup(t) {
  const sockets = [];
  class Socket {
    readyState = 1;
    messages = [];
    accept() {}
    send(value) { this.messages.push(value); }
    close(code) { this.code = code; this.readyState = 3; }
    serializeAttachment(data) { this.data = structuredClone(data); }
    deserializeAttachment() { return structuredClone(this.data); }
  }
  const original = globalThis.Response;
  globalThis.WebSocketPair = class {
    constructor() { const server = new Socket(); return [{ server }, server]; }
  };
  globalThis.Response = class {
    constructor(_, init) { assert.equal(init.status, 101); return init.webSocket; }
  };
  t.after(() => {
    globalThis.Response = original;
    delete globalThis.WebSocketPair;
  });
  const ctx = {
    acceptWebSocket(socket, [role]) { socket.role = role; sockets.push(socket); },
    getWebSockets(role) { return sockets.filter((s) => s.role === role); },
  };
  const room = new Room(ctx);
  return { room, ctx, join: (role, key) => room.fetch(request(role, key)).server };
}

test("reserve two seats through reconnects and ignore late disconnects of old sockets", (t) => {
  const { join, room, ctx } = setup(t);
  assert.equal(join("guest", "b").code, 4001);
  const host = join("host", "a");
  assert.deepEqual(host.messages, ["waiting"]);
  const guest = join("guest", "b");
  assert.equal(host.messages.at(-1), "online");
  assert.equal(guest.messages.at(-1), "online");
  assert.equal(join("guest", "c").code, 4002);
  assert.equal(join("host", "d").code, 4002);
  room.webSocketClose(guest, 1006);
  assert.equal(host.messages.at(-1), "away");
  assert.equal(join("guest", "c").code, 4002);
  const resumed = join("guest", "b");
  assert.equal(resumed.messages.at(-1), "online");
  const replacement = join("host", "a");
  room.webSocketClose(host, 1006);
  assert.deepEqual(resumed.messages, ["online"]);
  new Room(ctx).webSocketClose(replacement, 1000);
  assert.equal(resumed.code, 4005);
});

test("only forward bounded numeric snapshots to the other seat, even after hibernation", (t) => {
  const { join, ctx } = setup(t);
  const host = join("host", "a"), guest = join("guest", "b");
  const room = new Room(ctx);
  const packet = JSON.stringify(Array(25).fill(0));
  room.webSocketMessage(host, "ping");
  room.webSocketMessage(host, packet);
  assert.deepEqual(host.messages, ["waiting", "online", "pong"]);
  assert.deepEqual(guest.messages, ["online", packet]);
  room.webSocketMessage(guest, '["invalid"]');
  assert.equal(guest.code, 4004);
  assert.equal(host.messages.length, 3);
  for (let i = 0; i < 60; i++) room.webSocketMessage(host, packet);
  assert.equal(host.code, 4004);
});
