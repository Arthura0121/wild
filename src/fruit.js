import { ground, clamp, shore } from "./world.js";
import { gravity, support, current, slope } from "./physics.js";
export const radius = 0.077;

// Windfalls stay at rest until something moves them. A sliding contact
// transfers its normal velocity to the fruit, with a small upward impulse.
export function scatter(w) {
  w.fruit ??= [
    [-1.28, -5.7],
    [-1.21, -5.91],
    [-1.14, -6.27],
    [-0.41, -6.87],
    [0.33, -10.42],
    [0.55, -10.53],
    [0.69, -10.28],
    [-0.81, -14.75],
    [1.15, -22.55],
    [8.28, -2.51],
    [8.58, -2.74],
  ].map(([x, z]) => ({
    x,
    z,
    y: ground(x, z, w.seed) + radius,
    vx: 0,
    vy: 0,
    vz: 0,
    rx: 0,
    rz: 0,
  }));
}
function push(a, b, width, speed, soft) {
  let x = b.x - a.x,
    z = b.z - a.z;
  const d = Math.hypot(x, z);
  if (d >= width || Math.abs(a.y - b.y) > width + 0.18) return;
  if (d < 0.00001) {
    x = 1;
    z = 0;
  } else {
    x /= d;
    z /= d;
  }
  const approach = (a.vx - b.vx) * x + (a.vz - b.vz) * z;
  const impulse = Math.max(0, approach) * (soft ? 0.67 : 1.29);
  const correction = (width - d) * (soft ? 0.5 : 1);
  b.x += x * correction;
  b.z += z * correction;
  b.vx += x * impulse;
  b.vz += z * impulse;
  if (soft) {
    a.x -= x * correction;
    a.z -= z * correction;
    a.vx -= x * impulse;
    a.vz -= z * impulse;
  } else b.vy += Math.min(1.56, impulse * 0.17 + Math.min(0.85, speed * 0.066));
}
export function roll(w, dt) {
  const { p, fruit } = w;
  if (!fruit) return;
  const speed = Math.hypot(p.vx, p.vz);
  for (const [i, f] of fruit.entries()) {
    push(p, f, (w.animal === "hound" ? 0.16 : 0.11) + radius, speed, false);
    for (let j = 0; j < i; j++)
      if (Math.abs(f.y - fruit[j].y) < radius * 2)
        push(fruit[j], f, radius * 2, 0, true);
    if (f.vx === 0 && f.vz === 0 && f.vy === 0 && f.y > 0) continue;
    const wet = f.y < radius && shore(f.x, f.z) < -0.12;
    if (wet) {
      const flow = current(f.x, f.z);
      f.vx += (flow.x - f.vx) * dt * 3.4;
      f.vz += (flow.z - f.vz) * dt * 3.4;
      f.vy += (-67 * f.y - 10 * f.vy) * dt;
    } else f.vy -= gravity * dt;
    const dx = clamp(f.vx * dt, -0.17, 0.17),
      dz = clamp(f.vz * dt, -0.17, 0.17);
    if (support(w, f.x + dx, f.z, f.y, radius) > f.y + 0.032) f.vx *= -0.44;
    else f.x += dx;
    if (support(w, f.x, f.z + dz, f.y, radius) > f.y + 0.032) f.vz *= -0.44;
    else f.z += dz;
    f.y += f.vy * dt;
    const base = ground(f.x, f.z, w.seed) + radius;
    if (f.y <= base) {
      f.y = base;
      f.vy = f.vy < -0.75 ? -f.vy * 0.32 : 0;
      const n = slope(w, f.x, f.z);
      f.vx -= (gravity * n.x * dt * 5) / 7;
      f.vz -= (gravity * n.z * dt * 5) / 7;
      const drag = Math.max(
        0,
        1 -
          ((w.weather === "Rain" ? 1.15 : 1.7) * dt) /
            Math.max(0.00001, Math.hypot(f.vx, f.vz)),
      );
      f.vx *= drag;
      f.vz *= drag;
    }
    f.rx = (f.rx + (f.vz * dt) / radius) % 6.283185;
    f.rz = (f.rz - (f.vx * dt) / radius) % 6.283185;
  }
}
