import './style.css'
import { icon } from './icons'
import { places, geo } from './places'
import type { makeWorld, MapData } from './world'

const app = document.querySelector<HTMLElement>('#app')!
const button = (id: string, label: string, glyph: string) =>
  `<button id="${id}" title="${label}" aria-label="${label}">${icon(glyph)}</button>`
app.innerHTML = `
<header class="mast"><a class="brand" href="./" aria-label="District Atlas home"><span class="brand-mark">${icon('atlas')}</span>District<span class="brand-light">Atlas</span></a>
<span class="mast-divider"></span><span class="mast-type">Neighbourhood explorer</span></header>
<section class="viewport" style="background-image:url('./map/context.webp')" aria-label="Interactive neighbourhood map">
<canvas id="scene" tabindex="0" aria-label="3D map. Drag to orbit, right-drag to pan, scroll to zoom, or use the landmark and map controls."></canvas>
<div class="vignette"></div><div id="road-labels"></div><div id="pins"></div>
<aside class="directory">
  <div class="location"><span class="eyebrow"><i></i>Warsaw <b>/</b> Bielany</span><h1>Serek<br/>Słodowiecki<span>.</span></h1>
    <div class="coordinates">52.2761° N <span>/</span> 20.9629° E</div>
  </div>
  <button class="section-title" id="list-toggle" aria-expanded="true" aria-controls="place-list"><span>${icon('pin')} Landmarks</span><span class="count">${String(places.length).padStart(2, '0')}</span>${icon('down')}</button>
  <div id="place-list">${places.map((p, i) => `<button class="place" data-index="${i}"><span class="place-icon">${icon(p.icon)}</span><span><strong>${p.name}</strong><small>${p.category}</small></span><span class="fly">${icon('arrow')}</span></button>`).join('')}</div>
</aside>
<div class="view-tools"><div class="view-switch"><button id="perspective" aria-label="3D view" aria-pressed="true">${icon('orbit')}<span>3D view</span></button><button id="overhead" aria-label="Overhead view" aria-pressed="false">${icon('grid')}<span>Overhead</span></button><button id="walk" disabled aria-label="GTA walk" title="Walk at street level" aria-pressed="false">${icon('walk')}<span>GTA walk</span></button></div>
<button id="layers" aria-expanded="false" aria-controls="layer-panel" title="Map layers" aria-label="Map layers">${icon('layers')}</button>
<div class="season-switch" role="group" aria-label="Season"><button id="summer" aria-pressed="true">${icon('sun')} Summer</button><button id="winter" aria-pressed="false">${icon('snow')} Winter</button></div>
<div id="layer-panel" class="popover" hidden><h3>Map layers</h3><label><input id="labels" type="checkbox" checked/>Landmark labels</label><label><input id="streets" type="checkbox" checked/>Street names</label><label><input id="buildings" type="checkbox" checked/>3D buildings</label><label><input id="canopy" type="checkbox" checked/>Tree canopy</label><label><input id="dusk" type="checkbox"/>Dusk lighting</label></div></div>
<div class="navigation"><button id="north" title="Face north" aria-label="Face north"><span>N</span><i></i></button><div class="zoom">${button('zoom-in', 'Zoom in', 'plus')}${button('zoom-out', 'Zoom out', 'minus')}</div>${button('home', 'District overview', 'home')}</div>
<div id="detail" class="popover" hidden></div>
<div class="radar"><div class="radar-head"><span>${icon('cross')} Overview</span><small>N ↑</small></div><canvas id="mini" width="370" height="160" title="Click to move around the district" aria-label="District overview locator"></canvas></div>
<div id="walk-pad" aria-label="Touch movement pad"><i></i></div>
<div class="walk-guide"><span>${icon('walk')} Street level</span><span class="key-guide">WASD to walk · Drag to look</span><span class="pad-guide">Use the pad to walk · Drag to look</span><button id="exit-walk">Exit walk</button></div>
<div class="map-status" aria-live="polite">Loading neighbourhood…</div>
<footer><span class="source"><a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a> · <a href="https://www.geoportal.gov.pl/">GUGiK</a></span><span class="gesture">${icon('mouse')}Drag to orbit <i></i> Shift + drag to pan <i></i> Scroll to zoom</span><span class="touch-help">Drag to orbit · Pinch to zoom</span><button id="about">${icon('info')} Map info</button></footer>
</section>
<dialog id="info"><header><span class="eyebrow">District Atlas</span>${button('dismiss', 'Close information', 'close')}</header><h2>About this map</h2><p>A true-scale browser reconstruction of the neighbourhood around Serek Słodowiecki. Ground and rooftop imagery come from Polish aerial surveys. Surveyed roof shapes and heights are combined with mapped footprints. Słodowiec City and Marymoncka 6 have façades reconstructed from photographs. Other façade details are approximate.</p>
<h3>Explore</h3><p>Select a landmark to fly there. Drag to orbit, Shift-drag or right-drag to pan, and scroll to zoom. On touchscreens, use two fingers to pan and pinch. Use the arrow keys on the map to pan.</p>
<h3>Street level and seasons</h3><p>GTA walk starts outside the southern metro pavilion. Use WASD to move, or the on-screen pad on touch devices. Drag to look around. Escape returns to the map. Winter shows simulated snow and leafless trees using the same survey geometry.</p><h3>Map data</h3><p>© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> · <a href="https://www.geoportal.gov.pl/">GUGiK / Geoportal</a> orthophotography and elevation. Roof geometry adapts the GUGiK Warsaw 2017 LoD2 models, matched to a 2025 surface survey. <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Metro entrance textures adapted from <a href="https://commons.wikimedia.org/wiki/File:Metro_s%C5%82odowiec1.JPG">Adamon’s photograph</a>, <a href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</a>. Słodowiec City’s balcony and glazing textures adapt <a href="https://commons.wikimedia.org/wiki/File:%C5%BBeromskiego,_WAW.jpg">Raf24~commonswiki’s photograph</a>, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Ground materials and sky photography come from <a href="https://polyhaven.com/license">Poly Haven (CC0)</a>.</p></dialog>`
const el = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E
const canvas = el<HTMLCanvasElement>('scene'),
  mini = el<HTMLCanvasElement>('mini'),
  info = el<HTMLDialogElement>('info')
