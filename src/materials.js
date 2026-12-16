// Sand and gravel use meters in world space so the layer boundaries and
// dampness follow the bank even across tile and detail-level changes.
export function surfaces(mats, tex, level) {
  const wet = { value: 0 },
    gravel = tex("sandy_gravel-diff", true),
    normal = level ? tex("sandy_gravel-nor_gl") : null;
  mats.sand.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      humidity: wet,
      scree: { value: gravel },
      gritNormal: { value: normal },
    });
    s.vertexShader =
      "varying vec3 site;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nsite=position;",
      );
    s.fragmentShader =
      "varying vec3 site;uniform float humidity;uniform sampler2D scree,gritNormal;\n" +
      s.fragmentShader;
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <map_fragment>",
        `
     vec2 earth=site.xz;
     vec2 gritUV=earth*.48;
     float cut=sin(earth.x*.88+sin(earth.y*.62))+sin(earth.y*.71+earth.x*.48);
     float trail=1.-smoothstep(.8,4.,abs(earth.x+.31*sin(earth.y*.65)));
     float wear=trail*smoothstep(-52.,-33.,earth.y)*(1.-smoothstep(0.,8.,earth.y));
     float shore=1.-smoothstep(.0,.87,site.y+.055*cut);
     float coverage=clamp(.38+.28*cut+.48*wear+.35*shore,.12,.96);
     float moisture=max(shore,humidity*(.79+.095*cut));
     vec3 grains=texture2D(scree,gritUV).rgb;
     grains=max(vec3(.075),(grains-.4)*1.36+.41);
     vec3 dust=texture2D(map,vMapUv+.035*vec2(cut,sin(earth.x))).rgb;
     vec3 fine=texture2D(scree,earth*2.51+grains.xy*.004).rgb;
     diffuseColor.rgb*=mix(dust,grains*vec3(.69,.624,.574),coverage);
     diffuseColor.rgb*=(.67+.93*fine.g)*(1.-.38*moisture);
   `,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
    roughnessFactor=mix(.97,.17,moisture);`,
      );
    s.fragmentShader = s.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
     float fresnel=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
     // A grazing reflection of the sky keeps the damp waterline legible
     // in shadow. Scale by indirect lighting to preserve the night cycle.
     float skylight=clamp(dot(irradiance,vec3(.24,.65,.11)),.0,1.);
     float shine=pow(moisture,3.)*(.012+.16*fresnel)*skylight;
     outgoingLight+=vec3(.35,.48,.61)*(shine+fresnel*.33*humidity*moisture);
     #include <opaque_fragment>`,
    );
    if (normal)
      s.fragmentShader = s.fragmentShader.replace(
        "#include <normal_fragment_maps>",
        `
     vec3 dune=texture2D(normalMap,vNormalMapUv).xyz*2.-1.;
     vec3 stones=texture2D(gritNormal,gritUV).xyz*2.-1.;
     dune.xy=dune.xy*(.45-.36*coverage)+stones.xy*(.35+1.06*coverage);
     normal=normalize(tbn*normalize(dune));
   `,
      );
  };
  // Plaster, textiles and bark darken when wet. Keep rain from polishing cloth.
  for (const name of [
    "wall",
    "detail",
    "trunk",
    "carved",
    "limestone",
    "fabric",
    "rocks",
  ]) {
    const m = mats[name],
      base = m.onBeforeCompile;
    const porous = name === "fabric" || name === "trunk";
    m.customProgramCacheKey = () => "wet-" + name;
    m.onBeforeCompile = (s) => {
      base.call(m, s);
      s.uniforms.humidity = wet;
      s.fragmentShader =
        "uniform float humidity;\n" +
        s.fragmentShader.replace(
          "#include <roughnessmap_fragment>",
          `
    #include <roughnessmap_fragment>
    diffuseColor.rgb*=1.-humidity*.32;
    roughnessFactor=mix(roughnessFactor,${porous ? ".61" : ".29"},humidity);
    `,
        );
    };
  }
  return {
    update(w) {
      wet.value = w.weather === "Rain" ? 1 : 0;
    },
    dispose() {
      gravel.dispose();
      normal?.dispose();
    },
  };
}
