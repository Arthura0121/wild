import { ground } from "./world.js";
import { slope } from "./physics.js";
import { dress } from "./coat.js";
import * as T from "three";
import { clamp } from "./world.js";
const tau = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const tails = 7;
function isTail(v, dog) {
  return dog
    ? v.z < -0.637 && Math.abs(v.x) < 0.062
    : v.z < -0.55 + Math.min(v.y, 0) * 0.18;
}
// A four-paw hierarchy and a flexible tail fitted to each model's rest pose.
// Bones 0–2 follow the pelvis, shoulders and head. Each leg has two links and a paw.
export function bindAnimal(geo, points, dog) {
  const indices = [],
    weights = [];
  for (const v of points) {
    const { x, y, z } = v,
      rear = z < 0.04;
    const body = smooth((z + 0.26) / 0.58);
    if (isTail(v, dog)) {
      const u =
        clamp((-z - (dog ? 0.645 : 0.551)) / (dog ? 0.315 : 0.93)) * tails;
      const n = Math.floor(u);
      indices.push(n ? 14 + n : 0, 15 + Math.min(n, tails - 1), 0, 0);
      weights.push(1 - (u - n), u - n, 0, 0);
    } else if (z > 0.18 && y > 0.19) {
      const blend = smooth((y - 0.19) / 0.28) * smooth((z - 0.18) / 0.21);
      indices.push(1, 2, 0, 0);
      weights.push(1 - blend, blend, 0, 0);
    } else {
      const leg = 3 + (rear ? 6 : 0) + (x < 0 ? 3 : 0);
      const f =
        smooth((0.14 - y) / 0.48) * smooth((Math.abs(z - 0.02) - 0.05) / 0.18);
      const bend = smooth(((rear ? -0.325 : -0.27) - y) / 0.21);
      const paw = smooth((-0.655 - y) / 0.137);
      indices.push(rear ? 0 : 1, leg, leg + 1, leg + 2);
      weights.push(1 - f, f * (1 - bend), f * bend * (1 - paw), f * bend * paw);
      if (f === 0) {
        indices.splice(-4, 4, 0, 1, 0, 0);
        weights.splice(-4, 4, 1 - body, body, 0, 0);
      }
    }
  }
  geo.setAttribute("skinIndex", new T.Uint16BufferAttribute(indices, 4));
  geo.setAttribute("skinWeight", new T.Float32BufferAttribute(weights, 4));
}

