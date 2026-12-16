import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { decodeRoofSurvey, type RoofSurvey } from './roofGeometry'
import { facadePaint, roofPhotoOffset } from './buildingCorrections'
import { createFacades } from './facades'
import { makePonds } from './ponds'
import { makeTrees } from './vegetation'
import { places, type Place } from './places'

export type Ring = [number, number][]
export type MapData = {
  bounds: [number, number, number, number]
  size: [number, number]
  streets: [number, Ring][]
  water: Ring[][]
}
type Building = { r: Ring[]; y: number; h: number; m: number; f: number; k: number }
type Batch = { vertices: number[]; uv: number[] }
const emptyBatch = (): Batch => ({ vertices: [], uv: [] })
function mesh(batch: Batch, material: T.Material) {
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(batch.vertices, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(batch.uv, 2))
  return new T.Mesh(geo, material)
}

const coreBounds: [number, number, number, number] = [
  -0.0075 * 68260,
  -0.0035 * 111270,
  0.0075 * 68260,
  0.004 * 111270,
]
const aerialUV = (x: number, z: number, b: MapData['bounds']) => [
  (x - b[0]) / (b[2] - b[0]),
  1 - (z - b[1]) / (b[3] - b[1]),
]
const insideCore = (x: number, z: number) =>
  x >= coreBounds[0] && x <= coreBounds[2] && z >= coreBounds[1] && z <= coreBounds[3]

function buildCity(
  buildings: Building[],
  aerial: T.Texture,
  core: T.Texture,
  bounds: MapData['bounds'],
  survey: RoofSurvey,
) {
  // Paint samples and local photo offsets belong to this particular footprint revision.
  const registered = survey.footprintRevision === 3567308005
  const correctedUV = registered ? roofPhotoOffset : undefined
  const roofs = [emptyBatch(), emptyBatch()]
  for (const [index, b] of buildings.entries()) {
    if (survey.has(index)) continue
    const top = b.y + b.h
    const rings = b.r.map((r) => r.map(([x, z]) => new T.Vector2(x, z)))
    const triangles = T.ShapeUtils.triangulateShape(rings[0]!, rings.slice(1)),
      flat = rings.flat()
    const detail = flat.every((p) => insideCore(p.x, p.y)) ? 1 : 0,
      roof = roofs[detail]!
    for (const triangle of triangles)
      for (const vi of triangle) {
        const p = flat[vi]!
        roof.vertices.push(p.x, top, p.y)
        const shift = detail && correctedUV ? correctedUV(index, p.x, p.y) : ([0, 0] as const)
        roof.uv.push(...aerialUV(p.x + shift[0], p.y + shift[1], detail ? coreBounds : bounds))
      }
  }
  const group = new T.Group()
  group.add(createFacades(buildings, survey, registered ? facadePaint : undefined))
  roofs.forEach((batch, i) =>
    group.add(mesh(batch, new T.MeshBasicMaterial({ map: i ? core : aerial, side: T.DoubleSide }))),
  )
  group.add(...survey.meshes(aerial, core, bounds, coreBounds, correctedUV))
  return group
}

