import * as T from 'three'

// Orthophotography supplies the boundaries and the baked shadows. Greener
// ground collects snow; asphalt retains most of its photographed luminance.
export function winterSurface(material: T.MeshBasicMaterial, amount: { value: number }, rooftop: boolean) {
  const prior = material.onBeforeCompile.bind(material)
  material.onBeforeCompile = (shader, renderer) => {
    prior(shader, renderer)
    shader.uniforms.winterAmount = amount
    shader.vertexShader =
      'varying vec3 seasonPoint;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        'seasonPoint=(modelMatrix*vec4(transformed,1.)).xyz;\n#include <project_vertex>',
      )
    shader.fragmentShader =
      'varying vec3 seasonPoint; uniform float winterAmount;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      if(winterAmount>.5){
        vec3 rgb=diffuseColor.rgb;
        float lum=dot(rgb,vec3(.2126,.7152,.0722));
        float grass=smoothstep(.02,.23,(rgb.g-rgb.b)/max(.04,rgb.g))*smoothstep(-.28,.02,(rgb.g-rgb.r)/max(.04,rgb.g));
        float drift=.5+.24*sin(seasonPoint.x*.24+sin(seasonPoint.z*.15))+.15*cos(seasonPoint.z*.41);
        float coverage=${rooftop ? 'clamp(.65+.25*drift,0.,1.)' : 'clamp(.12+.86*grass+.09*drift,0.,1.)'};
        vec3 snow=vec3(.62,.72,.82)*(.46+.75*smoothstep(.015,.50,lum)) + vec3(.06)*drift;
        diffuseColor.rgb=mix(vec3(lum)*vec3(.88,.96,1.04),snow,coverage);
      }
      #include <color_fragment>`,
      )
  }
  material.customProgramCacheKey = () => (rooftop ? 'snow-roof' : 'snow-ground-' + material.name)
}
