import * as T from 'three'

// A distant sky centred on the camera keeps the horizon fixed while walking.
export function makeSky() {
  const mat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: { cold: { value: 0 }, night: { value: 0 } },
    vertexShader: `varying vec3 ray;void main(){ray=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}`,
    fragmentShader: `varying vec3 ray;uniform float cold,night;
    void main(){vec3 d=normalize(ray);float up=clamp(d.y,0.,1.);
      vec3 horizon=mix(vec3(.66,.75,.80),vec3(.75,.82,.87),cold);
      vec3 blue=mix(vec3(.20,.44,.69),vec3(.38,.57,.72),cold);
      vec3 sky=mix(horizon,blue,pow(up,.5));
      float streak=sin(d.z*9.+d.x*13.+sin(d.x*7.))*sin(d.x*24.+d.y*15.);
      sky=mix(sky,vec3(.88,.9,.91),.13*smoothstep(-.25,.84,streak)*smoothstep(.035,.24,up));
      sky=mix(sky,mix(vec3(.58,.39,.33),vec3(.12,.15,.25),pow(up,.45)),night*.86);
      gl_FragColor=vec4(sky,1.);
      #include <colorspace_fragment>
    }`,
  })
  const mesh = new T.Mesh(new T.SphereGeometry(30, 28, 12), mat)
  mesh.frustumCulled = false
  mesh.renderOrder = -10
  return { mesh, uniforms: mat.uniforms }
}
