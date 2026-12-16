import * as T from 'three'
import type { MapData, Ring } from './world'

type Barrier = { rings: Ring[]; left: number; right: number; near: number; far: number }

function inRing(x: number, z: number, ring: Ring) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = ring[i]!,
      [c, d] = ring[j]!
    if (b > z !== d > z && x < ((c - a) * (z - b)) / (d - b) + a) inside = !inside
  }
  return inside
}

export function streetWalk(
  canvas: HTMLCanvasElement,
  camera: T.PerspectiveCamera,
  data: MapData,
  buildings: { r: Ring[]; m: number; h: number }[],
  floor: (x: number, z: number) => number,
) {
  const cells = new Map<string, Barrier[]>()
  const cell = (x: number) => Math.floor(x / 32)
  function register(rings: Ring[]) {
    const xs = rings[0]!.map((p) => p[0]),
      zs = rings[0]!.map((p) => p[1])
    const b = {
      rings,
      left: Math.min(...xs),
      right: Math.max(...xs),
      near: Math.min(...zs),
      far: Math.max(...zs),
    }
    for (let i = cell(b.left); i <= cell(b.right); i++)
      for (let j = cell(b.near); j <= cell(b.far); j++) {
        const key = i + ',' + j
        const bucket = cells.get(key) ?? []
        bucket.push(b)
        cells.set(key, bucket)
      }
  }
  for (const b of buildings) if (b.m < 2 && b.h > 1) register(b.r)
  for (const pond of data.water) register(pond)
  function clear(x: number, z: number) {
    const [x0, z0, x1, z1] = data.bounds
    if (x < x0 + 3 || x > x1 - 3 || z < z0 + 3 || z > z1 - 3) return false
    return !(cells.get(cell(x) + ',' + cell(z)) ?? []).some(
      (b) =>
        x >= b.left &&
        x <= b.right &&
        z >= b.near &&
        z <= b.far &&
        inRing(x, z, b.rings[0]!) &&
        !b.rings.slice(1).some((r) => inRing(x, z, r)),
    )
  }
  function fits(x: number, z: number) {
    return clear(x - 0.28, z) && clear(x + 0.28, z) && clear(x, z - 0.28) && clear(x, z + 0.28)
  }
  // The mapped southern plaza, facing its public entrance.
  const position = new T.Vector2(-178.2, 80.15)
  let yaw = 1.05,
    pitch = 0.038,
    active = false,
    last = 0,
    lookPointer = -1,
    previousX = 0,
    previousY = 0,
    dirty = false
  const keys = new Set<string>(),
    pad = new T.Vector2()
  function stop() {
    keys.clear()
    pad.set(0, 0)
    lookPointer = -1
    last = 0
  }
  const moveKeys = ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']
  canvas.addEventListener('keydown', (e) => {
    if (active && moveKeys.includes(e.code)) {
      keys.add(e.code)
      e.preventDefault()
    }
  })
  window.addEventListener('keyup', (e) => keys.delete(e.code))
  window.addEventListener('blur', stop)
  canvas.addEventListener('blur', stop)
  document.addEventListener('visibilitychange', stop)
  canvas.addEventListener('pointerdown', (e) => {
    if (!active || lookPointer !== -1 || e.button !== 0) return
    canvas.focus({ preventScroll: true })
    lookPointer = e.pointerId
    canvas.setPointerCapture(e.pointerId)
    previousX = e.clientX
    previousY = e.clientY
  })
  canvas.addEventListener('pointermove', (e) => {
    if (!active || lookPointer !== e.pointerId) return
    yaw -= (e.clientX - previousX) * 0.0042
    pitch = T.MathUtils.clamp(pitch - (e.clientY - previousY) * 0.0035, -1.15, 1.15)
    previousX = e.clientX
    previousY = e.clientY
    dirty = true
  })
  canvas.addEventListener('lostpointercapture', () => {
    lookPointer = -1
  })
  function pose() {
    camera.position.set(position.x, floor(position.x, position.y) + 1.68, position.y)
    camera.rotation.set(pitch, yaw, 0, 'YXZ')
    camera.updateMatrixWorld()
  }
  return {
    get active() {
      return active
    },
    position,
    get yaw() {
      return yaw
    },
    enable(on: boolean) {
      active = on
      stop()
      if (on) {
        pose()
        canvas.focus({ preventScroll: true })
        dirty = true
      }
    },
    stick(x: number, y: number) {
      pad.set(x, y)
    },
    tick(now: number) {
      const dt = last ? Math.min((now - last) / 1000, 0.065) : 0
      last = now
      const turn = Number(keys.has('ArrowLeft')) - Number(keys.has('ArrowRight'))
      yaw += turn * dt * 1.65
      const forward =
        Number(keys.has('KeyW') || keys.has('ArrowUp')) -
        Number(keys.has('KeyS') || keys.has('ArrowDown')) -
        pad.y
      const side = Number(keys.has('KeyD')) - Number(keys.has('KeyA')) + pad.x
      if (!(forward || side || turn || dirty)) return false
      const step = (2.2 * dt) / Math.max(1, Math.hypot(forward, side))
      const dx = (Math.cos(yaw) * side - Math.sin(yaw) * forward) * step
      const dz = (-Math.sin(yaw) * side - Math.cos(yaw) * forward) * step
      if (fits(position.x + dx, position.y)) position.x += dx
      if (fits(position.x, position.y + dz)) position.y += dz
      pose()
      dirty = false
      return true
    },
  }
}
