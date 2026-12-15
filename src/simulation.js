import {
  basket,
  prepare,
  updateEncounter,
  encounterAction,
  friend,
  skill,
} from "./encounters.js";
import {
  bank,
  shore,
  ground,
  surface,
  clamp,
  species,
  distance,
  points,
  random,
  weather,
} from "./world.js";
export const foodSites = [
  [-1.96, -6],
  [basket.x, basket.z],
  [-1.95, -20],
  [1.96, -28],
  [-2, -13],
  [1.94, -7],
  [-2, -27],
].map(([x, z]) => ({ x, z }));
export function populate(w) {
  prepare(w);
  if (w.fauna.length) return;
  const r = random(w.seed);
  function add(kind, x, z) {
    w.fauna.push({
      x,
      z,
      kind,
      homeX: x,
      homeZ: z,
      y: ground(x, z, w.seed),
      yaw: r() * 6.28,
      timer: 0,
      speed: 0,
      rest: 0,
      hunger: r() * 0.6,
      bold: 0.7 + r() * 0.6,
      fear: 0,
      memory: 0,
    });
  }
  for (let i = 0; i < 15 * w.density; i++)
    add("rat", r() * 3 - 1.5, -3 - r() * 26);
  for (let i = 0; i < 5 * w.density; i++)
    add("hound", -1 + r() * 2, -20 - i * 11);
  for (let i = 0; i < 5 * w.density; i++) {
    const z = i * 20 - 38;
    add("croc", bank(z) + 0.4, z);
  }
  for (let i = 0; i < 14 * w.density; i++)
    add("falcon", r() * 50 - 20, r() * 44 - 44);
  if (w.people) {
    for (const [x, z] of [
      [-2.67, -6.5],
      [2.58, -14.4],
      [-2.67, -20.6],
    ]) {
      add("human", x, z);
      w.fauna.at(-1).role = "seller";
    }
    for (let i = 0; i < 5; i++) {
      add("human", i % 2 ? 1.29 : -1.3, -4 - i * 5);
      if (i === 1 || i === 4) w.fauna.at(-1).role = "porter";
    }
  }
}
export const concealed = (w) =>
  w.p.stalk &&
  (Math.abs(shore(w.p.x, w.p.z) - 1.35) < 1.2 ||
    w.blocks.some(
      (b) =>
        b.type === "stall" &&
        Math.abs(w.p.x - b.x) < 1.5 &&
        Math.abs(w.p.z - b.z) < 2.1 &&
        w.p.y < 3,
    ));
