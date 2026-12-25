"use strict";
// A single private game on the IPv4 adapter chosen by the host. No package install.
const http = require("node:http"),
  fs = require("node:fs"),
  path = require("node:path");
const { randomBytes } = require("node:crypto"),
  os = require("node:os");
function listen(address, port, file, ready) {
  const html = fs.readFileSync(file);
  const seats = [0, 1].map(() => "/game/" + randomBytes(20).toString("hex") + "/");
  const streams = [null, null];
  let allowed = "";
  function push(res, name, body) {
    if (res && !res.destroyed && res.writableLength < 48000)
      res.write((name ? "event: " + name + "\n" : "") + "data: " + body + "\n\n");
  }
  const server = http.createServer(
    { maxHeaderSize: 4096, requestTimeout: 6000, headersTimeout: 5000 },
    (req, res) => {
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("Referrer-Policy", "no-referrer");
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("X-Frame-Options", "DENY");
      const end = (code) => {
        res.writeHead(code);
        res.end();
      };
      const i = seats.findIndex((key) => req.url.startsWith(key));
      if (i < 0 || req.headers.host !== allowed) return end(404);
      const route = req.url.slice(seats[i].length);
      if (req.method === "GET" && route === "") {
        res.setHeader(
          "Content-Security-Policy",
          "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; worker-src blob:; img-src data:; base-uri 'none'; frame-ancestors 'none'",
        );
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        res.end(html);
        return;
      }
      if (req.headers.origin && req.headers.origin !== "http://" + allowed) return end(403);
      if (req.method === "GET" && route === "events") {
        res.writeHead(200, { "Content-Type": "text/event-stream", Connection: "keep-alive" });
        res.socket.setNoDelay(true);
        if (streams[i]) {
          push(res, "busy", "1");
          res.end();
          return;
        }
        streams[i] = res;
        push(res, "seat", i);
        if (streams[1 - i]) streams.forEach((client) => push(client, "online", "1"));
        res.on("close", () => {
          if (streams[i] === res) {
            streams[i] = null;
            push(streams[1 - i], "away", "1");
          }
        });
        return;
      }
      if (req.method === "POST" && route === "state" && streams[i]) {
        if (req.headers.origin !== "http://" + allowed) return end(403);
        if (
          !Number.isInteger(Number(req.headers["content-length"])) ||
          Number(req.headers["content-length"]) > 560
        )
          return end(413);
        let body = "";
        req.setEncoding("utf8");
        req.on("data", (x) => (body += x));
        req.on("end", () => {
          let a;
          try {
            a = JSON.parse(body);
          } catch {
            return end(400);
          }
          if (!Array.isArray(a) || a.length !== 25 || !a.every(Number.isFinite)) return end(400);
          push(streams[1 - i], null, JSON.stringify(a));
          end(204);
        });
        return;
      }
      end(404);
    },
  );
  let interval = setInterval(() => streams.forEach((s) => push(s, "alive", "1")), 6000);
  interval.unref();
  server.on("close", () => clearInterval(interval));
  server.listen(port, address, () => {
    allowed = address + ":" + server.address().port;
    ready(seats.map((k) => "http://" + allowed + k));
  });
  return server;
}
function roomAdapters(interfaces) {
  const options = [];
  const local = /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/;
  for (const [name, items] of Object.entries(interfaces)) {
    for (const ip of items) {
      if (ip.family !== "IPv4" || ip.internal) continue;
      // 26/8 is not a private range. Only offer it on a named Radmin VPN adapter.
      const radmin = /\bradmin[\s_-]*vpn\b/i.test(name) && ip.address.startsWith("26.");
      if (radmin || local.test(ip.address)) options.push([name, ip.address]);
    }
  }
  return options;
}

module.exports = listen;
module.exports.roomAdapters = roomAdapters;
if (require.main === module) {
  const options = roomAdapters(os.networkInterfaces());
  console.log("\nMIDNIGHT SLIDE  /  Комната на двоих\n");
  if (!options.length) {
    console.log("Подключи Radmin VPN, Tailscale или домашнюю сеть и запусти сервер снова.");
    process.exit(1);
  }
  console.log("Для Radmin VPN выбери строку с тем же адресом 26.x.x.x, что и в окне Radmin VPN.");
  console.log("Для Tailscale или домашней сети выбери соответствующий адаптер.");
  if (!options.some(([, ip]) => ip.startsWith("26."))) {
    console.log(
      "Radmin VPN не найден. Если он нужен, подключись к сети, проверь имя адаптера «Radmin VPN» и перезапусти сервер.",
    );
  }
  options.forEach(([name, ip], i) => console.log(i + 1 + ". " + name + "   " + ip));
  let rl = require("node:readline").createInterface({ input: process.stdin, output: process.stdout });
  function pick() {
    rl.question("\nНомер сети и Enter > ", (str) => {
      let opt = options[Number(str) - 1];
      if (!opt) {
        pick();
        return;
      }
      rl.close();
      let server = listen(opt[1], 31809, path.join(__dirname, "Midnight-Slide.html"), ([you, guest]) => {
        console.log(
          "\nТвоя ссылка\n" +
            you +
            "\n\nСсылка для друга\n" +
            guest +
            "\n\nОткройте каждый свою ссылку в браузере и нажмите «Выехать». Коды не нужны.\nОставь окно сервера открытым. Остановить комнату — Ctrl+C. При перезапуске ссылки изменятся.",
        );
      });
      server.on("error", (e) => {
        console.error("Не удалось запустить сервер. Проверь выбранный адрес и порт 31809.", e.code);
        process.exitCode = 1;
      });
    });
  }
  pick();
}
