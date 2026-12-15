import * as T from "three";
import { ground, random } from "./world.js";
import { slope, gravity } from "./physics.js";

// Contact decals stay tangent to the ground. Each mark has a raised light
// edge and recessed heel and toe pads. The oldest slot is recycled first.
export function footprints(scene, w) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d");
  function pad(x, y, a, b, r) {
    for (const [offset, color] of [
      [4, "#ffe89873"],
      [-2, "#3c2119ae"],
      [0, "#754529b8"],
    ]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(x, y + offset, a, b, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  pad(64, 82, 29, 21, 0);
  for (const s of [-1, 1]) {
    pad(64 + s * 35, 52, 10, 15, s * 0.52);
    pad(64 + s * 12, 34, 10, 16, s * 0.21);
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const mat = new T.MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
    opacity: 0.57,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const prints = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    mat,
    80,
  );
  const spots = [],
    o = new T.Object3D(),
    normal = new T.Vector3(),
    up = new T.Vector3(0, 1, 0);
  prints.frustumCulled = false;
  prints.count = 0;
  scene.add(prints);
  const r = random(w.seed),
    particles = [],
    coords = new Float32Array(3 * 125),
    g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(coords, 3));
  const spray = new T.Points(
    g,
    new T.PointsMaterial({
      color: 0xffce8f,
      size: 0.018,
      opacity: 0.52,
      transparent: true,
      depthWrite: false,
    }),
  );
  spray.frustumCulled = false;
  scene.add(spray);
  function puff(x, y, z, n, s) {
    for (let i = 0; i < n && particles.length < 125; i++) {
      const a = r() * 6.283,
        d = r() * s;
      particles.push({
        x,
        y,
        z,
        vx: Math.cos(a) * d,
        vy: (0.35 + r()) * s,
        vz: Math.sin(a) * d,
        bottom: y - 0.02,
      });
    }
  }
  let splash = 0,
    landing = 0;
  return {
    stamp(x, z, yaw, speed) {
      const y = ground(x, z, w.seed);
      if (y < 0.015) return;
      if (spots.length === 80) spots.shift();
      spots.push({ x, y, z, yaw, angle: slope(w, x, z), time: w.time });
      if (speed > 2.2 && w.weather !== "Rain")
        puff(x, y + 0.03, z, 4, Math.min(speed * 0.16, 0.9));
    },
    update(dt) {
      const p = w.p;
      if (p.splash > splash) puff(p.x, 0.026, p.z, 64, 1.9 * p.splash);
      if (
        p.landing > landing &&
        w.weather !== "Rain" &&
        Math.abs(p.y - ground(p.x, p.z, w.seed)) < 0.08
      )
        puff(p.x, p.y + 0.04, p.z, 29, 1.25 * p.landing);
      splash = p.splash || 0;
      landing = p.landing || 0;
      if (p.swimming && r() < dt * 24)
        puff(
          p.x + (r() - 0.5) * 0.26,
          0.016,
          p.z + (r() - 0.5) * 0.26,
          4,
          0.63,
        );
      spray.material.color.set(p.swimming ? 0xc8ebf0 : 0xedbc83);
      for (let i = particles.length - 1; i >= 0; i--) {
        const a = particles[i];
        a.x += a.vx * dt;
        a.y += a.vy * dt;
        a.z += a.vz * dt;
        a.vy -= gravity * dt;
        if (a.y < a.bottom) particles.splice(i, 1);
      }
      particles.forEach((v, i) =>
        g.attributes.position.setXYZ(i, v.x, v.y, v.z),
      );
      g.attributes.position.needsUpdate = true;
      g.setDrawRange(0, particles.length);
      const ttl = w.weather === "Rain" ? 6 : 38;
      while (spots.length && w.time - spots[0].time > ttl) spots.shift();
      prints.count = spots.length;
      for (const [i, a] of spots.entries()) {
        const scale =
          (w.animal === "cat" ? 0.075 : 0.109) *
          Math.min(1, (ttl - (w.time - a.time)) * 0.82);
        o.position.set(a.x, a.y + 0.006, a.z);
        o.quaternion.setFromUnitVectors(
          up,
          normal.set(-a.angle.x, 1, -a.angle.z).normalize(),
        );
        o.rotateY(-a.yaw);
        o.scale.setScalar(scale);
        o.updateMatrix();
        prints.setMatrixAt(i, o.matrix);
      }
      prints.instanceMatrix.needsUpdate = true;
    },
  };
}
