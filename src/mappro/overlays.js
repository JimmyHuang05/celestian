import { paintBitmap } from './bitmap-tiles.js'
import washUrl from './pollution.webp'

import ships from './ships.json'
import atlasUrl from './ships.webp'

async function pollutionSurface(signal) {
  const canvas = document.createElement('canvas')
  try {
    await paintBitmap(canvas, washUrl, signal)
    return canvas
  } catch {
    signal.throwIfAborted()
  }
  const image = new Image()
  image.src = washUrl
  await image.decode()
  return image
}

async function shipSurface(signal) {
  const atlas = new Image()
  atlas.fetchPriority = 'low'
  atlas.src = atlasUrl
  await atlas.decode()
  signal.throwIfAborted()
  const group = document.createElement('div')
  for (const { x, y, width, height, left, top } of ships) {
    const sprite = document.createElement('span')
    Object.assign(sprite.style, {
      left: x + 'px', top: y + 'px', width: width + 'px', height: height + 'px',
      backgroundImage: 'url("' + atlasUrl + '")',
      backgroundPosition: -left + 'px ' + -top + 'px',
    })
    group.append(sprite)
  }
  return group
}

// Static overlays share the world origin and a single camera listener.
// The ship group uses 8K coordinates, while the wash keeps its native size.
export function attachOverlays(L, map, world, signal, { pollution, onError }) {
  const origin = world.getNorthWest()
  const width = map.project(world.getNorthEast(), 0).x - map.project(origin, 0).x
  const layers = []

  function position(event) {
    const animated = event?.type === 'zoomanim'
    const anchor = animated ? map._latLngToNewLayerPoint(origin, event.zoom, event.center)
      : map.latLngToLayerPoint(origin)
    const scale = map.getZoomScale(animated ? event.zoom : map.getZoom(), 0)
    for (const { element, ratio } of layers) L.DomUtil.setTransform(element, anchor, scale * ratio)
  }

  async function add(name, zIndex, create) {
    try {
      const element = await create(signal)
      if (signal.aborted) return
      const pane = map.createPane('mapPro-' + name)
      pane.style.zIndex = String(zIndex)
      pane.style.pointerEvents = 'none'
      element.className = 'mappro__' + name + ' leaflet-zoom-animated'
      element.setAttribute('aria-hidden', 'true')
      pane.append(element)
      layers.push({ pane, element, ratio: width / (element.width || 8192) })
      position()
    } catch {
      if (!signal.aborted) onError(name)
    }
  }

  map.on('zoom zoomanim viewreset', position)
  void add('ships', 250, shipSurface)
  if (pollution) void add('wash', 425, pollutionSurface)
  signal.addEventListener('abort', () => {
    map.off('zoom zoomanim viewreset', position)
    for (const { pane } of layers) pane.remove()
  }, { once: true })
}
