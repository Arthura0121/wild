import { scatter, roll, radius } from "../src/fruit.js";
import test from "node:test";
import assert from "node:assert/strict";
import { move, gravity, current, waterline, roofJars } from "../src/physics.js";
import {
  restore,
  serialize,
  newWorld,
  species,
  ground,
  bank,
} from "../src/world.js";

function time(w, seconds, input = {}, hz = 60) {
  for (let i = 0; i < Math.round(hz * seconds); i++)
    move(
      w,
      { x: 0, z: 0, yaw: 0, ...input, jump: input.jump && i === 0 },
      1 / hz,
      false,
    );
}
test("Jump height and landing agree with ballistic motion across steps", () => {
  for (const animal of ["cat", "hound"]) {
    for (const hz of [60, 120]) {
      const w = newWorld({ animal });
      const takeoff = w.p.y,
        vy = species[animal].jump;
      time(w, 0.3, { jump: true }, hz);
      assert.ok(
        Math.abs(w.p.y - (takeoff + vy * 0.3 - gravity * 0.045)) < 0.00001,
      );
      assert.equal(w.p.grounded, false);
      time(w, Math.ceil(((2 * vy) / gravity - 0.3) * hz) / hz, {}, hz);
      assert.equal(w.p.y, takeoff);
      assert.ok(w.p.grounded && w.p.landing > 0.28);
    }
  }
});
test("A jump keeps horizontal momentum and rain reduces traction", () => {
  const w = newWorld({ place: "Market" }),
    r = newWorld({ place: "Market", weather: "Rain" });
  time(w, 0.1, { z: 1 });
  time(r, 0.1, { z: 1 });
  assert.ok(w.p.vz < r.p.vz);
  time(w, 0.2, { z: 1 });
  time(w, 0.25, { jump: true, z: -1 });
  assert.ok(w.p.vz < -2);
});
test("Pots and trunks stop movement, sliding along a wall cancels normal velocity", () => {
  const w = newWorld();
  w.p.z = roofJars[2][1];
  time(w, 1, { x: 1 });
  assert.ok(w.p.x < 2.4 && w.p.x > 2 && w.p.vx === 0);
  w.p.x = 4;
  w.p.z = -5;
  w.p.y = ground(4, -5, w.seed);
  time(w, 0.9, { x: 1 });
  assert.ok(w.p.x > 4.5 && w.p.x < 4.8 && w.p.vx === 0);
  w.p.x = 5.1;
  time(w, 0.42, { x: 1 });
  assert.ok(w.p.x < 6 && w.p.x > 5.5 && w.p.vx === 0);
  w.p.x = 0;
  w.p.z = 0.87;
  w.p.y = ground(0, 0.87, w.seed);
  w.p.vx = 0;
  time(w, 0.3, { x: 1, z: -1 });
  assert.ok(w.p.x > 0.24 && w.p.z <= 0.92 && w.p.vz === 0);
});
test("Both mammals float, drift with the current, resume and paddle ashore", () => {
  for (const animal of ["cat", "hound"]) {
    const w = newWorld({ animal, place: "Riverbank" });
    w.p.x = bank(w.p.z) + 5;
    time(w, 3);
    assert.ok(w.p.swimming && !w.p.grounded && w.p.z < -4);
    assert.ok(Math.abs(w.p.y - waterline(animal)) < 0.03);
    assert.ok(Math.abs(w.p.vz - current(w.p.x, w.p.z).z) < 0.02);
    const saved = restore(serialize(w));
    time(saved, 7, { x: -1 });
    assert.ok(saved.p.grounded && !saved.p.swimming && saved.p.y > 0.4);
  }
});

test("A nudge sends a fruit rolling, then friction stops it and the save retains it", () => {
  const w = newWorld({ place: "Market" });
  scatter(w);
  const f = w.fruit[0];
  w.fruit = [f];
  Object.assign(w.p, { x: f.x - 0.17, y: f.y - radius, z: f.z, vx: 2 });
  const start = f.x;
  roll(w, 1 / 60);
  assert.ok(f.vx > 2 && f.vy > 0);
  w.p.x = -4;
  for (let i = 0; i < 420; i++) roll(w, 1 / 60);
  assert.ok(f.x > start + 0.35);
  assert.equal(Math.hypot(f.vx, f.vz), 0);
  assert.deepEqual(restore(serialize(w)).fruit, w.fruit);
  f.z = null;
  assert.throws(() => restore(serialize(w)));
});
