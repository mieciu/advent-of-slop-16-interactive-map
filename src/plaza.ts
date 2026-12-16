import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Street furniture at mapped positions around the public station forecourts.
export function makePlazaFurniture(height: (x: number, z: number) => number) {
  const steel = new T.MeshLambertMaterial({ color: '#706e65' }),
    timber = new T.MeshLambertMaterial({ color: '#825d3e' })
  const pale = new T.MeshLambertMaterial({ color: '#dfddd1' })
  const batches = new Map<T.Material, T.BufferGeometry[]>()
  function place(g: T.BufferGeometry, mat: T.Material, x: number, y: number, z: number, az = 0) {
    g.rotateY(az).translate(x, y, z)
    const b = batches.get(mat) ?? []
    b.push(g)
    batches.set(mat, b)
  }
  const benches = [
    [-177.96, 73.86, -0.22],
    [-183.95, 86.75, -1.7],
    [-186.39, 87.6, -1.7],
    [-236.37, 52.8, 0.65],
    [-237.5, 50.27, 0.36],
    [-237.7, 47.18, 0.08],
    [-230.09, 37.6, -1.0],
    [-227.63, 37.16, -1.4],
    [-224.59, 37.26, -1.7],
  ] as const
  for (const [x, z, a] of benches) {
    const y = height(x, z)
    for (const offset of [-0.65, 0.65])
      place(
        new T.BoxGeometry(0.09, 0.43, 0.48),
        steel,
        x + offset * Math.cos(a),
        y + 0.21,
        z - offset * Math.sin(a),
        a,
      )
    for (let i = 0; i < 5; i++) {
      const d = (i - 2) * 0.098
      place(
        new T.BoxGeometry(1.86, 0.065, 0.09),
        timber,
        x + d * Math.sin(a),
        y + 0.45,
        z + d * Math.cos(a),
        a,
      )
    }
  }
  for (const [x, z] of [
    [-309.48, -30.28],
    [-310.6, -31.21],
    [-311.85, -32.4],
    [-303.36, -36.96],
    [-304.44, -37.94],
    [-305.72, -39.07],
    [-323.09, -6.74],
    [-324.3, -7.72],
    [-325.65, -8.85],
    [-328.15, 0.88],
    [-329.29, -0.03],
    [-330.58, -1.08],
    [-322.04, 11.24],
    [-321.95, 9.69],
    [-321.95, 8.46],
    [-322.38, 6.82],
    [-323.09, 5.4],
    [-324.01, 3.92],
  ] as const) {
    const y = height(x, z)
    place(new T.CylinderGeometry(0.065, 0.085, 0.86, 10), steel, x, y + 0.43, z)
    place(new T.CylinderGeometry(0.068, 0.069, 0.055, 10), pale, x, y + 0.74, z)
  }
  for (const [x, z] of [
    [-168.31, 86.3],
    [-185.9, 103.11],
  ] as const) {
    const y = height(x, z)
    place(new T.CylinderGeometry(0.065, 0.13, 6.3, 12), steel, x, y + 3.15, z)
    place(new T.BoxGeometry(0.64, 0.13, 0.29), steel, x + 0.2, y + 6.32, z)
    place(new T.BoxGeometry(0.42, 0.03, 0.2), pale, x + 0.28, y + 6.24, z)
  }
  // Five inverted-U stands in the mapped ten-space rack by the southern plaza.
  const path = new T.CatmullRomCurve3(
    [
      [-0.43, 0, 0],
      [-0.43, 0.65, 0],
      [-0.34, 0.78, 0],
      [0.34, 0.78, 0],
      [0.43, 0.65, 0],
      [0.43, 0, 0],
    ].map(([x, y, z]) => new T.Vector3(x, y, z)),
  )
  for (let i = 0; i < 5; i++) {
    const x = -174.1 + i * 0.83,
      z = 82.9 + i * 0.62
    place(new T.TubeGeometry(path, 15, 0.029, 7, false), steel, x, height(x, z), z, 0.92)
  }
  const group = new T.Group()
  for (const [mat, geometries] of batches) {
    group.add(new T.Mesh(mergeGeometries(geometries)!, mat))
    geometries.forEach((g) => g.dispose())
  }
  return group
}
