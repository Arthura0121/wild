import * as T from "three";

// Resolve scene color and depth in one pass. Keep the native antialiased path on Low.
export function optics(renderer, camera, level) {
  if (!level || !renderer.extensions.has("EXT_color_buffer_float"))
    return {
      resize() {},
      render(scene) {
        renderer.render(scene, camera);
      },
      dispose() {},
    };
  const target = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    depthTexture: new T.DepthTexture(1, 1),
    samples: level >= 3 ? 4 : 0,
  });
  const lens = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  const uniforms = {
    world: { value: target.texture },
    depth: { value: target.depthTexture },
    pixel: { value: new T.Vector2() },
    light: { value: new T.Vector3() },
    weather: { value: 0 },
    focus: { value: 2 },
    clip: { value: new T.Vector2(camera.near, camera.far) },
  };
  const plane = new T.PlaneGeometry(2, 2);
  const shader = new T.ShaderMaterial({
    uniforms,
    depthWrite: false,
    depthTest: false,
    defines: { SAMPLES: level >= 3 ? 12 : 8 },
    vertexShader: `varying vec2 at;void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `uniform sampler2D world,depth;
 uniform vec2 pixel,clip;
 uniform vec3 light;
 uniform float weather,focus;
 varying vec2 at;
 float distanceTo(vec2 p){return clip.x*clip.y/(clip.y-texture2D(depth,p).r*(clip.y-clip.x));}
 float noise(vec2 p){return fract(52.982*fract(dot(p,vec2(.0671,.00584))));}
 float luma(vec3 c){return dot(c,vec3(.299,.587,.114));}
 void main(){
  vec2 uv=at;
  vec3 base=texture2D(world,uv).rgb;
  float z=distanceTo(uv),rand=noise(gl_FragCoord.xy);
  // Filter high-contrast edges along their local luminance gradient.
  vec3 up=texture2D(world,uv+vec2(0.,pixel.y)).rgb;
  vec3 dn=texture2D(world,uv-vec2(0.,pixel.y)).rgb;
  vec3 rt=texture2D(world,uv+vec2(pixel.x,0.)).rgb;
  vec3 lt=texture2D(world,uv-vec2(pixel.x,0.)).rgb;
  vec2 slope=vec2(luma(up-dn),luma(lt-rt));
  vec2 edge=slope/(.055+length(slope))*pixel*.62;
  vec3 color=mix(base,.5*(texture2D(world,uv+edge).rgb+texture2D(world,uv-edge).rgb),smoothstep(.12,.65,length(slope))*.69);
  float occ=0.,rays=0.;
  vec3 glint=vec3(0.),soft=vec3(0.);
  float blur=clamp(abs(1.-focus/max(.05,z))-.29,0.,1.25)*1.6;
  float radius=clamp(.155/z,3.*pixel.y,.046);
  vec2 dir=vec2(cos(rand*6.28),sin(rand*6.28));
  for(int i=0;i<SAMPLES;i++){
   float f=(float(i)+rand+.05)/float(SAMPLES);
   dir=mat2(-.737,.676,-.676,-.737)*dir;
   vec2 off=dir*vec2(pixel.x/pixel.y,1.);
   vec2 du=radius*off*(.08+f*f);
   float a=z-distanceTo(uv+du),b=z-distanceTo(uv-du);
   float bias=.003+.0007*z;
   float closer=max(a,b);
   // Opposing samples cancel on continuous sloped ground.
   occ+=smoothstep(bias,bias+.045,a+b)*(1.-smoothstep(.13,.62,closer));
   vec3 tap=texture2D(world,uv+off*f*(.025+blur*.004)).rgb;
   glint+=min(max(tap-vec3(.68),vec3(0.)),vec3(3.3));
   soft+=texture2D(world,uv+dir*pixel*blur*sqrt(f)).rgb;
   float r=distanceTo(mix(uv,light.xy,f*.92));
   rays+=smoothstep(75.,200.,r)*(1.-f*.8);
  }
  float n=1./float(SAMPLES);
  color=mix(color,soft*n,.7*smoothstep(.1,1.65,blur));
  color*=1.-occ*n*.68*(1.-smoothstep(10.,39.,z));
  vec2 rel=(uv-light.xy)*vec2(pixel.y/pixel.x,1.);
  float air=exp(-length(rel)*3.15)*light.z;
  color+=glint*n*.185;
  color+=vec3(1.,.535,.202)*air*(.063+.74*rays*n)*smoothstep(.2,6.,z);
  color=mix(color,vec3(.88,.51,.235),weather*smoothstep(1.,55.,z)*.087);
  vec2 v=(uv-.5);
  color*=1.048-.91*dot(v,v);
  gl_FragColor=vec4(color,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  vec3 c=gl_FragColor.rgb;
  float lum=luma(c);
  c=mix(vec3(lum),c,.89);
  c+=vec3(-.036,.002,.034)*pow(1.-lum,2.);
  c=(c-.38)*1.066+.38;
  gl_FragColor=vec4(c+(rand-.5)*.012,1.);
 }`,
  });
  const post = new T.Scene();
  post.add(new T.Mesh(plane, shader));
  const size = new T.Vector2(),
    pos = new T.Vector3(),
    forward = new T.Vector3();
  return {
    resize() {
      renderer.getDrawingBufferSize(size);
      target.setSize(size.x, size.y);
      uniforms.pixel.value.set(1 / size.x, 1 / size.y);
    },
    render(scene, sun, w, focus) {
      const delta = pos
        .subVectors(sun.position, sun.target.position)
        .normalize();
      const view = delta.dot(camera.getWorldDirection(forward));
      pos.multiplyScalar(90).add(camera.position).project(camera);
      const daylight = Math.max(0, Math.sin(((w.hour - 6) * Math.PI) / 12));
      const intensity =
        (w.weather === "Clear" ? 1 : w.weather === "Haze" ? 0.78 : 0.13) *
        Math.min(1, daylight * 7);
      uniforms.light.value.set(
        view > 0.34 ? pos.x * 0.5 + 0.5 : 0.5,
        view > 0.34 ? pos.y * 0.5 + 0.5 : 0.5,
        view > 0.34 ? intensity : 0,
      );
      uniforms.weather.value = intensity;
      uniforms.focus.value = focus;
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(post, lens);
    },
    dispose() {
      shader.dispose();
      plane.dispose();
      target.dispose();
    },
  };
}
