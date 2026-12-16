import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { clamp } from "./world.js";

// A cambered vane, with the shaft running down v and a narrower leading edge.
// Individual feathers overlap in one mesh per articulating section.
function feather(base, tip, width, camber, slate) {
  const g = new T.PlaneGeometry(1, 1, 6, 12),
    p = g.attributes.position,
    uv = g.attributes.uv;
  const d = new T.Vector3().subVectors(tip, base);
  const lateral = new T.Vector3(-d.z, 0, d.x).normalize(),
    q = new T.Vector3();
  const colors = [];
  for (let i = 0; i < p.count; i++) {
    const t = uv.getY(i),
      s = uv.getX(i) * 2 - 1;
    const w =
      width *
      (0.23 + 0.77 * Math.sin(t * Math.PI) ** 0.43) *
      (s < 0 ? 0.82 : 1);
    q.copy(base)
      .addScaledVector(d, t)
      .addScaledVector(lateral, s * w + width * 0.17 * Math.sin(t * 3.14));
    q.y += camber * Math.sin(t * Math.PI) - width * 0.14 * Math.abs(s) ** 1.4;
    p.setXYZ(i, q.x, q.y, q.z);
    const f = slate * (0.73 + t * 0.42);
    colors.push(f * 0.85, f * 0.91, f);
  }
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}
const V = T.Vector3;
const plumage = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.74,
  side: T.DoubleSide,
});
plumage.onBeforeCompile = (s) => {
  s.vertexShader =
    "varying vec2 vane;\n" +
    s.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nvane=uv;",
    );
  s.fragmentShader =
    "varying vec2 vane;\n" +
    s.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
  float shaft=abs(vane.x-.5);
  float phase=vane.y-shaft*.199;
  float barb=sin(288.*phase)*max(0.,1.-fwidth(phase)*53.);
  float band=smoothstep(.14,.56,cos(phase*20.))*.44;
  float edge=smoothstep(.32,.5,shaft);
  diffuseColor.rgb*=.95+barb*.16-band+edge*.32;
  diffuseColor.rgb+=vec3(.071,.067,.052)*(1.-smoothstep(.001,.029,shaft));
  if(!gl_FrontFacing)diffuseColor.rgb*=1.29;
 `,
    );
};
const cache = new Map();
function bundle(joint, name, make) {
  if (!cache.has(name)) cache.set(name, mergeGeometries(make()));
  const m = new T.Mesh(cache.get(name), plumage);
  joint.add(m);
  m.castShadow = m.receiveShadow = true;
}
export function flightFeathers(core, wing, wrist, s) {
  bundle(wing, "arm" + s, () => {
    const feathers = [];
    for (let j = 0; j < 11; j++) {
      const u = j / 10;
      feathers.push(
        feather(
          new V((0.038 + 0.255 * u) * s, 0.012, 0.078),
          new V(
            (0.059 + 0.318 * u) * s,
            0.008,
            -0.17 - 0.041 * Math.sin(u * 3),
          ),
          0.031,
          0.018,
          0.127 + 0.017 * (j % 3),
        ),
      );
      feathers.push(
        feather(
          new V((0.043 + 0.248 * u) * s, 0.025, 0.111),
          new V((0.058 + 0.299 * u) * s, 0.024, -0.086),
          0.034,
          0.021,
          0.157 + 0.02 * (j % 2),
        ),
      );
    }
    return feathers;
  });
  bundle(wrist, "wrist" + s, () => {
    const feathers = [];
    for (let j = 0; j < 10; j++) {
      const u = j / 9;
      feathers.push(
        feather(
          new V((0.032 - 0.072 * u) * s, 0.004 - 0.002 * j, 0.087 - 0.097 * u),
          new V(
            (0.385 - 0.28 * u * u) * s,
            -0.019 - 0.019 * u,
            -0.047 - 0.196 * u,
          ),
          0.038,
          0.024,
          0.078 + j * 0.004,
        ),
      );
      if (j < 8)
        feathers.push(
          feather(
            new V(-0.043 * s, 0.035, 0.105 - 0.112 * u),
            new V((0.198 - 0.149 * u) * s, 0.019, -0.027 - 0.118 * u),
            0.038,
            0.017,
            0.149 + j * 0.004,
          ),
        );
    }
    return feathers;
  });
  if (s === 1)
    bundle(core, "fan", () => {
      const feathers = [];
      for (let j = -5; j <= 5; j++)
        feathers.push(
          feather(
            new V(j * 0.006, 0.009, -0.113),
            new V(j * 0.022, -0.017, -0.462 + 0.002 * j * j),
            0.023,
            0.011,
            0.122,
          ),
        );
      return feathers;
    });
}
export function mantle(core) {
  const g = new T.SphereGeometry(1, 32, 26),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i);
    const f = 0.89 + 0.24 * z;
    p.setXYZ(
      i,
      p.getX(i) * 0.108 * f,
      p.getY(i) * 0.099 * f + 0.004 * z,
      z * 0.259,
    );
  }
  g.computeVertexNormals();
  const m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
  m.onBeforeCompile = (s) => {
    s.vertexShader =
      "varying vec3 coat;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ncoat=position;",
      );
    s.fragmentShader =
      "varying vec3 coat;\n" +
      s.fragmentShader.replace(
        "#include <map_fragment>",
        `
    vec3 p=coat;
    float v=p.z*67.+p.y*12.;
    float u=atan(p.x,p.y)*4.7+.5*floor(v);
    float fleck=cos((v+.18*cos(6.28*u))*6.28);
    float breast=1.-smoothstep(-.018,.027,p.y-.11*p.z);
    vec3 cream=vec3(.71,.61,.45)*(1.-.69*smoothstep(.35,.97,fleck)*(1.-smoothstep(.08,.21,p.z)));
    vec3 dark=vec3(.097,.111,.131)*(.84+.29*fleck+.27*cos(u*6.28));
    diffuseColor.rgb=mix(dark,cream,breast);
  `,
      );
  };
  const body = new T.Mesh(g, m);
  body.castShadow = body.receiveShadow = true;
  core.add(body);
  body.userData.cleanup = () => {
    m.dispose();
    g.dispose();
  };
}

// Local waves reach the tip of the tail later than the shoulders. Feet
// push backwards on the ground and lift only during the return stroke.
export function wildlifeMotion(mesh, kind, id) {
  const rat = kind === "rat";
  const phase = { value: id },
    drive = { value: 0 },
    time = { value: 0 };
  const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
  mesh.customDepthMaterial = depth;
  mesh.material = mesh.material.clone();
  for (const m of [mesh.material, depth]) {
    m.customProgramCacheKey = () => kind + "-gait";
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { beat: phase, effort: drive, seconds: time });
      s.vertexShader =
        "uniform float beat,effort,seconds;\n" +
        s.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
       vec3 p=position;
       float z=p.z/${rat ? ".075" : "1."};
       float y=p.y/${rat ? ".075" : "1."};
       float tail=smoothstep(${rat ? ".42,1.38" : ".35,.96"},-z);
       float side=sign(p.x)*sign(z);
       float feet=(1.-smoothstep(${rat ? ".04,.16" : "-.25,-.084"},y))*smoothstep(${rat ? ".04,.11" : ".29,.46"},abs(p.x)/${rat ? ".075" : "1."});
       float wave=sin(beat+z*4.);
       float stride=sin(beat)*side;
       transformed.x+=${rat ? ".075" : "1."}*(effort*.021*wave+tail*tail*(.18*effort*wave+.053*sin(seconds*2.+z*4.)));
       transformed.z+=feet*stride*effort*${rat ? ".007" : ".11"};
       transformed.y+=feet*effort*max(0.,cos(beat)*side)*${rat ? ".005" : ".054"};
       transformed.y+=(1.-tail)*(1.-feet)*sin(seconds*${rat ? "7." : "2.1"})*${rat ? ".00068" : ".006"};
      `,
        );
    };
  }
  mesh.userData.cleanup = () => {
    mesh.material.dispose();
    depth.dispose();
  };
  return (t, dt, speed) => {
    phase.value += dt * speed * (rat ? 14.7 : 4.3);
    drive.value +=
      (clamp(speed / (rat ? 1.32 : 1.35)) - drive.value) *
      (1 - Math.exp(-dt * 12));
    time.value = t + id;
  };
}
