import * as T from 'three'
import type { Ring } from './world'

export function makePonds(polygons: Ring[][], floor: (x: number, z: number) => number) {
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
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec3 point;void main(){point=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 point;void main(){
      vec3 eye=normalize(cameraPosition-point);
      float ripple=sin(point.x*3.1+sin(point.z*.9)*1.8)*sin(point.z*2.7+point.x*.63);
      float glint=pow(max(0.,ripple),6.)*.05;
      float grazing=pow(1.-abs(eye.y),2.);
      vec3 reflection=mix(vec3(.045,.100,.091),vec3(.29,.40,.39),grazing)+glint;
      gl_FragColor=vec4(reflection,.57);
      #include <colorspace_fragment>
    }`,
  })
  return new T.Mesh(geometry, material)
}