// Constant backward velocity in stance keeps feet planted. Swing follows a
// cubic with matched endpoint velocity, so toe-off and touchdown are continuous.
export function strideAt(phase, stance, length) {
  let u = phase - Math.floor(phase);
  if (u < stance) return { z: (stance / 2 - u) * length, lift: 0, flex: 0 };
  const swing = (u - stance) / (1 - stance);
  return {
    z: (smooth(swing) - 0.5 * stance - swing * (1 - stance)) * length,
    lift: Math.sin(Math.PI * swing) ** 2,
    flex: Math.sin(tau * swing),
  };
}
function link(a, b, restA, restB, bone) {
  const angle = (p, q) => Math.atan2(q.z - p.z, p.y - q.y);
  bone.rotation.x = angle(restA, restB) - angle(a, b);
  bone.position.copy(a);
  bone.scale.y = clamp(a.distanceTo(b) / restA.distanceTo(restB), 0.82, 1.14);
}
export function animateQuadruped(root, kind, { geo, mat }, options = {}) {
  const dog = kind === "hound",
    size = dog ? 0.485 : 0.294;
  const mesh = new T.SkinnedMesh(geo, mat);
  const bones = [],
    rest = [];
  function add(x, y, z) {
    const bone = new T.Bone();
    mesh.add(bone);
    bone.position.set(x, y, z);
    bones.push(bone);
    rest.push(bone.position.clone());
  }
  add(0, 0.07, -0.34);
  add(0, 0.07, 0.365);
  add(0, 0.305, 0.463);
  for (let i = 0; i < 4; i++) {
    const x = (i % 2 ? -1 : 1) * (dog ? 0.095 : 0.126);
    const rear = i >= 2;
    add(x, 0.065, rear ? (dog ? -0.44 : -0.335) : dog ? 0.377 : 0.427);
    add(x, rear ? -0.43 : -0.38, rear ? (dog ? -0.531 : -0.413) : 0.382);
    add(x, -0.774, rear ? (dog ? -0.6 : -0.391) : 0.424);
  }
  for (let j = 0; j < tails; j++) {
    const u = (j + 1) / tails;
    add(
      dog ? 0 : 0.12 * u * u,
      dog ? -0.45 + 0.36 * (1 - u) ** 3 : 0.08 - 0.35 * Math.sin(u * 2.15),
      -(dog ? 0.645 + 0.315 * u : 0.551 + 0.93 * u),
    );
  }
  mesh.bind(new T.Skeleton(bones));
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.position.y = 0.867 * size;
  mesh.scale.setScalar(size);
  root.add(mesh);
  const coat = dress(mesh, bones[2], dog, options);
  const contact = [false, false, false, false];
  let swim = 0,
    pitch = 0,
    bank = 0;
  let phase = 0,
    amount = 0,
    crouch = 0,
    run = 0,
    air = 0,
    climb = 0,
    feed = 0,
    impact = 0,
    wasAir = false,
    turn = 0,
    lastYaw = 0;
  return (t, dt, speed, p) => {
    coat(t, p, dt);
    const blend = 1 - Math.exp(-dt * 14),
      moving = clamp(speed / (dog ? 2.5 : 1.43));
    const flight = p.grounded === false && !p.climb && !p.swimming;
    const w = options.world,
      yaw = Math.PI - root.rotation.y;
    const sn = Math.sin(yaw),
      cs = Math.cos(yaw);
    const onSand =
      w &&
      p.grounded !== false &&
      !p.swimming &&
      Math.abs(ground(p.x, p.z, w.seed) - p.y) < 0.08;
    const grade = onSand ? slope(w, p.x, p.z) : { x: 0, z: 0 };
    pitch = mix(pitch, clamp(grade.x * sn - grade.z * cs, -0.44, 0.44), blend);
    bank = mix(bank, clamp(-grade.x * cs - grade.z * sn, -0.44, 0.44), blend);
    swim = mix(swim, p.swimming ? 1 : 0, blend);
    if (wasAir && !flight) impact = p.landing ?? 0.54;
    wasAir = flight;
    impact *= Math.exp(-dt * 10);
    amount = mix(amount, moving, blend);
    crouch = mix(crouch, p.stalk ? 1 : 0, blend);
    air = mix(air, flight ? 1 : 0, blend);
    climb = mix(climb, p.climb ? 1 : 0, blend);
    feed = mix(feed, clamp((p.eating || 0) * 5), blend);
    run = mix(
      run,
      smooth((speed - (dog ? 4.4 : 3.2)) / (dog ? 4 : 2.6)),
      blend,
    );
    const dy = p.yaw - lastYaw;
    lastYaw = p.yaw;
    turn = mix(
      turn,
      clamp(
        (Math.atan2(Math.sin(dy), Math.cos(dy)) / Math.max(0.01, dt)) * 0.09,
        -1,
        1,
      ),
      blend,
    );
    const length = mix(2.79, 4.61, run) * mix(0.72, 1, smooth(speed / 2));
    const frequency = Math.min(5.1, speed / (length * size));
    phase =
      (phase +
        dt * (p.swimming ? 1.68 + speed * 0.39 : p.climb ? 3.4 : frequency)) %
      1;
    const a = phase * tau;
    const effort = mix(amount, 0.73, swim) * (1 - air);
    const suspension = 0.5 + 0.5 * Math.cos(2 * a + 0.52);
    const lower =
      0.235 * crouch * (1 - swim) +
      0.19 * impact +
      0.052 * effort +
      0.07 * feed;
    const bob =
      0.013 * Math.sin(t * 2.8) + (0.064 * suspension - 0.037) * effort - lower;
    const flex =
      pitch +
      0.21 * swim +
      0.125 * run * Math.cos(a + 0.7) +
      0.06 * clamp(p.vy || 0, -4, 4) * air;
    for (let j = 0; j < 2; j++) {
      const b = bones[j],
        sign = j ? 1 : -1;
      b.position.copy(rest[j]);
      b.position.x += sign * 0.022 * Math.sin(a) * effort;
      b.position.y +=
        bob + sign * (flex * 0.44 - 0.055 * crouch - 0.048 * feed);
      b.position.z += sign * run * 0.082 * Math.cos(a - 0.62);
      b.rotation.set(
        -flex + sign * run * 0.115 * Math.sin(a),
        sign * 0.069 * Math.sin(a) * effort,
        bank + 0.09 * turn,
      );
    }
    const head = bones[2];
    head.position.copy(rest[2]);
    head.position.y += bob * 0.72 - 0.1 * crouch - 0.19 * feed + flex * 0.68;
    head.position.z += 0.063 * crouch + feed * 0.06;
    head.rotation.x =
      0.036 * Math.sin(t * 2.4) +
      feed * 0.77 +
      crouch * 0.08 -
      flex * 0.4 +
      climb * 0.65;
    head.rotation.y =
      0.39 *
        Math.sin(t * 0.74) *
        smooth(0.66 + 0.66 * Math.sin(t * 1.33)) *
        (1 - amount) -
      0.38 * turn;
    head.rotation.z = bank * 0.42 + 0.075 * Math.sin(t * 0.9) * (1 - amount);
    for (let i = 0; i < 4; i++) {
      const k = 3 + i * 3,
        rear = i >= 2,
        side = i % 2;
      const offset = mix(
        (side ? 0.5 : 0) + (rear ? 0.54 : 0),
        side * 0.106 + (rear ? 0.49 : 0),
        run,
      );
      const stride = strideAt(phase + offset, mix(0.43, 0.236, run), length);
      const hip = rest[k].clone(),
        foot = rest[k + 2].clone();
      const extend = stride.z * effort * (1 - 0.34 * swim);
      hip.y += bob + (rear ? -1 : 1) * (flex * 0.44 - 0.045 * crouch);
      hip.z += 0.235 * extend + run * 0.077 * Math.cos(a) * (rear ? -1 : 1);
      hip.y -= 0.139 * extend * extend;
      foot.z += extend + air * (rear ? -0.37 : 0.39);
      foot.y +=
        stride.lift * effort * (0.164 + 0.1 * run) +
        0.16 * air +
        0.028 * impact;
      const inStance = stride.lift === 0 && effort > 0.23;
      if (onSand) {
        const wx = p.x + size * root.scale.x * (foot.z * sn - foot.x * cs);
        const wz = p.z - size * root.scale.x * (foot.z * cs + foot.x * sn);
        foot.y += clamp(
          (ground(wx, wz, w.seed) - p.y) / (size * root.scale.x),
          -0.29,
          0.29,
        );
        if (inStance && !contact[i]) options.tracks?.stamp(wx, wz, yaw, speed);
      } else if (p.swimming) {
        foot.y += 0.14 * swim;
        foot.x += 0.056 * swim * (side ? -1 : 1);
      }
      contact[i] = inStance && onSand;
      hip.y += bank * hip.x;
      const dy = hip.y - foot.y,
        dz = foot.z - hip.z;
      const len = Math.max(0.001, Math.hypot(dy, dz));
      const bend =
        (rear ? 0.85 : 0.67) *
        Math.sqrt(Math.max(0.001, 0.438 ** 2 - 0.25 * len * len)) *
        (rear ? 1 : -1);
      const knee = hip.clone().lerp(foot, 0.52);
      knee.y += (bend * dz) / len;
      knee.z += (bend * dy) / len;
      link(hip, knee, rest[k], rest[k + 1], bones[k]);
      link(knee, foot, rest[k + 1], rest[k + 2], bones[k + 1]);
      bones[k + 2].position.copy(foot);
      bones[k + 2].rotation.x =
        -Math.atan(pitch) +
        stride.flex * effort * 0.41 +
        air * (rear ? 0.86 : -0.19);
    }
    for (let i = 0; i < tails; i++) {
      const u = (i + 1) / tails,
        b = bones[15 + i];
      const swing =
        0.21 * Math.sin(t * 2.25 - u * 2.3) +
        0.135 * Math.sin(t * 1.45 + u * 1.53) +
        0.3 * turn;
      b.position.copy(rest[15 + i]);
      b.position.x += u * swing * (dog ? 0.57 : 1);
      b.position.y +=
        bob +
        u *
          (0.095 +
            0.38 * (1 - amount) -
            0.14 * crouch +
            0.079 * Math.sin(t * 2.12 - u * 3)) +
        0.18 * u * u;
      if (dog)
        b.position.y =
          rest[15 + i].y +
          bob +
          u * (0.06 + 0.12 * amount + 0.06 * Math.sin(t * 3 - u));
      b.position.z += (dog ? -0.076 : 0.218) * u * u * (1 - amount);
      b.rotation.y = -swing * u;
    }
    mesh.rotation.x = -1.22 * climb;
    mesh.position.y = size * (0.866 + 0.097 * climb);
    mesh.position.z = -climb * 0.115;
  };
}
