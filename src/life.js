import { radius as fruitRadius } from "./fruit.js";
import * as T from "three";
import { course, radius, basket } from "./encounters.js";
import { distance } from "./world.js";

// Golden sun discs mark the current and next crossing, keeping the view
// of the water clear between the two.
function rings(scene, w) {
  const arc = new T.TorusGeometry(radius, 0.067, 8, 80);
  const rim = new T.TorusGeometry(radius + 0.21, 0.027, 6, 80);
  const bars = new T.BoxGeometry(0.067, 0.43, 0.082);
  const gold = new T.MeshBasicMaterial({
    color: new T.Color(3, 1.48, 0.32),
    transparent: true,
    depthWrite: false,
  });
  const gates = [gold, gold.clone()].map((mat, j) => {
    const group = new T.Group();
    const ticks = new T.InstancedMesh(bars, mat, 40);
    const transform = new T.Object3D();
    for (let i = 0; i < 40; i++) {
      const a = (i * Math.PI) / 20;
      transform.position.set(
        -Math.sin(a) * (radius + 0.31),
        Math.cos(a) * (radius + 0.31),
        0,
      );
      transform.rotation.z = a;
      transform.scale.y = i % 5 ? 0.48 : 1;
      transform.updateMatrix();
      ticks.setMatrixAt(i, transform.matrix);
    }
    group.add(new T.Mesh(arc, mat), new T.Mesh(rim, mat), ticks);
    if (j) mat.opacity = 0.46;
    scene.add(group);
    return group;
  });
  return () => {
    gates.forEach((g, i) => {
      const site = course[w.race.gate + i];
      g.visible = w.race.active && !!site;
      if (!g.visible) return;
      g.position.set(site.x, site.y, site.z);
      g.rotation.z = w.time * 0.18;
    });
  };
}

export function fish() {
  const root = new T.Group();
  const scales = new T.MeshStandardMaterial({
    color: 0x98acb0,
    metalness: 0.28,
    roughness: 0.35,
  });
  const eye = new T.MeshStandardMaterial({ color: 0x1c170d });
  const geo = new T.SphereGeometry(1, 14, 9);
  function part(material, x, y, z, a, b, c) {
    const m = new T.Mesh(geo, material);
    m.position.set(x, y, z);
    m.scale.set(a, b, c);
    root.add(m);
    return m;
  }
  part(scales, 0, 0, 0, 0.219, 0.073, 0.056);
  for (let i of [-1, 1]) {
    part(scales, -0.23, i * 0.037, 0, 0.082, 0.026, 0.022).rotation.z =
      -i * 0.59;
    part(eye, 0.161, 0.024, i * 0.033, 0.013, 0.013, 0.009);
  }
  return root;
}
export function life(scene, w, spawn, player, shade) {
  if (w.race) return { update: rings(scene, w) };
  const k = w.kit;
  if (!k) return { update: () => {} };
  const friend = spawn("cat", 100);
  friend.root.scale.setScalar(0.65);
  let coat;
  friend.ready
    .then(() => {
      friend.root.traverse((m) => {
        if (m.isSkinnedMesh) {
          coat = m.material;
          coat.color.multiply(new T.Color(1.72, 1.36, 1.1));
        }
      });
    })
    .catch(() => {});
  const patch = shade.clone();
  patch.material = shade.material.clone();
  patch.material.uniforms.opacity.value = 0.45;
  patch.scale.setScalar(0.7);
  scene.add(patch);
  const meal = fish();
  meal.scale.setScalar(0.68);
  meal.position.set(
    0,
    w.animal === "cat" ? 0.29 : 0.51,
    w.animal === "cat" ? 0.23 : 0.44,
  );
  player.root.add(meal);
  let prey;
  const glint = new T.Mesh(
    new T.OctahedronGeometry(0.052),
    new T.MeshBasicMaterial({ color: new T.Color(3, 1.65, 0.37) }),
  );
  glint.scale.y = 1.57;
  scene.add(glint);
  return {
    update(dt) {
      const near = distance(k, w.p) < 34;
      friend.root.visible = near;
      if (near) friend.move(k, dt, w.time);
      patch.visible = near && k.grounded;
      patch.position.set(k.x, k.y + 0.012, k.z);
      meal.visible = k.stage === 2 && k.meal !== "rat";
      if (k.meal === "rat" && !prey) {
        prey = spawn("rat", 101);
        player.root.add(prey.root);
        prey.root.position.copy(meal.position);
        prey.root.position.y -= 0.064;
        prey.root.rotation.y = 1.52;
      }
      if (prey) prey.root.visible = k.stage === 2;

      meal.rotation.z = 0.16 * Math.sin(w.time * 6);
      const spot = k.stage === 1 ? basket : k;
      glint.visible = k.stage < 3 && distance(w.p, spot) < 15;
      glint.rotation.y = w.time * 2.5;
      glint.position.set(
        spot.x,
        (spot.y ?? 1.6) + 0.58 + 0.065 * Math.sin(w.time * 3),
        spot.z,
      );
    },
    dispose() {
      friend.dispose();
      prey?.root.removeFromParent();
      prey?.dispose();
      coat?.dispose();
      meal.traverse((m) => {
        m.geometry?.dispose();
        m.material?.dispose();
      });
    },
  };
}

export function windfalls(scene, w) {
  const sphere = new T.SphereGeometry(fruitRadius, 21, 15);
  const crown = new T.CylinderGeometry(0.017, 0.01, 0.023, 7, 1, true);
  const material = new T.MeshStandardMaterial({ roughness: 0.52 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 rind;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nrind=position;",
      );
    shader.fragmentShader =
      "varying vec3 rind;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
   float mark=fract(sin(dot(floor(rind*427.),vec3(35.8,12.1,76.2)))*3175.6);
   diffuseColor.rgb*=vec3(.81+mark*.41,.63+mark*1.2+4.*rind.y,.74+mark*.53);
   `,
      );
  };
  const n = w.fruit?.length;
  if (!n) return () => {};
  const apples = new T.InstancedMesh(sphere, material, n);
  const sepals = new T.InstancedMesh(
    crown,
    new T.MeshStandardMaterial({ color: 0x823313, side: T.DoubleSide }),
    n,
  );
  for (const obj of [apples, sepals]) {
    obj.castShadow = obj.receiveShadow = true;
    obj.frustumCulled = false;
    scene.add(obj);
  }
  for (let i = 0; i < n; i++)
    apples.setColorAt(
      i,
      new T.Color([0x9e2011, 0xc5411a, 0x891e18, 0xc56421][i % 4]),
    );
  const o = new T.Object3D();
  return () => {
    w.fruit.forEach((f, i) => {
      o.position.set(f.x, f.y, f.z);
      o.rotation.set(f.rx, i, f.rz);
      o.updateMatrix();
      apples.setMatrixAt(i, o.matrix);
      o.translateY(fruitRadius);
      o.updateMatrix();
      sepals.setMatrixAt(i, o.matrix);
    });
    apples.instanceMatrix.needsUpdate =
      sepals.instanceMatrix.needsUpdate = true;
  };
}
