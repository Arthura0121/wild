import test from "node:test";
import assert from "node:assert/strict";
import {
  newWorld,
  serialize,
  restore,
  ground,
  bank,
  surface,
} from "../src/world.js";
import { step, populate, interact } from "../src/simulation.js";
const tick = (w, seconds, keys = {}) => {
  for (let i = 0; i < seconds * 60; i++)
    step(w, { x: 0, z: 0, yaw: 0, ...keys }, 1 / 60);
};
test("Seeded village and wildlife survive save round trip", () => {
  const w = newWorld();
  populate(w);
  tick(w, 2);
  const b = restore(serialize(w));
  assert.deepEqual(b, { ...w, saved: b.saved });
  assert.deepEqual(newWorld().blocks, w.blocks);
  assert.notEqual(ground(-110, 30, 99), ground(-110, 30, 123));
  assert.throws(() => restore('{"version":1}'));
});
test("Cross the roof edge, land and climb the wall back up", () => {
  const w = newWorld();
  tick(w, 1.3, { z: 1 });
  assert.ok(w.p.y < 2);
  tick(w, 2.2, { z: -1, up: true });
  assert.equal(w.p.y, 5.8);
  tick(w, 0.2, { jump: true });
  assert.ok(w.p.y > 6);
});
test("Survival consumes resources and allows drinking, hunting and danger memory", () => {
  const w = newWorld({ mode: "Survival", place: "Riverbank" });
  populate(w);
  tick(w, 1);
  assert.ok(w.p.water < 80);
  w.p.x = bank(w.p.z);
  w.p.y = 0;
  interact(w, () => {});
  assert.equal(w.p.water, 100);
  const rat = w.fauna[0];
  w.p.x = rat.x;
  w.p.z = rat.z;
  w.p.y = surface(w, rat.x, rat.z);
  rat.timer = 0;
  tick(w, 0.1);
  assert.ok(rat.memory > 0);
  interact(w, () => {});
  assert.equal(w.caught, 1);
});
test("Bird flies clear of the village and free roam keeps food stable", () => {
  const w = newWorld({ animal: "falcon" });
  tick(w, 5, { up: true, z: 1 });
  assert.ok(w.p.y > 22 && w.p.z < -25);
  assert.equal(w.p.food, 85);
});
