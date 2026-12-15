import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { clamp } from "./world.js";
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const assets = new Map();
async function load(kind) {
  if (!assets.has(kind))
    assets.set(
      kind,
      loader
        .loadAsync("./" + kind + ".glb")
        .then((file) => {
          file.scene.updateMatrixWorld();
          let mesh;
          file.scene.traverse((o) => {
            if (o.isMesh) mesh = o;
          });
          const geo = mesh.geometry.clone(),
            p = geo.attributes.position,
            points = [];
          for (let i = 0; i < p.count; i++)
            points.push(
              new T.Vector3()
                .fromBufferAttribute(p, i)
                .applyMatrix4(mesh.matrixWorld),
            );
          // Keep dequantized positions separate from the compact attributes.
          if (kind === "cat")
            for (const point of points) {
              const t = clamp((-point.z - 0.65) / 0.31);
              point.z -= t * 0.53;
              point.y += t * t * 0.24;
              point.x += t * t * 0.12;
            }
          geo.setAttribute(
            "position",
            new T.Float32BufferAttribute(
              points.flatMap((p) => p.toArray()),
              3,
            ),
          );
          const hound = kind === "hound";
          if (kind === "cat" || hound) {
            const joints = [],
              weights = [];
            for (const { x, y, z } of points) {
              const rear = z < 0.06;
              const tail = hound
                ? z < -0.657 && y > -0.5
                : z < -0.551 + Math.min(0, y) * 0.11;
              const head = z > 0.24 && y > 0.23;
              const leg = 3 + (rear ? 4 : 0) + (x > 0 ? 2 : 0);
              if (tail || head) {
                const t = tail
                  ? clamp((-0.565 - z) * 8)
                  : clamp((y - 0.23) * 4.8);
                joints.push(0, head ? 1 : 2, 0, 0);
                weights.push(1 - t, t, 0, 0);
              } else {
                const factor =
                  clamp((0.12 - y) * 2.42) *
                  clamp((Math.abs(z - 0.02) - 0.06) * 9);
                const lower = clamp((-0.35 - y) * 5);
                joints.push(0, leg, leg + 1, 0);
                weights.push(
                  1 - factor,
                  factor * (1 - lower),
                  factor * lower,
                  0,
                );
              }
            }
            geo.setAttribute(
              "skinIndex",
              new T.Uint16BufferAttribute(joints, 4),
            );
            geo.setAttribute(
              "skinWeight",
              new T.Float32BufferAttribute(weights, 4),
            );
          }
          geo.computeBoundingBox();
          geo.computeBoundingSphere();
          return { geo, mat: mesh.material };
        })
        .catch((e) => {
          assets.delete(kind);
          throw e;
        }),
    );
  return assets.get(kind);
}
function joint(parent, x, y, z) {
  const bone = new T.Bone();
  parent.add(bone);
  bone.position.set(x, y, z);
  return bone;
}
function quadruped(root, kind, { geo, mat }) {
  const dog = kind === "hound",
    size = dog ? 0.485 : 0.294;
  const m = new T.SkinnedMesh(geo, mat);
  const body = joint(m, 0, 0, 0),
    head = joint(body, 0, 0.28, 0.46),
    tail = joint(body, 0, 0.08, -0.53);
  const bones = [body, head, tail];
  for (let i = 0; i < 4; i++) {
    const upper = joint(
      body,
      i % 2 ? 0.127 : -0.127,
      0.06,
      i >= 2 ? -0.36 : 0.46,
    );
    bones.push(upper, joint(upper, 0, -0.49, i >= 2 ? -0.1 : -0.04));
  }
  m.bind(new T.Skeleton(bones));
  m.frustumCulled = false;
  m.castShadow = m.receiveShadow = true;
  m.position.set(0, 0.865 * size, 0);
  m.scale.setScalar(size);
  root.add(m);
  let phase = 0,
    amount = 0;
  return (t, dt, speed, p) => {
    const pace = clamp(speed / (dog ? 3.5 : 2.65)),
      running = speed > (dog ? 5 : 4);
    phase += dt * Math.min(27, speed * (dog ? 4.6 : 6.7));
    amount += (pace - amount) * (1 - Math.exp(-12 * dt));
    const walk = 0.64 * amount + 0.05 * Math.min(1, speed);
    for (let i = 0; i < 4; i++) {
      const f =
        phase +
        (running
          ? (i % 2) * 0.71 + (i > 1 ? 3.11 : 0)
          : (i % 2) * Math.PI + (i > 1 ? 3.55 : 0));
      const lift = Math.max(0, Math.sin(f)) * amount,
        front = i < 2;
      bones[3 + i * 2].rotation.x =
        Math.cos(f) * walk + (front ? -0.23 : 0.2) * lift;
      bones[4 + i * 2].rotation.x = lift * (front ? 0.68 : -0.68);
    }
    body.position.y =
      0.012 * Math.sin(t * 2.7) +
      amount * (0.05 * Math.sin(phase * 2) - 0.044) -
      (p.stalk ? 0.27 : 0);
    body.rotation.x = p.climb
      ? -0.93
      : p.stalk
        ? 0.11
        : running
          ? Math.sin(phase) * 0.082
          : 0;
    head.rotation.x = 0.062 * Math.sin(t * 1.8) + (p.eating ? 0.81 : 0);
    head.rotation.y =
      0.37 * Math.sin(t * 0.74) * (1 - amount) +
      Math.sin(phase) * amount * 0.048;
    tail.rotation.y =
      0.5 + 0.49 * Math.sin(t * 1.9) + 0.19 * Math.sin(phase * 0.5);
    tail.rotation.x = 0.64 + 0.35 * Math.sin(t * 1.52) - 0.37 * amount;
  };
}
const materials = new Map(),
  orb = new T.SphereGeometry(1, 14, 10);
