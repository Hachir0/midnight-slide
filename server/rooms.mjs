// Each code names one ephemeral two-seat Durable Object. No database writes.
// The resume key travels in the handshake, never in the invitation or URL.
const protocol = "slide-v1";

function handshake(request) {
  const parts = request.headers.get("Sec-WebSocket-Protocol")?.split(/,\s*/);
  if (!parts || parts.length !== 4) return;
  const [version, role, code, key] = parts;
  if (version !== protocol || !["host", "guest"].includes(role)) return;
  if (!/^[A-HJ-NP-Z2-9]{10}$/.test(code) || !/^[a-f0-9]{32}$/.test(key)) return;
  return { role, code, key };
}

export default {
  fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/favicon.ico") return new Response(null, { status: 204 });
    if (url.pathname !== "/rooms") return new Response(null, { status: 404 });
    const hello = handshake(request);
    if (
      request.method !== "GET" ||
      request.headers.get("Upgrade")?.toLowerCase() !== "websocket" ||
      request.headers.get("Origin") !== url.origin ||
      !hello
    ) return new Response(null, { status: 403 });
    return env.ROOMS.get(env.ROOMS.idFromName(hello.code)).fetch(request);
  },
};

function upgrade(client) {
  return new Response(null, {
    status: 101, webSocket: client, headers: { "Sec-WebSocket-Protocol": protocol },
  });
}

export class Room {
  constructor(ctx) {
    this.ctx = ctx;
    this.rates = new WeakMap();
  }

  seat(role) {
    return this.ctx.getWebSockets(role).find((socket) => socket.readyState === 1);
  }

  fetch(request) {
    const { role, key } = handshake(request);
    const current = this.seat(role);
    const peer = this.seat(role === "host" ? "guest" : "host");
    const saved = peer?.deserializeAttachment();
    const [client, socket] = Object.values(new WebSocketPair());
    // Keep the dropped seat reserved while its owner retries. A guest
    // cannot create a room. Only the original host can return to a guest.
    const missing = !peer && role === "guest";
    const busy = current
      ? current.deserializeAttachment().key !== key
      : saved?.peerKey && saved.peerKey !== key && (role === "host" || saved.until > Date.now());
    if (missing || busy) {
      socket.accept();
      socket.close(missing ? 4001 : 4002, missing ? "missing" : "busy");
      return upgrade(client);
    }
    const previous = current?.deserializeAttachment();
    current?.close(4003, "replaced");
    this.ctx.acceptWebSocket(socket, [role]);
    socket.serializeAttachment({ role, key, peerKey: saved?.key ?? previous?.peerKey, until: previous?.until });
    if (peer) {
      peer.serializeAttachment({ ...saved, peerKey: key, until: 0 });
      if (!current) peer.send("online");
    }
    socket.send(peer ? "online" : "waiting");
    return upgrade(client);
  }

  webSocketMessage(socket, data) {
    const now = Date.now();
    let rate = this.rates.get(socket);
    if (!rate || now - rate.start >= 1000) {
      rate = { start: now, count: 0 };
      this.rates.set(socket, rate);
    }
    if (++rate.count > 60) return socket.close(4004, "rate");
    if (data === "ping") return socket.send("pong");
    if (typeof data !== "string" || data.length > 560) return socket.close(4004, "size");
    let values;
    try {
      values = JSON.parse(data);
    } catch {}
    if (!Array.isArray(values) || values.length !== 25 || !values.every(Number.isFinite))
      return socket.close(4004, "packet");
    const { role } = socket.deserializeAttachment();
    const peer = this.seat(role === "host" ? "guest" : "host");
    peer?.send(data);
  }

  webSocketClose(socket, code) {
    // Complete the close handshake for hibernatable connections as well.
    socket.close(code === 1000 ? 1000 : 4000);
    const { role } = socket.deserializeAttachment();
    if (this.seat(role)) return; // A newer socket already owns the seat.
    const peer = this.seat(role === "host" ? "guest" : "host");
    if (!peer) return;
    if (code === 1000 && role === "host") return peer.close(4005, "ended");
    const saved = peer.deserializeAttachment();
    peer.serializeAttachment({ ...saved, until: code === 1000 ? 0 : Date.now() + 40000 });
    peer.send("away");
  }

  webSocketError(socket) {
    this.webSocketClose(socket, 1006);
  }
}
