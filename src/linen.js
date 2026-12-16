import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Fit linen to the shoulders and waist, with pleats widening toward the hem.
const weave = new T.MeshStandardMaterial({
  roughness: 0.89,
  side: T.DoubleSide,
  vertexColors: true,
});
weave.onBeforeCompile = (s) => {
  s.vertexShader =
    "varying vec2 threads;\n" +
    s.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nthreads=uv;",
    );
  s.fragmentShader =
    "varying vec2 threads;\n" +
    s.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
   vec2 thread=threads*vec2(198.,419.);
   float visible=1.-smoothstep(.23,1.32,length(fwidth(thread)));
   diffuseColor.rgb*=.934+.059*cos(threads.x*6.283*17.)+.076*visible*(sin(thread.x*6.28)+cos(thread.y*6.28));
   if(threads.y<.094){
     float trim=smoothstep(.34,.57,sin(threads.y*202.));
     float detail=step(.6,cos(threads.x*390.)*sin(threads.y*154.));
     diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.052,.138,.16),vec3(.62,.33,.07),detail),trim*.87);
   }
 `,
    );
};
export function linen(root, id, cloth) {
  const bottom = 0.39 - (id % 3) * 0.075;
  const profile = [
    [bottom, 0.261, 0.232],
    [bottom + 0.041, 0.258, 0.232],
    [0.652, 0.218, 0.187],
    [0.86, 0.198, 0.17],
    [0.98, 0.163, 0.134],
    [1.028, 0.159, 0.123],
    [1.064, 0.181, 0.153],
    [1.21, 0.17, 0.125],
    [1.335, 0.216, 0.159],
    [1.394, 0.231, 0.12],
    [1.434, 0.165, 0.116],
    [1.458, 0.084, 0.089],
  ];
  const g = new T.CylinderGeometry(1, 1, 1, 64, 48, true),
    q = g.attributes.position,
    uv = g.attributes.uv,
    colors = [];
  const dye = new T.Color(cloth),
    belt = new T.Color(id % 2 ? 0x785335 : 0x854a32);
  for (let i = 0; i < q.count; i++) {
    const t = uv.getY(i),
      angle = uv.getX(i) * Math.PI * 2;
    const y = bottom + t * (1.458 - bottom);
    const j = Math.max(
      1,
      profile.findIndex((a) => a[0] >= y - 0.00001),
    );
    const a = profile[j - 1],
      b = profile[j],
      mix = (y - a[0]) / (b[0] - a[0]);
    const drape = Math.max(0, 1 - y);
    const crease = angle + 0.21 * drape * Math.sin(angle * 3) + y * 0.054;
    const pleat =
      Math.sin(crease * 17) +
      0.58 * Math.cos(crease * 29) +
      0.25 * Math.sin(crease * 43);
    const fold =
      pleat * (0.012 * drape + 0.003) +
      0.012 * Math.cos(y * 39 + angle * 3) * Math.exp(-80 * (y - 1.05) ** 2);
    const x = Math.sin(angle) * (a[1] + (b[1] - a[1]) * mix + fold);
    const z = Math.cos(angle) * (a[2] + (b[2] - a[2]) * mix + fold);
    q.setXYZ(i, x, y + Math.sin(angle * 5 + id) * 0.033 * drape, z);
    const c = (y > 0.975 && y < 1.046 ? belt : dye)
      .clone()
      .multiplyScalar(0.87 + 0.104 * pleat);
    colors.push(c.r, c.g, c.b);
  }
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const m = new T.Mesh(g, weave);
  m.castShadow = m.receiveShadow = true;
  root.add(m);
  return m;
}

// Consolidate skin, jewellery and carried goods into a single draw per joint.
const matte = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.79,
});
export function joinParts(root, unit) {
  const joints = [];
  root.traverse((o) => {
    if (!o.isMesh) joints.push(o);
  });
  for (const joint of joints) {
    const group = joint.children.filter((o) => o.geometry === unit);
    if (group.length < 2) continue;
    const parts = group.map((o) => {
      o.updateMatrix();
      const g = unit.clone().applyMatrix4(o.matrix);
      const c = o.material.color,
        colors = new Float32Array(g.attributes.position.count * 3);
      for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i);
      g.setAttribute("color", new T.BufferAttribute(colors, 3));
      joint.remove(o);
      return g;
    });
    const mesh = new T.Mesh(mergeGeometries(parts), matte);
    mesh.castShadow = mesh.receiveShadow = true;
    joint.add(mesh);
  }
}
