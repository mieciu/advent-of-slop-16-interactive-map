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
export type FacadePhotos = { frontage: HTMLImageElement; plaster: HTMLImageElement }

function paintSkin(skin: Skin, photos: FacadePhotos) {
  const c = document.createElement('canvas')
  const pixelsPerBay = window.innerWidth < 700 ? 88 : 128
  c.width = columns * pixelsPerBay
  c.height = rows * pixelsPerBay
  const g = c.getContext('2d')!
  g.scale(pixelsPerBay / tile, pixelsPerBay / tile)
  let wearX = 0,
    wearY = 0
  const rect = (x: number, y: number, w: number, h: number, fill: string) => {
    g.fillStyle = fill
    g.fillRect(x, y, w, h)
    if (w === tile && h === tile) {
      g.save()
      g.globalCompositeOperation = 'multiply'
      g.globalAlpha = 0.3
      g.drawImage(photos.plaster, wearX, wearY, 190, 190, x, y, w, h)
      g.restore()
    }
  }
  function photograph(cell: number, x: number, y: number, w: number, h: number) {
    g.drawImage(photos.frontage, (cell % 4) * 192, Math.floor(cell / 4) * 192, 192, 192, x, y, w, h)
  }
  function glazing(x: number, y: number, w: number, h: number, frame: string, seed: number) {
    // Recess, frame, glass and sill have separate edges at pedestrian scale.
    rect(x - 1.4, y - 1.2, w + 2.8, h + 3.8, '#b8b6ae')
    rect(x, y, w, h, frame)
    photograph(8 + (seed % 3), x + 2.6, y + 2.6, w - 5.2, h - 5.2)
    if (w > 34) rect(x + w * 0.52, y + 1, 2, h - 2, frame)
    const reveal = g.createLinearGradient(0, y + 2, 0, y + 10)
    reveal.addColorStop(0, 'rgba(25,27,26,.42)')
    reveal.addColorStop(1, 'rgba(25,27,26,0)')
    g.fillStyle = reveal
    g.fillRect(x + 2, y + 2, w - 4, 8)
    rect(x - 1, y + h, w + 2, 1.4, '#a7a69f')
  }
  for (let floor = 0; floor < rows; floor++)
    for (let bay = 0; bay < columns; bay++) {
      g.save()
      g.translate(bay * tile, (rows - 1 - floor) * tile)
      const seed = bay * 41 + floor * 29 + 7
      wearX = (seed * 7) % 190
      wearY = (seed * 11) % 190
      if (skin === 'city' || skin === 'court') {
        const street = skin === 'city'
        if (floor === 0 && street) {
          rect(0, 0, tile, tile, '#767679')
          photograph(11, 3, 10, 90, 83)
          rect(0, 3, tile, 5, '#464a4d')
          rect(0, 92, tile, 4, '#747573')
        } else if (!street || bay >= 5) {
          photograph(4 + ((bay + Math.floor(floor / 3)) % 4), 0, 0, tile, tile)
        } else {
          const opening = (bay + Math.floor(floor / 4)) % 4
          const amber = bay === (Math.floor(floor / 2) + 1) % 4 || (floor % 4 === 1 && bay === 3)
          let panel = 12 + opening
          if (amber) panel = floor % 2 === 0 ? 0 : 3
          else if (opening === 1 && floor % 3 === 1) panel = 1
          photograph(panel, 0, 0, tile, tile)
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
  photos: FacadePhotos,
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
  batches.forEach((batch, skin) => addMesh(batch, paintSkin(skin, photos)))
  addMesh(solidDetails, null, true)
  return group
}
