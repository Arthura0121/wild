import {
  cell,
  shrub,
  undergrowth,
  temple,
  dressVillage,
  textile,
} from "./craft.js";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { ground, bank, shore, random, clamp, surface } from "./world.js";
import { foodSites } from "./simulation.js";
const C = T.Color,
  TAU = Math.PI * 2;
function paint(g, color) {
  const a = g.attributes.position,
    c = new C(color),
    rgb = new Float32Array(a.count * 3);
  for (let i = 0; i < a.count; i++) c.toArray(rgb, i * 3);
  g.setAttribute("color", new T.BufferAttribute(rgb, 3));
  return g;
}
function batch() {
  let list = [];
  const add = (g, c, x, y, z, yaw = 0, tilt = 0) => {
    g.rotateZ(tilt).rotateY(yaw).translate(x, y, z);
    list.push(paint(g, c));
  };
  function box(c, x, y, z, w, h, d, yaw = 0, tilt = 0) {
    const g = new T.BoxGeometry(w, h, d),
      uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      const side = Math.floor(i / 8);
      uv.setXY(
        i,
        uv.getX(i) * (side === 0 ? d : w) * 0.43,
        uv.getY(i) * (side === 1 ? d : h) * 0.43,
      );
    }
    add(g, c, x, y, z, yaw, tilt);
  }
  const cyl = (c, x, y, z, a, b, h, n = 12) =>
    add(new T.CylinderGeometry(a, b, h, n), c, x, y, z);
  function geometry() {
    const geo = mergeGeometries(list);
    list = [];
    return geo;
  }
  function draw(parent, mat) {
    const m = new T.Mesh(geometry(), mat);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  return { add, box, cyl, draw, geometry };
}
function atlas(w, h, paint) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  paint(c.getContext("2d"));
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function frond() {
  const r = random(44);
  return atlas(512, 1024, (ctx) => {
    ctx.fillStyle = "#a5a25c";
    ctx.fillRect(252, 0, 9, 1024);
    for (let i = 0; i < 100; i++)
      for (let side of [-1, 1]) {
        const t = i / 100,
          y = 1015 - t * 998 + r() * 12,
          x =
            256 +
            side *
              (15 + Math.pow(Math.sin(t * Math.PI), 0.65) * 214) *
              (0.7 + r() * 0.34);
        ctx.fillStyle = ["#78833b", "#98a543", "#899748", "#647633", "#aeb357"][
          i % 5
        ];
        ctx.beginPath();
        ctx.moveTo(256, y);
        ctx.quadraticCurveTo(x, y - 85, x, y - 132 + r() * 66);
        ctx.quadraticCurveTo((x + 256) / 2, y - 13, 256, y + 9 + r() * 7);
        ctx.fill();
      }
  });
}
function bark() {
  const r = random(42);
  return atlas(256, 128, (ctx) => {
    ctx.fillStyle = "#896648";
    ctx.fillRect(0, 0, 256, 128);
    for (let j = -1; j < 4; j++)
      for (let i = -1; i < 6; i++) {
        const x = i * 51 + (j % 2) * 25,
          y = j * 42;
        ctx.fillStyle = ["#916949", "#755239", "#956c49", "#715137"][
          Math.floor(r() * 4)
        ];
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 54, y);
        ctx.lineTo(x + 16 + r() * 14, y + 31 + r() * 24);
        ctx.fill();
        for (let k = 0; k < 99; k++) {
          ctx.fillStyle = r() < 0.5 ? "#2e180e55" : "#ecb67245";
          ctx.fillRect(x + r() * 52, y + r() * 41, 1 + r() * 2.5, r() * 27);
        }
      }
  });
}
function palm() {
  const r = random(1),
    wood = batch(),
    leaves = batch();
  for (let i = 0; i < 25; i++)
    wood.cyl(
      i % 3 ? "#fff4ef" : "#ebdfcf",
      Math.sin(i * 0.06) * 0.45,
      0.14 + i * 0.26,
      0,
      0.151 + 0.11 / (i + 1),
      0.174 + 0.14 / (i + 1),
      0.3,
      7,
    );
  for (let i = 0; i < 22; i++) {
    const g = new T.PlaneGeometry(1, 1, 3, 9),
      p = g.attributes.position;
    const rise = 1 + i / 6,
      reach = 3.3 - i * 0.065;
    for (let k = 0; k < p.count; k++) {
      const t = p.getY(k) + 0.5,
        x = p.getX(k);
      p.setXYZ(k, x * 1.3, rise * t - 2.77 * t * t - 0.4 * x * x, t * reach);
    }
    g.computeVertexNormals();
    leaves.add(
      g,
      new C("#c0e5dd").multiplyScalar(0.47 + i * 0.047),
      0.46,
      6.23 + i * 0.022,
      0,
      i * 2.4 + r() * 0.3,
    );
  }
  return [wood.geometry(), leaves.geometry()];
}
function grass() {
  const r = random(124),
    b = batch();
  for (let i = 0; i < 15; i++) {
    const g = new T.PlaneGeometry(0.052, 0.6, 1, 2),
      p = g.attributes.position;
    for (let j = 0; j < p.count; j++) {
      const t = p.getY(j) + 0.3;
      p.setXYZ(
        j,
        p.getX(j) * (1.06 - t * 1.57),
        t * (0.7 + i * 0.06),
        t * t * 0.54,
      );
    }
    g.computeVertexNormals();
    b.add(
      g,
      ["#94a144", "#aab652", "#938938", "#737d34"][i % 4],
      r() * 0.3,
      0,
      r() * 0.3,
      i * 2.4,
      r() - 0.5,
    );
  }
  return b.geometry();
}
function architecture(w, scene, mats) {
  const r = random(w.seed),
    m = batch(),
    b = batch(),
    stone = "#ffc480",
    wood = "#654129",
    blue = "#1a676a",
    red = "#a93e21",
    gold = "#ebaa48",
    cream = "#fbdfae";
  const carved = batch(),
    fabric = batch(),
    limestone = batch();
  const houses = ["#ffdfac", "#ffbf87", "#ffe3b9", "#efd0a6", "#ffd79c"];
  function jar(x, y, z, s) {
    const silhouette = [
      [0.11, 0],
      [0.13, 0.03],
      [0.12, 0.06],
      [0.17, 0.15],
      [0.198, 0.26],
      [0.196, 0.32],
      [0.18, 0.38],
      [0.143, 0.42],
      [0.096, 0.464],
      [0.085, 0.51],
      [0.092, 0.54],
    ];
    b.add(
      new T.LatheGeometry(
        silhouette.map(([a, h]) => new T.Vector2(a * s, h * s)),
        22,
      ),
      "#b7633d",
      x,
      y,
      z,
    );
    for (const h of [0.26, 0.29, 0.32])
      b.cyl(
        h === 0.29 ? "#dda065" : "#743c2d",
        x,
        y + h * s,
        z,
        0.199 * s,
        0.199 * s,
        0.012 * s,
        22,
      );
    b.cyl("#783f2b", x, y + 0.55 * s, z, 0.124 * s, 0.1 * s, 0.06 * s);
    b.cyl("#351e15", x, y + 0.581 * s, z, 0.083 * s, 0.083 * s, 0.005 * s);
  }
  for (const o of w.blocks) {
    const { x, y, z, w: W, d: D, type } = o,
      front = z + D / 2;
    if (type === "pyramid") {
      const g = new T.CylinderGeometry(0.03, W * 0.707, y, 4).rotateY(
        Math.PI / 4,
      );
      const a = g.attributes.uv;
      for (let i = 0; i < a.count; i++)
        a.setXY(i, a.getX(i) * 64, a.getY(i) * 14);
      m.add(g, "#ffd89e", x, y / 2, z);
      continue;
    }
    if (type === "pillar") {
      m.cyl(cream, x, y / 2, z, 0.55, 0.68, y, 18);
      for (const [h, s, c] of [
        [1.4, 0.9, stone],
        [1.7, 0.74, wood],
        [6.35, 0.62, red],
        [6.58, 0.64, blue],
        [6.85, 0.65, gold],
        [7.5, 0.94, blue],
        [7.7, 1, gold],
      ])
        b.cyl(c, x, h, z, s, s, 0.18, 18);
      b.cyl(cream, x, 7.2, z, 0.95, 0.6, 0.6, 18);
      m.box(stone, x, y, z, 2.2, 0.5, 2.2);
      continue;
    }
    if (type === "pylon") {
      temple(o, m, b, carved, fabric, limestone);
      continue;
    }
    if (type === "stall") {
      const c = [red, blue, "#c17731", cream][Math.floor(r() * 4)];
      const g = new T.PlaneGeometry(W, D, 12, 8).rotateX(-Math.PI / 2),
        p = g.attributes.position;
      for (let j = 0; j < p.count; j++)
        p.setY(
          j,
          0.17 * p.getX(j) ** 2 - 0.17 + 0.055 * Math.sin(p.getZ(j) * 9),
        );
      g.computeVertexNormals();
      fabric.add(
        cell(g, Math.abs(z) === 13 || Math.abs(z) === 7 ? 2 : 3),
        new C(c).multiplyScalar(1.87),
        x,
        y,
        z,
      );
      for (const side of [-1, 1]) {
        for (let n = 0; n < 15; n++)
          b.box(
            c,
            x - W / 2 + (n * W) / 15,
            y - 0.22 + 0.17 * ((n * W) / 15 - W / 2) ** 2,
            z + side * D * 0.495,
            0.122,
            0.26 + 0.05 * Math.sin(n * 5),
            0.025,
          );
      }
      for (let k of [-1, 1])
        for (let l of [-1, 1])
          b.box(
            wood,
            x + k * (W / 2 - 0.12),
            2.4,
            z + l * 1.91,
            0.09,
            2.9,
            0.09,
          );
      b.box(wood, x, 1.94, z, 1.12, 0.18, 3.6);
      for (const side of [-1, 1]) {
        for (const end of [-1, 1])
          b.box(wood, x + side * 0.46, 1.46, z + end * 1.62, 0.11, 0.92, 0.13);
        b.box(wood, x + side * 0.46, 1.48, z, 0.07, 0.09, 3.35);
        b.box("#96613a", x + side * 0.55, 1.92, z, 0.033, 0.038, 3.58);
      }
      for (let j = -1; j <= 1; j++) {
        b.cyl("#b57a42", x, 2.12, z + j, 0.43, 0.32, 0.26);
        for (let a = 0; a < 12; a++)
          b.add(
            new T.SphereGeometry(0.09, 6, 4),
            [red, "#8fa840", "#e6a03d"][j + 1],
            x + r() * 0.54 - 0.27,
            2.27 + r() * 0.08,
            z + j + r() * 0.53 - 0.26,
          );
      }
      jar(x - 0.66, 1.27, z + 1, 0.9);
      jar(x + 0.59, 1.3, z - 1, 1.3);
      continue;
    }
    const c = houses[Math.floor(r() * houses.length)],
      trim = r() > 0.48 ? cream : stone;
    m.box(c, x, y / 2, z, W, y, D);
    m.box(trim, x, y - 0.19, z, W + 0.17, 0.26, D + 0.16);
    for (let i = -1; i <= 1; i += 2) {
      m.box(c, x + i * (W / 2 - 0.1), y + 0.105, z, 0.2, 0.21, D);
      m.box(c, x, y + 0.105, z + i * (D / 2 - 0.1), W, 0.21, 0.2);
    }
    b.box("#30251b", x, 2.22, front + 0.02, 1.12, 2.38, 0.04);
    for (let i = -2; i <= 2; i++)
      b.box(wood, x + i * 0.185, 2.2, front + 0.05, 0.168, 2.03, 0.05);
    b.box(wood, x, 3.38, front + 0.12, 1.46, 0.19, 0.28);
    for (let k of [-1, 1]) {
      b.box("#3c2b1e", x + 1.72 * k, 2.78, front + 0.03, 0.64, 0.75, 0.07);
      b.box("#3c2b1e", x + W / 2 + 0.03, 2.9, z + 1.1 * k, 0.06, 0.68, 0.59);
      for (let i = -1; i <= 1; i++)
        b.box(
          wood,
          x + 1.72 * k + i * 0.16,
          2.78,
          front + 0.08,
          0.05,
          0.78,
          0.06,
        );
    }
    for (let i = -2; i <= 2; i++)
      b.box(wood, x + i * 0.85, y - 0.55, front + 0.16, 0.16, 0.17, 0.45);
    if (x === 0 && z === 4) {
      // Woven drying mats and pottery frame the starting roof.
      for (const side of [-1, 1]) {
        const base = side * 2.4;
        jar(base + 0.14, y, side > 0 ? 2.1 : 1.9, side > 0 ? 0.78 : 1.24);
        if (side < 0) jar(base - 0.21, y, 1.71, 0.78);
      }
    }
    if (r() < 0.7) jar(x - 1.7, y, z + 0.72, 1 + r());
    jar(x + 1.41, 1.19, front + 0.48, 1.3);
    if (r() < 0.33 && z !== 4) {
      for (let k of [-1, 1])
        for (let j of [-1, 1])
          b.box(wood, x + 1.75 * k, y + 0.87, z + 1.54 * j, 0.06, 1.74, 0.06);
      for (let j = 0; j < 14; j++)
        b.box(
          j % 2 ? cream : "#c29560",
          x,
          y + 1.74,
          z + j * 0.245 - 1.56,
          3.7,
          0.064,
          0.25,
        );
    }
  }
  for (const { x, z } of foodSites) {
    const y = ground(x, z, w.seed);
    b.cyl("#b9753b", x, y + 0.14, z, 0.38, 0.28, 0.28);
    b.cyl(wood, x, y + 0.29, z, 0.4, 0.38, 0.06);
  }
  const boats = [];
  const flow = { value: 0 };
  function wake(mesh) {
    const foam = new T.Mesh(
      new T.PlaneGeometry(5, 9).rotateX(-Math.PI / 2),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { flow },
        vertexShader:
          "varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: `varying vec2 v;uniform float flow;
      void main(){
        float d=abs(v.x-.5);
        float u=1.-v.y;
        float wave=cos(39.*u-flow*5.+sin(31.*d));
        float spread=.15+u*.26+.017*wave;
        float edge=1.-smoothstep(.01,.09,abs(d-spread));
        float intensity=edge*smoothstep(0.,.17,u)*(1.-u)*(.36+.17*wave);
        gl_FragColor=vec4(.64,.87,.78,intensity);
      }`,
      }),
    );
    foam.position.set(0, 0.073, 1.7);
    mesh.add(foam);
  }
  for (const origin of [-51, -15, 9, 31, 58]) {
    const b = batch(),
      x = 0,
      z = 0,
      lane = 6 + r() * 14;
    const hull = new T.SphereGeometry(
      1,
      18,
      10,
      0,
      TAU,
      Math.PI / 2,
      Math.PI / 2,
    ).scale(1.05, 0.91, 4.6);
    b.add(hull, wood, x, 0.54, z);
    b.box("#c58d54", x, 0.48, z, 1.5, 0.12, 6);
    b.cyl(wood, x, 3.45, z, 0.061, 0.11, 6.5);
    const sail = new T.PlaneGeometry(5, 4.75, 10, 10),
      a = sail.attributes.position;
    for (let i = 0; i < a.count; i++)
      a.setXYZ(
        i,
        a.getX(i) * (0.84 + a.getY(i) * 0.08),
        a.getY(i),
        0.84 - a.getY(i) ** 2 * 0.145,
      );
    sail.computeVertexNormals();
    b.add(sail, cream, x, 4.1, z, 0.79);
    b.box(wood, x, 6.52, z, 5.7, 0.1, 0.1, 0.79);
    for (let j = -2; j <= 2; j++)
      b.box("#764326", 0, 0.57, j * 1.24, 1.77, 0.08, 0.21);
    for (const side of [-1, 1]) {
      b.box("#bd8244", side * 0.96, 0.55, 0, 0.083, 0.17, 4.1);
    }
    const mesh = b.draw(scene, mats.detail);
    wake(mesh);
    boats.push({ mesh, origin, lane });
  }
  dressVillage(w, carved, fabric, limestone, b);
  carved.draw(scene, mats.carved);
  fabric.draw(scene, mats.fabric);
  limestone.draw(scene, mats.limestone);
  m.draw(scene, mats.wall);
  b.draw(scene, mats.detail);
  return (t) => {
    flow.value = t;
    for (const { mesh, origin, lane } of boats) {
      const z =
        w.p.z + ((((origin - w.p.z - t * 0.86 + 155) % 310) + 310) % 310) - 155;
      const swell = t * 1.67 + origin;
      mesh.position.set(bank(z) + lane, 0.031 * Math.sin(swell), z);
      mesh.rotation.set(
        0.008 * Math.cos(swell),
        Math.atan((bank(z + 1) - bank(z - 1)) * 0.5),
        0.028 * Math.sin(swell * 0.7),
      );
    }
  };
}
export function landscape(w, scene, level) {
  const loader = new T.TextureLoader(),
    wind = { value: 0 },
    body = { value: new T.Vector3() };
  const tex = (name, srgb) => {
    const t = loader.load("./" + name + ".webp");
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 4;
    if (srgb) t.colorSpace = T.SRGBColorSpace;
    return t;
  };
  function rock(name, light) {
    const m = new T.MeshStandardMaterial({
      vertexColors: true,
      map: tex(name + "-diff", true),
      normalMap: tex(name + "-nor_gl"),
      roughness: 0.94,
    });
    if (name.includes("plaster")) {
      m.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <map_fragment>",
          "diffuseColor.rgb*=mix(vec3(.37,.34,.31),texture2D(map,vMapUv).rgb,.51);",
        );
      };
    }
    m.normalScale.setScalar(0.42);
    m.color.multiplyScalar(light);
    return m;
  }
  function foliage(map = null) {
    const m = new T.MeshLambertMaterial({
      side: T.DoubleSide,
      vertexColors: true,
      map,
      alphaTest: map?.isTexture ? 0.37 : 0,
    });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.wind = wind;
      shader.vertexShader =
        "uniform float wind;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\n transformed.x+=.06*position.y*sin(wind*1.45+position.z*1.3+instanceMatrix[3].x);",
        );
    };
    return m;
  }
  const mats = {
    wall: rock("rough_plaster_03", 2.15),
    sand: rock("aerial_beach_01", 1.64),
    detail: new T.MeshStandardMaterial({
      side: T.DoubleSide,
      vertexColors: true,
    }),
    trunk: new T.MeshLambertMaterial({ vertexColors: true, map: bark() }),
    frond: foliage(frond()),
    grass: foliage(),
  };
  textile(mats, tex, wind);
  mats.detail.map = mats.wall.map;
  mats.detail.color.multiplyScalar(2.7);
  mats.detail.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      "diffuseColor.rgb*=mix(vec3(.37),texture2D(map,vMapUv*1.7).rgb,.54);",
    );
  };
  mats.reeds = foliage(tex("reeds", true));
  const sway = mats.reeds.onBeforeCompile;
  mats.reeds.onBeforeCompile = (shader) => {
    sway(shader);
    shader.uniforms.body = body;
    shader.vertexShader =
      "uniform vec3 body;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `
    vec3 at=instanceMatrix[3].xyz;
    float part=smoothstep(.32,1.16,distance(at.xz,body.xz));
    vec3 segment=cameraPosition-body;
    float factor=clamp(dot(at-body,segment)/max(dot(segment,segment),.01),0.,1.);
    float clearView=smoothstep(.2,1.23,distance(body.xz+factor*segment.xz,at.xz));
    transformed.y*=.12+.88*min(part,clearView);
    #include <project_vertex>`,
      );
  };
  mats.reeds.alphaTest = 0.32;
  mats.reeds.color.multiplyScalar(1.43);
  mats.rocks = new T.MeshStandardMaterial({
    map: mats.wall.map,
    color: 0xedb680,
  });
  const plants = Array.from({ length: 4 }, (_, i) => shrub(i));
  const rockGeo = new T.DodecahedronGeometry(1, 0).scale(1, 0.56, 0.78);
  const sail = architecture(w, scene, mats);
  const [trunk, leaves] = palm(),
    tuft = grass(),
    chunks = new Map(),
    matrix = new T.Object3D();
  function place(geo, mat, arr, parent, shadow = true) {
    if (!arr.length) return;
    const mesh = new T.InstancedMesh(geo, mat, arr.length);
    arr.forEach(([x, y, z, s, a], i) => {
      matrix.position.set(x, y, z);
      matrix.scale.setScalar(s);
      matrix.rotation.y = a;
      matrix.updateMatrix();
      mesh.setMatrixAt(i, matrix.matrix);
    });
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    parent.add(mesh);
  }
  const size = 48;
  function chunk(i, j, lod, key) {
    const g = new T.Group(),
      r = random(w.seed + i * 75697 + j * 94117),
      N = lod === 0 ? 48 : lod === 1 ? 24 : 12;
    const geo = new T.PlaneGeometry(size, size, N, N)
      .rotateX(-Math.PI / 2)
      .translate(i * size, 0, j * size);
    const p = geo.attributes.position,
      c = new C(),
      rgb = [],
      uv = geo.attributes.uv;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k),
        z = p.getZ(k),
        d = shore(x, z);
      p.setY(k, ground(x, z, w.seed));
      c.set("#ffdfb4")
        .lerp(new C("#645838"), clamp(1 - d * 0.35))
        .lerp(
          new C("#93a456"),
          (w.season === "Inundation" ? 0.82 : 0.58) *
            clamp((d - 1) * 0.6) *
            clamp((7 - d) * 0.4),
        );
      c.multiplyScalar(
        0.91 +
          0.15 * Math.cos(x * 2.15 - z * 0.33) +
          0.12 * Math.sin(x * 0.45 + z * 0.7),
      );
      rgb.push(...c.toArray());
      uv.setXY(k, x * 0.22, z * 0.22);
    }
    // Stitch all edges to the same sampling interval so LOD transitions share heights.
    const stride = N / 12;
    for (let k = 1; k < N; k++) {
      const t = (k % stride) / stride;
      if (!t) continue;
      for (const [index, step] of [
        [k, 1],
        [N * (N + 1) + k, 1],
        [k * (N + 1), N + 1],
        [k * (N + 1) + N, N + 1],
      ]) {
        const low = index - (k % stride) * step;
        p.setY(index, p.getY(low) * (1 - t) + p.getY(low + stride * step) * t);
      }
    }
    geo.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
    geo.computeVertexNormals();
    const m = new T.Mesh(geo, mats.sand);
    m.receiveShadow = true;
    g.add(m);
    const trees = [],
      weeds = [];
    if (lod <= (level === 0 ? 1 : 2) && i >= -2 && i <= 3) {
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
      place(trunk, mats.trunk, trees, g);
      place(leaves, mats.frond, trees, g);
      if (lod < 2)
        for (let k = 0; k < (lod ? 120 : 430); k++) {
          const x = (i + r() - 0.5) * size,
            z = (j + r() - 0.5) * size,
            d = shore(x, z);
          const field = z > 11 && z < 32 && x < -11 && x > -32;
          if (!field && (d < 0.05 || d > 5.5)) continue;
          weeds.push([
            x,
            ground(x, z, w.seed) - 0.04,
            z,
            field ? 1.6 : 0.2 + r() * (d < 2 ? 0.82 : 0.46),
            r() * TAU,
          ]);
        }
      place(tuft, mats.grass, weeds, g, false);
    }
    undergrowth(w, i, j, lod, place, mats, plants, rockGeo, g);
    g.userData = { lod, geo };
    scene.add(g);
    chunks.set(key, g);
  }
  function drop(g) {
    scene.remove(g);
    g.userData.geo.dispose();
    for (const child of g.children) if (child.isInstancedMesh) child.dispose();
  }
  let previous = "",
    queue = [];
  function update(first = false) {
    const a = Math.round(w.p.x / size),
      b = Math.round(w.p.z / size),
      id = a + "," + b;
    sail(w.time);
    body.value.set(w.p.x, w.p.y, w.p.z);
    wind.value = w.time * (w.weather === "Sandstorm" ? 3 : 1);
    if (id !== previous) {
      previous = id;
      queue = [];
      const want = new Set(),
        radius = level + 3;
      for (let i = -radius; i <= radius; i++)
        for (let j = -radius; j <= radius; j++) {
          const d = Math.hypot(i, j);
          if (d > radius + 0.4) continue;
          const lod = d < 1.6 ? 0 : d < 2.9 ? 1 : d < 4 ? 2 : 3,
            key = a + i + "," + (b + j);
          want.add(key);
          if (chunks.get(key)?.userData.lod !== lod)
            queue.push({ d, key, i: i + a, j: j + b, lod });
        }
      queue.sort((a, b) => a.d - b.d);
      for (const [key, g] of chunks)
        if (!want.has(key)) {
          drop(g);
          chunks.delete(key);
        }
    }
    for (let n = 0; n < (first ? 9 : 2) && queue.length; n++) {
      const { i, j, lod, key } = queue.shift();
      if (chunks.has(key)) drop(chunks.get(key));
      chunk(i, j, lod, key);
    }
  }
  update(true);
  return {
    update,
    mats,
    dispose() {
      for (const g of [trunk, leaves, tuft, rockGeo, ...plants]) g.dispose();
    },
  };
}
