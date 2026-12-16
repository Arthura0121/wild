import { river } from "./river.js";
import { support } from "./physics.js";
import { footprints } from "./tracks.js";
import { doves } from "./doves.js";
import { life, fish, windfalls } from "./life.js";
import { lanterns } from "./lanterns.js";
import * as T from "three";
import { optics } from "./optics.js";
import { landscape } from "./landscape.js";
import { actor } from "./actors.js";
import { surface, clamp, species, presets, distance } from "./world.js";
import { foodSites } from "./simulation.js";
const V = T.Vector3,
  C = T.Color;
const noise = `
float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){return .54*noise2(p)+.26*noise2(p*2.1)+.14*noise2(p*4.5)+.06*noise2(p*9.2);}
`;
function atmosphere(scene, renderer, level) {
  const uni = {
    sun: { value: new V() },
    clock: { value: 0 },
    day: { value: 1 },
    haze: { value: 0 },
    horizon: { value: new C() },
  };
  const vertexShader = `varying vec3 pos;void main(){pos=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);}`;
  const shared =
    `varying vec3 pos;uniform vec3 sun,horizon;uniform float clock,day,haze;` +
    noise;
  const sky = new T.Mesh(
    new T.SphereGeometry(640, 36, 18),
    new T.ShaderMaterial({
      uniforms: uni,
      side: T.BackSide,
      depthWrite: false,
      vertexShader,
      fragmentShader:
        shared +
        `
 void main(){
 vec3 d=normalize(pos-cameraPosition);float h=max(.001,d.y);
 float glow=max(0.,dot(d,sun));
 vec3 zenith=mix(vec3(.018,.041,.11),vec3(.125,.335,.53),day);
 vec3 c=mix(horizon,zenith,clamp(pow(h,.64)*1.63,0.,1.)*(1.-.64*haze));
 vec2 uv=d.xz/(h+.08)*vec2(1.4,3.6)+clock*.005;
 float clouds=smoothstep(.49,.78,fbm(uv+fbm(uv*1.8)))*smoothstep(0.,.27,h);
 c=mix(c,mix(vec3(.285,.31,.34),vec3(.63,.66,.67),fbm(uv))*(.32+.68*day),smoothstep(.44,.85,haze));
 glow*=1.-smoothstep(.48,.9,haze);
 c=mix(c,mix(vec3(.14,.17,.22),vec3(1.2,.85,.62),day),clouds*.71);
 c+=vec3(1.,.53,.16)*pow(glow,11.)*.39*day+vec3(1.,.76,.39)*pow(glow,320.)*.68*day;
 c+=vec3(1.,.97,.83)*smoothstep(.99970,.99979,glow)*(1.-haze);
 if(day<.5)c+=smoothstep(.997,1.,hash(floor(d.xz/(h+.1)*320.)))*(.5-day)*smoothstep(.05,.5,h);
 gl_FragColor=vec4(pow(max(c,vec3(.0)),vec3(2.25)),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
    }),
  );
  sky.renderOrder = -2;
  scene.add(sky);
  const water = river(scene, renderer, level, shared, uni);
  const sun = new T.DirectionalLight(0xffdc9a, 3.3),
    ambient = new T.HemisphereLight(0xfff1de, 0xe8aa78, 1.7);
  scene.add(sun, sun.target, ambient);
  scene.fog = new T.FogExp2(0xffdfb5, 0.007);
  const drops = new T.BufferGeometry(),
    p = new Float32Array(4500);
  for (let i = 0; i < p.length; i++) p[i] = Math.random() * 22 - 11;
  drops.setAttribute("position", new T.BufferAttribute(p, 3));
  const sand = new T.Points(
    drops,
    new T.PointsMaterial({
      color: 0xedb984,
      transparent: true,
      opacity: 0.51,
      size: 0.031,
      depthWrite: false,
    }),
  );
  const streaks = new T.BufferGeometry();
  const ends = new T.BufferAttribute(new Float32Array(p.length * 2), 3);
  streaks.setAttribute("position", ends);
  const rain = new T.LineSegments(
    streaks,
    new T.LineBasicMaterial({
      color: 0xc5d7e3,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    }),
  );
  rain.frustumCulled = false;
  scene.add(rain, sand);
  return {
    sun,
    dispose: water.dispose,
    update(w, camera, dt) {
      const a = ((w.hour - 6) * Math.PI) / 12,
        alt = Math.sin(a),
        day = clamp(alt * 3.8 + 0.37);
      const storm = w.weather === "Sandstorm",
        wet = w.weather === "Rain",
        haze = storm ? 1 : wet ? 0.83 : w.weather === "Haze" ? 0.54 : 0;
      const light = uni.sun.value
        .set(0.24 * Math.cos(a), Math.max(0.085, Math.abs(alt)), -Math.cos(a))
        .normalize();
      uni.clock.value = w.time;
      uni.day.value = day;
      uni.haze.value = haze;
      uni.horizon.value
        .setRGB(0.12, 0.19, 0.29)
        .lerp(
          new C()
            .setRGB(1, 0.764, 0.516)
            .lerp(new C().setRGB(0.81, 0.87, 0.92), clamp(alt - 0.12)),
          day,
        )
        .lerp(new C().setRGB(0.59, 0.63, 0.65), wet ? 0.64 : 0);
      scene.fog.color.copy(uni.horizon.value).convertSRGBToLinear();
      scene.fog.density = storm ? 0.051 : wet ? 0.02 : haze ? 0.015 : 0.0085;
      sun.position.copy(camera.position).addScaledVector(light, 52);
      sun.target.position.copy(camera.position);
      sun.color
        .set(0xffb554)
        .lerp(new C(0xfff4d8), clamp(alt))
        .lerp(new C(0x9bbcff), 1 - day);
      sun.intensity = (0.54 + day * 4.05) * (wet ? 0.083 : 1 - haze * 0.74);
      ambient.intensity = 0.63 + day * (wet ? 1.25 : 0.84);
      ambient.color.set(0x9dbaff).lerp(new C(0xc7ddee), day * 0.78);
      ambient.groundColor
        .set(0x6c6484)
        .lerp(new C(wet ? 0x8a8c91 : 0xc88555), day);
      sky.position.copy(camera.position);
      water.update(w, camera, dt);
      rain.visible = wet;
      sand.visible = storm;
      if (storm || wet) {
        sand.position.copy(camera.position);
        rain.position.copy(camera.position);
        rain.material.color.set(storm ? 0xe9c289 : 0xcfe5ff);
        for (let i = 0; i < p.length; i += 3) {
          p[i + 1] -= dt * (storm ? 1 : 10);
          p[i] += dt * (storm ? 8 : 1);
          if (p[i + 1] < -11) p[i + 1] += 22;
          if (p[i] > 11) p[i] -= 22;
        }
        if (wet) {
          for (let i = 0; i < p.length; i += 3) {
            ends.setXYZ((i * 2) / 3, p[i], p[i + 1], p[i + 2]);
            ends.setXYZ(
              (i * 2) / 3 + 1,
              p[i] - 0.017,
              p[i + 1] + 0.115 + (i % 7) * 0.008,
              p[i + 2],
            );
          }
          ends.needsUpdate = true;
        }
        drops.attributes.position.needsUpdate = true;
      }
    },
  };
}
export async function createView(w, canvas, settings) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(61, 1, 0.035, 740);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.13;
  const level = presets.indexOf(settings.graphics),
    lens = optics(renderer, camera, level),
    air = atmosphere(scene, renderer, level);
  renderer.shadowMap.enabled = level > 0;
  renderer.shadowMap.type = T.PCFShadowMap;
  const sun = air.sun;
  sun.castShadow = level > 0;
  sun.shadow.mapSize.setScalar([512, 1024, 2048, 2048, 4096][level]);
  Object.assign(sun.shadow.camera, {
    left: -17,
    right: 17,
    top: 17,
    bottom: -17,
    near: 0.1,
    far: 96,
  });
  sun.shadow.normalBias = 0.018;
  sun.shadow.bias = -0.00009;
  const tracks = footprints(scene, w);
  const player = actor(scene, w.animal, 0, null, {
      level,
      hero: true,
      tracks,
      world: w,
    }),
    land = landscape(w, scene, level),
    lamps = lanterns(scene, w, level),
    others = new Map();
  // Prioritize the player mesh. Nearby animals stream in as they enter view range.
  const npc = Array(w.fauna.length);
  function spawn(kind, index, role) {
    const avatar = actor(scene, kind, index, role, { level, world: w });
    avatar.ready.catch((error) =>
      console.warn("Wildlife asset unavailable", kind, error),
    );
    return avatar;
  }
  const meals = foodSites.map((site) => {
    const m = fish();
    m.position.set(site.x, surface(w, site.x, site.z, 1) + 0.355, site.z);
    scene.add(m);
    return m;
  });
  const shade = new T.Mesh(
    new T.PlaneGeometry(1.46, 1.46).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { opacity: { value: 0.54 } },
      vertexShader:
        "varying vec2 v;void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec2 v;uniform float opacity;void main(){gl_FragColor=vec4(.12,.066,.01,opacity*exp(-dot(v,v)*30.));}",
    }),
  );
  scene.add(shade);
  const flock = doves(scene, w);
  const fruit = windfalls(scene, w);
  const events = life(scene, w, spawn, player, shade);
  const contact = new T.InstancedMesh(
    shade.geometry,
    shade.material.clone(),
    npc.length,
  );
  contact.material.uniforms.opacity.value = 0.47;
  contact.material.vertexShader = contact.material.vertexShader.replace(
    "modelViewMatrix*vec4",
    "modelViewMatrix*instanceMatrix*vec4",
  );
  contact.frustumCulled = false;
  const transform = new T.Object3D();
  scene.add(contact);
  let scale = [0.68, 0.82, 1, 1.35, 1.85][level];
  function resize() {
    renderer.setPixelRatio(Math.min(devicePixelRatio, scale));
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    lens.resize();
  }
  resize();
  let lastHeight = w.p.y,
    trackingDist = 0;
  const view = {
    yaw: w.p.yaw,
    pitch: 0.166,
    first: false,
    zoom: 0.9,
    resize,
    project(a) {
      const v = new V(a.x, a.y + 0.46, a.z).project(camera);
      return v.z > 1 || v.z < -1 ? null : [(v.x + 1) * 50, (1 - v.y) * 50];
    },
    adapt(fps) {
      if (fps < 30 && scale > 0.58 && settings.adaptive) {
        scale = Math.max(0.58, scale - 0.1);
        resize();
      }
    },
    frame(dt, peers) {
      const p = w.p,
        s = species[w.animal],
        t = w.time;
      player.move(p, dt, t);
      tracks.update(dt);
      player.root.visible = !view.first;
      const floor = support(w, p.x, p.z, p.y);
      shade.position.set(p.x, floor + 0.017, p.z);
      shade.material.uniforms.opacity.value =
        0.54 * clamp(1 - (p.y - floor) * 0.78);
      shade.visible = !view.first;
      land.update();
      events.update(dt);
      fruit();
      flock(peers);
      contact.count = 0;
      for (let i = 0; i < npc.length; i++) {
        const a = w.fauna[i],
          d = distance(p, a);
        const visible =
          a.rest <= 0 && d < (a.kind === "rat" ? 20 : level * 12 + 31);
        if (!npc[i] && visible) npc[i] = spawn(a.kind, i, a.role);
        if (!npc[i]) continue;
        npc[i].root.visible = visible;
        if (!visible) continue;
        npc[i].move(a, dt, t);
        if (d < 32 && a.kind !== "falcon") {
          const size =
            a.kind === "human"
              ? 1.5
              : a.kind === "hound"
                ? 1.12
                : a.kind === "rat"
                  ? 0.36
                  : 2.4;
          transform.position.set(a.x, a.y + 0.024, a.z);
          transform.scale.set(size, 1, a.kind === "human" ? size : size * 1.7);
          transform.rotation.y = -a.yaw;
          transform.updateMatrix();
          contact.setMatrixAt(contact.count++, transform.matrix);
        }
      }
      contact.instanceMatrix.needsUpdate = true;
      meals.forEach((m, i) => (m.visible = !(w.eaten[i] > w.time)));
      for (const [key, item] of others)
        if (!peers.has(key)) {
          item.actor.dispose();
          others.delete(key);
        }
      for (const [key, a] of peers) {
        if (!others.has(key))
          others.set(key, { actor: spawn(a.kind, 0), p: { ...a } });
        const item = others.get(key),
          b = item.p;
        const f = 1 - Math.exp(-dt * 17);
        for (const k of ["x", "y", "z"]) b[k] += (a[k] - b[k]) * f;
        b.yaw +=
          Math.atan2(Math.sin(a.yaw - b.yaw), Math.cos(a.yaw - b.yaw)) * f;
        b.speed = a.speed;
        item.actor.move(b, dt, t);
      }
      const yaw = view.yaw,
        pitch = view.pitch,
        dist = s.view * view.zoom;
      const direction = new V(
        Math.sin(yaw) * Math.cos(pitch),
        -Math.sin(pitch),
        -Math.cos(yaw) * Math.cos(pitch),
      );
      lastHeight +=
        (p.y - lastHeight) * (1 - Math.exp(-dt * (p.grounded ? 16 : 12)));
      if (Math.abs(lastHeight - p.y) > 1) lastHeight = p.y;
      const target = new V(
        p.x,
        lastHeight +
          (view.first
            ? s.height * 0.88
            : s.height * (0.65 + 0.22 * clamp((view.zoom - 0.25) * 2.5)) +
              0.22 * clamp((view.zoom - 0.29) * 2.2)),
        p.z,
      );
      if (view.first) camera.position.copy(target);
      else {
        const dest = target.clone();
        for (let i = 1; i <= 18; i++) {
          const next = target
            .clone()
            .addScaledVector(direction, (-dist * i) / 18);
          if (support(w, next.x, next.z, next.y, 0.02) > next.y - 0.075) break;
          dest.copy(next);
        }
        const desired = dest.distanceTo(target);
        trackingDist =
          trackingDist === 0
            ? desired
            : Math.min(
                desired,
                trackingDist +
                  (desired - trackingDist) * (1 - Math.exp(-8 * dt)),
              );
        camera.position.copy(target).addScaledVector(direction, -trackingDist);
      }
      camera.position.y = Math.max(0.094, camera.position.y);
      camera.lookAt(camera.position.clone().add(direction));
      camera.updateMatrixWorld();
      air.update(w, camera, dt);
      lamps(dt, camera);
      lens.render(scene, sun, w, view.first ? 2 : dist);
    },
    dispose() {
      events.dispose?.();
      player.dispose();
      npc.forEach((m) => m.dispose());
      others.forEach((a) => a.actor.dispose());
      const mats = new Set();
      scene.traverse((m) => {
        if (m.geometry) m.geometry.dispose();
        if (m.isInstancedMesh) m.dispose();
        if (m.material) mats.add(m.material);
      });
      for (const m of mats) {
        m.map?.dispose();
        m.normalMap?.dispose();
        m.dispose();
      }
      land.dispose();
      air.dispose();
      sun.shadow.dispose();
      lens.dispose();
      renderer.dispose();
    },
  };
  try {
    await player.ready;
  } catch (e) {
    view.dispose();
    throw e;
  }
  return view;
}
