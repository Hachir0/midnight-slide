![Midnight Slide, a white coupe on wet asphalt under a neon Ferris wheel](docs/images/cover.jpg)

<p align="center">
  <strong><a href="https://hachir0.github.io/midnight-slide/">Play in the browser</a></strong> ·
  <a href="https://github.com/Hachir0/midnight-slide/releases/latest/download/Midnight-Slide.html">Download HTML</a> ·
  <a href="https://github.com/Hachir0/midnight-slide/releases/latest/download/Midnight-Slide-LAN.zip">LAN package</a> ·
  <a href="README.md">Русский</a>
</p>

**Midnight Slide** is an open-source drift sandbox for one or two players. Drive through a neon city, practice donuts in the drift park and chain slides along the waterfront. The game generates its meshes, textures and audio in the browser. The in-game interface is in Russian.

## First drive

[Play online](https://hachir0.github.io/midnight-slide/) or open the downloaded HTML in a WebGL 2 browser such as Chrome or Edge. Solo runs work offline. Select **«Выехать»**, press **Tab**, then pick **«Дрифт-парк»**.

Hold **W** for two seconds, turn left or right, and tap the handbrake for half a second. Keep steering under power to spin the car for a 750-point bonus. To catch a slide, lift off and briefly steer the other way.

![Drifting below the expressway with the in-game HUD](docs/images/gameplay.jpg)

| Input | Action |
| --- | --- |
| WASD or arrow keys | Drive, steer, brake and reverse |
| Space | Handbrake |
| Tab | Map, seven fast travel points and «К другу» to meet a friend |
| C / R | Cycle three cameras / restart at the selected point |
| Esc or P | Pause, steering assist, graphics and music |
| M / F | Sound / fullscreen |

## Two players

1. Open the same game version and choose **«С другом»**. Both players select **«Интернет»** for internet play or **«Локальная сеть»** on the same local network.
2. The host chooses **«Создать заезд»** and sends the invitation privately. The guest chooses **«Ввести код»**, pastes it, selects **«Создать ответ»** and sends back the reply.
3. The host pastes the reply and clicks **«Подключиться»**. Both players select **«Выехать в город»**.

Internet mode uses Cloudflare STUN to discover connection candidates. WebRTC connects the players directly. There is no TURN fallback. Invites may include IP addresses. Keep them private.

If direct pairing fails, use the [LAN package](https://github.com/Hachir0/midnight-slide/releases/latest/download/Midnight-Slide-LAN.zip) on a shared trusted network or virtual LAN. The host needs Node.js 20+. Unzip the package, run `node server.cjs` or open `Start-LAN.cmd` on Windows, then enter the adapter number. Open the first URL and send the second one privately to your friend. The room uses HTTP on TCP port 31809. Keep it off the public internet. Press Ctrl+C to stop the server.

Players see each other's car and score. There are no car-to-car collisions. Each player has independent cones and pause controls.

## Build and contribute

```sh
git clone https://github.com/Hachir0/midnight-slide.git
cd midnight-slide
```

Open `index.html` directly. No package installation is needed. Optional development commands require Node.js 20+.

- `npm test` runs handling, packaging and local network tests.
- `npm run build` writes the portable HTML and the LAN files to `dist/`.
- `npm run lan` builds and launches the two-seat room.

Start with [the game loop](src/main.js) and its 120 Hz [simulation](src/physics.js). [World generation](src/world/) supplies the city, [graphics](src/graphics/) handles rendering and [network](src/network/) handles WebRTC and LAN sync. The [contribution guide](CONTRIBUTING.md) is in Russian. Issues and pull requests in either language are welcome.

[Full gallery](README.md#ночной-город) · [MIT license](LICENSE)