export async function makeWorld(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  const json = async <T>(name: string): Promise<T> => {
    const response = await fetch('./map/' + name)
    if (!response.ok) throw Error(name)
    return response.json()
  }
  const binary = async (name: string) => {
    const res = await fetch('./map/' + name + '.bin')
    if (!res.ok) throw Error(name)
    return res.arrayBuffer()
  }
  const heights = async (name: string) => new Int16Array(await binary(name))
  const textures = new T.TextureLoader()
  const texture = async (name: string) => {
    const t = await textures.loadAsync('./map/' + name + '.webp')
    t.colorSpace = T.SRGBColorSpace
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
    return t
  }
  const [data, buildings, surface, ground, aerial, core, context, trees, rawRoofs] = await Promise.all([
    json<MapData>('map.json'),
    json<Building[]>('buildings.json'),
    heights('surface'),
    heights('ground'),
    texture('aerial'),
    texture('core'),
    texture('context'),
    makeTrees(),
    binary('roofs'),
  ])
  const [x0, z0, x1, z1] = data.bounds,
    [nx, nz] = data.size
  const floor = (x: number, z: number) => {
    const cols = (nx - 1) / 5 + 1,
      rows = (nz - 1) / 5 + 1
    const u = T.MathUtils.clamp(((x - x0) / (x1 - x0)) * (cols - 1), 0, cols - 1),
      v = T.MathUtils.clamp(((z - z0) / (z1 - z0)) * (rows - 1), 0, rows - 1)
    const i = Math.floor(u),
      j = Math.floor(v),
      a = u - i,
      b = v - j
    const sample = (di: number, dj: number) =>
      ground[Math.min(rows - 1, j + dj) * cols + Math.min(cols - 1, i + di)]! / 10
    return (
      (1 - b) * ((1 - a) * sample(0, 0) + a * sample(1, 0)) + b * ((1 - a) * sample(0, 1) + a * sample(1, 1))
    )
  }
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(42, 1, 1, 14000)
  scene.background = new T.Color('#d1cbb9')
  scene.fog = new T.FogExp2('#bbc5c4', 0.00044)
  const hemi = new T.HemisphereLight('#fffdf7', '#a9b0ba', 1.8)
  scene.add(hemi)
  const sun = new T.DirectionalLight('#fff2df', 1.65)
  sun.position.set(-500, 650, 300)
  scene.add(sun)
  const city = buildCity(buildings, aerial, core, data.bounds, decodeRoofSurvey(rawRoofs, buildings))
  scene.add(city, trees.object, makePonds(data.water, floor))
  const terrain = new T.PlaneGeometry(x1 - x0, z1 - z0, (nx - 1) / 2, (nz - 1) / 2)
  terrain.rotateX(-Math.PI / 2)
  terrain.translate((x0 + x1) / 2, 0, (z0 + z1) / 2)
  const pos = terrain.attributes.position!
  const cols = (nx + 1) / 2
  for (let i = 0; i < pos.count; i++)
    pos.setY(i, surface[Math.floor(i / cols) * 2 * nx + (i % cols) * 2]! / 10)
  terrain.computeBoundingSphere()
  const groundMaterial = new T.MeshBasicMaterial({ map: aerial })
  // Share the surface grid between the neighbourhood image and its higher-resolution centre.
  groundMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.corePhoto = { value: core }
    shader.vertexShader =
      'varying vec2 worldXZ;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n worldXZ = position.xz;',
      )
    shader.fragmentShader =
      'varying vec2 worldXZ; uniform sampler2D corePhoto;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
      vec2 cuv=(worldXZ-vec2(${coreBounds[0]},${coreBounds[1]}))/vec2(${coreBounds[2] - coreBounds[0]},${coreBounds[3] - coreBounds[1]});
      if(all(greaterThanEqual(cuv,vec2(0.0))) && all(lessThanEqual(cuv,vec2(1.0)))) {
        float edge=min(min(cuv.x,1.0-cuv.x),min(cuv.y,1.0-cuv.y));
        diffuseColor.rgb=mix(diffuseColor.rgb, diffuse*texture2D(corePhoto,vec2(cuv.x,1.0-cuv.y)).rgb,smoothstep(0.0,0.015,edge));
      }`,
      )
  }
  scene.add(new T.Mesh(terrain, groundMaterial))
  const outer = new T.PlaneGeometry(0.104 * 68260, 0.056 * 111270)
  outer.rotateX(-Math.PI / 2)
  const distant = new T.Mesh(outer, new T.MeshBasicMaterial({ map: context }))
  distant.position.set(0.001 * 68260, -4, 0.001 * 111270)
  scene.add(distant)
  const controls = new OrbitControls(camera, canvas)
  controls.enableDamping = true
  controls.dampingFactor = 0.15
  controls.maxPolarAngle = Math.PI * 0.405
  controls.minPolarAngle = 0.001
  controls.minDistance = 75
  controls.maxDistance = 1220
  controls.screenSpacePanning = false
  controls.rotateSpeed = 0.55
  controls.panSpeed = 0.8
  controls.zoomSpeed = 0.8
  const resize = () => {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, w < 700 ? 1.4 : 1.75))
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.setViewOffset(w, h, w > 760 ? -Math.min(145, w * 0.105) : 0, 0, w, h)
    camera.updateProjectionMatrix()
  }
  resize()
  new ResizeObserver(resize).observe(canvas)
  let flight: null | {
    start: number
    from: T.Vector3
    to: T.Vector3
    a: T.Spherical
    b: T.Spherical
    duration: number
  } = null
  function move(x: number, z: number, dist: number, az: number, polar: number, instant = false, y = 0) {
    const target = new T.Vector3(x, floor(x, z) + y, z)
    const a = new T.Spherical().setFromVector3(camera.position.clone().sub(controls.target))
    az = a.theta + Math.atan2(Math.sin(az - a.theta), Math.cos(az - a.theta))
    const b = new T.Spherical(dist, polar, az)
    if (instant) {
      controls.target.copy(target)
      camera.position.copy(target).add(new T.Vector3().setFromSpherical(b))
      controls.update()
      flight = null
      return
    }
    flight = {
      start: performance.now(),
      from: controls.target.clone(),
      to: target,
      a,
      b,
      duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 700,
    }
  }
  const home = (instant = false) =>
    move(-80, 82, canvas.clientWidth < 700 ? 830 : 665, -1.95, 0.97, instant, 4)
  home(true)
  controls.addEventListener('start', () => {
    flight = null
  })
  function focus(p: Place, overhead = false) {
    move(
      p.x,
      p.z,
      p.distance,
      overhead ? 0 : p.angle,
      overhead ? 0.001 : p.id === 'kellera' ? 0.65 : 1.03,
      false,
      p.pinHeight * 0.35,
    )
  }
  function changeView(top: boolean) {
    const t = controls.target
    move(
      t.x,
      t.z,
      controls.getDistance(),
      top ? 0 : controls.getAzimuthalAngle(),
      top ? 0.001 : 0.98,
      false,
      t.y - floor(t.x, t.z),
    )
  }
  const roadNames = [
    {
      name: 'Andrieja Sacharowa',
      ends: [
        [-318, 46],
        [-292, -3],
      ],
    },
    {
      name: 'Marymoncka',
      ends: [
        [-163, -53],
        [-100, 53],
      ],
    },
    {
      name: 'Stefana Żeromskiego',
      ends: [
        [-178, 156],
        [-99, 170],
      ],
    },
  ].map((road) => ({
    name: road.name,
    points: road.ends.map(([x, z]) => new T.Vector3(x!, floor(x!, z!) + 1, z!)),
  }))
  const anchors = places.map((p) => new T.Vector3(p.x, floor(p.x, p.z) + p.pinHeight, p.z))
  const projected = new T.Vector3()
  function project(v: T.Vector3) {
    projected.copy(v).project(camera)
    return {
      x: ((projected.x + 1) * canvas.clientWidth) / 2,
      y: ((1 - projected.y) * canvas.clientHeight) / 2,
      visible: projected.z < 1 && projected.z > -1,
    }
  }
  let changed = true
  controls.addEventListener('change', () => {
    changed = true
  })
  const observer = new ResizeObserver(() => {
    changed = true
  })
  observer.observe(canvas)
  function tick(now: number) {
    if (flight) {
      const f = flight,
        q = Math.min(1, (now - f.start) / f.duration),
        v = q * q * (3 - 2 * q)
      controls.target.lerpVectors(f.from, f.to, v)
      camera.position
        .copy(controls.target)
        .add(
          new T.Vector3().setFromSpherical(
            new T.Spherical(
              T.MathUtils.lerp(f.a.radius, f.b.radius, v),
              T.MathUtils.lerp(f.a.phi, f.b.phi, v),
              T.MathUtils.lerp(f.a.theta, f.b.theta, v),
            ),
          ),
        )
      if (q === 1) flight = null
      changed = true
    }
    controls.update()
    const t = controls.target,
      dx = T.MathUtils.clamp(t.x, x0 + 40, x1 - 40) - t.x,
      dz = T.MathUtils.clamp(t.z, z0 + 40, z1 - 40) - t.z
    if (dx || dz) {
      t.x += dx
      t.z += dz
      camera.position.x += dx
      camera.position.z += dz
      controls.update()
    }
    if (changed) {
      renderer.render(scene, camera)
      changed = false
      return true
    }
    return false
  }
  const dusk = (enabled: boolean) => {
    trees.dusk(enabled)
    groundMaterial.color.set(enabled ? '#a996a7' : '#ffffff')
    distant.material.color.copy(groundMaterial.color)
    hemi.color.set(enabled ? '#c9b9cf' : '#fffdf7')
    hemi.intensity = enabled ? 1.05 : 1.8
    sun.color.set(enabled ? '#ffc18a' : '#fff2df')
    sun.intensity = enabled ? 1.25 : 1.65
    for (const object of city.children.slice(1))
      ((object as T.Mesh).material as T.MeshBasicMaterial).color.copy(groundMaterial.color)
    ;(scene.fog as T.FogExp2).color.set(enabled ? '#ad8e90' : '#bbc5c4')
    ;(scene.background as T.Color).copy((scene.fog as T.FogExp2).color)
    changed = true
  }
  return {
    data,
    controls,
    anchors,
    roadNames,
    project,
    tick,
    home,
    focus,
    changeView,
    dusk,
    zoom: (factor: number) => {
      const t = controls.target
      move(
        t.x,
        t.z,
        T.MathUtils.clamp(controls.getDistance() * factor, 75, 1220),
        controls.getAzimuthalAngle(),
        controls.getPolarAngle(),
        false,
        t.y - floor(t.x, t.z),
      )
    },
    pan: (x: number, z: number) =>
      move(x, z, controls.getDistance(), controls.getAzimuthalAngle(), controls.getPolarAngle()),
    north: () => {
      const t = controls.target
      move(t.x, t.z, controls.getDistance(), 0, controls.getPolarAngle(), false, t.y - floor(t.x, t.z))
    },
    setTrees: (on: boolean) => {
      trees.object.visible = on
      changed = true
    },
    setBuildings: (on: boolean) => {
      city.visible = on
      changed = true
    },
    invalidate: () => {
      changed = true
    },
  }
}
