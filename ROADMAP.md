# WILD development tracker

The first chapter follows small animals in a fictional Nile settlement. The simulation and saves run in the browser. The [issue log](docs/issues.md) lists specific limitations and ways to reproduce them.

## Released foundation

- [x] Set up the public Git repository, repeatable Vite build and GitHub Pages deployment.
- [x] Build seeded terrain, streaming tiles, a market, gardens, rooftops, temple, pyramids, boats and a continuous river.
- [x] Add a climbing cat, sprinting hound and flying falcon with distinct camera heights and movement.
- [x] Add wildlife perception, fear memory, hunger, danger responses, stalking and survival resources.
- [x] Implement Free Roam, Survival, two guided scenarios and five discoverable locations.
- [x] Ship local saves with manual save, autosave, backups, import, recovery and deletion.
- [x] Add synthesized audio, controls, adjustable graphics, touch input and a hideable HUD.
- [x] Test private WebSocket rooms, invitation links and disconnects with two Chrome sessions.
- [x] Test the live Pages build in a browser after publishing.

## Version 0.2

- [x] Add a map, persistent destination tracking and arrival detection.
- [x] Improve exhaustion recovery, save validation and weather controls.
- [x] Prioritize the player's model, stream other wildlife, align terrain edges and add ground shadows.
- [x] Refine the roof, palms, falcon and residents. Extend browser coverage for navigation, rooms and save import.

## Version 0.3

- [x] Animate the legs, spine and tail from travel distance and soften landings and turns.
- [x] Give falcons independent wing strokes, glides and banked turns.
- [x] Add carved stonework, woven shade cloth, reeds, moving sails, lamps and sun shafts.
- [x] Add reactive flocks, merchants and porters in the settlement.
- [x] Add Miu's rescue, companion hunting and a repeatable falcon course with a saved best time.
- [x] Test save compatibility, hunting, flight records and the new assets in a production build.

## Version 0.4

- [x] Add short fur, whiskers, blinks, daylight-sensitive pupils and a closer camera.
- [x] Layer the falcon's wing and tail feathers, articulate smaller wildlife and fit folds to villagers' garments.
- [x] Blend gravel and palm bark scans into the landscape. Render wet surfaces, pawprints, wakes and live river reflections on supported hardware.
- [x] Simulate jump arcs, traction, landings, swimming and drifting. Let the player roll loose fruit around the market.
- [x] Test returning to shore across a reload, companion swimming and predator encounters in both solo modes.

## Next milestones

1. **Movement and camera**. Keep planted paws still during tight turns, improve wall transitions and extend collisions to more props. Add a regression route through narrow alleys.
2. **Life in the settlement**. Expand resident routines to include trading and home life, give predators longer memories and replace the current population recycling with persistent habitat populations.
3. **Water and flight**. Improve shallow-water clarity, add underwater movement and let wind affect gliding and feather motion.
4. **Shared simulation**. Move wildlife, resource ownership and survival decisions to the room server. Add reconnect and opt-in persistence before public sessions.
5. **More worlds**. Move the Nile-specific placement rules into a region module, then develop the next habitat and its own locomotion, resources and historical setting.

Each increment should keep existing saves readable, pass the simulation and browser tests, and include a check of the deployed version. Keep the base game playable without any room service.
