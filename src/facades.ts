import * as THREE from 'three'

type Point = [number, number]
type Building = { r: Point[][]; y: number; h: number; m: number; f: number; k: number }
type Wall = import('./roofGeometry').SurveyWall
type Survey = Pick<import('./roofGeometry').RoofSurvey, 'walls'>
type Skin = 'city' | 'court' | 'mary' | 'screen' | 'panel' | 'house' | 'utility' | 'aero' | 'fiore'
type Vertex = [number, number, number]
type Batch = { positions: number[]; uvs: number[]; colors: number[] }
type UV = [number, number]

const bayWidth: Record<Skin, number> = {
  city: 3.8,
  court: 3.8,
  mary: 3.4,
  screen: 3.4,
  panel: 3.45,
  house: 3.25,
  utility: 4.5,
  aero: 4.2,
  fiore: 3.8,
}
const columns = 8
const rows = 12
const tile = 96
const blank = (): Batch => ({ positions: [], uvs: [], colors: [] })
const unitUVs: [UV, UV, UV, UV] = [
  [0, 0],
  [0, 1],
  [1, 1],
  [1, 0],
]

// Compose storeys from the visible cladding, opening and spandrel proportions.
// Bottom row of the canvas is the ground storey in Three's texture coordinates.
function paintSkin(skin: Skin) {
  const c = document.createElement('canvas')
  const pixelsPerBay = 64
  c.width = columns * pixelsPerBay
  c.height = rows * pixelsPerBay
  const g = c.getContext('2d')!
  g.scale(pixelsPerBay / tile, pixelsPerBay / tile)
  const rect = (x: number, y: number, w: number, h: number, fill: string) => {
    g.fillStyle = fill
    g.fillRect(x, y, w, h)
  }
  const glazing = (x: number, y: number, w: number, h: number, frame: string, seed: number) => {
    rect(x, y, w, h, frame)
    const inset = 2.8
    const light = seed % 9
    const shade = g.createLinearGradient(x, y, x + w * 0.27, y + h)
    shade.addColorStop(0, `rgb(${69 + light * 3},${87 + light * 3},${103 + light * 3})`)
    shade.addColorStop(0.63, `rgb(${98 + light * 3},${109 + light * 3},${111 + light * 3})`)
    shade.addColorStop(1, `rgb(${52 + light * 2},${65 + light * 2},${64 + light * 2})`)
    g.fillStyle = shade
    g.fillRect(x + inset, y + inset, w - inset * 2, h - inset * 2)
    if (seed % 4 === 1) rect(x + inset, y + inset, (w - inset * 2) * 0.35, h - inset * 2, '#c2c2b9')
    if (w > 34) rect(x + w * 0.52, y + 1, 2.5, h - 2, frame)
    rect(x + inset, y + inset, w - inset * 2, 2.5, '#43494b')
  }
  for (let floor = 0; floor < rows; floor++)
    for (let bay = 0; bay < columns; bay++) {
      g.save()
      g.translate(bay * tile, (rows - 1 - floor) * tile)
      const seed = bay * 41 + floor * 29 + 7
      if (skin === 'city' || skin === 'court') {
        // The boulevard front alternates graphite frames, white bays and amber
        // fibre-cement panels. The inner elevations have much quieter white bands.
        const street = skin === 'city'
        const dark = street && bay < 5
        const ochre = dark && (bay === (Math.floor(floor / 2) + 1) % 4 || (floor % 4 === 1 && bay === 3))
        rect(0, 0, tile, tile, dark ? '#626772' : '#f1efec')
        if (floor === 0) {
          rect(0, 0, tile, tile, '#bab8b4')
          glazing(7, 11, 82, 80, '#3f4547', seed)
          rect(0, 0, tile, 8, '#898b89')
        } else {
          const loggia = (bay + 1) % 3 !== 0
          if (loggia) {
            rect(7, 8, 82, 67, '#666966')
            rect(11, 14, 73, 55, ochre ? '#c28a49' : '#b2aea5')
            glazing(24, 18, 53, 48, '#564e49', seed)
            rect(7, 8, 82, 8, '#585a59')
            rect(7, 56, 82, 19, ochre ? '#e5a528' : '#9daaad')
            rect(7, 55, 82, 2, '#d7dcda')
            for (let k = 0; k < 4; k++) rect(7 + k * 27, 55, 1.3, 20, '#797e7b')
          } else {
            rect(7, 8, 82, 67, ochre ? '#e6a32d' : dark ? '#b7bdc2' : '#dedcda')
            glazing(18, 15, 59, 48, '#655a51', seed)
          }
          if (ochre) rect(7, 75, 82, 15, '#eba932')
          rect(0, 92, tile, 4, dark ? '#4f535d' : '#d5d4ce')
        }
      } else if (skin === 'mary') {
        rect(0, 0, tile, tile, '#f3f1e9')
        const wide = bay % 3 !== 1
        const width = wide ? 66 : 30
        glazing((tile - width) / 2, 14, width, 79, '#24292c', seed)
        if (!wide && floor > 0) {
          rect(32, 61, 32, 1.7, '#3b3e40')
          for (let k = 0; k < 6; k++) rect(32 + k * 6, 63, 1.1, 29, '#494c4b')
        }
      } else if (skin === 'aero') {
        rect(0, 0, tile, tile, '#f1efe6')
        rect(11, 7, 82, 85, '#566f6d')
        glazing(28, 11, 57, 79, '#303a3c', seed)
        rect(11, 88, 82, 6, '#424e50')
      } else if (skin === 'fiore') {
        rect(0, 0, tile, tile, '#f3efe3')
        const wide = bay % 3 === 0
        const w = wide ? 76 : 33
        glazing((tile - w) / 2, 14, w, 78, '#52483c', seed)
        rect(0, 0, tile, 4, '#c7c1b4')
        if (floor > 0) {
          rect(0, 64, tile, 2, '#645f54')
          for (let k = 0; k < 12; k++) rect(k * 8, 66, 1.3, 25, '#837f72')
        }
      } else if (skin === 'screen') {
        rect(0, 0, tile, tile, '#6d7f79')
        glazing(9, 8, 80, 74, '#4e5857', seed)
        const open = (floor + bay * 3) % 13 === 4
        for (let k = 0; k < 6; k++) {
          rect(k * 16, 3, open ? 5 : 13, 86, open ? '#727c76' : 'rgba(128,142,129,.67)')
          rect(k * 16, 3, 1.4, 86, '#424d47')
        }
        rect(0, 88, tile, 8, '#cecac0')
      } else {
        rect(0, 0, tile, tile, '#f3f2ed')
        const strip = skin === 'panel' && (bay === 2 || bay === 3)
        if (skin === 'utility') {
          rect(0, 0, 1.2, tile, '#bec2bf')
          if (floor % 2 === 0) glazing(5, 20, 86, 29, '#737e7f', seed)
        } else if (strip) {
          rect(5, 10, 86, 72, '#b3b6b5')
          glazing(17, 17, 59, 54, '#dee2de', seed)
          rect(5, 61, 86, 23, '#d7d9d4')
          rect(5, 60, 86, 2, '#8e928d')
        } else {
          const w = skin === 'panel' ? 54 : 42
          glazing((tile - w) / 2, 19, w, 49, '#dfdfd8', seed)
          rect((tile - w) / 2 - 2, 68, w + 4, 3, '#9b9d97')
        }
      }
      g.restore()
    }
  const texture = new THREE.CanvasTexture(c)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.anisotropy = 8
  return texture
}