const status = document.querySelector<HTMLElement>('.map-status')!
let world: Awaited<ReturnType<typeof makeWorld>> | undefined
let selected = -1,
  overhead = false
const directory = document.querySelector<HTMLElement>('.directory')!
function toggleList(open: boolean) {
  directory.classList.toggle('collapsed', !open)
  el('list-toggle').setAttribute('aria-expanded', String(open))
}
if (innerWidth <= 700) toggleList(false)
el('list-toggle').onclick = () => toggleList(directory.classList.contains('collapsed'))
const pins = places.map((p, i) => {
  const pin = document.createElement('button')
  pin.hidden = true
  pin.className = 'pin'
  pin.setAttribute('aria-label', 'Fly to ' + p.name)
  pin.innerHTML = `<span class="pin-head"><span class="pin-marker">${icon(p.icon)}</span><span class="pin-name">${p.name}</span></span><span class="pin-stem"></span><span class="pin-dot"></span>`
  pin.onclick = () => select(i)
  el('pins').append(pin)
  return pin
})
const placeButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.place'))
placeButtons.forEach((b, i) => (b.onclick = () => select(i)))
function select(i: number) {
  const p = places[i]!
  if (world?.walker.active) setWalk(false)
  selected = i
  placeButtons.forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)))
  pins.forEach((pin, j) => pin.classList.toggle('active', i === j))
  if (innerWidth <= 700) toggleList(false)
  const detail = el('detail')
  detail.hidden = false
  detail.innerHTML = `<div class="detail-top"><span class="eyebrow">${p.category}</span>${button('close-detail', 'Close landmark details', 'close')}</div><h2>${p.name}</h2><p>${p.detail}</p>`
  el('close-detail').onclick = () => {
    detail.hidden = true
  }
  if (world) world.focus(p, overhead)
  else if (fallback) fallbackFocus(i)
}
function updateMode(top: boolean) {
  overhead = top
  el('perspective').setAttribute('aria-pressed', String(!top && !world?.walker.active))
  el('overhead').setAttribute('aria-pressed', String(top))
}
el('perspective').onclick = () => {
  if (world?.walker.active) setWalk(false)
  updateMode(false)
  world?.changeView(false)
}
el('overhead').onclick = () => {
  if (world?.walker.active) setWalk(false)
  updateMode(true)
  world?.changeView(true)
}
let cold = false
function season(on: boolean) {
  cold = on
  world?.winter(on)
  el('winter').setAttribute('aria-pressed', String(on))
  el('summer').setAttribute('aria-pressed', String(!on))
  if (world?.walker.active) canvas.focus({ preventScroll: true })
}
el('winter').onclick = () => season(true)
el('summer').onclick = () => season(false)
function setWalk(on: boolean) {
  if (!world) return
  world.walk(on)
  document.body.classList.toggle('walking', on)
  el('walk').setAttribute('aria-pressed', String(on))
  el('detail').hidden = true
  showLayers(false)
  updateMode(on ? false : world.controls.getPolarAngle() < 0.1)
  if (!on) el('walk').focus()
}
el('walk').onclick = () => setWalk(!world?.walker.active)
el('exit-walk').onclick = () => setWalk(false)
const pad = el('walk-pad')
let padPointer = -1
function movePad(e: PointerEvent) {
  const box = pad.getBoundingClientRect(),
    radius = box.width * 0.36
  const dx = (e.clientX - box.left - box.width / 2) / radius,
    dy = (e.clientY - box.top - box.height / 2) / radius
  const len = Math.max(1, Math.hypot(dx, dy))
  world?.walker.stick(dx / len, dy / len)
  pad.style.setProperty('--dx', (dx / len) * radius + 'px')
  pad.style.setProperty('--dy', (dy / len) * radius + 'px')
}
pad.onpointerdown = (e) => {
  if (padPointer !== -1) return
  e.preventDefault()
  padPointer = e.pointerId
  pad.setPointerCapture(e.pointerId)
  movePad(e)
}
pad.onpointermove = (e) => {
  if (e.pointerId === padPointer) movePad(e)
}
pad.onlostpointercapture = () => {
  padPointer = -1
  world?.walker.stick(0, 0)
  pad.style.setProperty('--dx', '0px')
  pad.style.setProperty('--dy', '0px')
}
el('north').onclick = () => world?.north()
el('zoom-in').onclick = () => world?.zoom(0.75)
el('zoom-out').onclick = () => world?.zoom(1.33)
el('home').onclick = () => {
  selected = -1
  el('detail').hidden = true
  placeButtons.forEach((b) => b.setAttribute('aria-pressed', 'false'))
  pins.forEach((b) => b.classList.remove('active'))
  updateMode(false)
  world?.home()
}
const layerPanel = el('layer-panel'),
  layerButton = el('layers')
