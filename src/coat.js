import * as T from "three";
import { random, clamp } from "./world.js";

// In bind space the hair, markings and eyes stay registered to the skin
// through a stride. Separate masks for face, ribs, limbs and tail.
const pattern = `
varying vec3 restPoint;
uniform float damp, daylight, blink;
float fleck(vec3 p){
 p=fract(p*.1031);p+=dot(p,p.yzx+33.33);
 return fract((p.x+p.y)*p.z);
}
float grain(vec3 p){
 vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 vec2 a=vec2(1.,0.);
 vec4 w=vec4((1.-f.x)*(1.-f.y),f.x*(1.-f.y),(1.-f.x)*f.y,f.x*f.y);
 return mix(dot(w,vec4(fleck(i),fleck(i+a.xyy),fleck(i+a.yxy),fleck(i+a.xxy))),
 dot(w,vec4(fleck(i+a.yyx),fleck(i+a.xyx),fleck(i+a.yxx),fleck(i+a.xxx))),f.z);
}
vec3 pelt(vec3 c,vec3 p){
 float x=abs(p.x), y=p.y, z=p.z;
 float head=smoothstep(.36,.64,z)*smoothstep(.19,.35,y);
 vec3 flow=mix(p.xyz*vec3(290.,315.,50.),vec3(x,y,z)*vec3(85.,330.,240.),head);
 flow.y+=sin(flow.z*.45)*.84;
 float strands=grain(flow);
 float detail=1.-smoothstep(.54,1.33,length(fwidth(flow)));
 float shade=grain(p*vec3(9.,7.,10.));
 float ripple=shade+.39*(strands-.5)*detail;
 #ifdef HOUND
   float bib=(1.-smoothstep(.07,.17,x))*smoothstep(.38,.52,z)*(1.-smoothstep(.36,.62,y));
   c=mix(c*vec3(.82,.78,.77),vec3(.48,.435,.345),bib*.7);
   c*=.81+.34*shade;
 #else
   float ribs=smoothstep(.05,.18,x)*(1.-smoothstep(.31,.51,abs(z)))*smoothstep(-.34,-.03,y);
   float stripe=sin(39.*z+3.*sin(y*5.-z*4.)+ripple*5.);
   float spots=smoothstep(.03,.87,stripe)*ribs;
   float rings=smoothstep(.59,.67,-z)*smoothstep(.05,.88,sin(33.*z+1.9*ripple));
   float legs=(1.-smoothstep(-.55,-.34,y))*smoothstep(-.84,-.69,y)*smoothstep(.14,.85,cos(45.*y+3.*ripple));
   float cheek=smoothstep(.09,.16,x)*head*(1.-smoothstep(.56,.67,y))*smoothstep(.14,.9,sin(73.*y-13.*x+3.*ripple));
   float forehead=head*smoothstep(.56,.69,y)*(1.-smoothstep(.12,.19,x))*smoothstep(.08,.9,sin(85.*x+3.*sin(y*11.)+ripple));
   float marks=max(max(spots,rings),max(legs*.72,max(cheek,forehead)));
   c*=mix(vec3(1.16,1.09,.97),vec3(.23,.19,.16),marks*.7);
   c*=.91+.18*shade;
 #endif
 return c*(1.+detail*(strands-.5)*.81)*(1.-damp*.38);
}
`;
const face = `
 vec3 q=restPoint;
 #ifdef HOUND
   vec2 eye=(vec2(abs(q.x),q.y)-vec2(.070,.745))/vec2(.021,.015);
   float visible=smoothstep(.685,.714,q.z);
   vec3 pigment=vec3(.46,.17,.046);
   float pupil=.65;
 #else
   vec2 eye=(vec2(abs(q.x),q.y)-vec2(.117,.558))/vec2(.050,.032);
   float visible=smoothstep(.81,.858,q.z);
   vec3 pigment=vec3(.43,.316,.08);
   float pupil=.185+.5*(1.-daylight);
 #endif
 eye.y-=eye.x*.29;
 float lid=abs(eye.y)+.87*eye.x*eye.x+1.01*blink;
 float rim=visible*(1.-smoothstep(.94,1.57,abs(eye.y)+.84*eye.x*eye.x));
 float globe=visible*(1.-smoothstep(.82,.97,lid));
 vec2 irisUV=eye*vec2(1.16,.97);
 float r=length(irisUV);
 float angle=atan(irisUV.y,irisUV.x);
 float fiber=grain(vec3(normalize(irisUV+.00001)*23.,r*4.));
 float radial=.69+.66*fiber+.11*sin(93.*angle+fiber*3.);
 float shine=1.-smoothstep(.57,.97,r);
 vec3 iris=mix(vec3(.018,.009,.004),mix(pigment,vec3(.114,.212,.06),.49*shine)*radial,shine);
 float opening=length(eye/vec2(pupil,.74));
 iris=mix(vec3(.002,.004,.003),iris,smoothstep(.87,1.,opening));
 iris*=.62+.46*smoothstep(.0,.77,-eye.y);
 float glint=length(eye-vec2(sign(q.x)*.30,.28));
 float highlight=(1.-smoothstep(.06,.17,glint))+.63*(1.-smoothstep(.0,.072,length(eye-vec2(-sign(q.x)*.35,.19))));
 iris+=vec3(.042,.07,.092)*smoothstep(.0,.62,eye.y);
 vec3 lids=mix(vec3(.044,.022,.01),vec3(.20,.092,.039),blink*smoothstep(.04,.64,abs(eye.y)));
 diffuseColor.rgb=mix(diffuseColor.rgb,lids,rim);
 diffuseColor.rgb=mix(diffuseColor.rgb,iris,globe);
 totalEmissiveRadiance+=globe*(iris*.075+vec3(1.9,2.,2.2)*highlight)*(.21+.79*daylight);
`;

