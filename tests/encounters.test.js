import test from "node:test";
import assert from "node:assert/strict";
import { newWorld, restore, serialize, distance } from "../src/world.js";
import { populate, step, interact, nearby } from "../src/simulation.js";
import { course } from "../src/encounters.js";
import { strideAt } from "../src/gait.js";

const tick = (w, frames, keys = {}) => {
  for (let i = 0; i < frames; i++)
    step(w, { x: 0, z: 0, yaw: 0, ...keys }, 1 / 60);
};
test("Stance cancels forward travel and swing returns continuously to contact", () => {
  for (const [stance, length] of [
    [0.43, 2.79],
    [0.236, 4.61],
  ]) {
    const a = strideAt(0.02, stance, length),
      b = strideAt(0.12, stance, length);
    assert.ok(Math.abs(a.z - b.z - length * 0.1) < 1e-6);
    assert.equal(a.lift + b.lift, 0);
    assert.ok(strideAt((1 + stance) / 2, stance, length).lift > 0.99);
    assert.ok(
      Math.abs(
        strideAt(0.99999, stance, length).z - strideAt(0, stance, length).z,
      ) < 0.0001,
    );
  }
});
test("Feed the kitten from a market stall, resume the trip and call Miu", () => {
  const old = newWorld();
  let w = restore(serialize(old));
  populate(w);
  tick(w, 155, { z: 1 });
  assert.equal(nearby(w).label, "Greet the kitten");
  tick(w, 1, { act: true });
  tick(w, 140, { z: 1 });
  assert.equal(nearby(w).label, "Take fish for the kitten");
  tick(w, 1, { act: true });
  w = restore(serialize(w));
  populate(w);
  assert.equal(w.kit.stage, 2);
  tick(w, 155, { z: -1 });
  tick(w, 1, { act: true });
  assert.equal(w.kit.stage, 3);
  tick(w, 130);
  tick(w, 158, { z: 1 });
  assert.ok(distance(w.kit, w.p) < 2.4);
  tick(w, 1, { skill: true });
  assert.ok(w.kit.hunt > 0 || w.kit.eating > 0);
  w.kit.stage = 7;
  assert.throws(() => restore(serialize(w)));
});
test("Hunting is an alternate route to feeding Miu", () => {
  const w = newWorld({ place: "Market" });
  populate(w);
  w.p.z = -6;
  interact(w, () => {});
  const rat = w.fauna[0];
  Object.assign(rat, { x: 0, z: -6, y: w.p.y });
  interact(w, () => {});
  assert.equal(w.caught, 1);
  assert.equal(w.kit.stage, 2);
  interact(w, () => {});
  assert.equal(w.kit.stage, 3);
  tick(w, 112);
  Object.assign(rat, { rest: 0, x: w.kit.x, z: w.kit.z, y: w.kit.y });
  tick(w, 1, { skill: true });
  assert.ok(rat.rest > 0);
});
test("Fly the full course with player inputs, keep a record and miss a gate on retry", () => {
  let w = newWorld({ animal: "falcon" });
  populate(w);
  tick(w, 1, { skill: true });
  for (let i = 0; i < 2400 && w.race.active; i++) {
    const { p, race: r } = w,
      g = course[r.gate];
    const dx = g.x - p.x - p.vx * 0.24,
      dy = g.y - p.y - p.vy * 0.24;
    tick(w, 1, {
      z: 1,
      x: Math.abs(dx) > 0.13 ? Math.sign(dx) : 0,
      up: dy > 0.19,
      down: dy < -0.35,
    });
    if (i === 425) {
      w = restore(serialize(w));
      populate(w);
    }
  }
  assert.equal(w.race.gate, course.length);
  const best = w.race.best;
  assert.ok(best > 0);
  tick(w, 1, { skill: true });
  tick(w, 245, { up: true, z: 1 });
  assert.equal(w.race.active, false);
  assert.equal(w.race.gate, 0);
  assert.equal(w.race.best, best);
  w.race.gate = course.length;
  w.race.active = true;
  assert.throws(() => restore(serialize(w)));
});
test("Private rooms and other modes have no single-player side activities", () => {
  for (const config of [
    { shared: true },
    { mode: "Survival" },
    { mode: "Scenarios" },
  ]) {
    const w = newWorld(config);
    populate(w);
    tick(w, 1, { skill: true });
    assert.equal(w.kit, undefined);
    assert.equal(w.callUntil, undefined);
  }
});
