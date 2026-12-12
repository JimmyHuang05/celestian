import { mapData } from './data.js'
import { cityDetailGroup, cityTypes } from './city-data.js'
import pollution from './pollution.json'

const overscan = 128
const levelZoom = [.55, 1.14]
const spriteSize = 48
const dirtyRadius = spriteSize / 2 + 1
const iconScale = 28 * .65 / 32

// City circles and sizes follow the 32-unit symbols in map-markers.js.
function pointSprite(skin, active, hovered) {
  const core = skin === 'core'
  const sprite = document.createElement('canvas')
  sprite.width = sprite.height = spriteSize * 2
  const ctx = sprite.getContext('2d')
  ctx.setTransform(2, 0, 0, 2, spriteSize, spriteSize)
  const emphasis = active ? 1.16 : hovered ? 1.1 : 1
  const factor = core ? 1.2 * 27 / 23 : 1
  const scale = iconScale * emphasis * factor
  function circle(radius, fill, stroke, lineWidth) {
    ctx.beginPath()
    ctx.arc(0, 0, radius, 0, Math.PI * 2)
    if (fill) { ctx.fillStyle = fill; ctx.fill() }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth; ctx.stroke() }
  }
  const ink = active ? '#f5dfb7' : '#d4b58e'
  if (active) {
    const radius = 16 * scale
    const ring = core ? 2 * scale * 32 / 28 : 1
    if (core) {
      ctx.shadowColor = '#0009'
      ctx.shadowOffsetY = 4
      ctx.shadowBlur = 14
    }
    circle(radius + ring * 2 + (core ? 0 : 1), '#172028')
    ctx.shadowColor = 'transparent'
    circle(radius + ring, core ? '#aa4234' : '#f0d29b')
    circle(core ? radius : radius - 1, '#142029')
  }
  if (core) {
    const arc = new Path2D(pollution.arc)
    ctx.save()
    ctx.scale(scale, scale)
    ctx.translate(-16, -16)
    ctx.strokeStyle = '#aa4234'
    ctx.lineWidth = 1.8
    ctx.lineCap = ctx.lineJoin = 'round'
    ctx.stroke(arc)
    ctx.translate(32, 32)
    ctx.rotate(Math.PI)
    ctx.stroke(arc)
    ctx.restore()
    circle(4.9 * scale, '#aa4234')
  } else if (skin === 'fort') {
    ctx.strokeStyle = ink
    ctx.lineWidth = 2.5 * scale
    ctx.beginPath()
    for (let i = 0; i < 6; i++) {
      const angle = i * Math.PI / 3
      ctx.lineTo(11 * scale * Math.cos(angle), 11 * scale * Math.sin(angle))
    }
    ctx.closePath()
    ctx.stroke()
    circle(3 * scale, ink)
  } else if (skin === 'base') {
    ctx.strokeStyle = ink
    ctx.lineWidth = 2 * scale
    ctx.strokeRect(-6 * scale, -6 * scale, 12 * scale, 12 * scale)
  } else if (skin === 'outpost') {
    circle(4 * scale, null, ink, 2 * scale)
  } else {
    if (skin === 'capital') circle(12 * scale, null, ink, 3 * scale)
    if (skin === 'major') circle(8 * scale, null, ink, 2.5 * scale)
    circle((skin === 'major' ? 3 : 4.5) * scale, ink)
  }
  if (active) return sprite

  // Apply the two MapPlus drop shadows to the whole glyph, including the ring.
  const shaded = document.createElement('canvas')
  shaded.width = shaded.height = sprite.width
  const paint = shaded.getContext('2d')
  const pixel = 2 * .65 * emphasis * factor
  paint.filter = `drop-shadow(0 0 ${pixel}px #071019) drop-shadow(0 ${pixel}px ${pixel * 2}px #000b)`
  paint.drawImage(sprite, 0, 0)
  return shaded
}