function coatMaterial(base, dog, uniforms, hair = false) {
  const mat = hair
    ? new T.MeshLambertMaterial({
        map: base.map,
        color: base.color,
        side: T.DoubleSide,
        vertexColors: true,
      })
    : base.clone();
  if (dog) mat.defines = { ...mat.defines, HOUND: 1 };
  mat.customProgramCacheKey = () =>
    dog ? "dog-coat-" + hair : "cat-coat-" + hair;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader =
      "varying vec3 restPoint;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n restPoint=position;",
      );
    s.fragmentShader =
      pattern +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        "#include <color_fragment>\n diffuseColor.rgb=pelt(diffuseColor.rgb,restPoint);\n" +
          (hair ? "" : face),
      );
    if (hair) {
      s.vertexShader =
        "uniform float damp; attribute vec3 groom;\n" +
        s.vertexShader.replace(
          "restPoint=position;",
          "restPoint=position;transformed+=groom*(1.-.58*damp);",
        );
      s.fragmentShader = s.fragmentShader.replace(
        "#include <normal_fragment_begin>",
        "#include <normal_fragment_begin>\n normal*=faceDirection;",
      );
    } else {
      s.fragmentShader = s.fragmentShader
        .replace(
          "#include <roughnessmap_fragment>",
          "#include <roughnessmap_fragment>\n roughnessFactor=mix(.84-.38*damp,.16,globe);",
        )
        .replace(
          "#include <opaque_fragment>",
          `float fuzz=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
     outgoingLight+=diffuseColor.rgb*fuzz*(.15+.7*daylight)*(1.-damp)*(1.-rim);
     #include <opaque_fragment>`,
        );
    }
  };
  return mat;
}

