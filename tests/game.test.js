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
  assert.ok(!w.p.grounded && w.p.vy < -7);
  tick(w, 0.3, { z: 1 });
  assert.ok(w.p.grounded && w.p.landing > 0.5);
  assert.equal(w.p.y, ground(w.p.x, w.p.z, w.seed));
  tick(w, 3, { z: -1, up: true });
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

test("Navigation survives reload, clears on arrival and rejects invalid landmarks", () => {
  const w = newWorld({ mode: "Scenarios", track: 0 });
  const loaded = restore(serialize(w));
  assert.equal(loaded.track, 0);
  loaded.p.z = -13;
  tick(loaded, 0.25);
  assert.equal(loaded.track, null);
  assert.equal(loaded.progress, 1);
  loaded.track = -3;
  assert.throws(() => restore(serialize(loaded)));
});
test("Exhaustion reserves time for recovery before another sprint", () => {
  const w = newWorld({ mode: "Survival", place: "Market" });
  w.p.energy = 0.3;
  tick(w, 1, { fast: true, z: 1 });
  assert.equal(w.p.exhausted, true);
  tick(w, 2);
  assert.equal(w.p.exhausted, false);
});

test("Crocodiles yield to swimmers in Free Roam and break off after contact in Survival", () => {
  for (const mode of ["Free Roam", "Survival"]) {
    const w = newWorld({ mode, place: "Riverbank" });
    populate(w);
    const croc = w.fauna.find((a) => a.kind === "croc");
    w.fauna = [croc];
    Object.assign(w.p, {
      x: bank(w.p.z) + 1.45,
      y: -0.25,
      swimming: true,
      grounded: false,
    });
    Object.assign(croc, { x: w.p.x + 0.3, y: -0.39, z: w.p.z + 1.48, bold: 1 });
    if (w.kit)
      Object.assign(w.kit, { stage: 3, x: w.p.x, z: w.p.z - 1.2, y: -0.13 });
    tick(w, 0.85);
    assert.ok(Math.hypot(croc.x - w.p.x, croc.z - w.p.z) > 2);
    if (mode === "Survival") assert.ok(w.p.hp < 100 && w.p.hurt > 0);
    else {
      assert.equal(w.p.hp, 100);
      assert.ok(w.kit.swimming && !w.kit.grounded);
    }
  }
});
