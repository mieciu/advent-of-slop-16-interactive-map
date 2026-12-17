import * as T from 'three'

// The upper hemisphere of a photographic panorama stays centred on the camera.
export function makeSky(panorama: T.Texture) {
  panorama.wrapS = T.RepeatWrapping
  const uniforms = { cold: { value: 0 }, night: { value: 0 }, panorama: { value: panorama } }
  const mat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: `varying vec3 ray;void main(){ray=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}`,
    fragmentShader: `varying vec3 ray;uniform float cold,night;uniform sampler2D panorama;
    void main(){
      vec3 d=normalize(ray);
      float up=clamp(d.y,0.,1.);
      vec2 uv=vec2(atan(d.z,d.x)/6.2831853+.5,asin(up)/1.5707963);
      vec2 dx=dFdx(uv), dy=dFdy(uv);
      dx.x-=round(dx.x); dy.x-=round(dy.x);
      vec3 sky=textureGrad(panorama,uv,dx,dy).rgb;
      sky=mix(sky,vec3(.50,.62,.75),.075);
      float lum=dot(sky,vec3(.213,.715,.072));
      sky=mix(sky,vec3(lum)*vec3(.88,.97,1.10)+vec3(.045,.065,.09),cold*.65);
      sky=mix(sky,sky*vec3(.47,.35,.42)+vec3(.12,.055,.03)*(1.-up),night*.9);
      vec3 haze=mix(vec3(.58,.65,.68),vec3(.45,.32,.31),night);
      sky=mix(haze,sky,smoothstep(-.03,.095,d.y));
      gl_FragColor=vec4(sky,1.);
      #include <colorspace_fragment>
    }`,
  })
  const mesh = new T.Mesh(new T.SphereGeometry(30, 28, 12), mat)
  mesh.frustumCulled = false
  mesh.renderOrder = -10
  return { mesh, uniforms }
}
