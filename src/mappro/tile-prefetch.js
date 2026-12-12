// Fetch one strip beside the settled viewport, without adding visible layers.
export function prefetchMapTiles(map, layer, tileSize, rasterWidth, rasterHeight) {
  if (navigator.connection?.saveData) return () => {}

  const columns = rasterWidth / tileSize
  const rows = rasterHeight / tileSize
  const seen = new Set()
  let lastCenter
  let direction = 'west'
  let moving = false
  let timer
  let image

  function adjacentTiles() {
    const bounds = map.getBounds()
    const start = map.project(bounds.getNorthWest(), 0)
    const end = map.project(bounds.getSouthEast(), 0)
    const left = Math.max(0, Math.floor(start.x / tileSize))
    const right = Math.min(columns - 1, Math.ceil(end.x / tileSize) - 1)
    const top = Math.max(0, Math.floor(start.y / tileSize))
    const bottom = Math.min(rows - 1, Math.ceil(end.y / tileSize) - 1)
    const sides = {
      west: left > 0 && { axis: 'y', edge: left - 1, from: top, to: bottom },
      east: right < columns - 1 && { axis: 'y', edge: right + 1, from: top, to: bottom },
      north: top > 0 && { axis: 'x', edge: top - 1, from: left, to: right },
      south: bottom < rows - 1 && { axis: 'x', edge: bottom + 1, from: left, to: right },
    }
    const side = sides[direction] || Object.values(sides).find(Boolean)
    if (!side) return []
    const { axis, edge, from, to } = side
    return Array.from({ length: to - from + 1 }, (_, i) => from + i)
      .sort((a, b) => Math.abs(2 * a - from - to) - Math.abs(2 * b - from - to))
      .map(position => axis === 'y' ? { x: edge, y: position, z: 0 } : { x: position, y: edge, z: 0 })
  }

  const key = ({ x, y }) => `${x}/${y}`
  function schedule(delay = 250) {
    if (moving || timer || image || layer.isLoading() || document.hidden) return
    lastCenter ??= map.project(map.getCenter(), 0)
    timer = setTimeout(prefetch, delay)
  }

  function prefetch() {
    timer = undefined
    if (moving || layer.isLoading() || document.hidden) return
    const coords = adjacentTiles().find(tile => !seen.has(key(tile)))
    if (!coords) return
    seen.add(key(coords))
    image = new Image()
    image.fetchPriority = 'low'
    image.decoding = 'async'
    image.onload = image.onerror = () => {
      image = undefined
      schedule(0)
    }
    image.src = layer.getTileUrl(coords)
  }

  function pause() {
    moving = true
    clearTimeout(timer)
    timer = undefined
  }

  function settle() {
    const center = map.project(map.getCenter(), 0)
    const { x, y } = center.subtract(lastCenter ?? center)
    if (Math.hypot(x, y) > tileSize * .05) {
      direction = Math.abs(x) >= Math.abs(y) ? (x < 0 ? 'west' : 'east') : (y < 0 ? 'north' : 'south')
    }
    lastCenter = center
    moving = false
    schedule()
  }

  const remember = event => seen.add(key(event.coords))
  const scheduleAfterLoad = () => schedule()
  layer.on('tileload', remember)
  layer.on('load', scheduleAfterLoad)
  map.on('movestart zoomstart', pause)
  map.on('moveend', settle)
  document.addEventListener('visibilitychange', scheduleAfterLoad)
  return () => {
    pause()
    if (image) image.onload = image.onerror = null
    layer.off('tileload', remember)
    layer.off('load', scheduleAfterLoad)
    map.off('movestart zoomstart', pause)
    map.off('moveend', settle)
    document.removeEventListener('visibilitychange', scheduleAfterLoad)
  }
}