function quad(
  batch: Batch,
  corners: [Vertex, Vertex, Vertex, Vertex],
  uv: [UV, UV, UV, UV],
  color: THREE.Color,
) {
  for (const i of [0, 1, 2, 0, 2, 3]) {
    batch.positions.push(...corners[i]!)
    batch.uvs.push(...uv[i]!)
    batch.colors.push(color.r, color.g, color.b)
  }
}

function fallbackWalls(b: Building) {
  const walls: Wall[] = []
  b.r.forEach((source, ringIndex) => {
    const area = source.reduce((sum, p, i) => {
      const q = source[(i + 1) % source.length]!
      return sum + p[0] * q[1] - p[1] * q[0]
    }, 0)
    const points = area > 0 === (ringIndex === 0) ? source : [...source].reverse()
    points.forEach(([x1, z1], i) => {
      const [x2, z2] = points[(i + 1) % points.length]!
      const bottom = b.y + b.m - (b.m ? 0 : 1)
      walls.push({
        x1,
        z1,
        x2,
        z2,
        top1: b.y + b.h,
        top2: b.y + b.h,
        bottom1: bottom,
        bottom2: bottom,
        step: false,
      })
    })
  })
  return walls
}

function centerOf(ring: Point[]) {
  let area = 0,
    x = 0,
    z = 0
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length]!,
      cross = p[0] * q[1] - q[0] * p[1]
    area += cross
    x += (p[0] + q[0]) * cross
    z += (p[1] + q[1]) * cross
  })
  return [x / (3 * area), z / (3 * area)] as const
}

