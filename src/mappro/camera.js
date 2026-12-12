const highlightLeadMs = 100
const pushDurationMs = 1100
const prepareCue = .22
const revealCue = .55
const drawerCue = .76

export function panelWidth() {
  return matchMedia('(max-width: 736px)').matches ? 0 : Math.max(300, Math.min(390, window.innerWidth * .27))
}

export function createMapProCamera(map, world) {
  let flight

  function finish() {
    cancelAnimationFrame(flight.frame)
    const { zoomChanged } = flight
    flight = undefined
    if (zoomChanged) map.fire('viewreset')
    map._moveEnd(zoomChanged)
    map.fire('mappro-pushend')
  }

  function cancel() {
    if (!flight) return
    const notify = flight.cancel
    finish()
    notify?.()
  }

  function push(position, zoom, { start, prepare, reveal, cue, settle, cancel: onCancel }) {
    cancel()
    map.stop()
    const size = map.getSize()
    const half = size.divideBy(2)
    function constrain(point, atZoom) {
      const end = map.project(world.getSouthEast(), atZoom)
      return map.unproject([
        Math.max(half.x, Math.min(end.x - half.x, point.x)),
        Math.max(half.y, Math.min(end.y - half.y, point.y)),
      ], atZoom)
    }
    const width = panelWidth()
    const offset = width ? [width / 2, 0] : [0, size.y * .23]
    const center = constrain(map.project(position, zoom).add(offset), zoom)
    const startCenter = map.getCenter()
    const startZoom = map.getZoom()
    const zoomChanged = Math.abs(startZoom - zoom) >= .001
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || (!zoomChanged && startCenter.equals(center))) {
      start?.()
      map.setView(center, zoom, { animate: false })
      reveal?.()
      cue?.()
      settle?.()
      return
    }

    const current = { zoomChanged, cancel: onCancel, frame: undefined, cueShown: false }
    // CRS.Simple scales linearly. Project endpoints once per flight.
    const from = map.project(startCenter, 0)
    const delta = map.project(center, 0).subtract(from)
    function viewAt(progress) {
      const eased = progress * progress * (3 - 2 * progress)
      const atZoom = startZoom + (zoom - startZoom) * eased
      const scale = map.getZoomScale(atZoom, 0)
      const point = from.add(delta.multiplyBy(eased)).multiplyBy(scale)
      return { center: constrain(point, atZoom), zoom: atZoom }
    }
    flight = current
    map._moveStart(zoomChanged)
    start?.()
    map.fire('mappro-pushstart')
    const started = performance.now()
    function step(now) {
      if (flight !== current) return
      const elapsed = now - started - highlightLeadMs
      if (elapsed < 0) {
        current.frame = requestAnimationFrame(step)
        return
      }
      const progress = Math.min(1, elapsed / pushDurationMs)
      const view = viewAt(progress)
      // Follow Leaflet's zoom and pan events without leaving the raster bounds.
      map._move(view.center, view.zoom, { flyTo: true, pinch: true })
      if (prepare && progress >= prepareCue) {
        if (progress < drawerCue) prepare()
        prepare = undefined
      }
      if (reveal && progress >= revealCue) {
        reveal()
        reveal = undefined
      }
      if (progress >= drawerCue && !current.cueShown) {
        current.cueShown = true
        cue?.()
      }
      if (progress < 1) current.frame = requestAnimationFrame(step)
      else {
        finish()
        settle?.()
      }
    }
    current.frame = requestAnimationFrame(step)
  }

  return { push, cancel, remove() { if (flight) finish() } }
}