export function attachPoints(L, map, world, signal, rows, { showCores, onActivate }) {
  const cores = showCores ? pollution.cores.map(core => ({ ...core, kind: 'core', skin: 'core', level: 0, hitRadius: 14 })) : []
  const points = [...cores, ...rows.map(([id, title, type, x, y]) => {
    const { label, skin, level } = cityTypes[type]
    return { id, title, x, y, kind: 'city', typeLabel: label, skin, level, hitRadius: 9 }
  })]
  for (const point of points) {
    point.latlng = L.latLng(point.y / 1024 * world.getSouth(), point.x / 2048 * world.getEast())
  }
  const pane = map.createPane('mapProPoints')
  pane.style.zIndex = '450'
  const canvas = document.createElement('canvas')
  canvas.className = 'mappro__points leaflet-zoom-animated'
  canvas.setAttribute('aria-hidden', 'true')
  pane.append(canvas)
  const selection = document.createElement('div')
  selection.className = 'mappro__point-selection leaflet-zoom-animated'
  pane.append(selection)
  const selectedIcon = document.createElement('canvas')
  selectedIcon.setAttribute('aria-hidden', 'true')
  selectedIcon.width = selectedIcon.height = spriteSize * 2
  selection.hidden = true
  selection.append(selectedIcon)
  const selectionPaint = selectedIcon.getContext('2d')
  const ctx = canvas.getContext('2d')
  const sprites = new Map()
  const detailRequests = new Map()
  const container = map.getContainer()
  let layout, frame, moving = false, selected, hovered

  // Keyboard access only. Canvas handles every pointer target and visible icon.
  const keys = new Map()
  const shortcuts = document.createElement('div')
  shortcuts.className = 'mappro__point-keys'
  container.append(shortcuts)
  for (const point of cores) {
    const key = document.createElement('button')
    key.type = 'button'
    key.textContent = '恶土源 · ' + point.title
    key.setAttribute('aria-pressed', 'false')
    key.onkeydown = event => {
      if (event.key === 'Enter' || event.key === ' ') event.stopPropagation()
    }
    key.onclick = event => { event.stopPropagation(); onActivate(point) }
    key.onfocus = () => setHover(point)
    key.onblur = () => setHover()
    shortcuts.append(key)
    keys.set(point, key)
  }

  function redraw() {
    frame = undefined
    const zoom = map.getZoom()
    const { x: w, y: h } = map.getSize()
    if (!w || !h) return
    const width = w + overscan * 2
    const height = h + overscan * 2
    const dpr = Math.min(2, devicePixelRatio || 1)
    const origin = map.containerPointToLayerPoint([-overscan, -overscan])
    const anchor = map.layerPointToLatLng(origin)
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
    }
    L.DomUtil.setTransform(canvas, origin, 1)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, width, height)
    const relative = zoom - map.getMinZoom()
    const maxLevel = relative >= levelZoom[1] ? 2 : relative >= levelZoom[0] ? 1 : 0
    const visible = []
    for (const point of points) {
      const active = point === selected
      if (point.level > maxLevel && !active) continue
      const { x, y } = map.latLngToLayerPoint(point.latlng).subtract(origin)
      if (x < 0 || x > width || y < 0 || y > height) continue
      if (!active && relative < 1.49 && visible.some(mark => Math.abs(mark.y - y) < 13 && Math.abs(mark.x - x) < 13)) continue
      const mark = { point, x, y, active }
      paintMark(mark)
      visible.push(mark)
    }
    layout = { origin, anchor, zoom, visible }
  }

  function paintMark({ point, x, y, active }) {
    if (active) return
    const emphasized = point === hovered
    const key = point.skin + '/' + emphasized
    if (!sprites.has(key)) sprites.set(key, pointSprite(point.skin, false, emphasized))
    ctx.drawImage(sprites.get(key), x - spriteSize / 2, y - spriteSize / 2, spriteSize, spriteSize)
  }

  function schedule() {
    if (frame === undefined) frame = requestAnimationFrame(redraw)
  }

  function positionSelection(point) {
    L.DomUtil.setTransform(selection, point.subtract([spriteSize / 2, spriteSize / 2]))
  }

  function zoom() {
    if (layout) L.DomUtil.setTransform(canvas, map.latLngToLayerPoint(layout.anchor), map.getZoomScale(map.getZoom(), layout.zoom))
  }

  function animate(event) {
    if (layout) L.DomUtil.setTransform(canvas,
      map._latLngToNewLayerPoint(layout.anchor, event.zoom, event.center), map.getZoomScale(event.zoom, layout.zoom))
    if (selected) positionSelection(map._latLngToNewLayerPoint(selected.latlng, event.zoom, event.center))
  }

  function move() {
    if (selected) positionSelection(map.latLngToLayerPoint(selected.latlng))
    if (!layout || map.getZoom() !== layout.zoom) return
    const corner = map.containerPointToLayerPoint([-overscan, -overscan]).subtract(layout.origin)
    if (Math.abs(corner.x) > overscan * .7 || Math.abs(corner.y) > overscan * .7) schedule()
  }

  function at(point) {
    if (!layout || moving || !point) return
    if (map.getZoom() !== layout.zoom) {
      cancelAnimationFrame(frame)
      redraw()
    }
    const { x, y } = map.containerPointToLayerPoint(point).subtract(layout.origin)
    let nearest, distance = Infinity
    for (const mark of layout.visible) {
      const d = (x - mark.x) ** 2 + (y - mark.y) ** 2
      if (d <= mark.point.hitRadius ** 2 && d < distance) { nearest = mark.point; distance = d }
    }
    return nearest
  }

  async function detail(point) {
    const group = cityDetailGroup(point.x, point.y)
    if (!detailRequests.has(group)) {
      detailRequests.set(group, mapData(`cities/details-${group}`, signal, 'auto').catch(error => {
        detailRequests.delete(group)
        throw error
      }))
    }
    return (await detailRequests.get(group))[point.id]
  }

  let detailTimer
  function setHover(point) {
    if (point === hovered) return
    clearTimeout(detailTimer)
    const connection = navigator.connection
    if (point && point.kind !== 'core' && !connection?.saveData && !/2g/.test(connection?.effectiveType)) {
      // Only warm the small JSON group. Scene images wait for a click.
      detailTimer = setTimeout(() => detail(point).catch(() => {}), 300)
    }
    const previous = hovered
    hovered = point
    container.classList.toggle('mappro__map--point', Boolean(point))
    if (!layout || frame !== undefined) return
    // Repaint overlapping shadows in their original order inside the dirty area.
    const dirty = layout.visible.filter(mark => mark.point === previous || mark.point === point)
    if (!dirty.length) return
    ctx.save()
    ctx.beginPath()
    for (const { x, y } of dirty) ctx.rect(x - dirtyRadius, y - dirtyRadius, dirtyRadius * 2, dirtyRadius * 2)
    ctx.clip()
    for (const { x, y } of dirty) ctx.clearRect(x - dirtyRadius, y - dirtyRadius, dirtyRadius * 2, dirtyRadius * 2)
    for (const mark of layout.visible) {
      if (dirty.some(p => Math.abs(mark.x - p.x) < dirtyRadius * 2 && Math.abs(mark.y - p.y) < dirtyRadius * 2)) paintMark(mark)
    }
    ctx.restore()
  }
  function start() { moving = true; setHover() }
  function settle() {
    moving = false
    if (selected) positionSelection(map.latLngToLayerPoint(selected.latlng))
    schedule()
  }

  map.on('movestart', start).on('move', move).on('moveend resize', settle)
  map.on('zoom', zoom).on('zoomanim', animate)
  redraw()

  return {
    at,
    setHover,
    points,
    select(point) {
      if (selected === point) return
      keys.get(selected)?.setAttribute('aria-pressed', 'false')
      selected = point
      keys.get(selected)?.setAttribute('aria-pressed', 'true')
      selection.classList.toggle('mappro__selection--core', point?.kind === 'core')
      selection.hidden = !point
      if (point) {
        selectionPaint.clearRect(0, 0, selectedIcon.width, selectedIcon.height)
        const key = `selected/${point.skin}`
        if (!sprites.has(key)) sprites.set(key, pointSprite(point.skin, true, false))
        selectionPaint.drawImage(sprites.get(key), 0, 0)
        positionSelection(map.latLngToLayerPoint(point.latlng))
      }
      schedule()
    },
    detail,
    remove() {
      cancelAnimationFrame(frame)
      map.off('movestart', start).off('move', move).off('moveend resize', settle)
      map.off('zoom', zoom).off('zoomanim', animate)
      setHover()
      shortcuts.remove()
      pane.remove()
    },
  }
}
