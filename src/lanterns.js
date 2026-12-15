import * as T from "three";
import { clamp, random, ground } from "./world.js";

export function lanterns(scene, w, level) {
  const lamps = [],
    flames = [],
    stick = new T.CylinderGeometry(0.025, 0.04, 1, 9);
  const bowl = new T.CylinderGeometry(0.152, 0.077, 0.125, 18);
  const dark = new T.MeshStandardMaterial({ color: 0x503721 }),
    brass = new T.MeshStandardMaterial({ color: 0xb2773a, metalness: 0.25 });
  const flame = new T.SphereGeometry(0.069, 9, 7);
  const fire = new T.MeshBasicMaterial({ color: new T.Color(7, 2.75, 0.6) });
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 96;
  const ctx = canvas.getContext("2d"),
    gradient = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  gradient.addColorStop(0, "#ffe698");
  gradient.addColorStop(0.105, "#ffb44cd9");
  gradient.addColorStop(0.32, "#f67c2a43");
  gradient.addColorStop(1, "#ff791000");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 96, 96);
  const glow = new T.SpriteMaterial({
    map: new T.CanvasTexture(canvas),
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
  });
  const rand = random(w.seed);
  const parts = [];
  function add(x, y, z, h) {
    const lamp = new T.Group();
    lamp.position.set(x, y + h, z);
    const pole = new T.Mesh(stick, dark);
    pole.scale.y = h;
    pole.position.y = -h / 2;
    const pot = new T.Mesh(bowl, brass);
    const light = new T.Mesh(flame, fire);
    light.position.y = 0.142;
    const halo = new T.Sprite(glow);
    halo.scale.setScalar(1.42);
    halo.position.y = 0.15;
    lamp.add(pole, pot, light, halo);
    lamps.push(lamp);
    flames.push([light, halo]);
    scene.add(lamp);
  }
  for (const b of w.blocks) {
    if (b.type === "house" && rand() > 0.45)
      add(b.x + 1, b.y, b.z + 1.34, 0.54);
    if (b.type === "stall")
      add(
        b.x - Math.sign(b.x) * 1.26,
        ground(b.x, b.z, w.seed),
        b.z + 1.42,
        1.33,
      );
  }
  for (const z of [-32, -39, -45, -52])
    for (const side of [-1, 1]) add(-3 + side * 2.39, 1.2, z, 1.9);
  // Only the closest sources need real point lights.
  for (let i = 0; i < (level ? 4 : 1); i++) {
    const bulb = new T.PointLight(0xff9b42, 0, 6.2, 1.74);
    scene.add(bulb);
    parts.push(bulb);
  }
  const flecks = new Float32Array(540);
  for (let i = 0; i < flecks.length; i++) flecks[i] = rand() * 16 - 8;
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.BufferAttribute(flecks, 3));
  const dust = new T.Points(
    geo,
    new T.PointsMaterial({
      color: 0xffd98a,
      size: 0.015,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  scene.add(dust);
  let timer = 0;
  return (dt, camera) => {
    const night = clamp((0.26 - Math.sin(((w.hour - 6) * Math.PI) / 12)) * 4);
    const t = w.time;
    glow.opacity = night * 0.89;
    for (let i = 0; i < flames.length; i++) {
      const [spark, halo] = flames[i];
      spark.visible = halo.visible = night > 0.04;
      spark.scale.set(
        0.69,
        night *
          (1.49 + 0.35 * Math.sin(19 * t + i) + 0.26 * Math.sin(31 * t - i)),
        0.74,
      );
      spark.rotation.z = 0.18 * Math.sin(15 * t + i);
    }
    timer -= dt;
    if (timer <= 0) {
      for (const lamp of lamps)
        lamp.visible = lamp.position.distanceToSquared(camera.position) < 2000;
      lamps.sort(
        (a, b) =>
          a.position.distanceToSquared(camera.position) -
          b.position.distanceToSquared(camera.position),
      );
      timer = 0.3;
    }
    parts.forEach((lamp, i) => {
      const next = lamps[i].position;
      lamp.position.copy(next);
      lamp.position.y += 0.21;
      lamp.intensity = night * (5.7 + 0.53 * Math.cos(t * 18 + i));
    });
    const dx = dust.position.x - camera.position.x,
      dy = dust.position.y - camera.position.y,
      dz = dust.position.z - camera.position.z;
    dust.position.copy(camera.position);
    for (let i = 0; i < flecks.length; i += 3) {
      flecks[i] += dt * (0.23 + 0.115 * Math.sin(t + i));
      flecks[i + 1] += dt * 0.096 * Math.cos(t * 1.4 + i);
      flecks[i] += dx;
      flecks[i + 1] += dy;
      flecks[i + 2] += dz;
      for (let j = i; j < i + 3; j++)
        flecks[j] -= 16 * Math.floor((flecks[j] + 8) / 16);
    }
    dust.geometry.attributes.position.needsUpdate = true;
  };
}
