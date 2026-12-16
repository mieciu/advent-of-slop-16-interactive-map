import * as T from 'three'

type Crown = [number, number, number, number, number, number]

// Each quad uses a viewpoint-dependent portrait rendered from a detailed tree mesh.
// Its world-space height, width and position come from the surface survey.
export async function makeTrees() {
  const [atlas, branches, response] = await Promise.all([
    new T.TextureLoader().loadAsync('./map/crowns.webp'),
    new T.TextureLoader().loadAsync('./map/branches.webp'),
    fetch('./map/trees.json'),
  ])
  if (!response.ok) throw Error('Tree canopy data unavailable')
  const trees: Crown[] = await response.json()
  branches.colorSpace = T.SRGBColorSpace
  atlas.colorSpace = T.SRGBColorSpace
  const plane = new T.PlaneGeometry(1, 1)
  const quads = new T.InstancedBufferGeometry()
  quads.index = plane.index
  quads.attributes = plane.attributes
  const centers: number[] = [],
    sizes: number[] = [],
    appearances: number[] = []
  trees.forEach(([x, z, ground, height, width, light], i) => {
    centers.push(x, ground + height / 2, z)
    sizes.push(width * 1.12, height)
    appearances.push(i % 4, 0.94 + (light - 110) / 140, (i % 11) / 10)
  })
  quads.setAttribute('center', new T.InstancedBufferAttribute(new Float32Array(centers), 3))
  quads.setAttribute('dims', new T.InstancedBufferAttribute(new Float32Array(sizes), 2))
  quads.setAttribute('appearance', new T.InstancedBufferAttribute(new Float32Array(appearances), 3))
  quads.instanceCount = trees.length
  const material = new T.ShaderMaterial({
    uniforms: { atlas: { value: atlas }, cold: { value: 0 }, evening: { value: 0 } },
    vertexShader: `
      attribute vec3 center, appearance;
      attribute vec2 dims;
      varying vec2 treeUV;
      varying float daylight, variation, depth;
      void main() {
        vec3 viewDir=normalize(cameraPosition-center);
        float pitch=asin(clamp(viewDir.y,0.,1.));
        float row=pitch<0.58?0.:pitch<1.10?1.:2.;
        treeUV=(vec2(appearance.x,2.-row)+mix(vec2(.016),vec2(.984),uv))/vec2(4.,3.);
        vec4 mv=viewMatrix*vec4(center,1.);
        float extent=sqrt(pow(dims.y*cos(pitch),2.)+pow(dims.x*sin(pitch),2.));
        mv.xy+=position.xy*vec2(dims.x,extent);
        gl_Position=projectionMatrix*mv;
        daylight=appearance.y;variation=appearance.z;depth=-mv.z;
      }`,
    fragmentShader: `
      uniform sampler2D atlas; uniform float evening,cold;
      varying vec2 treeUV; varying float daylight, variation, depth;
      void main() {
        vec4 leaf=texture2D(atlas,treeUV);
        if(leaf.a<mix(.32,.14,cold))discard;
        vec3 tint=mix(vec3(.95,1.14,.91),vec3(1.16,1.17,.92),variation);
        vec3 color=leaf.rgb*mix(tint,vec3(1.05,1.10,1.16),cold)*daylight*1.52;
        color*=mix(vec3(1.),vec3(.69,.54,.67),evening);
        color=mix(color,mix(vec3(.59,.62,.56),vec3(.42,.28,.32),evening),1.-exp(-pow(depth*.00032,2.)));
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  })
  const object = new T.Mesh(quads, material)
  object.frustumCulled = false
  return {
    object,
    winter(on: boolean) {
      material.uniforms.atlas!.value = on ? branches : atlas
      material.uniforms.cold!.value = Number(on)
    },
    dusk: (on: boolean) => {
      material.uniforms.evening!.value = on ? 1 : 0
    },
  }
}
