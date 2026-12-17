import * as T from 'three'
import { makePlazaFurniture } from './plaza'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Centres of the rectangular halls in the two OSM station footprints. The main
// doors face opposite ends of Kasprowicza. Local +Z points out of the main doors.
const bearing = Math.atan2(0.798, 0.602)
export const pavilions = [
  { x: -202.285, z: 66.38, heading: bearing, rear: 16.1 },
  { x: -331.745, z: -31.61, heading: bearing + Math.PI, rear: 17.2 },
]

export function isPavilion(ring: readonly (readonly [number, number])[]) {
  const x = ring.reduce((sum, p) => sum + p[0], 0) / ring.length
  const z = ring.reduce((sum, p) => sum + p[1], 0) / ring.length
  return pavilions.some((p) => Math.hypot(p.x - x, p.z - z) < 3.5)
}

export async function makeMetro(floor: (x: number, z: number) => number, aerial: T.Texture) {
  const loader = new T.TextureLoader()
  const photos = await Promise.all(
    ['entry', 'fascia', 'glazing', 'stone'].map(async (name) => {
      const t = await loader.loadAsync('./map/metro-' + name + '.webp')
      t.colorSpace = T.SRGBColorSpace
      t.anisotropy = 8
      return new T.MeshLambertMaterial({ map: t })
    }),
  )
  const [entry, fascia, glazing, stone] = photos as [
    T.MeshLambertMaterial,
    T.MeshLambertMaterial,
    T.MeshLambertMaterial,
    T.MeshLambertMaterial,
  ]
  const cladding = await loader.loadAsync('./map/street/metal.webp')
  cladding.colorSpace = T.SRGBColorSpace
  cladding.anisotropy = 8
  const metal = new T.MeshPhongMaterial({
      map: cladding,
      color: '#e5e5e5',
      specular: '#555b60',
      shininess: 28,
    }),
    trim = new T.MeshLambertMaterial({ color: '#777c7d' })
  const sill = new T.MeshLambertMaterial({ color: '#9e9a92' }),
    reveal = new T.MeshLambertMaterial({ color: '#464a49' })
  const roof = new T.MeshBasicMaterial({ map: aerial, side: T.DoubleSide })
  const group = new T.Group()
  for (const p of pavilions) {
    const hall = new T.Group()
    hall.position.set(p.x, floor(p.x, p.z), p.z)
    hall.rotation.y = p.heading
    const batches = new Map<T.Material, T.BufferGeometry[]>()
    function add(mat: T.Material, g: T.BufferGeometry) {
      const batch = batches.get(mat) ?? []
      batch.push(g)
      batches.set(mat, batch)
    }
    function box(mat: T.Material, x: number, y: number, z: number, w: number, h: number, d: number) {
      add(mat, new T.BoxGeometry(w, h, d).translate(x, y, z))
    }
    function panel(mat: T.Material, x: number, y: number, z: number, w: number, h: number, angle = 0) {
      add(mat, new T.PlaneGeometry(w, h).rotateY(angle).translate(x, y, z))
    }
    function roofStrip(left: number, right: number, sections: readonly (readonly [number, number])[]) {
      const points: number[] = [],
        uv: number[] = []
      for (let i = 1; i < sections.length; i++) {
        const [za, ha] = sections[i - 1]!,
          [zb, hb] = sections[i]!
        for (const [x, y, z] of [
          [left, ha, za],
          [left, hb, zb],
          [right, hb, zb],
          [left, ha, za],
          [right, hb, zb],
          [right, ha, za],
        ] as const) {
          points.push(x, y, z)
          const wx = p.x + Math.cos(p.heading) * x + Math.sin(p.heading) * z
          const wz = p.z - Math.sin(p.heading) * x + Math.cos(p.heading) * z
          uv.push((wx + 511.95) / 1023.9, (445.08 - wz) / 834.525)
        }
      }
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
      g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
      g.computeVertexNormals()
      add(roof, g)
    }
    const wingSections = [
      [-13, 2.7],
      [-10, 2.73],
      [-5, 3.54],
      [0, 4.14],
      [6, 4.38],
      [13, 4.6],
    ] as const
    // Each wing climbs gradually towards the square. Low parapets follow the
    // changing roof height. The centre hall steps up above the paired wings.
    for (const side of [-1, 1]) {
      const x = side * 8.46
      roofStrip(x - 2.85, x + 2.85, wingSections)
      for (let i = 1; i < wingSections.length; i++) {
        const [za, ha] = wingSections[i - 1]!,
          [zb, hb] = wingSections[i]!
        const length = Math.hypot(zb - za, hb - ha),
          pitch = -Math.atan2(hb - ha, zb - za)
        for (const edge of [side * 11.31, side * 5.61]) {
          add(
            metal,
            new T.BoxGeometry(0.14, 0.28, length)
              .rotateX(pitch)
              .translate(edge, (ha + hb) / 2 + 0.13, (za + zb) / 2),
          )
        }
      }
      // Silver panel joints and a stone plinth on the long sides.
      for (let bay = 0; bay < 13; bay++) {
        const z = bay * 2 - 12,
          upper = wingSections.findIndex((s) => s[0] >= z)
        const [za, ha] = wingSections[upper - 1]!,
          [zb, hb] = wingSections[upper]!
        const h = ha + ((hb - ha) * (z - za)) / (zb - za)
        box(metal, side * 11.22, (h - 0.1) / 2, z, 0.17, h + 0.1, 1.98)
        box(trim, side * 11.24, h / 2, z + 1, 0.12, h, 0.028)
      }
      box(sill, side * 11.31, 0.1, 0, 0.15, 0.25, 26)
      for (const end of [-1, 1]) {
        const face = end * 13,
          angle = end === 1 ? 0 : Math.PI,
          h = end === 1 ? 4.6 : 2.7
        box(metal, x, h / 2 - 0.15, face - end * 0.12, 5.7, h + 0.3, 0.23)
        panel(glazing, x, (h - 0.62) / 2 + 0.17, face + end * 0.015, 4.85, h - 0.62, angle)
        box(sill, x, 0.16, face, 5.7, 0.26, 0.42)
        const bandHeight = end === 1 ? 1.32 : 0.68,
          bandY = end === 1 ? 4.38 : h - 0.18
        box(metal, x, bandY, face, 5.7, bandHeight, 0.26)
        for (let bay = 1; bay < 4; bay++)
          box(trim, x - 2.85 + bay * 1.425, bandY, face + end * 0.135, 0.024, bandHeight, 0.014)
      }
    }
    box(stone, 0, 2.1, -0.5, 11.3, 4.7, 25)
    box(metal, 0, 4.6, 2.7, 11.35, 1.56, 20.55)
    roofStrip(-5.65, 5.65, [
      [-p.rear, 4.4],
      [-7.3, 4.68],
      [-6.7, 5.35],
      [13, 5.55],
    ])
    for (const side of [-1, 1]) {
      box(metal, side * 5.66, 4.5, -(p.rear + 7) / 2, 0.14, 0.46, p.rear - 7)
      box(stone, side * 5.6, 2.0, -(p.rear + 7) / 2, 0.2, 4.5, p.rear - 7)
    }
    // A recessed, photographed sliding-door bay beneath the cantilevered sign.
    // The rear vestibule projects beyond the wings.
    for (const end of [-1, 1]) {
      const front = end === 1 ? 13 : -p.rear,
        angle = end === 1 ? 0 : Math.PI
      const h = end === 1 ? 3.72 : 3.26
      panel(entry, 0, h / 2, front - end * 0.92, 10.36, h, angle)
      for (const side of [-1, 1]) box(trim, side * 5.21, h / 2, front - end * 0.46, 0.11, h, 1)
      box(reveal, 0, h + 0.04, front - end * 0.45, 10.52, 0.1, 1)
      box(metal, 0, h + 0.68, front - end * 0.46, 11.35, 1.32, 1)
      panel(fascia, 0, h + 0.68, front + end * 0.047, 11.35, 1.32, angle)
      box(sill, 0, 0.014, front - end * 0.43, 10.39, 0.06, 1.14)
    }
    for (const [mat, geometries] of batches) {
      const nonIndexed = geometries.map((g) => (g.index ? g.toNonIndexed() : g))
      const merged = mergeGeometries(nonIndexed)!
      hall.add(new T.Mesh(merged, mat))
      for (const g of new Set([...geometries, ...nonIndexed])) g.dispose()
    }
    group.add(hall)
  }
  group.add(makePlazaFurniture(floor))
  return { group, roof }
}