const railColor = new THREE.Color('#30383a')
const slabColor = new THREE.Color('#a5a49d')
function addBalcony(batch: Batch, wall: Wall, start: number, end: number, height: number) {
  const dx = wall.x2 - wall.x1,
    dz = wall.z2 - wall.z1,
    length = Math.hypot(dx, dz)
  const tx = dx / length,
    tz = dz / length,
    nx = tz,
    nz = -tx
  const point = (s: number, out: number, y: number): Vertex => [
    wall.x1 + tx * s + nx * out,
    y,
    wall.z1 + tz * s + nz * out,
  ]
  const depth = 1.05
  quad(
    batch,
    [point(start, 0, height), point(start, depth, height), point(end, depth, height), point(end, 0, height)],
    unitUVs,
    slabColor,
  )
  quad(
    batch,
    [
      point(start, depth, height - 0.16),
      point(start, depth, height),
      point(end, depth, height),
      point(end, depth, height - 0.16),
    ],
    unitUVs,
    slabColor,
  )
  const rail = height + 1.03
  quad(
    batch,
    [
      point(start, depth, rail - 0.065),
      point(start, depth, rail),
      point(end, depth, rail),
      point(end, depth, rail - 0.065),
    ],
    unitUVs,
    railColor,
  )
  for (const s of [start, end]) {
    quad(
      batch,
      [point(s, 0, rail - 0.065), point(s, 0, rail), point(s, depth, rail), point(s, depth, rail - 0.065)],
      unitUVs,
      railColor,
    )
    quad(
      batch,
      [
        point(s, 0, height - 0.16),
        point(s, 0, height),
        point(s, depth, height),
        point(s, depth, height - 0.16),
      ],
      unitUVs,
      slabColor,
    )
  }
  for (let s = start; s <= end + 0.005; s += 0.24) {
    quad(
      batch,
      [
        point(s, depth, height),
        point(s, depth, rail),
        point(s + 0.032, depth, rail),
        point(s + 0.032, depth, height),
      ],
      unitUVs,
      railColor,
    )
  }
}

// The projecting floor edges on the boulevard and white courtyard frames cast
// a visible return beneath each loggia. Keep their fronts on the same cladding
// UVs as the wall so an amber vertical panel continues across its floor edge.
function addLoggiaEdges(
  batch: Batch,
  wall: Wall,
  startBay: number,
  endBay: number,
  storey: number,
  base: number,
) {
  const { x1, z1, x2, z2, top1, top2, bottom1, bottom2 } = wall
  const dx = x2 - x1,
    dz = z2 - z1,
    length = Math.hypot(dx, dz)
  const nx = dz / length,
    nz = -dx / length
  const point = (t: number, depth: number, y: number): Vertex => [
    x1 + t * dx + nx * depth,
    y,
    z1 + t * dz + nz * depth,
  ]
  const u = (t: number) => (startBay + (endBay - startBay) * t) / columns
  const v = (y: number) => (y - base) / (rows * storey)
  const first = Math.max(1, Math.ceil((Math.max(bottom1, bottom2) - base + 0.3) / storey))
  const last = Math.floor((Math.min(top1, top2) - base - 0.05) / storey)
  for (let f = first; f <= last; f++) {
    const y = base + f * storey,
      lower = y - 0.2
    const front: [UV, UV, UV, UV] = [
      [u(0), v(lower)],
      [u(0), v(y)],
      [u(1), v(y)],
      [u(1), v(lower)],
    ]
    quad(
      batch,
      [point(0, 0.29, lower), point(0, 0.29, y), point(1, 0.29, y), point(1, 0.29, lower)],
      front,
      white,
    )
    quad(
      batch,
      [point(0, 0, y), point(1, 0, y), point(1, 0.29, y), point(0, 0.29, y)],
      [
        [u(0), v(y)],
        [u(1), v(y)],
        [u(1), v(y + 0.05)],
        [u(0), v(y + 0.05)],
      ],
      white,
    )
    quad(
      batch,
      [point(0, 0, lower), point(0, 0.29, lower), point(1, 0.29, lower), point(1, 0, lower)],
      [
        [u(0), v(lower)],
        [u(0), v(lower - 0.05)],
        [u(1), v(lower - 0.05)],
        [u(1), v(lower)],
      ],
      white,
    )
  }
}