function showLayers(open: boolean) {
  layerPanel.hidden = !open
  layerButton.setAttribute('aria-expanded', String(open))
}
layerButton.onclick = () => showLayers(Boolean(layerPanel.hidden))
document.addEventListener('pointerdown', (e) => {
  const target = e.target as Node
  if (!layerPanel.contains(target) && !layerButton.contains(target)) showLayers(false)
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (world?.walker.active && !info.open) setWalk(false)
    showLayers(false)
    el('detail').hidden = true
  }
})
el<HTMLInputElement>('labels').onchange = (e) => {
  el('pins').hidden = !(e.target as HTMLInputElement).checked
}
el<HTMLInputElement>('streets').onchange = (e) => {
  el('road-labels').hidden = !(e.target as HTMLInputElement).checked
}
el<HTMLInputElement>('buildings').onchange = (e) =>
  world?.setBuildings((e.target as HTMLInputElement).checked)
el<HTMLInputElement>('canopy').onchange = (e) => world?.setTrees((e.target as HTMLInputElement).checked)
el<HTMLInputElement>('dusk').onchange = (e) => world?.dusk((e.target as HTMLInputElement).checked)
el('about').onclick = () => info.showModal()
el('dismiss').onclick = () => info.close()
info.onclick = (e) => {
  if (e.target === info) info.close()
}
canvas.onkeydown = (e) => {
  if (!world || world.walker.active) return
  const t = world.controls.target,
    delta = world.controls.getDistance() * 0.13
  const offsets: Record<string, [number, number]> = {
    ArrowUp: [0, -delta],
    ArrowDown: [0, delta],
    ArrowLeft: [-delta, 0],
    ArrowRight: [delta, 0],
  }
  const d = offsets[e.key]
  if (d) {
    e.preventDefault()
    world.pan(t.x + d[0], t.z + d[1])
  }
  if (e.key === '+' || e.key === '=') world.zoom(0.75)
  if (e.key === '-') world.zoom(1.33)
}
function minimap(data: MapData) {
  const base = document.createElement('canvas')
  base.width = mini.width
  base.height = mini.height
  const g = base.getContext('2d')!,
    w = base.width,
    h = base.height
  const [x0, z0, x1, z1] = data.bounds,
    scale = w / (x1 - x0),
    centerZ = (z0 + z1) / 2
  const px = (x: number) => (x - x0) * scale,
    py = (z: number) => (z - centerZ) * scale + h / 2
  g.fillStyle = '#252b28'
  g.fillRect(0, 0, w, h)
  for (const [type, road] of data.streets) {
    g.beginPath()
    road.forEach(([x, z], i) => (i ? g.lineTo(px(x), py(z)) : g.moveTo(px(x), py(z))))
    g.strokeStyle = type === 2 ? '#828478' : '#444e48'
    g.lineWidth = type === 2 ? 2.3 : 1.05
    g.stroke()
  }
  g.fillStyle = '#526c67'
  for (const rings of data.water) {
    g.beginPath()
    for (const ring of rings) {
      ring.forEach(([x, z], i) => (i ? g.lineTo(px(x), py(z)) : g.moveTo(px(x), py(z))))
      g.closePath()
    }
    g.fill('evenodd')
  }
  mini.onclick = (e) => {
    const rect = mini.getBoundingClientRect()
    world?.pan(
      x0 + (((e.clientX - rect.left) / rect.width) * w) / scale,
      centerZ + (((e.clientY - rect.top) / rect.height) * h - h / 2) / scale,
    )
  }
  const out = mini.getContext('2d')!
  return (x: number, z: number, angle: number) => {
    out.drawImage(base, 0, 0)
    out.fillStyle = '#c9c7ac'
    for (const p of places) {
      out.beginPath()
      out.arc(px(p.x), py(p.z), 2.6, 0, Math.PI * 2)
      out.fill()
    }
    out.save()
    out.translate(px(x), py(z))
    out.rotate(-angle)
    const grad = out.createRadialGradient(0, 0, 2, 0, 0, 45)
    grad.addColorStop(0, 'rgba(249,202,91,.44)')
    grad.addColorStop(1, 'rgba(249,202,91,0)')
    out.fillStyle = grad
    out.beginPath()
    out.moveTo(0, 0)
    out.arc(0, 0, 45, -2.16, -0.98)
    out.closePath()
    out.fill()
    out.fillStyle = '#f8cb59'
    out.beginPath()
    out.moveTo(0, -8)
    out.lineTo(5, 5)
    out.lineTo(0, 3)
    out.lineTo(-5, 5)
    out.closePath()
    out.fill()
    out.restore()
  }
}
let fallback = false
function fallbackFocus(i: number) {
  const centre = i < 0 ? { x: -80, z: 82 } : places[i]!
  const [lat, lon] = geo(centre.x, centre.z)
  const w = canvas.clientWidth,
    h = canvas.clientHeight
  const scale = Math.max(w / 4096, h / 3290) * (i < 0 ? 1.15 : 2.5)
  const iw = 4096 * scale,
    ih = 3290 * scale
  const left = Math.max(w - iw, Math.min(0, w * 0.5 - ((lon - 20.9505) / 0.0285) * iw))
  const top = Math.max(h - ih, Math.min(0, h * 0.5 - ((52.2835 - lat) / 0.014) * ih))
  canvas.style.backgroundSize = iw + 'px ' + ih + 'px'
  canvas.style.backgroundPosition = left + 'px ' + top + 'px'
  places.forEach((place, j) => {
    const [py, px] = geo(place.x, place.z)
    const x = left + ((px - 20.9505) / 0.0285) * iw,
      y = top + ((52.2835 - py) / 0.014) * ih
    const pin = pins[j]!
    pin.hidden = x < 0 || y < 0 || x > w || y > h
    pin.style.left = x + 'px'
    pin.style.top = y + 'px'
  })
}
async function start() {
  try {
    const sceneModule = await import('./world')
    world = await sceneModule.makeWorld(canvas)
    const map = world,
      drawMini = minimap(map.data)
    const roads = map.roadNames.map((road) => {
      const tag = document.createElement('span')
      tag.textContent = road.name
      el('road-labels').append(tag)
      return tag
    })
    el<HTMLButtonElement>('walk').disabled = false
    map.winter(cold)
    map.setTrees(el<HTMLInputElement>('canopy').checked)
    map.setBuildings(el<HTMLInputElement>('buildings').checked)
    map.dusk(el<HTMLInputElement>('dusk').checked)
    if (selected >= 0) map.focus(places[selected]!, overhead)
    else if (overhead) map.changeView(true)
    status.hidden = true
    const render = (now: number) => {
      if (map.tick(now)) {
        if (map.walker.active) {
          drawMini(map.walker.position.x, map.walker.position.y, map.walker.yaw)
          requestAnimationFrame(render)
          return
        }
        const rect = canvas.getBoundingClientRect(),
          placed: { x: number; y: number }[] = []
        const order = [...pins.keys()].sort((a, b) => (b === selected ? 1 : 0) - (a === selected ? 1 : 0))
        for (const i of order) {
          const p = map.project(map.anchors[i]!),
            pin = pins[i]!
          pin.hidden = !p.visible || p.x < 0 || p.y < 0 || p.x > rect.width || p.y > rect.height
          pin.style.left = p.x + 'px'
          pin.style.top = p.y + 'px'
          const overlap = placed.some((q) => Math.abs(p.x - q.x) < 148 && Math.abs(p.y - q.y) < 33)
          pin.classList.toggle('compact', overlap && i !== selected)
          if (!overlap) placed.push(p)
        }
        map.roadNames.forEach((road, i) => {
          const a = map.project(road.points[0]!),
            b = map.project(road.points[1]!),
            tag = roads[i]!
          let angle = Math.atan2(b.y - a.y, b.x - a.x)
          if (angle > Math.PI / 2) angle -= Math.PI
          if (angle < -Math.PI / 2) angle += Math.PI
          const x = (a.x + b.x) / 2,
            y = (a.y + b.y) / 2
          tag.hidden =
            !a.visible ||
            !b.visible ||
            x < 0 ||
            y < 0 ||
            x > rect.width ||
            y > rect.height ||
            placed.some((p) => Math.abs(p.x - x) < 70 && Math.abs(p.y - y - 23) < 19)
          tag.style.left = x + 'px'
          tag.style.top = y + 'px'
          tag.style.transform = 'translate(-50%,-50%) rotate(' + angle + 'rad)'
        })
        const az = map.controls.getAzimuthalAngle(),
          t = map.controls.target
        el('north').style.setProperty('--angle', az + 'rad')
        drawMini(t.x, t.z, az)
        updateMode(map.controls.getPolarAngle() < 0.1)
      }
      requestAnimationFrame(render)
    }
    requestAnimationFrame(render)
  } catch (error) {
    console.error(error)
    fallback = true
    document.body.classList.add('fallback')
    status.textContent = '3D unavailable · Aerial imagery view'
    canvas.style.backgroundImage = "url('./map/aerial.webp')"
    fallbackFocus(selected)
    new ResizeObserver(() => fallbackFocus(selected)).observe(canvas)
  }
}
void start()
