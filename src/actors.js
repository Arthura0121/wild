import { linen, joinParts } from "./linen.js";
import { flightFeathers, mantle, wildlifeMotion } from "./plumage.js";
import { bindAnimal, animateQuadruped } from "./gait.js";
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
            bindAnimal(geo, points, hound);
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
function winged(root, id, hero) {
  const core = joint(root, 0, 0.19, 0);
  if (hero) mantle(core);
  else part(core, 0x584d42, 0, 0, 0, 0.094, 0.086, 0.24);
  part(core, 0x332e2a, 0, 0.044, 0.194, 0.074, 0.079, 0.084);
  part(core, 0xc79544, 0, 0.035, 0.27, 0.03, 0.025, 0.046);
  if (!hero) part(core, 0x45382c, 0, 0.005, -0.243, 0.082, 0.016, 0.2);
  if (!hero) part(core, 0xd8c3a3, 0, -0.04, 0.081, 0.078, 0.061, 0.157);
  for (const s of [-1, 1]) {
    if (hero) {
      part(core, 0xe8cc90, 0.043 * s, 0.012, 0.201, 0.031, 0.043, 0.059);
      part(core, 0x24252a, 0.057 * s, 0.031, 0.227, 0.018, 0.048, 0.018);
      part(core, 0x393639, 0, 0.019, 0.294, 0.014, 0.029, 0.016);
      part(core, 0xffffec, 0.077 * s, 0.068, 0.237, 0.003, 0.003, 0.004);
    }
    part(core, 0xe1ae49, 0.059 * s, 0.06, 0.228, 0.018, 0.015, 0.023);
    part(core, 0x120f0c, 0.069 * s, 0.06, 0.23, 0.01, 0.012, 0.012);
    part(core, 0xc69848, 0.045 * s, -0.108, -0.013, 0.014, 0.016, 0.055);
  }
  const wings = [];
  for (const s of [-1, 1]) {
    const wing = joint(core, 0, 0.025, 0);
    const wrist = joint(wing, 0.3 * s, 0, 0);
    wings.push({ wing, wrist, s });
    if (hero) {
      part(wing, 0x4d4c49, 0.166 * s, 0.013, 0.044, 0.172, 0.026, 0.065);
      flightFeathers(core, wing, wrist, s);
      continue;
    }
    part(wing, 0x654f39, 0.183 * s, 0, 0.02, 0.218, 0.033, 0.126);
    for (let j = 0; j < 6; j++) {
      const feather = part(
        wrist,
        j % 2 ? 0x372e28 : 0x493b2e,
        (0.06 + j * 0.021) * s,
        -0.012,
        0.073 - j * 0.044,
        0.245,
        0.017,
        0.038,
      );
      feather.rotation.y = (0.25 + j * 0.041) * s;
    }
  }
  let lastYaw,
    stroke = 0,
    fold = 0,
    phase = id * 2.4;
  return (t, dt, speed, p) => {
    const f = 1 - Math.exp(-dt * 9),
      dy = p.yaw - (lastYaw ?? p.yaw);
    lastYaw = p.yaw;
    const turn = clamp(
      (Math.atan2(Math.sin(dy), Math.cos(dy)) * 0.23) / Math.max(0.015, dt),
      -0.84,
      0.84,
    );
    const dive = clamp(-(p.vy || 0) / 6);
    const beat = clamp(0.5 + Math.sin(t * 1.47 + id * 5.12) * 1.95);
    stroke +=
      ((p.grounded ? 0 : p.vy > 1 ? 0.81 : (0.045 + 0.55 * beat) * (1 - dive)) -
        stroke) *
      f;
    fold += ((p.grounded ? 1 : dive * 0.55) - fold) * f;
    phase += dt * (10 + stroke * 6 + (id % 5) * 0.47);
    for (const { wing, wrist, s } of wings) {
      wing.rotation.y = s * (0.05 + 1.3 * fold);
      wing.scale.x = 1 - 0.51 * fold;
      wing.rotation.z = s * (0.12 + stroke * Math.sin(phase) - fold * 0.38);
      wrist.rotation.z = s * (stroke * 0.57 * Math.sin(phase - 1.5) - 0.11);
      wrist.rotation.y =
        s * (fold * 0.43 + 0.19 * stroke * (1 + Math.cos(phase)));
    }
    core.position.y = 0.19 - 0.033 * stroke * Math.sin(phase - 0.35);
    core.rotation.z += ((p.grounded ? 0 : turn) - core.rotation.z) * f;
    core.rotation.x +=
      (-(p.vy || 0) * 0.068 +
        0.032 * stroke * Math.cos(phase) -
        core.rotation.x) *
      f;
  };
}
function person(root, id, role) {
  const seller = role === "seller",
    porter = role === "porter";
  const head = new T.Group();
  root.add(head);
  head.position.y = 1.46;
  const face = (color, x, y, z, ...dims) =>
    part(head, color, x, y - 1.46, z, ...dims);
  root.rotation.order = "YXZ";
  const skin = [0x834725, 0x9a5430, 0x69371e][id % 3],
    cloth = [0xe6c49d, 0x49716f, 0xefdab1, 0xb57544][id % 4];
  root.scale.setScalar(0.94 + 0.028 * (id % 4));
  face(skin, 0, 1.59, -0.006, 0.099, 0.117, 0.11);
  face(skin, 0, 1.535, 0.029, 0.079, 0.074, 0.084);
  face(skin, 0, 1.493, 0.06, 0.052, 0.039, 0.053);
  face(0x2d1e18, 0, 1.64, -0.018, 0.113, 0.105, 0.127);
  for (const s of [-1, 1]) {
    face(skin, 0.098 * s, 1.565, 0, 0.017, 0.031, 0.02);
    face(skin, 0.046 * s, 1.555, 0.071, 0.044, 0.033, 0.033);
    face(0x251811, 0.036 * s, 1.59, 0.099, 0.019, 0.006, 0.005);
    face(0xbc9b7b, 0.036 * s, 1.591, 0.102, 0.014, 0.0037, 0.003);
    face(0x100b06, 0.036 * s, 1.591, 0.105, 0.005, 0.004, 0.004);
    face(0xb3924b, 0.099 * s, 1.539, 0.002, 0.009, 0.017, 0.008);
    if (id % 2) face(0x22201e, 0.073 * s, 1.568, -0.046, 0.039, 0.143, 0.067);

    face(0x412315, 0.042 * s, 1.614, 0.101, 0.028, 0.005, 0.005);
  }
  face(skin, 0, 1.572, 0.106, 0.013, 0.041, 0.021).rotation.x = -0.19;
  face(skin, 0, 1.553, 0.115, 0.021, 0.012, 0.015);
  face(0x542718, 0, 1.528, 0.112, 0.027, 0.005, 0.009);
  if (id % 3 !== 1) {
    for (let j = 0; j < 4; j++)
      face(
        j === 0 ? 0xc3955a : 0xe6cfab,
        0,
        1.65 + 0.022 * j,
        -0.012,
        0.117 - j * 0.003,
        0.035,
        0.141 - j * 0.004,
      ).rotation.z = 0.09 * Math.sin(j);
  }
  part(root, skin, 0, 1.442, 0, 0.066, 0.099, 0.066);
  const garment = linen(root, id, cloth);
  for (let j = 0; j < 4; j++)
    part(
      root,
      j % 2 ? 0x926427 : 0x23666c,
      0,
      1.435 - j * 0.015,
      0.005,
      0.112 + 0.026 * j,
      0.026,
      0.122 + 0.012 * j,
    );
  part(root, 0x99592b, 0.064, 1.007, 0.138, 0.046, 0.036, 0.023);
  if (porter) {
    part(root, 0xad6039, 0, 1.14, 0.283, 0.166, 0.188, 0.168);
    part(root, 0xe7a458, 0, 1.24, 0.283, 0.151, 0.018, 0.154);
    part(root, 0x8c472c, 0, 1.355, 0.283, 0.087, 0.063, 0.086);
    part(root, 0xab6439, 0, 1.413, 0.283, 0.105, 0.025, 0.103);
  }
  const limbs = [];
  for (const s of [-1, 1]) {
    const a = joint(root, s * 0.209, 1.36, 0),
      l = joint(root, s * 0.09, 0.62, 0);
    const elbow = joint(a, 0, -0.309, 0.006),
      knee = joint(l, 0, -0.269, 0);
    part(a, skin, 0, -0.141, 0, 0.055, 0.195, 0.058);
    part(a, cloth, 0, -0.009, 0, 0.069, 0.102, 0.084);
    part(a, 0xad8044, 0, -0.221, 0, 0.064, 0.029, 0.066);
    part(elbow, skin, 0, -0.112, 0, 0.047, 0.172, 0.045);
    part(elbow, skin, 0, -0.282, 0, 0.045, 0.076, 0.044);
    part(elbow, skin, -s * 0.033, -0.284, 0.023, 0.017, 0.039, 0.017);
    for (let j = 0; j < 4; j++)
      part(
        elbow,
        skin,
        0.007 * s,
        -0.339,
        j * 0.019 - 0.031,
        0.014,
        0.048 - 0.003 * j,
        0.012,
      );
    part(l, skin, 0, -0.15, 0, 0.073, 0.164, 0.074);
    part(knee, skin, 0, -0.132, 0, 0.061, 0.178, 0.059);
    part(knee, skin, 0, -0.303, 0.037, 0.062, 0.049, 0.114);
    part(knee, 0x774d28, 0, -0.338, 0.037, 0.065, 0.017, 0.122);
    part(knee, 0x805128, 0, -0.299, 0.076, 0.066, 0.024, 0.017);
    limbs.push({ a, l, elbow, knee, s });
  }
  joinParts(root, orb);
  let phase = id,
    work = 0,
    watch = 0;
  return (t, dt, speed, p) => {
    const stride = Math.min(speed, 1.36);
    phase += dt * stride * 5.23;
    garment.rotation.y =
      0.088 * Math.sin(phase) * stride + 0.024 * Math.sin(t * 1.61 + id);
    const f = 1 - Math.exp(-dt * 5);
    work += ((p.work && seller ? 1 : 0) - work) * f;
    watch += ((p.watch ? 1 : 0) - watch) * f;
    head.rotation.y = 0.31 * Math.sin(t * 1.4 + id) * (1 - watch);
    head.rotation.x = 0.12 + 0.54 * watch + 0.34 * work;
    root.position.y += 0.027 * Math.sin(phase * 2) * stride;
    root.rotation.z =
      0.012 * Math.sin(t * 2.16 + id) + 0.024 * Math.cos(phase) * stride;
    for (const { a, l, elbow, knee, s } of limbs) {
      const beat = s * Math.sin(phase);
      const reach = work * (0.55 + 0.42 * Math.sin(t * 2.4 + id + s));
      l.rotation.x = beat * 0.36 * stride;
      knee.rotation.x = Math.max(0, s * Math.cos(phase)) * 0.52 * stride;
      a.rotation.x = porter ? -0.29 : -beat * 0.32 * stride - 0.74 * reach;
      elbow.rotation.x = porter ? -1.39 : -0.16 - 0.86 * reach;
      elbow.rotation.y = porter ? -s * 0.23 : 0;
      a.rotation.z = s * (0.07 + reach * 0.1);
    }
  };
}
export function actor(scene, kind, id = 0, role, options = {}) {
  const root = new T.Group();
  scene.add(root);
  let animate = () => {},
    last,
    yaw;
  async function init() {
    if (kind === "falcon") animate = winged(root, id, options.hero);
    else if (kind === "human") animate = person(root, id, role);
    else {
      const model = await load(kind);
      if (!root.parent) return;
      if (["cat", "hound"].includes(kind))
        animate = animateQuadruped(root, kind, model, options);
      else {
        const m = new T.Mesh(model.geo, model.mat),
          s = kind === "rat" ? 2.4 : 1.69;
        m.position.y = -model.geo.boundingBox.min.y * s;
        m.scale.setScalar(s);
        m.castShadow = true;
        root.add(m);
        animate = wildlifeMotion(m, kind, id);
      }
    }
  }
  return {
    root,
    ready: init(),
    move(p, dt, t) {
      root.position.set(p.x, p.y, p.z);
      const change = p.yaw - (yaw ?? p.yaw);
      yaw =
        (yaw ?? p.yaw) +
        Math.atan2(Math.sin(change), Math.cos(change)) *
          (1 - Math.exp(-dt * 21));
      root.rotation.y = Math.PI - yaw;
      const actual =
        last && dt > 0
          ? Math.min(18, Math.hypot(p.x - last.x, p.z - last.z) / dt)
          : 0;
      last = { x: p.x, z: p.z };
      animate(t, dt, p.climb ? 3 : actual, p);
    },
    dispose() {
      scene.remove(root);
      root.traverse((m) => {
        m.userData.cleanup?.();
        m.userData.removeCoat?.();
        m.skeleton?.dispose();
        if (kind === "human" && m.geometry && m.geometry !== orb)
          m.geometry.dispose();
      });
    },
  };
}