// Area-weighted strand roots use the same triangle UVs and four strongest
// bone influences as the skin under them. No frame-by-frame CPU hair updates.
const coats = new WeakMap();
export function groom(geo, dog, N) {
  if (coats.has(geo) && coats.get(geo).count >= N) return coats.get(geo).g;
  const rng = random(8624),
    idx = geo.index.array,
    A = geo.attributes,
    V = T.Vector3;
  const points = Array.from({ length: A.position.count }, (_, i) =>
    new V().fromBufferAttribute(A.position, i),
  );
  const normals = points.map((_, i) =>
    new V().fromBufferAttribute(A.normal, i),
  );
  const cdf = new Float64Array(idx.length / 3),
    v = new V(),
    u = new V();
  let total = 0;
  for (let i = 0; i < idx.length; i += 3) {
    const a = points[idx[i]];
    total += v
      .subVectors(points[idx[i + 1]], a)
      .cross(u.subVectors(points[idx[i + 2]], a))
      .length();
    cdf[i / 3] = total;
  }
  const g = new T.BufferGeometry();
  for (const [key, dim] of Object.entries({
    position: 3,
    normal: 3,
    uv: 2,
    skinIndex: 4,
    skinWeight: 4,
    color: 3,
    groom: 3,
  })) {
    const ArrayType = key === "skinIndex" ? Uint16Array : Float32Array;
    g.setAttribute(key, new T.BufferAttribute(new ArrayType(N * 3 * dim), dim));
  }
  const out = g.attributes,
    pos = new V(),
    n = new V(),
    axis = new V(),
    across = new V(),
    d = new V(),
    weights = new Float32Array(22);
  let count = 0;
  for (let i = 0; i < N; i++) {
    let lo = 0,
      hi = cdf.length - 1;
    const area = rng() * total;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cdf[mid] < area) lo = mid + 1;
      else hi = mid;
    }
    const a = Math.sqrt(rng()),
      b = rng(),
      bary = [1 - a, a * (1 - b), a * b];
    let x = 0,
      y = 0;
    pos.setScalar(0);
    n.setScalar(0);
    weights.fill(0);
    for (let j = 0; j < 3; j++) {
      const k = idx[lo * 3 + j],
        f = bary[j];
      pos.addScaledVector(points[k], f);
      n.addScaledVector(normals[k], f);
      x += A.uv.getX(k) * f;
      y += A.uv.getY(k) * f;
      for (let h = 0; h < 4; h++)
        weights[A.skinIndex.getComponent(k, h)] +=
          f * A.skinWeight.getComponent(k, h);
    }
    const head = pos.y > (dog ? 0.56 : 0.33) && pos.z > 0.4;
    if (
      head &&
      pos.z > (dog ? 0.68 : 0.81) &&
      Math.abs(pos.x) < (dog ? 0.113 : 0.18)
    )
      continue;
    if (pos.y < -0.78) continue;
    n.normalize();
    axis.set((rng() - 0.5) * 0.53, -0.31 + (rng() - 0.5) * 0.4, -1);
    if (head) axis.set(Math.sign(pos.x) * 0.72, 0.41, -1);
    else if (pos.y < -0.22 && pos.z > -0.64) axis.set(0.08, -1, -0.13);
    axis.addScaledVector(n, -axis.dot(n)).normalize();
    across.crossVectors(n, axis).normalize();
    const len =
        (dog ? 0.015 : head ? 0.014 : pos.y < -0.25 ? 0.019 : 0.033) *
        (0.6 + 0.85 * rng()),
      wide = (dog ? 0.0022 : 0.0031) * (0.65 + rng() * 0.58);
    const shade = 0.75 + 0.48 * rng();
    const ids = [0, 0, 0, 0],
      wt = [0, 0, 0, 0];
    for (let h = 0; h < weights.length; h++) {
      if (weights[h] <= 0) continue;
      let j = 3;
      while (j > 0 && wt[j - 1] < weights[h]) {
        wt[j] = wt[j - 1];
        ids[j] = ids[j - 1];
        j--;
      }
      if (weights[h] > wt[j]) {
        wt[j] = weights[h];
        ids[j] = h;
      }
    }
    const sum = wt[0] + wt[1] + wt[2] + wt[3];
    for (let j = 0; j < 3; j++) {
      const k = count++,
        tip = j === 2;
      out.position.setXYZ(k, pos.x, pos.y, pos.z);
      out.normal.setXYZ(k, n.x, n.y, n.z);
      out.uv.setXY(k, x, y);
      out.skinIndex.setXYZW(k, ...ids);
      out.skinWeight.setXYZW(
        k,
        wt[0] / sum,
        wt[1] / sum,
        wt[2] / sum,
        wt[3] / sum,
      );
      const c = shade * (tip ? 1.28 : 0.92);
      out.color.setXYZ(k, c, c, c);
      if (tip)
        d.copy(axis)
          .multiplyScalar(len * 0.91)
          .addScaledVector(n, len * (0.39 + 0.27 * rng()));
      else
        d.copy(across)
          .multiplyScalar(j ? wide : -wide)
          .addScaledVector(n, -0.0009);
      out.groom.setXYZ(k, d.x, d.y, d.z);
    }
  }
  g.setDrawRange(0, count);
  coats.set(geo, { count: N, g });
  return g;
}

