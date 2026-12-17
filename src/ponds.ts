import * as T from 'three'
import type { Ring } from './world'

export function makePonds(
  polygons: Ring[][],
  floor: (x: number, z: number) => number,
  sky: {
    panorama: T.IUniform<T.Texture>
    cold: T.IUniform<number>
    night: T.IUniform<number>
  },
) {
  const vertices: number[] = []
  for (const polygon of polygons) {
    const rings = polygon.map((r) => r.map(([x, z]) => new T.Vector2(x, z)))
    const all = rings.flat()
    const heights = all.map((p) => floor(p.x, p.y)).sort((a, b) => a - b)
    const waterline = heights[Math.floor(heights.length / 2)]! + 0.18
    for (const face of T.ShapeUtils.triangulateShape(rings[0]!, rings.slice(1)))
      for (const i of face) {
        const p = all[i]!
        vertices.push(p.x, waterline, p.y)
      }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: sky,
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec3 point;void main(){point=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 point;
    uniform sampler2D panorama; uniform float cold,night;
    void main(){
      vec3 eye=normalize(cameraPosition-point);
      vec2 p=point.xz;
      vec2 slope=vec2(sin(dot(p,vec2(4.3,1.8))+.8*sin(p.y)),sin(dot(p,vec2(1.3,6.1))));
      slope+=.35*vec2(sin(dot(p,vec2(12.,9.))),cos(dot(p,vec2(7.,11.))));
      vec3 ray=reflect(-eye, normalize(vec3(slope.x*.045,1.,slope.y*.045)));
      vec2 uv=vec2(atan(ray.z,ray.x)/6.2831853+.5,asin(clamp(ray.y,0.,1.))/1.5707963);
      // A mildly blurred sky, with the bank colour still visible at the waterline.
      vec3 sky=textureLod(panorama,uv,3.).rgb * mix(vec3(1.),vec3(.62,.44,.47),night);
      float fresnel=.09+.65*pow(1.-clamp(eye.y,0.,1.),3.);
      vec3 water=mix(vec3(.045,.085,.064),vec3(.07,.12,.15),cold);
      vec3 reflection=mix(water,sky,fresnel);
      gl_FragColor=vec4(reflection,.61+.24*fresnel);
      #include <colorspace_fragment>
    }`,
  })
  return new T.Mesh(geometry, material)
}
