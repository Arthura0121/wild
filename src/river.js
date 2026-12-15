import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { shore, clamp } from "./world.js";

// Map the live scene through a mirrored camera, then perturb the projective
// coordinates with wind waves and expanding pressure fronts from the swimmer.
const vertex = `
 uniform mat4 textureMatrix;
 varying vec3 pos;
 varying vec4 mirror;
 void main(){
   vec4 p=vec4(position,1.);
   pos=(modelMatrix*p).xyz;
   mirror=textureMatrix*p;
   gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
 }`;
const fragment = `
 uniform sampler2D tDiffuse;
 uniform float reflectAmount,rain;
 uniform vec4 wakes[7];
 varying vec4 mirror;
 void main(){
   vec3 v=normalize(cameraPosition-pos);
   float z=pos.z,bank=12.+3.7*sin(z*.047)+1.7*sin(z*.125);
   float limit=min(pos.x-bank,bank+33.+5.*cos(.052*z)-pos.x);
   float depth=smoothstep(.0,3.6,limit);
   float d=distance(cameraPosition,pos);
   vec2 p=pos.xz+clock*vec2(.08,.31);
   vec2 uv=vec2(.8,2.9)*p;
   float wind=fbm(uv+clock*vec2(.09,-.26));
   float crosswave=fbm(mat2(1.5,-.52,.52,1.5)*uv-vec2(.68,.1)*clock);
   vec2 grad=(vec2(wind,crosswave)-.5)*vec2(.21,.31);
   grad+=vec2(cos(p.x*12.+p.y*5.+wind*11.),sin(p.y*31.+wind*9.))*.009;
   float foam=0.;
   for(int i=0;i<7;i++){
     vec4 trail=wakes[i];
     vec2 r=pos.xz-trail.xy;
     float range=length(r);
     float phase=range-trail.z*1.25;
     float front=exp(-275.*phase*phase)*trail.w;
     grad+=r/(range+.001)*sin(phase*33.)*front*.16;
     foam+=front*.048*(.25+smoothstep(.38,.63,crosswave));
   }
   if(rain>.0){
     vec2 q=pos.xz*2.4;
     float t=fract(hash(floor(q))+clock*1.9);
     vec2 r=fract(q)-.5;
     float ring=length(r)-.43*t;
     grad+=r*rain*sin(ring*75.)*exp(-390.*ring*ring)*(1.-t)*.48;
   }
   vec3 n=normalize(vec3(grad.x,1.,grad.y));
   float incidence=clamp(dot(n,v),0.,1.);
   float f=.085+.87*pow(1.-incidence,3.7);
   vec2 reflected=mirror.xy/max(.0001,mirror.w);
   vec2 uvPerturb=grad*vec2(.083,.176)*(.4+.6*smoothstep(.0,6.,d));
   vec2 margin=clamp(min(reflected,1.-reflected)*52.,0.,1.);
   vec2 sampleAt=reflected+uvPerturb*margin;
   vec3 sky=pow(max(horizon,vec3(0.)),vec3(2.2));
   vec3 scene=sky;
   #ifdef MIRROR
   if(reflectAmount>.001){
     vec3 reflection=texture2D(tDiffuse,clamp(sampleAt,.001,.999)).rgb;
     scene=mix(sky,reflection,reflectAmount*.97);
   }
   #endif
   vec3 shallows=vec3(.09,.174,.096)*(.76+wind*.64);
   vec3 bed=mix(shallows,vec3(.008,.076,.077)*(.82+.46*crosswave),depth);
   bed*=.08+.92*day;
   vec3 c=mix(bed,scene,f);
   float l=max(dot(reflect(-v,n),sun),0.);
   c+=vec3(1.,.77,.46)*(pow(l,260.)*.48+pow(l,1800.)*2.9)*day*(1.-haze);
   c+=vec3(.67,.92,.93)*foam*(.15+.85*day);
   float edge=1.-smoothstep(.04,.18,abs(limit-.087+wind*.112));
   c+=vec3(.15,.175,.144)*edge*day*crosswave;
   c=mix(c,sky,smoothstep(56.,211.,d));
   gl_FragColor=vec4(c,mix(.43,1.,max(f,smoothstep(-.01,.92,limit))));
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
 }`;

export function river(scene, renderer, level, shared, uniforms) {
  const geometry = new T.PlaneGeometry(61, 880);
  const mirror =
    level >= 2 && renderer.extensions.has("EXT_color_buffer_float");
  const size = [0, 0, 512, 768, 1024][level];
  const shader = {
    name: "Nile",
    uniforms: {
      color: { value: null },
      textureMatrix: { value: new T.Matrix4() },
      tDiffuse: { value: null },
    },
    vertexShader: vertex,
    fragmentShader: shared + fragment,
  };
  const mesh = mirror
    ? new Reflector(geometry, {
        shader,
        textureWidth: size,
        textureHeight: Math.round(size * 0.65),
        multisample: 0,
        clipBias: 0.00012,
      })
    : new T.Mesh(geometry, new T.ShaderMaterial(shader));
  if (mirror) mesh.material.defines = { MIRROR: 1 };
  const waves = Array.from({ length: 7 }, () => new T.Vector4(0, 0, 9, 0));
  const uni = Object.assign(mesh.material.uniforms, uniforms, {
    wakes: { value: waves },
    rain: { value: 0 },
    reflectAmount: { value: 0 },
  });
  mesh.rotation.x = -Math.PI / 2;
  mesh.material.transparent = true;
  mesh.position.x = 31;
  mesh.renderOrder = -1;
  scene.add(mesh);
  let emission = 0,
    index = 0,
    previous = 0,
    refresh = true;
  if (mirror) {
    const reflect = mesh.onBeforeRender;
    mesh.onBeforeRender = function (...args) {
      if (uni.reflectAmount.value <= 0 || !refresh) return;
      reflect.apply(this, args);
    };
  }
  return {
    update(w, camera, dt) {
      const p = w.p,
        dist = shore(camera.position.x, camera.position.z);
      const z = Math.round(camera.position.z / 100) * 100;
      const strength = mirror ? clamp((64 - dist) * 0.036) : 0;
      refresh =
        dist < 9 ||
        level > 2 ||
        mesh.position.z !== z ||
        !uni.reflectAmount.value ||
        !refresh;
      mesh.position.z = z;
      uni.reflectAmount.value = strength;
      uni.rain.value = w.weather === "Rain" ? 1 : 0;
      for (const wave of waves) {
        wave.z += dt;
        wave.w *= Math.exp(-dt * 2.14);
      }
      emission -= dt;
      if (p.swimming && (emission <= 0 || p.splash > previous)) {
        const speed = Math.hypot(p.vx, p.vz);
        waves[index].set(
          p.x,
          p.z,
          0.04,
          p.splash > previous ? 1.91 : 0.53 + 0.28 * speed,
        );
        index = (index + 1) % waves.length;
        emission = 0.26 / Math.max(1, speed);
      }
      previous = p.splash || 0;
    },
    dispose() {
      if (mirror) mesh.getRenderTarget().dispose();
    },
  };
}
