import {
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  MeshBasicMaterial,
  type Texture,
} from 'three'

type Bounds = readonly [number, number, number, number]
type BuildingShape = { r: ReadonlyArray<ReadonlyArray<readonly [number, number]>> }
type PhotoOffset = (index: number, x: number, z: number) => readonly [number, number]

export interface SurveyWall {
  x1: number
  z1: number
  x2: number
  z2: number
  bottom1: number
  bottom2: number
  top1: number
  top2: number
  step: boolean
}

interface SurveyBuilding {
  vertices: Int16Array
  indices: Uint16Array
  walls: SurveyWall[]
}

function footprintHash(buildings: readonly BuildingShape[]) {
  let hash = 2166136261
  const add = (value: number) => {
    hash = Math.imul(hash ^ value, 16777619)
  }
  for (const building of buildings) {
    for (const ring of building.r) {
      add(ring.length)
      for (const [x, z] of ring) {
        add(Math.round(x * 10))
        add(Math.round(z * 10))
      }
    }
  }
  return hash >>> 0
}

export function decodeRoofSurvey(buffer: ArrayBuffer, buildings: readonly BuildingShape[]) {
  const view = new DataView(buffer)
  const version = new TextDecoder().decode(new Uint8Array(buffer, 0, 4))
  if (
    version !== 'RFS1' ||
    view.getUint16(4, true) !== buildings.length ||
    view.getUint32(8, true) !== footprintHash(buildings)
  ) {
    throw Error('Roof survey and building footprints are different revisions')
  }
  const count = view.getUint16(6, true)
  const records = new Map<number, SurveyBuilding>()
  let offset = 12
  for (let record = 0; record < count; record++) {
    const index = view.getUint16(offset, true)
    const vertexCount = view.getUint16(offset + 2, true)
    const indexCount = view.getUint32(offset + 4, true)
    const wallCount = view.getUint16(offset + 8, true)
    offset += 10
    const vertices = new Int16Array(buffer, offset, vertexCount * 3)
    offset += vertices.byteLength
    const indices = new Uint16Array(buffer, offset, indexCount)
    offset += indices.byteLength
    const walls: SurveyWall[] = []
    for (let wall = 0; wall < wallCount; wall++) {
      const field = (column: number) => view.getInt16(offset + column * 2, true) / 10
      walls.push({
        x1: field(0),
        z1: field(1),
        x2: field(2),
        z2: field(3),
        bottom1: field(4),
        bottom2: field(5),
        top1: field(6),
        top2: field(7),
        step: Boolean(view.getInt16(offset + 16, true)),
      })
      offset += 18
    }
    records.set(index, { vertices, indices, walls })
  }

  return {
    footprintRevision: view.getUint32(8, true),
    has: (index: number) => records.has(index),
    walls: (index: number) => records.get(index)?.walls,

    /** Batch the terrain-aligned roof atlas into one draw call per image. */
    meshes(
      aerial: Texture,
      core: Texture,
      bounds: Bounds,
      coreBounds: Bounds,
      photoOffset?: PhotoOffset,
      custom?: ReadonlySet<number>,
    ) {
      const batches = [aerial, core].map((texture) => ({
        texture,
        position: [] as number[],
        uv: [] as number[],
        faces: [] as number[],
      }))
      for (const [index, { vertices, indices }] of records) {
        if (custom?.has(index)) continue
        let detail = true
        for (let i = 0; i < vertices.length; i += 3) {
          const x = vertices[i]! / 10,
            z = vertices[i + 2]! / 10
          if (x < coreBounds[0] || x > coreBounds[2] || z < coreBounds[1] || z > coreBounds[3]) {
            detail = false
            break
          }
        }
        const b = detail ? coreBounds : bounds
        const batch = batches[detail ? 1 : 0]!
        const base = batch.position.length / 3
        for (let i = 0; i < vertices.length; i += 3) {
          const x = vertices[i]! / 10,
            y = vertices[i + 1]! / 10,
            z = vertices[i + 2]! / 10
          batch.position.push(x, y, z)
          const shift = detail && photoOffset ? photoOffset(index, x, z) : undefined
          batch.uv.push(
            (x + (shift?.[0] ?? 0) - b[0]) / (b[2] - b[0]),
            (b[3] - z - (shift?.[1] ?? 0)) / (b[3] - b[1]),
          )
        }
        for (const vertex of indices) batch.faces.push(base + vertex)
      }
      return batches.map((batch) => {
        const geometry = new BufferGeometry()
        geometry.setAttribute('position', new Float32BufferAttribute(batch.position, 3))
        geometry.setAttribute('uv', new Float32BufferAttribute(batch.uv, 2))
        geometry.setIndex(batch.faces)
        return new Mesh(geometry, new MeshBasicMaterial({ map: batch.texture, side: DoubleSide }))
      })
    },
  }
}

export type RoofSurvey = ReturnType<typeof decodeRoofSurvey>