function part(parent, color, x, y, z, w, h, d) {
  if (!materials.has(color))
    materials.set(
      color,
      new T.MeshStandardMaterial({ color, roughness: 0.82 }),
    );
  const obj = new T.Mesh(orb, materials.get(color));
  obj.castShadow = true;
  obj.scale.set(w, h, d);
  obj.position.set(x, y, z);
  parent.add(obj);
  return obj;
}
function winged(root) {
  const core = joint(root, 0, 0.19, 0);
  part(core, 0x584d42, 0, 0, 0, 0.094, 0.086, 0.24);
  part(core, 0x332e2a, 0, 0.044, 0.194, 0.074, 0.079, 0.084);
  part(core, 0xc79544, 0, 0.035, 0.27, 0.03, 0.025, 0.046);
  part(core, 0x45382c, 0, 0.005, -0.243, 0.082, 0.016, 0.2);
  part(core, 0xd8c3a3, 0, -0.04, 0.081, 0.078, 0.061, 0.157);
  for (const s of [-1, 1]) {
    part(core, 0xe1ae49, 0.059 * s, 0.06, 0.228, 0.018, 0.015, 0.023);
    part(core, 0x120f0c, 0.069 * s, 0.06, 0.23, 0.01, 0.012, 0.012);
    part(core, 0xc69848, 0.045 * s, -0.108, -0.013, 0.014, 0.016, 0.055);
  }
  const wings = [];
  for (const s of [-1, 1]) {
    const wing = joint(core, 0, 0.025, 0);
    wings.push(wing);
    part(wing, 0x654f39, 0.183 * s, 0, 0.02, 0.218, 0.033, 0.126);
    for (let j = 0; j < 6; j++) {
      const feather = part(
        wing,
        j % 2 ? 0x372e28 : 0x493b2e,
        (0.36 + j * 0.021) * s,
        -0.012,
        0.073 - j * 0.044,
        0.245,
        0.017,
        0.038,
      );
      feather.rotation.y = (0.25 + j * 0.041) * s;
    }
  }
  return (t, dt, speed, p) => {
    const flap = p.grounded
      ? 0.16
      : Math.sin(t * 10) * (Math.sin(t * 1.9) > 0.15 || p.vy > 1 ? 0.62 : 0.07);
    for (const [i, wing] of wings.entries()) {
      wing.rotation.y = (i ? -1 : 1) * (p.grounded ? 1.32 : 0.05);
      wing.scale.x = p.grounded ? 0.58 : 1;
    }
    wings[0].rotation.z = flap - 0.13;
    wings[1].rotation.z = 0.13 - flap;
    core.rotation.x = -(p.vy || 0) * 0.062;
  };
}
function person(root, id) {
  const skin = [0x834725, 0x9a5430, 0x69371e][id % 3],
    cloth = [0xe6c49d, 0x49716f, 0xefdab1, 0xb57544][id % 4];
  part(root, skin, 0, 1.57, 0, 0.102, 0.14, 0.118);
  part(root, 0x2d1e18, 0, 1.64, -0.018, 0.113, 0.105, 0.127);
  for (const s of [-1, 1]) {
    part(root, skin, 0.098 * s, 1.565, 0, 0.017, 0.031, 0.02);
    part(root, 0x29160e, 0.043 * s, 1.592, 0.103, 0.016, 0.007, 0.009);
    part(root, 0x412315, 0.042 * s, 1.614, 0.101, 0.028, 0.005, 0.005);
  }
  part(root, skin, 0, 1.566, 0.111, 0.016, 0.028, 0.022);
  part(root, 0x542718, 0, 1.528, 0.11, 0.024, 0.004, 0.006);
  part(root, id % 2 ? 0xe7c489 : 0x986738, 0, 1.66, 0, 0.121, 0.032, 0.14);
  part(root, id % 2 ? 0xe8d5ac : 0xcbaf83, 0, 1.695, 0, 0.119, 0.066, 0.136);
  part(root, skin, 0, 1.433, 0, 0.073, 0.11, 0.072);
  part(root, id % 3 ? cloth : skin, 0, 1.18, 0, 0.2, 0.32, 0.141);
  const skirt = part(root, cloth, 0, 0.77, 0, 0.2, 0.37, 0.176);
  skirt.geometry = new T.CylinderGeometry(0.87, 1.29, 1.92, 12);
  part(root, 0x774028, 0, 1, 0, 0.193, 0.047, 0.16);
  const limbs = [];
  for (const s of [-1, 1]) {
    const a = joint(root, s * 0.209, 1.36, 0),
      l = joint(root, s * 0.09, 0.62, 0);
    part(a, 0xa67c39, 0, -0.49, 0, 0.052, 0.029, 0.059);
    part(a, skin, 0, -0.608, 0, 0.048, 0.077, 0.046);
    part(a, skin, 0, -0.28, 0, 0.059, 0.344, 0.06);
    part(l, skin, 0, -0.28, 0, 0.069, 0.326, 0.071);
    part(l, skin, 0, -0.574, 0.044, 0.062, 0.05, 0.115);
    limbs.push(a, l);
  }
  let phase = id;
  return (t, dt, speed) => {
    phase += dt * speed * 5;
    limbs.forEach(
      (o, i) =>
        (o.rotation.x =
          (i === 0 || i === 3 ? 1 : -1) * Math.sin(phase) * 0.32 * speed),
    );
  };
}
export function actor(scene, kind, id = 0) {
  const root = new T.Group();
  scene.add(root);
  let animate = () => {};
  async function init() {
    if (kind === "falcon") animate = winged(root);
    else if (kind === "human") animate = person(root, id);
    else {
      const model = await load(kind);
      if (!root.parent) return;
      if (["cat", "hound"].includes(kind))
        animate = quadruped(root, kind, model);
      else {
        const m = new T.Mesh(model.geo, model.mat),
          s = kind === "rat" ? 2.4 : 1.69;
        m.position.y = -model.geo.boundingBox.min.y * s;
        m.scale.setScalar(s);
        m.castShadow = true;
        root.add(m);
        animate = (t, dt, speed) => {
          m.rotation.y =
            0.086 * Math.sin(t * (kind === "rat" ? 19 : 4)) * speed;
          m.position.y =
            -model.geo.boundingBox.min.y * s + 0.008 * Math.sin(t * 23) * speed;
        };
      }
    }
  }
  return {
    root,
    ready: init(),
    move(p, dt, t) {
      root.position.set(p.x, p.y, p.z);
      root.rotation.y = Math.PI - p.yaw;
      animate(t, dt, p.speed ?? Math.hypot(p.vx, p.vz), p);
    },
    dispose() {
      scene.remove(root);
      root.traverse((m) => {
        m.skeleton?.dispose();
        if (kind === "human" && m.geometry && m.geometry !== orb)
          m.geometry.dispose();
      });
    },
  };
}
