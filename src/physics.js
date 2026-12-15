import { random, ground, shore, surface, species, clamp } from "./world.js";

const TAU = Math.PI * 2,
  size = 48;
export const gravity = 9.81;
export const roofJars = [
  [-2.26, 1.9, 1.24],
  [-2.61, 1.71, 0.78],
  [2.54, 2.1, 0.78],
];

// Physics and rendering use identical placement independent of texture streaming.
export function palms(w, i, j) {
  const r = random(w.seed + i * 75697 + j * 94117),
    trees = [];
  if (i < -2 || i > 3) return trees;
  for (let k = 0; k < 56; k++) {
    let x = (i + r() - 0.5) * size,
      z = (j + r() - 0.5) * size;
    const d = shore(x, z),
      y = ground(x, z, w.seed);
    if (
      d < 1.3 ||
      d > 50 ||
      (d > 10 && r() > 0.14) ||
      surface(w, x, z) > y + 0.01 ||
      (Math.abs(x) < 4.3 && Math.abs(z) < 47)
    )
      continue;
    trees.push([x, y - 0.2, z, 0.64 + r() * 0.99, r() * TAU]);
  }
  if (i === 0 && j === 0)
    for (const [x, z, s] of [
      [-3, -1, 1.47],
      [6, -5, 1.31],
      [7.4, -13, 1.08],
      [-5, 11, 1.6],
      [-16, 16, 1.4],
      [-20, 19, 1.2],
      [-22, 26, 1.4],
    ])
      trees.push([x, ground(x, z, w.seed) - 0.14, z, s, r() * TAU]);

  return trees;
}
const cache = new WeakMap();
function obstacles(w, x, z) {
  const i = Math.round(x / size),
    j = Math.round(z / size);
  let tile = cache.get(w);
  if (!tile || tile.i !== i || tile.j !== j) {
    const items = [];
    for (let u = i - 1; u <= i + 1; u++)
      for (let v = j - 1; v <= j + 1; v++)
        for (const [px, py, pz, s] of palms(w, u, v))
          items.push({ x: px, z: pz, r: 0.185 * s, top: py + 6.2 * s });
    for (const [px, pz, s] of roofJars)
      items.push({
        x: px,
        z: pz,
        r: 0.19 * s,
        top: 5.8 + 0.56 * s,
        bottom: 5.8,
      });
    for (const b of w.blocks) {
      if (b.type !== "stall") continue;
      items.push({ x: b.x, z: b.z, w: 0.57, d: 1.8, top: 2.08 });
      for (const a of [-1, 1])
        for (const side of [-1, 1])
          items.push({
            x: b.x + a * (b.w / 2 - 0.12),
            z: b.z + side * 1.91,
            r: 0.053,
            top: b.y,
          });
    }
    tile = { i, j, items };
    cache.set(w, tile);
  }
  return tile.items;
}
export function support(w, x, z, y, pad = 0.08) {
  let top = surface(w, x, z, y, pad);
  for (const o of obstacles(w, x, z)) {
    const dx = Math.abs(x - o.x),
      dz = Math.abs(z - o.z);
    if (dx > 1 || dz > 2.2 || o.bottom > y + 0.2 || o.top <= top) continue;
    if (
      o.r
        ? dx * dx + dz * dz < (o.r + pad) ** 2
        : dx < o.w + pad && dz < o.d + pad
    )
      top = o.top;
  }
  return top;
}
export function waterline(kind) {
  return kind === "hound" ? -0.43 : kind === "cat" ? -0.252 : -0.07;
}
export function current(x, z) {
  const speed = 0.58 * clamp(-shore(x, z) * 0.37);
  return {
    x: -(0.17 * Math.cos(0.047 * z) + 0.21 * Math.cos(0.125 * z)) * speed,
    z: -speed,
  };
}
export function slope(w, x, z) {
  const y = (a, b) => ground(a, b, w.seed);
  return {
    x: (y(x + 0.08, z) - y(x - 0.08, z)) / 0.16,
    z: (y(x, z + 0.08) - y(x, z - 0.08)) / 0.16,
  };
}
function approach(p, vx, vz, limit) {
  const ax = vx - p.vx,
    az = vz - p.vz;
  const amount = Math.min(1, limit / Math.max(0.0001, Math.hypot(ax, az)));
  p.vx += amount * ax;
  p.vz += amount * az;
}

