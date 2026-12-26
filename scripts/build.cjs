"use strict";

const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8").replace(/\r\n/g, "\n");

// Keep index.html as the single source of truth for script order.
// Separate script tags preserve strict mode and the shared browser scope.
function bundle() {
  const page = read("index.html")
    .replace(
      /<link rel="stylesheet" href="(src\/[^"]+\.css)"\s*\/?>/g,
      (_, file) => "<style>\n" + read(file) + "</style>",
    )
    .replace(
      /<script src="(src\/[^"]+\.js)"><\/script>/g,
      (_, file) => "<script>\n" + read(file) + "</script>",
    );

  if (/<(?:link|script)\b[^>]+(?:href|src)=/i.test(page)) {
    throw new Error("Unbundled script or stylesheet. Check the tags in index.html.");
  }
  return page.replace("<html", () => "<!--\n" + read("LICENSE") + "-->\n<html");
}

function build() {
  const dist = path.join(root, "dist");
  fs.mkdirSync(dist, { recursive: true });
  const write = (file, contents) => fs.writeFileSync(path.join(dist, file), contents);
  const html = bundle();
  write("Midnight-Slide.html", html);
  fs.mkdirSync(path.join(dist, "online"), { recursive: true });
  write("online/index.html", html.replace('<html lang="ru">', '<html lang="ru" data-online>'));
  write("server.cjs", read("server/server.cjs"));
  write("Start-LAN.cmd", read("server/Start-LAN.cmd").replace(/\n/g, "\r\n"));
  write("ИНСТРУКЦИЯ.txt", read("docs/lan-ru.txt"));
  write("LICENSE", read("LICENSE"));
  console.log("Built dist/Midnight-Slide.html, dist/online and the LAN server.");
}

module.exports = { bundle, build };
if (require.main === module) build();
