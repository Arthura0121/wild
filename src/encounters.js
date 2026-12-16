import { waterline } from "./physics.js";
import { clamp, distance, ground, surface } from "./world.js";

// The first gate can be cleared in a glide. Later gates reward trading
// height for speed along the bends of the river.
export const course = [
  [22, 7, -7],
  [23, 10, -34],
  [19, 7, -59],
  [25, 11, -89],
  [30, 14, -115],
  [25, 9, -143],
  [22, 6, -168],
  [29, 10, -195],
].map(([x, y, z]) => ({ x, y, z }));
export const radius = 3.85;
export const basket = { x: 1.92, z: -14 };
export const roam = (w) => w.mode === "Free Roam" && !w.shared;

export function prepare(w) {
  if (!roam(w)) return;
  if (w.animal === "falcon")
    w.race ??= { gate: 0, active: false, elapsed: 0, best: 0 };
  else
    w.kit ??= {
      stage: 0,
      x: 0.61,
      z: -6.3,
      y: ground(0.61, -6.3, w.seed),
      yaw: Math.PI,
      grounded: true,
    };
}

export function encounterAction(w) {
  if (!w.kit || !roam(w)) return;
  const { kit: k, p } = w;
  if (
    (k.stage === 0 || k.stage === 2) &&
    distance(k, p) < 1.64 &&
    Math.abs(p.y - k.y) < 1
  )
    return {
      label: k.stage === 0 ? "Greet the kitten" : "Share your catch",
      kit: true,
    };
  if (k.stage === 1 && distance(basket, p) < 2.2 && p.y < 2.3)
    return { label: "Take fish for the kitten", kit: true };
}

export function friend(w, notify, catchType = "fish") {
  const k = w.kit;
  k.stage++;
  if (k.stage === 2) k.meal = catchType;
  else delete k.meal;
  if (k.stage === 1)
    notify("A hungry kitten  ·  Catch a rat or fetch fish from the stall");
  if (k.stage === 2) notify("Bring your catch back to the kitten");
  if (k.stage === 3) {
    k.eating = 1.5;
    notify("Miu trusts you  ·  Press F to hunt together");
  }
  w.p.eating = 0.45;
}

export function skill(w, notify) {
  if (!roam(w)) return;
  if (w.race) {
    const r = w.race;
    if (r.active) {
      r.active = false;
      notify("Flight ended  ·  F to try again");
    } else {
      Object.assign(r, { gate: 0, active: true, elapsed: 0 });
      Object.assign(w.p, {
        x: 22,
        y: 8,
        z: 13,
        yaw: 0,
        vx: 0,
        vz: -7,
        vy: 0,
        grounded: false,
      });
      notify("Nile run  ·  Space to rise, C to dive, Shift to race");
    }
    return;
  }
  if ((w.callUntil || 0) > w.time) return;
  w.callUntil = w.time + 3;
  w.p.eating = 0.27;
  const k = w.kit;
  if (k.stage === 3) {
    k.hunt = 4.5;
    notify("Miu is hunting with you");
  } else if (k.stage === 0 && distance(w.p, k) < 18)
    notify("A small voice answers from the market");
  else
    notify(
      w.animal === "hound"
        ? "Bark  ·  The rats scatter"
        : "Meow  ·  The rats scatter",
    );
  for (const a of w.fauna) {
    if (a.kind !== "rat" || distance(w.p, a) > (w.animal === "hound" ? 11 : 6))
      continue;
    a.fear = 1;
    a.timer = 1;
    a.speed = 2.9;
    a.yaw = Math.atan2(a.x - w.p.x, w.p.z - a.z);
  }
}

function race(w, dt, notify) {
  const r = w.race;
  if (!r.active) return;
  r.elapsed += dt;
  const p = w.p,
    g = course[r.gate];
  if (p.z > g.z) return;
  // Interpolate the crossing so a sprint scores the same at different frame rates.
  const past = Math.min(dt, (g.z - p.z) / Math.max(0.001, -p.vz));
  if (Math.hypot(p.x - past * p.vx - g.x, p.y - past * p.vy - g.y) > radius) {
    r.active = false;
    notify("Missed gate " + (r.gate + 1) + "  ·  F to retry");
    return;
  }
  if (++r.gate === course.length) {
    r.active = false;
    r.elapsed -= past;
    const record = !r.best || r.best > r.elapsed;
    if (record) r.best = r.elapsed;
    notify(
      (record ? "New best" : "Finish") +
        "  ·  " +
        r.elapsed.toFixed(2) +
        " s  ·  F to race again",
    );
  }
}