const white = new THREE.Color('#ffffff')
const plaster = ['#e7e5df', '#e8e4d7', '#d6d8d6', '#e8e2d5', '#d6cbbd', '#e2ddcc']
export function createFacades(
  buildings: Building[],
  survey?: Survey,
  facadePaint?: (index: number) => string | undefined,
  custom?: ReadonlySet<number>,
) {
  const group = new THREE.Group()
  const batches = new Map<Skin, Batch>()
  const solidDetails = blank()
  const flashing = new THREE.Color('#b6b8b6')
  buildings.forEach((b, index) => {
    if (custom?.has(index)) return
    const [cx, cz] = centerOf(b.r[0]!)
    const mary = Math.hypot(cx - 7.7, cz - 48.9) < 5 || Math.hypot(cx + 16, cz - 31.5) < 5
    const city = b.k === 3
    const aero = Math.hypot(cx + 0.3, cz + 11.6) < 4
    const fiore = Math.hypot(cx - 63, cz - 27) < 4
    const hashed = Math.abs(Math.round(cx * 29 + cz * 43))
    const color = new THREE.Color(facadePaint?.(index) ?? plaster[hashed % plaster.length]!)
    const walls = survey?.walls(index) ?? fallbackWalls(b)
    const storey = city ? 3.18 : mary ? 3.15 : THREE.MathUtils.clamp(b.h / Math.max(1, b.f), 2.65, 4.0)
    for (const wall of walls) {
      const { x1, z1, x2, z2, top1, top2, bottom1, bottom2 } = wall
      const dx = x2 - x1,
        dz = z2 - z1,
        length = Math.hypot(dx, dz)
      if (length < 0.025) continue
      if (wall.step && Math.max(top1 - bottom1, top2 - bottom2) < 1.9) {
        // Low measured steps represent parapets and rooftop equipment housings.
        quad(
          solidDetails,
          [
            [x1, bottom1, z1],
            [x1, top1, z1],
            [x2, top2, z2],
            [x2, bottom2, z2],
          ],
          unitUVs,
          flashing,
        )
        continue
      }
      const nx = dz / length,
        nz = -dx / length
      // Glass acoustic screens face the tram corridor at the SW ends of nos. 6 and 8.
      const glassFront = mary && nx < -0.54 && nz > 0.36 && (x1 + x2) / 2 < -18
      const streetFront = city && (cx < -70 ? nz < -0.48 : nx > 0.47 && nz < 0.65)
      let skin: Skin = b.k === 2 ? 'utility' : b.k === 1 ? 'panel' : 'house'
      if (aero) skin = 'aero'
      if (fiore) skin = 'fiore'
      if (mary) skin = glassFront ? 'screen' : 'mary'
      if (city) skin = streetFront ? 'city' : 'court'
      if (!batches.has(skin)) batches.set(skin, blank())
      const batch = batches.get(skin)!
      // Project to a consistent bay grid across collinear eave segments, including
      // sub-metre edges digitised around beams along the boulevard.
      const bearing = (Math.round(Math.atan2(dz, dx) / (Math.PI / 36)) * Math.PI) / 36
      const tx = Math.cos(bearing),
        tz = Math.sin(bearing)
      const u1 = ((x1 - cx) * tx + (z1 - cz) * tz) / bayWidth[skin]
      const u2 = u1 + length / bayWidth[skin]
      const v = (y: number) => (y - b.y) / (storey * rows)
      const uv: [UV, UV, UV, UV] = [
        [u1 / columns, v(bottom1)],
        [u1 / columns, v(top1)],
        [u2 / columns, v(top2)],
        [u2 / columns, v(bottom2)],
      ]
      quad(
        batch,
        [
          [x1, bottom1, z1],
          [x1, top1, z1],
          [x2, top2, z2],
          [x2, bottom2, z2],
        ],
        uv,
        city || mary || aero || fiore ? white : color,
      )
      if ((city || aero || fiore) && length > 0.4) addLoggiaEdges(batch, wall, u1, u2, storey, b.y)
      if (skin === 'mary' && !wall.step && length > 2.65) {
        for (let col = Math.floor(u1); col <= Math.floor(u2); col++) {
          if ((((col % columns) + columns) % columns) % 3 === 1) continue
          const a = Math.max(0.08, (col + 0.09 - u1) * bayWidth[skin])
          const end = Math.min(length - 0.08, (col + 0.91 - u1) * bayWidth[skin])
          if (end - a < 1.6) continue
          const bottom = Math.max(bottom1, bottom2)
          const top = Math.min(top1, top2)
          for (let floor = 1; floor <= b.f; floor++) {
            const height = b.y + floor * storey + 0.12
            if (height >= bottom + 0.12 && height + 1.15 < top) addBalcony(solidDetails, wall, a, end, height)
          }
        }
      }
    }
  })
  function addMesh(batch: Batch, texture: THREE.Texture | null, doubleSide = false) {
    if (!batch.positions.length) return
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(batch.positions, 3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(batch.colors, 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(batch.uvs, 2))
    geometry.computeVertexNormals()
    const material = new THREE.MeshLambertMaterial({
      map: texture,
      vertexColors: true,
      side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    })
    group.add(new THREE.Mesh(geometry, material))
  }
  batches.forEach((batch, skin) => addMesh(batch, paintSkin(skin)))
  addMesh(solidDetails, null, true)
  return group
}