export function move(w, input, dt, sprint) {
  const p = w.p,
    kind = w.animal,
    s = species[kind],
    bird = kind === "falcon";
  const m = Math.hypot(input.x, input.z),
    a = m ? Math.atan2(input.x, input.z) + input.yaw : p.yaw;
  const dog = kind === "hound",
    pad = dog ? 0.145 : bird ? 0.092 : 0.09;
  const previous = p.grounded,
    wasClimbing = p.climb;
  const water = waterline(kind),
    swim = !bird && p.swimming && p.y < 0;
  let speed =
    (p.stalk ? 1.25 : sprint ? s.run : s.speed) *
    (w.weather === "Sandstorm" ? 0.8 : 1);
  const blend = 1 - Math.exp(-dt * (bird ? 4 : swim ? 5 : dog ? 8 : 12));
  if (m) p.yaw += Math.atan2(Math.sin(a - p.yaw), Math.cos(a - p.yaw)) * blend;
  p.landing = Math.max(0, (p.landing || 0) - dt * 3.7);
  p.splash = Math.max(0, (p.splash || 0) - dt * 1.8);
  if (bird) {
    const moving = m || (!previous && !input.down);
    if (!w.race?.active && !previous && m) speed += clamp(-p.vy / 7) * 4;
    p.vx += ((moving ? Math.sin(a) * speed : 0) - p.vx) * blend;
    p.vz += ((moving ? -Math.cos(a) * speed : 0) - p.vz) * blend;
  } else if (swim) {
    const flow = current(p.x, p.z);
    speed = (dog ? 1.83 : 1.38) * (sprint ? 1.46 : 1);
    const drag = 1 - Math.exp(-dt * 3.9);
    p.vx += (flow.x + (m ? Math.sin(a) * speed : 0) - p.vx) * drag;
    p.vz += (flow.z - (m ? Math.cos(a) * speed : 0) - p.vz) * drag;
  } else if (previous || wasClimbing) {
    const sand = Math.abs(p.y - ground(p.x, p.z, w.seed)) < 0.08;
    const grade = sand ? slope(w, p.x, p.z) : { x: 0, z: 0 };
    const incline = grade.x * Math.sin(a) - grade.z * Math.cos(a);
    const traction = (w.weather === "Rain" ? 0.75 : 1) * (sand ? 0.92 : 1);
    speed *= clamp(1 - incline * 0.47, 0.42, 1.13) * Math.min(1, m);
    approach(
      p,
      Math.sin(a) * speed,
      -Math.cos(a) * speed,
      (m ? (dog ? 20 : 18) : 23) * traction * dt,
    );
  } else {
    // Preserve takeoff momentum. Steering in air is a small correction.
    if (m) approach(p, Math.sin(a) * speed, -Math.cos(a) * speed, 2.3 * dt);
    p.vx *= Math.exp(-0.06 * dt);
    p.vz *= Math.exp(-0.06 * dt);
  }
  if (input.jump && previous && p.energy > 2 && !swim) {
    p.vy = s.jump;
    p.grounded = false;
  }
  const flying = bird && (input.up || !p.grounded);
  if (flying) {
    p.vy +=
      ((input.up && !p.exhausted && p.y < 120 ? 5 : input.down ? -7 : -0.48) -
        p.vy) *
      blend;
    if (input.up && !p.exhausted) p.grounded = false;
  }
  p.climb = false;
  const canClimb = kind === "cat" && input.up && !p.exhausted && m;
  for (const k of ["x", "z"]) {
    const v = k === "x" ? "vx" : "vz";
    if (!p[v] && !(canClimb && wasClimbing)) continue;
    const x = p.x + (k === "x" ? p.vx * dt : 0),
      z = p.z + (k === "z" ? p.vz * dt : 0);
    const h = support(w, x, z, p.y, pad);
    if (h <= p.y + (wasClimbing ? 0.085 : 0.14)) p[k] = k === "x" ? x : z;
    else {
      if (canClimb && p[v] && surface(w, x, z, p.y, pad) > p.y + 0.085) {
        p.climb = true;
        p.vy = 3.65;
        p.grounded = false;
      }
      p[v] = 0;
    }
  }
  if (wasClimbing && !p.climb) p.vy = Math.min(0, p.vy);
  const floor = support(w, p.x, p.z, p.y, pad);
  if (!bird && floor < water && p.y < 0.035) {
    if (!swim) p.splash = clamp(Math.abs(p.vy) * 0.12 + 0.26);
    p.swimming = true;
    const buoyancy = water + 0.018 * Math.sin(w.time * 4.1);
    p.vy = clamp(p.vy + (76 * (buoyancy - p.y) - 13 * p.vy) * dt, -1.65, 1.9);
    p.y = Math.max(floor, p.y + p.vy * dt);
    p.grounded = false;
    return;
  }
  p.swimming = false;
  if (!p.climb && !flying) {
    p.y += p.vy * dt - 0.5 * gravity * dt * dt;
    p.vy -= gravity * dt;
  } else p.y += p.vy * dt;
  // Follow small downhill changes without repeatedly taking off and landing.
  if (
    p.y <= floor ||
    ((previous || swim) && !flying && p.vy <= 0 && p.y - floor < 0.118)
  ) {
    if (!previous && !swim) p.landing = clamp((-p.vy - 1.4) / 7.7);
    p.y = floor;
    p.vy = 0;
    p.grounded = true;
  } else p.grounded = false;
  if (bird && p.y < water) {
    p.y = water;
    p.vy = 0;
    p.grounded = true;
  }
}