// Follow the player's route around obstacles. The short trail is transient,
// so reloading a save cannot replay stale movement.
const trails = new WeakMap();
function companion(w, dt, notify) {
  const { kit: k, p } = w;
  const d = distance(k, p);
  k.eating = Math.max(0, (k.eating || 0) - dt);
  if (k.stage < 3 || k.eating > 0) {
    k.yaw =
      d < 8
        ? Math.atan2(p.x - k.x, k.z - p.z)
        : Math.PI + 0.39 * Math.sin(w.time * 0.9);
    return;
  }
  let route = trails.get(w);
  if (!route) trails.set(w, (route = []));
  if (!route.length || distance(p, route.at(-1)) > 0.37)
    route.push({ x: p.x, y: p.y, z: p.z });
  while (route.length > 1 && distance(k, route[0]) < 0.31) route.shift();
  if (d > 16 || route.length > 60) {
    Object.assign(k, { x: p.x, y: p.y, z: p.z });
    route.length = 0;
    return;
  }
  k.hunt = Math.max(0, (k.hunt || 0) - dt);
  let rat;
  if (k.hunt > 0)
    for (const a of w.fauna)
      if (
        a.kind === "rat" &&
        a.rest <= 0 &&
        Math.abs(a.y - k.y) < 1 &&
        distance(k, a) < (rat ? distance(k, rat) : 9)
      )
        rat = a;
  const target = rat || route[0];
  const speed = rat ? 5.9 : clamp((d - 0.95) * 3, 0, 7.6);
  const angle = Math.atan2(target.x - k.x, k.z - target.z);
  if (speed > 0.05) k.yaw = angle;
  const step = Math.min(dt * speed, distance(k, target));
  const x = k.x + Math.sin(angle) * step,
    z = k.z - Math.cos(angle) * step;
  const bottom = surface(w, x, z, k.y);
  const water = 0.65 * waterline("cat");
  const floor = Math.max(water + 0.011 * Math.sin(w.time * 4.1), bottom);
  k.climb = floor > k.y + 0.28;
  if (!k.climb) {
    k.x = x;
    k.z = z;
  }
  k.y += clamp(floor - k.y, -6 * dt, 4.5 * dt);
  k.swimming = bottom < water && k.y < 0.02;
  k.grounded = !k.swimming && Math.abs(floor - k.y) < 0.08;
  if (rat && distance(k, rat) < 0.53 && Math.abs(k.y - rat.y) < 0.51) {
    rat.rest = 42;
    k.hunt = 0;
    k.eating = 0.85;
    notify("Miu caught a rat!");
  }
}

export function updateEncounter(w, dt, notify) {
  if (!roam(w)) return;
  if (w.race) race(w, dt, notify);
  if (w.kit) companion(w, dt, notify);
}
export function objective(w, sense) {
  if (!roam(w)) return {};
  if (w.race) {
    const r = w.race,
      g = course[r.gate];
    if (!r.active)
      return {
        message:
          "F   Nile run" +
          (r.best
            ? "  ·  Best " + r.best.toFixed(2) + " s"
            : "  ·  Start flight trial"),
      };
    const lift = g.y - w.p.y;
    return {
      message:
        "Gate " +
        (r.gate + 1) +
        "/" +
        course.length +
        "  ·  " +
        r.elapsed.toFixed(1) +
        " s  ·  " +
        (lift > 1.7 ? "Rise" : lift < -1.7 ? "Dive" : "Glide"),
    };
  }
  const k = w.kit;
  if (!k) return {};
  if (k.stage === 0 && (sense || distance(k, w.p) < 13))
    return { target: { ...k, name: "A kitten calls" } };
  if (k.stage === 1)
    return {
      target: {
        ...basket,
        name: "Catch a rat or fetch fish",
        y: ground(basket.x, basket.z, w.seed) + 0.34,
      },
    };
  if (k.stage === 2) return { target: { ...k, name: "Feed the kitten" } };
  if (k.stage === 3 && sense)
    return { target: { ...k, name: "Miu  ·  F to hunt" } };
  return {};
}
