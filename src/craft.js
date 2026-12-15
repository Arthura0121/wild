import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { random, ground, shore, surface } from "./world.js";

// Select one cell of a two-by-two atlas. Inset to keep filtering off the neighboring material.
export function cell(geometry, index, flip = false) {
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i),
      v = uv.getY(i);
    uv.setXY(
      i,
      (index % 2) * 0.5 + 0.006 + (flip ? 1 - u : u) * 0.488,
      (index < 2 ? 0.5 : 0) + 0.006 + v * 0.488,
    );
  }
  return geometry;
}
export function shrub(type) {
  const planes = [];
  for (let i = 0; i < 3; i++) {
    const g = cell(new T.PlaneGeometry(1.43, 1, 4, 4), type, i === 1);
    const p = g.attributes.position,
      colors = [];
    for (let v = 0; v < p.count; v++) {
      const h = p.getY(v) + 0.5;
      p.setXYZ(v, p.getX(v), h, 0.25 * h * h - 0.04);
      const value = (0.26 + h * 1.32) * [1.04, 0.93, 1, 1.04][type];
      colors.push(value, value, value);
    }
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    g.rotateY(i * 2.0944);
    planes.push(g);
  }
  return mergeGeometries(planes);
}
export function undergrowth(w, tx, tz, lod, place, mats, plants, rock, g) {
  if (lod >= 2) return;
  const r = random(313 + w.seed + tx * 9031 + tz * 701);
  const plots = [[], [], [], []],
    stones = [];
  const count = lod === 0 ? 365 : 110;
  for (let i = 0; i < count; i++) {
    const x = (tx + r() - 0.5) * 48,
      z = (tz + r() - 0.5) * 48,
      d = shore(x, z),
      height = ground(x, z, w.seed);
    if (d < -0.3 || d > 60 || surface(w, x, z) > height + 0.15) continue;
    const garden = x < -11 && z > 10 && z < 33 && x > -34;
    if (!garden && d > 6 && r() > 0.19) continue;
    if (Math.abs(x) < 2.1 && z < 5 && z > -58) continue;
    const type = d < 1.35 ? 3 : r() < 0.33 ? 2 : r() < 0.46 ? 1 : 0;
    const size =
      (d < 6
        ? 0.45 + r() * 0.91
        : garden
          ? 0.55 + r() * 0.62
          : 0.18 + r() * 0.49) * (type === 1 ? 0.69 : 1);
    for (let n = 0; n < 3; n++) {
      const px = x + (r() - 0.5) * size * 2,
        pz = z + (r() - 0.5) * size * 2;
      plots[type].push([
        px,
        ground(px, pz, w.seed) - 0.056,
        pz,
        size * (0.65 + 0.6 * r()),
        r() * 6.28,
      ]);
    }
  }
  for (let k = 0; k < 4; k++) place(plants[k], mats.reeds, plots[k], g, false);
  for (let i = 0; i < count * 2; i++) {
    const x = (tx + r() - 0.5) * 48,
      z = (tz + r() - 0.5) * 48,
      d = shore(x, z);
    if (d < 0) continue;
    const s = r() ** 4 * (d > 42 ? 1.26 : d < 1 ? 0.39 : 0.088) + 0.012;
    stones.push([x, ground(x, z, w.seed) - 0.007, z, s, r() * 6.28]);
  }
  place(rock, mats.rocks, stones, g, false);
}
export function temple(o, m, b, carved, fabric, limestone) {
  const { x, y, z, w, d } = o,
    front = z + d / 2;
  const pigment = "#ead8bc";
  const taper = new T.BoxGeometry(w, y, d, 1, 2, 1);
  const p = taper.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = 1 - 0.12 * (p.getY(i) / y + 0.5);
    p.setX(i, p.getX(i) * a);
  }
  taper.computeVertexNormals();
  limestone.add(cell(taper, 1), pigment, x, y / 2, z);
  for (let j = 0; j < 6; j++) {
    const thickness = j === 5 ? 0.26 : 0.16;
    b.box(
      ["#683827", "#215358", "#a8783c", "#b68d53", "#245d62", "#e0ac6e"][j],
      x,
      y - 1 + j * 0.18,
      z,
      w * (0.89 + 0.016 * j),
      thickness,
      d + 0.12 + j * 0.126,
    );
  }
  const shape = cell(new T.PlaneGeometry(w * 0.86, y - 2.65), 0, x < 0);
  carved.add(shape, "#fff6e6", x, y * 0.5 + 0.215, front + 0.026);
  for (const side of [-1, 1]) {
    const px = x + side * w * 0.394;
    b.cyl("#452819", px, y * 0.645, front + 0.3, 0.047, 0.107, y * 1.26);
    b.cyl("#dfb768", px, y * 1.28, front + 0.3, 0.011, 0.122, 0.42);
    for (let i = 0; i < 4; i++)
      b.cyl("#cb9650", px, y * 0.79 + i * 0.85, front + 0.3, 0.1, 0.1, 0.09);
    const banner = cell(new T.PlaneGeometry(1.55, 3.9, 10, 14), 2);
    const bp = banner.attributes.position;
    for (let i = 0; i < bp.count; i++) {
      const t = bp.getX(i) + 0.775;
      bp.setZ(i, 0.19 * Math.sin(t * 6 + bp.getY(i) * 0.55));
      bp.setY(i, bp.getY(i) - 0.14 * t * t);
    }
    banner.computeVertexNormals();
    fabric.add(banner, "#fbd19b", px + 0.77, y * 1.26 - 2, front + 0.3);
  }
}
export function dressVillage(w, carved, fabric, limestone, details) {
  const r = random(w.seed + 109);
  for (const { x, z, y, w: W, d: D, type } of w.blocks) {
    if (type !== "house") continue;
    if (x === 0 && z === 4) {
      for (const side of [-1, 1])
        fabric.add(
          cell(new T.PlaneGeometry(1.41, 2.28).rotateX(-Math.PI / 2), 2),
          side < 0 ? "#fff3e0" : "#e2b97e",
          side * 2.41,
          y + 0.013,
          2.4,
        );
      continue;
    }
    if (r() < 0.56) {
      const patch = cell(new T.PlaneGeometry(W - 0.13, y - 1.88), 3);
      carved.add(
        patch,
        r() < 0.5 ? "#f0d2a8" : "#f7e9ce",
        x,
        y / 2 + 0.43,
        z - D / 2 - 0.012,
      );
    }
    if (r() < 0.36) {
      const h = 0.63 + r() * 0.78;
      const screen = cell(new T.PlaneGeometry(W * 0.71, h, 16, 8), 2);
      const p = screen.attributes.position;
      for (let j = 0; j < p.count; j++)
        p.setZ(j, Math.sin(p.getX(j) * 9) * 0.036);
      screen.computeVertexNormals();
      fabric.add(
        screen,
        r() < 0.5 ? "#ecc898" : "#c1caba",
        x,
        y + 0.23,
        z + D / 2 + 0.11,
      );
    }
    if (r() < 0.58) {
      const size = 1.6 + r();
      for (let i = 0; i < 3; i++)
        limestone.add(
          cell(new T.BoxGeometry(size - i * 0.03, 0.32, 1.5), 1),
          "#edd3aa",
          x,
          y + 0.16 + 0.32 * i,
          z,
        );
    }
  }
  // Shade cloth over the alleys, tensioned on wooden crosspieces.
  for (const [i, z] of [-10, -17, -25].entries()) {
    const y = 4.58 + i * 0.23;
    const cloth = cell(
      new T.PlaneGeometry(5.7, 2.1, 24, 8).rotateX(-Math.PI / 2),
      i === 1 ? 2 : 3,
    );
    const p = cloth.attributes.position;
    for (let k = 0; k < p.count; k++)
      p.setY(k, p.getX(k) ** 2 * 0.106 + Math.cos(p.getZ(k) * 13) * 0.038);
    cloth.computeVertexNormals();
    fabric.add(cloth, ["#fff0cd", "#e8ae7c", "#99432b"][i], 0, y, z);
    for (const side of [-1, 1]) {
      details.cyl("#60412b", side * 2.84, 3.37, z, 0.062, 0.091, 4.88);
      details.box("#48301d", side * 2.84, y + 0.82, z, 0.095, 0.095, 2.45);
    }
  }
}
export function textile(mats, tex, wind) {
  const atlas = tex("nile-surfaces", true);
  for (const name of ["fabric", "carved", "limestone"]) {
    const m = (mats[name] = new T.MeshStandardMaterial({
      vertexColors: true,
      map: atlas,
      bumpMap: atlas,
      bumpScale: name === "fabric" ? 0.012 : 0.065,
      roughness: 0.87,
      side: T.DoubleSide,
    }));
    if (name === "fabric")
      m.onBeforeCompile = (shader) => {
        shader.uniforms.wind = wind;
        shader.vertexShader =
          "uniform float wind;\n" +
          shader.vertexShader.replace(
            "#include <begin_vertex>",
            `#include <begin_vertex>
 float wave=sin(wind*1.9+position.x*2.1+position.z*.4);
 if(position.y>11.)transformed.z+=.235*wave;
 else if(position.z<0.)transformed.y+=.042*wave;`,
          );
      };
  }
}