function visible(w, a, b) {
  const d = distance(a, b);
  for (let t = 1 / d; t < 1; t += 1 / d)
    if (
      surface(w, a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, a.y) >
      a.y + 0.85
    )
      return false;
  return true;
}
function resident(w, a, i, d) {
  const closed = w.hour < 5.4 || w.hour > 18.5 || w.weather === "Sandstorm";
  const seller = a.role === "seller",
    porter = a.role === "porter";
  const side = Math.sign(a.homeX);
  // Sellers turn between customers and their produce. Porters walk the
  // lane, stopping to load and unload before reversing their route.
  let x = a.homeX,
    z = a.homeZ;
  if (closed) {
    x = side * 2.62;
    z = seller ? a.homeZ + 0.9 : Math.round(a.homeZ / 7) * 7 + 0.8;
  } else if (seller) {
    z += 0.73 * Math.sin(w.time * 0.37 + i);
  } else if (porter) {
    z = -16 + 12 * clamp(1.33 * Math.sin(w.time * 0.082 + i), -1, 1);
  } else {
    z += 5 * Math.sin(w.time * 0.17 + i);
  }
  const pause = !closed && d < 2.45 && Math.abs(a.y - w.p.y) < 1.3;
  const delta = Math.hypot(x - a.x, z - a.z);
  a.speed =
    pause || delta < 0.26 ? 0 : Math.min(delta * 1.7, porter ? 1.26 : 0.87);
  a.yaw = pause
    ? Math.atan2(w.p.x - a.x, a.z - w.p.z)
    : a.speed
      ? Math.atan2(x - a.x, a.z - z)
      : (closed ? -side : side) * Math.PI * 0.5;
  a.work = !closed && !pause && a.speed === 0;
  a.watch = pause;
}
function think(w, a, i, dt, hidden) {
  const p = w.p,
    dist = distance(a, p),
    kind = a.kind,
    prey = kind === "rat",
    bird = kind === "falcon",
    man = kind === "human",
    croc = kind === "croc";
  const r = random(i * 99983 + w.seed + Math.floor(w.time * 10));
  a.hunger = clamp(a.hunger + dt * 0.007);
  a.fear = clamp(a.fear - dt * 0.09);
  a.memory = Math.max(0, a.memory - dt);
  a.timer -= dt;
  if (a.timer > 0) return;
  a.timer = (dist > 45 ? 1.3 : 0.22) + r() * 0.12;
  if (bird) {
    a.yaw += 0.12 + r() * 0.08;
    a.speed = w.weather === "Sandstorm" ? 3 : 5;
    return;
  }
  if (man) return resident(w, a, i, dist);
  let threat = null,
    meal = null,
    closest = 20;
  const perception =
    (w.weather === "Sandstorm" ? 0.45 : w.weather === "Rain" ? 0.72 : 1) *
    a.bold;
  const range =
    (p.stalk ? 1.5 : 3 + Math.min(5, Math.hypot(p.vx, p.vz))) * perception;
  if (
    !hidden &&
    dist < range &&
    Math.abs(a.y - p.y) < 1.25 &&
    visible(w, a, p)
  ) {
    if (prey) threat = p;
    else if (w.animal !== "hound" || croc) meal = p;
  }
  for (const b of w.fauna) {
    if (b.rest > 0 || b === a) continue;
    const d = distance(a, b);
    if (d > 6 * perception || d >= closest) continue;
    if (prey && (b.kind === "hound" || b.kind === "croc") && visible(w, a, b)) {
      threat = b;
      closest = d;
    }
    if (prey && b.kind === "rat" && b.fear > 0.83 && d < 1.7) {
      a.fear = Math.max(a.fear, 0.65);
      a.yaw = b.yaw;
    }
    if (
      !prey &&
      !meal &&
      b.kind === "rat" &&
      a.hunger > 0.3 &&
      visible(w, a, b)
    ) {
      meal = b;
      closest = d;
    }
  }
  if (threat) {
    a.yaw = Math.atan2(a.x - threat.x, threat.z - a.z);
    a.fear = 1;
    a.memory = 20;
    a.dangerX = threat.x;
    a.dangerZ = threat.z;
    a.speed = 2.6;
  } else if (meal) {
    a.yaw = Math.atan2(meal.x - a.x, a.z - meal.z);
    a.speed = croc ? 2.3 : 3.65;
    if (meal !== p && distance(a, meal) < 0.65) {
      meal.rest = 45;
      a.hunger = 0;
    }
  } else if (a.fear > 0.55) {
    a.speed = prey ? 2 : 1;
  } else if (
    w.weather === "Sandstorm" ||
    w.weather === "Rain" ||
    (a.hunger > 0.56 && prey)
  ) {
    const site = foodSites[i % foodSites.length];
    a.yaw = Math.atan2(site.x - a.x, a.z - site.z);
    a.speed = distance(a, site) > 0.55 ? 0.95 : 0;
    if (!a.speed) a.hunger = 0;
  } else if (distance(a, { x: a.homeX, z: a.homeZ }) > 7) {
    const targetZ = a.homeZ;
    a.yaw = Math.atan2(a.homeX - a.x, a.z - targetZ);
    a.speed = Math.hypot(a.homeX - a.x, targetZ - a.z) > 0.4 ? 0.8 : 0;
  } else if (a.memory > 0 && Math.hypot(a.x - a.dangerX, a.z - a.dangerZ) < 3) {
    a.yaw = Math.atan2(a.x - a.dangerX, a.dangerZ - a.z);
    a.speed = 1.3;
  } else if (r() < 0.38) {
    a.speed = r() < 0.45 ? 0 : prey ? 1 : 0.62;
    a.yaw += (r() - 0.5) * 4;
  }
}
function wildlife(w, dt, notify) {
  const p = w.p,
    hidden = concealed(w);
  for (const [i, a] of w.fauna.entries()) {
    if (a.rest > 0) {
      a.rest -= dt;
      if (a.rest <= 0) {
        a.x = a.homeX;
        a.z = a.homeZ;
        a.fear = 0;
      }
      continue;
    }
    if (distance(p, a) > 64 && i % 3 === 0 && a.kind !== "human") {
      const z = p.z + ((i * 31) % 53) - 26;
      a.homeZ = a.z = z;
      a.homeX = a.x =
        a.kind === "croc"
          ? bank(z) + 0.6
          : Math.min(p.x + ((i * 11) % 44) - 22, bank(z) - 2);
    }
    think(w, a, i, dt, hidden);
    const x = a.x + Math.sin(a.yaw) * dt * a.speed,
      z = a.z - Math.cos(a.yaw) * dt * a.speed;
    const g = ground(x, z, w.seed),
      s = shore(x, z),
      croc = a.kind === "croc";
    if (a.kind === "falcon") {
      a.x = x;
      a.z = z;
      a.y = Math.max(
        15 + Math.sin(w.time * 0.6 + i) * 3 + (i % 6),
        surface(w, x, z) + 2,
      );
    } else if (
      (croc ? s < 1.8 && s > -4 : s > 0.2) &&
      surface(w, x, z, g, 0.14) < g + 0.25
    ) {
      a.x = x;
      a.z = z;
      a.y = croc ? Math.max(-0.24, g) : g;
    } else {
      a.yaw += 1.8;
      a.timer = 0.5;
    }
    if (
      !hidden &&
      w.mode === "Survival" &&
      (croc || (a.kind === "hound" && w.animal !== "hound")) &&
      distance(p, a) < (croc ? 1.45 : 0.77) &&
      Math.abs(a.y - p.y) < 0.8 &&
      !(p.hurt > 0)
    ) {
      p.hp -= w.difficulty * (croc ? 28 : 12);
      p.hurt = 2;
      notify(
        croc
          ? "Crocodile! Get clear of the water."
          : "Hound nearby! Climb or hide.",
      );
    }
  }
}
export function nearby(w) {
  const special = encounterAction(w);
  if (special) return special;
  const p = w.p;
  const rat = w.fauna.find(
    (a) =>
      a.kind === "rat" &&
      a.rest <= 0 &&
      distance(a, p) < 1.55 &&
      Math.abs(a.y - p.y) < 1,
  );
  if (rat) return { label: "Catch rat", rat };
  if (
    (Math.abs(shore(p.x, p.z)) < 2.1 && p.y < 1) ||
    (shore(p.x, p.z) < 0 && p.y < 0.4)
  )
    return { label: "Drink" };
  const n = foodSites.findIndex(
    (a, i) => distance(a, p) < 1.4 && p.y < 2.3 && !(w.eaten[i] > w.time),
  );
  if (n >= 0) return { label: "Eat fish", n };
  return null;
}
export function interact(w, notify) {
  const action = nearby(w);
  if (!action) {
    notify("Move closer to a rat, a fish basket or the river.");
    return;
  }
  if (action.kit) {
    if (w.kit.stage === 1) w.eaten[1] = w.time + 90;
    friend(w, notify);
    return;
  }
  if (action.rat) {
    action.rat.rest = 42;
    w.caught++;
    w.p.food = clamp(w.p.food + 35, 0, 100);
    if (w.kit?.stage === 1) friend(w, notify, "rat");
    else notify("Rat caught  ·  " + w.caught);
  } else if (action.n !== undefined) {
    w.eaten[action.n] = w.time + 90;
    w.p.food = clamp(w.p.food + 25, 0, 100);
    notify("Fed at the market");
  } else {
    w.p.water = 100;
    w.drinks++;
    notify("Thirst quenched");
  }
  w.p.eating = 0.62;
}
export function step(w, input, dt, notify = () => {}) {
  const p = w.p,
    s = species[w.animal],
    bird = w.animal === "falcon",
    survival = w.mode === "Survival";
  w.time += dt;
  w.hour = (w.hour + (dt * w.cycle) / 135) % 24;
  if (w.time >= (w.changes + 1) * 180 && w.cycle) {
    w.changes++;
    w.weather = weather[Math.floor(random(w.seed + w.changes)() * 4)];
    notify("Weather  ·  " + w.weather);
  }
  p.hurt = Math.max(0, (p.hurt || 0) - dt);
  p.eating = Math.max(0, (p.eating || 0) - dt);
  p.stalk = !!input.down && !bird;
  if (p.energy <= 1) p.exhausted = true;
  if (p.energy > 20) p.exhausted = false;
  const sprint = input.fast && !p.stalk && !p.exhausted,
    wet = shore(p.x, p.z) < 0 && p.y < 0.2;
  const speed =
    (p.stalk ? 1.25 : sprint ? s.run : s.speed) *
    (wet ? 0.5 : 1) *
    (w.weather === "Sandstorm" ? 0.8 : 1);
  if (input.skill) skill(w, notify);
  const m = Math.hypot(input.x, input.z),
    a = Math.atan2(input.x, input.z) + input.yaw;
  const blend = 1 - Math.exp(-dt * (bird ? 4 : 11));
  if (m) p.yaw += Math.atan2(Math.sin(a - p.yaw), Math.cos(a - p.yaw)) * blend;
  const moving = !!m || (bird && !p.grounded && !input.down);
  p.vx += ((moving ? Math.sin(m ? a : p.yaw) * speed : 0) - p.vx) * blend;
  p.vz += ((moving ? -Math.cos(m ? a : p.yaw) * speed : 0) - p.vz) * blend;
  if (input.jump && p.grounded && p.energy > 2) {
    p.vy = s.jump;
    p.grounded = false;
  }
  if (bird && (input.up || !p.grounded)) {
    p.vy +=
      ((input.up && !p.exhausted && p.y < 120 ? 5 : input.down ? -7 : -0.48) -
        p.vy) *
      blend;
    if (input.up && !p.exhausted) p.grounded = false;
  } else p.vy -= 14 * dt;
  p.climb = false;
  for (const key of ["x", "z"]) {
    const x = p.x + (key === "x" ? p.vx * dt : 0),
      z = p.z + (key === "z" ? p.vz * dt : 0);
    const h = surface(w, x, z, p.y);
    if (h < p.y + 0.26) p[key] = key === "x" ? x : z;
    else if (w.animal === "cat" && input.up && !p.exhausted && m) {
      p.climb = true;
      p.vy = 3.65;
      p.grounded = false;
    }
  }
  const base = Math.max(-0.14, surface(w, p.x, p.z, p.y));
  p.y += p.vy * dt;
  if (p.y <= base) {
    p.y = base;
    p.vy = 0;
    p.grounded = true;
  } else p.grounded = false;
  if (input.act) interact(w, notify);
  if (survival) {
    const effort =
      (sprint && m) || p.climb || (bird && input.up && !p.exhausted);
    p.energy = clamp(p.energy + dt * (effort ? -7 : 9), 0, 100);
    p.food = Math.max(0, p.food - dt * w.difficulty * (effort ? 0.39 : 0.175));
    p.water = Math.max(
      0,
      p.water -
        dt *
          w.difficulty *
          (w.weather === "Rain"
            ? 0.12
            : w.season === "Inundation"
              ? 0.2
              : 0.28) *
          (effort ? 1.6 : 1),
    );
    p.hp = clamp(
      p.hp +
        dt *
          (!p.food || !p.water ? -2.5 : p.food > 60 && p.water > 60 ? 0.32 : 0),
      0,
      100,
    );
  }
  wildlife(w, dt, notify);
  for (const point of points)
    if (distance(point, p) < 4.6) {
      if (points[w.track] === point) w.track = null;
      if (!w.found.includes(point.name)) {
        w.found.push(point.name);
        notify("Discovered  ·  " + point.name);
      }
      if (
        w.mode === "Scenarios" &&
        !w.scenario &&
        w.progress < 3 &&
        points[w.progress] === point
      )
        w.progress++;
    }
  updateEncounter(w, dt, notify);
  if (w.mode === "Scenarios" && w.scenario) w.progress = Math.min(3, w.caught);
  if (w.progress === 3 && !w.complete) {
    w.complete = true;
    notify("Journey complete  ·  Continue exploring");
  }
}
