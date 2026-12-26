![Midnight Slide, a white coupe on wet asphalt under a neon Ferris wheel](docs/images/cover.jpg)

<p align="center">
  <strong><a href="https://hachir0.github.io/midnight-slide/">Play in the browser</a></strong> ·
  <a href="https://github.com/Hachir0/midnight-slide/releases/latest/download/Midnight-Slide.html">Download HTML</a> ·
  <a href="https://github.com/Hachir0/midnight-slide/releases/latest/download/Midnight-Slide-LAN.zip">LAN package</a> ·
  <a href="README.md">Русский</a>
</p>

**Midnight Slide** is an open-source drift sandbox for one or two players. Drive through a neon city, practice donuts in the drift park and chain slides along the waterfront. The game generates its meshes, textures and audio in the browser. The in-game interface is in Russian.

## World Tour 3.4.0

Use the arrow keys or the buttons beside the car name to select one of nine stylized cars. Check drivetrain, weight and top speed in the bottom bar. Click the car name to open tuning. The garage includes the Nissan Skyline GT-R R34, Silvia S15, GT-R R35, Toyota Supra A80, Mark II JZX100, Mazda RX-7 FD3S with a VeilSide Fortune-inspired body kit, Bay 09 RS, BMW M8 and Mercedes-Benz AMG GT.

[Main menu](docs/images/menu.jpg) · [Pause menu](docs/images/pause.jpg)

Open **«Тюнинг»** to customize the selected car. Your browser saves settings separately for each car.

- [**«Динамика»**](docs/images/garage.jpg) shows how power, tires and rear differential lock affect handling. Stage 2 adds 20.4% more thrust and raises top speed by 34 km/h.
- [**«Кузов»**](docs/images/body.jpg) groups cosmetic changes to paint, wing, rims, stripes, ride height and camber.
- [**«Клаксон»**](docs/images/horn.jpg) lets you preview six horns. Press **H** on the road to honk. Your friend hears the signal when nearby.

Press **Esc** to pause. Choose **«Продолжить»** to resume or **«В гараж»** to return to the garage. The race clock keeps running while paused.

Try a short **W + D** turn at 80 km/h on sport tires. Release **D** and stay on the gas. The rear-wheel-drive Silvia S15 holds its slide. Lift and tap **A** to recover. Both AWD GT-Rs pull straighter on exit. Tap **Space** to initiate a deeper slide. The garage values are tuned for arcade driving.

- Tires affect launch, braking distance and cornering. **«Дрифт»** breaks traction easily, **«Спорт»** balances grip and slip, and **«Слики»** gives the strongest grip.
- The rear differential ranges from open (**«Свободный»**) through partial lock (**LSD**) to **100%** lock for sustained power slides.
- Automatic shifts briefly reduce thrust. On turbocharged cars, boost builds back up after you lift and get back on the gas.

Use **«Высота кузова»** for ride height (−40 to +40 mm) and **«Развал колёс»** for camber (−10° to 0°). Both settings are cosmetic and saved per car. Set both to zero to restore the original stance.

Headlights follow steering and reach farther at speed. Both players can see brake and reverse lights. Accelerate through an upshift for a brief exhaust flame. Scraping a barrier at speed throws sparks and marks the panel. Driving off road picks up more grime. Press **R** to reset the car and clear the marks. Stance, body wear, sparks and exhaust flashes are local to each player.

Choose the neon city, snowy mountain pass, sunny coast or red canyon. **Tab** opens a live map while you drive. Press **Tab** again or **Esc** to close it. The minimap shows both drivers and highlights the next race gate.

Outside Tokyo, roads are 15.5 m wide. Explore 52 connecting streets and shortcuts across the three maps. In free drive, press **Tab** and pick stop **06** to visit each town.

- **Snowy pass → «Ратуша»** takes you to the clock tower. Start braking earlier on blue ice than on packed snow.
- **Coast → «Променад»** leads past hotels and cafés. Dry asphalt has the most grip. Grass offers less.
- **Red canyon → «Родео»** puts you by the corral. Turn off the cracked highway to feel how loose sand slows acceleration.

Hitting a post or snowman slows you down. Objects return after 12 seconds once you are more than 50 m away. Each player sees their own impacts in multiplayer.

Press **G** to race the clock. In a two-player session, the host selects the map. Either player can press **G** and choose **«Вызвать друга»**. The second player presses **G** to accept. Wait for the shared countdown and pass through the gates in order. **R** returns to the previous gate. The timer runs while menus are open. Wait at the finish to compare times or offer a rematch.

Both players should use the same game version. Replace the whole LAN package when upgrading.

[Map and tuning screenshots](README.md#world-tour-340)

## First drive

[Play online](https://hachir0.github.io/midnight-slide/) or open the downloaded HTML in a WebGL 2 browser such as Chrome or Edge. Solo runs work offline. Select **«Выехать»**, press **Tab**, then pick **«Дрифт-парк»**.

Hold **W** for two seconds, turn left or right, and tap the handbrake for half a second. Keep steering under power to spin the car for a 750-point bonus. To catch a slide, lift off and briefly steer the other way.

![Drifting below the expressway with the in-game HUD](docs/images/gameplay.jpg)

| Input | Action |
| --- | --- |
| WASD or arrow keys | Drive, steer, brake and reverse |
| Space | Handbrake |
| H | Honk or preview the selected horn in the garage |
| Tab | Live map, fast travel and «К другу» to meet a friend |
| C / R | Cycle cameras / reset at the selected point or last gate |
| Mouse drag / wheel / V | Look around / zoom / reset camera |
| G | Race menu or accept a challenge |
| Esc or P | Pause, steering assist, graphics, volume and music |
| M / F | Sound / fullscreen |

## Two players

### Online rooms

Open the [online game](https://midnight-slide.hachir0.workers.dev/), choose **«С другом → Комната → Создать комнату»** and send the link privately to one friend. Your friend opens it and clicks **«Войти»**. Both players click **«Выехать»**. Press **G** to start a duel.

The server relays game data over secure WebSockets. No VPN or port forwarding is needed. After a brief outage the game retries automatically. Restart interrupted duels. If the host closes the tab, create another room. Rooms share the [Workers Free daily quota](https://developers.cloudflare.com/durable-objects/platform/pricing/), which resets at 00:00 UTC.

### Direct play on GitHub Pages and in the downloaded game

1. Open the same game version and choose **«С другом»**. Both players select **«Интернет»** for internet play or **«Локальная сеть»** on the same local network.
2. The host chooses **«Создать заезд»** and sends the invitation privately. The guest chooses **«Ввести код»**, pastes it, selects **«Создать ответ»** and sends back the reply.
3. The host pastes the reply and clicks **«Подключиться»**. Both players select **«Выехать»**.

Internet mode uses Cloudflare STUN to discover connection candidates. WebRTC connects the players directly. There is no TURN fallback. Invites may include IP addresses. Keep them private.

To test on one computer, open the same file or URL in two tabs of one Chrome profile, select **«Локальная сеть»** and exchange codes as usual. When the tabs can reach each other, the game adds a loopback route for WebRTC.

On separate computers, check that both devices are on the same network and can communicate. Guest Wi-Fi may isolate clients. If UDP checks go unanswered, try a LAN room on your home or virtual network.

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
