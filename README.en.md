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

### Radmin VPN on Windows

If direct pairing fails, use the [LAN package](https://github.com/Hachir0/midnight-slide/releases/latest/download/Midnight-Slide-LAN.zip). Radmin VPN support starts with **v2.0.1**.

1. Install [Radmin VPN](https://www.radmin-vpn.com/) on both PCs and join the same private network.
2. The host needs [Node.js 20+](https://nodejs.org/). Extract the entire LAN package and run `Start-LAN.cmd`.
3. Enter the number of the **Radmin VPN** adapter matching the `26.x.x.x` address shown in the app. Open the first URL and send the second privately to your friend.
4. Both players click **«Выехать»**. No pairing codes are needed. Keep the server running until you finish, then press Ctrl+C.

For home LAN or Tailscale, select the matching adapter instead. On other platforms, run `node server.cjs` from the extracted folder. The room uses HTTP on TCP port 31809. Keep it off the public internet.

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
