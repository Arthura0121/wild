import * as T from "three";
import { random, ground, clamp, distance } from "./world.js";
import { flutter } from "./audio.js";

// The flocks are local scenery. They share one draw call including the
// articulated necks and wings, and can react to players in a private room.
export function doves(scene, w) {
  const rand = random(w.seed + 58),
    roosts = [];
  for (const [x, z, count] of [
    [0, 1.12, 4],
    [0, -1.8, 5],
    [-3, -35, 6],
    [-19, 24, 6],
    [8, -4, 5],
  ]) {
    const roof = z > 1 && z < 2;
    const birds = Array.from({ length: count }, (_, i) => {
      const px = roof
        ? (i < 2 ? -1 : 1) * (0.69 + (i % 2) * 0.53)
        : x + rand() * 2.35 - 1.175;
      const pz = roof ? z : z + rand() * 1.3 - 0.65;
      return {
        x: px,
        y: roof ? 6.01 : ground(px, pz, w.seed),
        z: pz,
        phase: rand() * 6.28,
        dir: rand() * 6.28,
        grey: rand() > 0.54,
        delay: rand() * 0.23,
        span: 4 + rand() * 3,
        side: Math.sign(px - x) || 1,
      };
    });
    roosts.push({ x, z, roof, birds, y: birds[0].y, start: -100 });
  }
  const flock = new T.InstancedMesh(
    new T.SphereGeometry(1, 15, 10),
    new T.MeshStandardMaterial({ roughness: 0.87 }),
    320,
  );
  flock.material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 birdLocal;varying vec3 shape;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n birdLocal=position;shape=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));",
      );
    shader.fragmentShader =
      "varying vec3 birdLocal;varying vec3 shape;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
     float fibers=sin(birdLocal.z*69.+sin(birdLocal.x*38.));
     if(shape.x>.084){
       float bars=smoothstep(.48,.94,cos(birdLocal.x*17.))*smoothstep(.06,.36,abs(birdLocal.x));
       diffuseColor.rgb*=1.-.47*bars+.13*fibers;
     }else if(shape.y>.062&&shape.x<.055){
       diffuseColor.rgb*=vec3(.77,1.14,1.29)+.18*sin(birdLocal.x*8.+birdLocal.z*4.);
     }else diffuseColor.rgb*=1.+.084*fibers;
    `,
      );
  };
  flock.frustumCulled = false;
  flock.castShadow = flock.receiveShadow = true;
  scene.add(flock);
  const root = new T.Object3D(),
    bone = new T.Object3D(),
    color = new T.Color();
  const draw = (c, x, y, z, a, b, d, roll = 0, tilt = 0, yaw = 0) => {
    bone.position.set(x, y, z);
    bone.scale.set(a, b, d);
    bone.rotation.set(tilt, yaw, roll);
    bone.updateMatrix();
    bone.matrix.premultiply(root.matrix);
    flock.setMatrixAt(flock.count, bone.matrix);
    flock.setColorAt(flock.count++, color.set(c));
  };
  function bird(q, r) {
    const t = w.time,
      phase = q.phase;
    const u = clamp((t - r.start - q.delay) / 8.5);
    const arc = Math.PI * 2 * u;
    const lift = Math.sin(arc * 0.5);
    const flying = clamp(lift * 12);
    const flap = Math.sin(t * 29 + phase);
    const turn = Math.sin(arc);
    const x = q.x + q.side * q.span * (1 - Math.cos(arc));
    const z = q.z - q.span * 1.26 * turn;
    const y = q.y + lift * (9 + q.span * 0.55) + 0.045 * flap * flying;
    root.position.set(x, y + 0.102, z);
    root.rotation.order = "YXZ";
    const yaw = Math.atan2(q.side * turn, -1.26 * Math.cos(arc));
    root.rotation.set(
      -0.34 * flying * Math.cos(arc * 0.5),
      yaw +
        Math.atan2(Math.sin(q.dir - yaw), Math.cos(q.dir - yaw)) * (1 - flying),
      q.side * flying * 0.25,
    );
    root.updateMatrix();
    const plumage = q.grey ? 0x918e86 : 0xe3dccc,
      neck = q.grey ? 0x475252 : 0xe6ddd1;
    const peck = (1 - flying) * Math.max(0, Math.sin(t * 3 + phase)) ** 5;
    draw(plumage, 0, 0, 0, 0.066, 0.072, 0.15, 0, -0.24 + peck * 0.57);
    draw(
      neck,
      0,
      0.064 - peck * 0.105,
      0.081 + peck * 0.034,
      0.048,
      0.077,
      0.049,
      0,
      0.43 + peck,
    );
    draw(
      neck,
      0,
      0.125 - peck * 0.173,
      0.107 + peck * 0.062,
      0.042,
      0.046,
      0.055,
    );
    draw(
      0x342821,
      0,
      0.113 - peck * 0.187,
      0.16 + peck * 0.054,
      0.013,
      0.013,
      0.037,
      0,
      peck * 0.67,
    );
    draw(
      q.grey ? 0x454546 : 0xccc5b7,
      0,
      -0.025,
      -0.146,
      0.048,
      0.013,
      0.105,
      0,
      -0.21,
    );
    for (const s of [-1, 1]) {
      draw(
        0x151318,
        s * 0.039,
        0.137 - peck * 0.173,
        0.12 + peck * 0.062,
        0.008,
        0.008,
        0.008,
      );
      if (flying < 0.7)
        draw(0xad6653, s * 0.026, -0.073, 0.008, 0.007, 0.036, 0.008);
      const angle = (flap * 1.08 + 0.18) * flying;
      draw(
        plumage,
        s * (0.053 + 0.11 * Math.cos(angle) * flying),
        0.014 + Math.sin(angle) * 0.11 * flying,
        -0.034,
        0.119 + 0.029 * flying,
        0.021,
        0.047 + 0.026 * flying,
        angle * s,
        0,
        s * (1 - flying) * 1.43,
      );
      if (flying > 0.1)
        draw(
          q.grey ? 0x505154 : 0xd5c9bc,
          s * (0.053 + 0.245 * Math.cos(angle) * flying),
          0.014 + 0.245 * Math.sin(angle) * flying,
          -0.077,
          0.087 * flying,
          0.016,
          0.069,
          angle * s,
          0,
          0.43 * s,
        );
    }
  }
  return (peers) => {
    flock.count = 0;
    for (const r of roosts) {
      if (distance(w.p, r) > 44) continue;
      const close = (p) =>
        Math.abs(p.y - r.y) < 1.8 &&
        distance(p, r) < (p.stalk ? 0.67 : r.roof ? 1.02 : 2.35);
      if (
        w.time - r.start > 8.8 &&
        (close(w.p) ||
          Array.from(peers.values()).some(close) ||
          (w.callUntil > w.time + 2.3 && distance(w.p, r) < 8))
      ) {
        r.start = w.time;
        flutter();
      }
      for (const q of r.birds) bird(q, r);
    }
    flock.instanceMatrix.needsUpdate = true;
    if (flock.instanceColor) flock.instanceColor.needsUpdate = true;
  };
}