function whiskers(bone, dog) {
  const r = random(778);
  const pos = [],
    colors = [];
  for (const side of [-1, 1])
    for (let i = 0; i < (dog ? 7 : 16); i++) {
      const a = r(),
        t = r(),
        length = dog ? 0.054 + 0.04 * t : 0.165 + 0.16 * t;
      const origin = new T.Vector3(
        side * (dog ? 0.032 : 0.057 + 0.028 * a),
        dog ? 0.617 + 0.041 * a : 0.414 + t * 0.049,
        dog ? 0.892 : 0.915 + 0.01 * a,
      );
      origin.sub(bone.position);
      const lift = (a - 0.32) * length * 0.68;
      for (let j = 0; j <= 7; j++) {
        const f = j / 7;
        const p = origin
          .clone()
          .add(
            new T.Vector3(
              side * length * f,
              lift * f - 0.046 * f * f,
              0.085 * Math.sin(f * 1.95) - 0.153 * f * f,
            ),
          );
        if (j > 0 && j < 7) pos.push(...p.toArray());
        pos.push(...p.toArray());
        const k = (0.6 + 0.4 * t) * (1 - f * 0.73);
        colors.push(k, k * 0.9, k * 0.73);
        if (j > 0 && j < 7) colors.push(k, k * 0.9, k * 0.73);
      }
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  const lines = new T.LineSegments(
    geo,
    new T.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: dog ? 0.18 : 0.32,
      depthWrite: false,
    }),
  );
  bone.add(lines);
  return lines;
}

export function dress(mesh, head, dog, options) {
  const { level = 0, hero = false, world: w } = options;
  const uniforms = {
    daylight: { value: 1 },
    blink: { value: 0 },
    damp: { value: 0 },
  };
  mesh.material = coatMaterial(mesh.material, dog, uniforms);
  const lines = whiskers(head, dog);
  let hair;
  if (hero && level > 0) {
    const geometry = groom(
      mesh.geometry,
      dog,
      [0, 16500, 42000, 68000, 98000][level],
    );
    hair = new T.SkinnedMesh(
      geometry,
      coatMaterial(mesh.material, dog, uniforms, true),
    );
    hair.bind(mesh.skeleton, mesh.bindMatrix);
    hair.material.depthWrite = false;
    hair.material.transparent = true;
    hair.material.forceSinglePass = true;
    hair.material.opacity = 0.57;
    hair.receiveShadow = true;
    hair.frustumCulled = false;
    mesh.add(hair);
  }
  mesh.userData.removeCoat = () => {
    mesh.material.dispose();
    lines.geometry.dispose();
    lines.material.dispose();
    if (hair) {
      hair.material.dispose();
      hair.geometry.dispose();
    }
  };
  return (t, p, dt) => {
    const day = clamp(
      Math.sin((((w?.hour ?? 10) - 6) * Math.PI) / 12) * 3 + 0.25,
    );
    uniforms.daylight.value = day;
    const phase = (t + (dog ? 0.9 : 0)) % 4.9;
    uniforms.blink.value =
      Math.exp(-((phase - 2.72) ** 2) / 0.004) +
      Math.exp(-((phase - 3.06) ** 2) / 0.005) * 0.72;
    const wet = p.swimming || w?.weather === "Rain";
    uniforms.damp.value +=
      (Number(wet) - uniforms.damp.value) *
      (1 - Math.exp(-dt * (wet ? 1.7 : 0.066)));
    if (w) lines.visible = Math.hypot(w.p.x - p.x, w.p.z - p.z) < 4.8;
  };
}
