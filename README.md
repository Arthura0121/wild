# WILD · The Nile Valley

**[Play in your browser](https://arthura0121.github.io/wild/)** · [Private rooms](docs/hosting.md) · [Roadmap](ROADMAP.md) · [Known issues](docs/issues.md) · [Credits](CREDITS.md)

Start as a cat on a rooftop at dawn. Follow the stalls downhill to catch rats, climb back above the market or fly over the river as a falcon. WILD is a 3D animal life simulator set in a fictional settlement inspired by ancient Egypt.

[![Gameplay from the starting roof looking over the market, temple, pyramids and river](docs/images/roofs.webp)](https://arthura0121.github.io/wild/)

## What to try in 0.4

**Watch the cat at dawn.** Start in Free Roam on the rooftops. Scroll in and drag sideways to look back at your animal. Watch the ears, eyes and whiskers as it moves. In the pause menu, open **Change conditions** and try bright daylight and rain. The coat darkens when wet and the paws lose grip on wet ground.

| The Nile cat on the starting roof | Over the temple with the falcon |
| --- | --- |
| ![Cat's eyes, fine coat and whiskers at dawn](docs/images/face.webp) | ![Falcon with layered flight feathers gliding past the temple](docs/images/flight.webp) |

**Swim the Nile.** Pick Riverbank as a cat or hound. With the starting camera, hold D until you begin to paddle. Release it and let the current carry you. Hold A to head back toward the village. Movement is camera-relative, and loading a save turns the camera to face along your animal's heading. Look for pawprints on the sand and the wake behind you.

**Try the new physics.** Sprint and jump from the roof, then release the movement keys in midair. You keep most of your takeoff speed. In the market, nudge a pomegranate into another one. Loose fruit can roll down a slope, bounce against a wall and float away in the river.

**Meet Miu.** In solo Free Roam as a cat or hound, walk straight off the starting roof and approach the little cat on the right. Press E to greet it. Catch a rat or collect a fish from the marked stall on the right, then bring it back and press E. Miu follows you once fed. Press F near prey to send Miu after a rat. Hold Q to locate your companion.

![Meeting Miu beside the market stall in Free Roam](docs/images/kitten.webp)

**Fly the Nile run.** Pick the falcon in solo Free Roam. Press F to launch over the river. Fly through the eight gold discs. Steer with W and A or D together, climb with Space, dive with C and sprint with Shift. The first gate is lined up for a glide. Press F to cancel an attempt or launch again after a miss. Your best time travels with this save.

| A flight over the Nile | Riverbank at sunrise |
| --- | --- |
| ![Falcon approaching the first gate](docs/images/course.webp) | ![Reflections behind the cat at the water's edge](docs/images/river.webp) |

## First visit

Use a current WebGL 2 browser with hardware acceleration enabled. Choose **Play → Free Roam → Enter world** to try the default cat. Hold W to walk off the front edge of the roof. Turn around, run against the wall and hold Space to climb. Press M and choose a destination to get a direction and distance. No player account, installation or multiplayer service is required for solo play.

| Mode | What to try |
| --- | --- |
| Free Roam | Explore without losing health, hunger or thirst. Pause and expand **Change conditions** to change time and weather. |
| Survival | Drink on the bank, eat at fish baskets and hunt. Watch for crocodiles and hounds. Stalk near reeds or under a market canopy for cover. Recover stamina between sprints. |
| Scenarios | Follow **The sun road** through three landmarks or catch three rats in **Silent paws**. Keep exploring after finishing. |
| Multiplayer | Choose a running WILD server, create a private exploration room and copy the invite from the pause menu. The game includes the [self-hostable server](server/index.js). No public room endpoint is configured. |

The **Nile cat** climbs walls. The **desert hound** sprints faster and detects nearby wildlife over a wider area. The **peregrine falcon** takes off, glides, dives and has the longest spotting range. Customize the seed, starting area, season, wildlife density, residents, time and weather before play. Survival adds three difficulty levels.

| Title menu with illustrated key art | In-game map and waypoint selection |
| --- | --- |
| ![WILD title screen](docs/images/menu.webp) | ![Map of the Nile settlement](docs/images/map.webp) |

## Controls

| Input | Action |
| --- | --- |
| WASD or arrows | Move relative to the camera. Settings also offers ZQSD. |
| Drag, J / L, wheel | Turn and tilt by dragging, rotate with keys or zoom with the wheel. |
| Shift | Sprint |
| Space | Jump. Hold against a wall as a cat to climb. Hold as a falcon to gain altitude. |
| C | Stalk on foot, dive or land in flight |
| Q | Hold to sense prey, predators and water. Use A on the ZQSD layout. |
| E | Greet or feed Miu, catch a nearby rat, collect fish or drink when prompted |
| F | In solo Free Roam, call out and scatter prey, hunt with Miu or start and stop the falcon trial |
| V / H | Switch first- and third-person views / hide or restore the HUD |
| M | Open the valley map. Select a landmark to track it, then select it again to clear it. |
| K | Save the current solo world |
| Escape | Pause, return from a panel or resume |

Touch controls include a movement stick, drag to look, action buttons and pause. Push the stick to its edge to sprint. Keyboard and mouse provide the full control set. The menu includes sound, fullscreen, camera sensitivity, larger HUD text and a frame counter. Start with **Low** or **Medium** on slower devices. **High**, **Ultra** and **Cinematic** raise the render budget. Medium and above enable shadows and, on compatible GPUs, depth-based shading and sun shafts. On compatible GPUs, High and above reflect the surrounding scene in the river. Medium and above add individual strands to the player’s coat. Higher presets increase strand count and reflection resolution. Low uses simpler lighting. Adaptive resolution can reduce pixel density on slow frames.

## Saves and privacy

Solo play runs in the browser. It keeps up to 16 worlds in local storage, including player state, seed, wildlife memory, food cooldowns, discoveries, companions, loose fruit and flight trial records. Worlds saved in 0.2 and 0.3 remain playable. Start a new world to meet the new stallholders and porters. It saves about every 30 simulated seconds, on page hide and on **Save and exit**. Press K or use the pause menu for a manual save. Use **Export** to back up a world and **Load World → Import world** to restore a JSON file to a new slot. A different browser, device or website origin has separate saves. Clearing site data can remove them. Room progress is transient.

## Development

Use Node 24, npm and Git for development. The dependency lockfile is committed. The checkout includes all game runtime assets.

```sh
git clone https://github.com/Arthura0121/wild.git
cd wild
npm ci
npm run dev
```

Open the local URL Vite prints. Run `npm run server` in another terminal only when testing rooms. The default address is `ws://127.0.0.1:8080`.

| Command | Purpose |
| --- | --- |
| `npm test` | Determinism, jumps, traction, collisions, swimming, buoyancy, survival, saves, navigation, exhaustion, paw motion, Miu, all eight flight gates and real WebSocket isolation |
| `npm run build` | Static production site in `dist/` with relative URLs |
| `npm run preview` | Serve the current production directory locally |
| `npm run smoke` | Serve the production build under `/wild/` and play it in Chrome. Checks asset loads, no solo WebSocket, controls, HUD, waypoint and save restoration. |
| `npm run test:journey` | With the dev server running, check all three species, flight, survival, weather, export, import, the kitten rescue, the first flight gate and swimming back to shore after a save and reload. |
| `npm run test:release` | After a local build and deployment, match the live entry bundle to dist, sample desktop frames for 10 seconds, then test a phone viewport, touch movement, saving and waypoints. Defaults to the public Pages site. |
| `npm run test:rooms` | With the dev server running, start a temporary local room server and test a shared invite with two Chrome clients. |

Local browser tests use installed Google Chrome. The smoke test on Actions uses Playwright Chromium. The two extended checks default to `http://127.0.0.1:5173/`. Set `SITE` to a different base URL including its trailing slash. Set `SHOTS` to a screenshot directory outside the repo for optional captures. Set `GRAPHICS=Low` or `GRAPHICS=Ultra` to change the smoke test preset.

```sh
SITE=https://arthura0121.github.io/wild/ npm run smoke
SITE=https://arthura0121.github.io/wild/ npm run test:journey
npm run test:release
```

### GitHub Pages deployment

1. In the repository, select **Settings → Pages → Build and deployment → GitHub Actions**. This is already configured on [Arthura0121/wild](https://github.com/Arthura0121/wild).
2. Push to `main`. The [workflow](.github/workflows/pages.yml) installs locked dependencies, runs game and server tests, builds with Vite and tests the production files in Chromium at a nested path. Pull requests run checks without publishing.
3. On success the workflow uploads only `dist/` and publishes it to the `github-pages` environment using the built-in token and OIDC permissions. No personal token or hosting password is needed. Watch [Actions](https://github.com/Arthura0121/wild/actions/workflows/pages.yml) for the deployment URL. A manual workflow dispatch on main also releases a build.
4. For a fork, use the Pages URL from its deployment and update the README links and any multiplayer origin allowlist. Vite uses a relative base and assets stay on the same origin. To roll back, revert the affected commit on main and let the checks run again.

See GitHub's [Pages workflow guide](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) and the separate [room hosting guide](docs/hosting.md) with WebRTC tradeoffs, WSS configuration and low-cost options. Keep local configuration outside version control. Treat all browser code, build variables and invite links as visible to their recipients.

## Architecture and scope

| Module | Responsibility |
| --- | --- |
| [World](src/world.js) and [simulation](src/simulation.js) | Seeded town layout, terrain height, collision surfaces, species, saves, short physics steps, needs, perception and encounters |
| [Movement](src/physics.js), [tracks](src/tracks.js) and [fruit](src/fruit.js) | Gravity, support surfaces, slope and rain traction, river current, impact effects and rolling objects |
| [Landscape](src/landscape.js) and [renderer](src/renderer.js) | Three.js WebGL 2, 48 m terrain tiles, camera-dependent detail, instanced vegetation, dynamic shadows, procedural sky and [river reflections](src/river.js) |
| [Actors](src/actors.js) | Streamed Meshopt GLBs, [quadruped movement](src/gait.js), [coats and eyes](src/coat.js), [feathers](src/plumage.js) and [garments](src/linen.js) |
| [Main loop](src/main.js), [menu](src/menu.js), [map](src/map.js) and [audio](src/audio.js) | Input, accessible HTML controls, progress, waypoint map, synthesized ambience and footsteps |
| [Room client](src/rooms.js) and [server](server/index.js) | Invite codes, time reference, player snapshots and interpolation |

The menu loads separately from the 3D engine. The game prioritizes the player, loads nearby animal models on demand and generates more terrain as you travel. Geometry uses Meshopt compression. Models and surface maps use WebP. Audio is synthesized in the browser. The menu illustration is separate from gameplay.

This release covers one region and era. Animal behavior and animation are approximations. The setting mixes landmarks and fictional geography. See the [development tracker](ROADMAP.md), [current limitations](docs/issues.md) and [asset licensing](CREDITS.md) before contributing.
