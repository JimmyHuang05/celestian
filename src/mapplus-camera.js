const LOCATION_SCALE = 5.6
const MAX_SCALE = 6
const WHEEL_STEP = Math.log2(1.06)
const WHEEL_RESPONSE_MS = 55
const REGION_PUSH_MS = 560
const CAMERA_FRAME = { atlasFlight: true, flyTo: true, pinch: true }
const MARKER_THRESHOLDS = [1.85, 2.4, 3.4, 4.5]
const easeInOut = t => t * t * (3 - 2 * t)
const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

export function createMapPlusCamera(L, map, bounds, nativeMax, signal) {
  const canvas = map.getContainer()
  const shell = canvas.closest('.tiled-map')
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  const compactLayout = matchMedia('(max-width: 640px)')
  let overviewZoom, flight, frame, markerLevel

  // Use the final half-sheet size when a selection opens the drawer. Its DOM
  // may not have mounted yet when the map receives the navigation event.
  function visibleArea(drawer) {
    const { x: width, y: height } = map.getSize()
    const mobile = compactLayout.matches
    const panel = shell.querySelector('.map-marker-detail:not(.is-closing)')
    const open = drawer === 'opening' || (drawer === 'current' && panel)
    const right = open && !mobile ? (panel?.offsetWidth || clamp(shell.clientWidth * .27, 300, 390)) : 0
    const halfSheet = Math.min(height * .46, 420, Math.max(0, height - 180))
    const bottom = open && mobile ? (drawer === 'opening' ? halfSheet : panel.offsetHeight) : 0
    return {
      center: L.point((width - right) / 2, (height - bottom) / 2),
      width: Math.max(1, width - right),
      height: Math.max(1, height - bottom),
    }
  }

  function constrain(center, zoom) {
    return map._limitCenter(L.latLng(center), zoom, bounds)
  }

  function zoomFor(scale) {
    return clamp(overviewZoom + Math.log2(scale), map.getMinZoom(), map.getMaxZoom())
  }

  function resize() {
    cancel()
    const area = visibleArea()
    const world = map.project(bounds.getSouthEast(), 0).subtract(map.project(bounds.getNorthWest(), 0))
    const previous = overviewZoom
    overviewZoom = clamp(Math.log2(Math.max(area.width / world.x, area.height / world.y)), -1, nativeMax)
    // Set both limits before positioning, so Leaflet doesn't animate against
    // the previous viewport's limits.
    map.options.minZoom = overviewZoom
    map.options.maxZoom = Math.min(nativeMax, overviewZoom + Math.log2(MAX_SCALE))
    if (previous === undefined) {
      map.setView(bounds.getCenter(), overviewZoom, { animate: false })
      return
    }
    const zoom = clamp(map.getZoom() + overviewZoom - previous, map.getMinZoom(), map.getMaxZoom())
    map.setView(constrain(map.getCenter(), zoom), zoom, { animate: false })
  }

  function cancel() {
    if (!flight) return
    cancelAnimationFrame(frame)
    const { zoomChanged } = flight
    flight = null
    if (zoomChanged) map.fire('viewreset')
    map._moveEnd(zoomChanged)
  }

  function move(center, zoom, { duration = 1000, animate = true, anchor } = {}) {
    cancel()
    map.stop()
    zoom = clamp(zoom, map.getMinZoom(), map.getMaxZoom())
    center = constrain(center, zoom)
    const start = map.getCenter(), startZoom = map.getZoom()
    const changingZoom = Math.abs(zoom - startZoom) > 1e-6
    if (!changingZoom && start.equals(center)) return
    if (!animate || reducedMotion.matches) {
      map.setView(center, zoom, { animate: false })
      return
    }
    // Interpolate where the country sits on screen as the map zooms in.
    // Use the constrained destination so an edge-of-map country still settles
    // at the same place as a regular region focus.
    const screenCenter = map.getSize().divideBy(2)
    const startAnchor = anchor && screenCenter.add(map.project(anchor, startZoom).subtract(map.project(start, startZoom)))
    const endAnchor = anchor && screenCenter.add(map.project(anchor, zoom).subtract(map.project(center, zoom)))
    const anchorDelta = anchor && endAnchor.subtract(startAnchor)
    map._moveStart(changingZoom)
    if (startZoom - zoom >= 1) map.fire('atlaszoomout', { targetZoom: zoom })
    const next = { zoomChanged: changingZoom }
    flight = next
    const started = performance.now()
    function step(now) {
      if (flight !== next) return
      const progress = Math.min(1, (now - started) / duration)
      const t = easeInOut(progress)
      const atZoom = startZoom + (zoom - startZoom) * t
      const position = anchor
        ? centerFor(anchor, atZoom, startAnchor.add(anchorDelta.multiplyBy(t)))
        : [start.lat + (center.lat - start.lat) * t, start.lng + (center.lng - start.lng) * t]
      const atCenter = constrain(position, atZoom)
      // Use Leaflet's fly/pinch event path so raster, SVG and markers follow
      // the same camera. Pinch also refreshes layers during a zoom-free pan.
      map._move(atCenter, atZoom, CAMERA_FRAME)
      if (progress < 1) frame = requestAnimationFrame(step)
      else cancel()
    }
    frame = requestAnimationFrame(step)
    return true
  }

  function centerFor(position, zoom, screenPoint) {
    const offset = screenPoint.subtract(map.getSize().divideBy(2))
    return map.unproject(map.project(position, zoom).subtract(offset), zoom)
  }

  function focusPoint(position) {
    const current = map.getZoom()
    const nearby = current >= zoomFor(5.2) - .001
    const zoom = nearby ? current : zoomFor(LOCATION_SCALE)
    move(centerFor(position, zoom, visibleArea('opening').center), zoom, { duration: nearby ? 450 : 1000 })
  }

  function focusRegion(territory, { all, preview } = {}) {
    if (!territory.isValid()) return
    const area = visibleArea('opening')
    const extent = map.project(territory.getSouthEast(), 0).subtract(map.project(territory.getNorthWest(), 0))
    const fill = all ? .88 : .72
    const fit = Math.log2(Math.min(area.width * fill / Math.max(.001, extent.x), area.height * fill / Math.max(.001, extent.y)))
    const zoom = preview ? zoomFor(1.8) : all ? clamp(fit, map.getMinZoom(), map.getMaxZoom()) : clamp(fit, zoomFor(2.4), zoomFor(4.2))
    const target = territory.getCenter()
    const center = centerFor(target, zoom, area.center)
    const fromOverview = map.getZoom() <= overviewZoom + .001
    if (fromOverview && !all && !preview) return move(center, zoom, { duration: REGION_PUSH_MS, anchor: target })
    return move(center, zoom)
  }

  function zoomBy(delta) {
    if (!delta) return
    if (flight?.wheel) {
      flight.targetZoom = clamp(flight.targetZoom + delta, map.getMinZoom(), map.getMaxZoom())
      return
    }
    cancel()
    map.stop()
    const current = map.getZoom()
    const targetZoom = clamp(current + delta, map.getMinZoom(), map.getMaxZoom())
    if (targetZoom === current) return
    const screen = visibleArea('current').center
    const position = map.containerPointToLatLng(screen)
    if (reducedMotion.matches) {
      map.setView(constrain(centerFor(position, targetZoom, screen), targetZoom), targetZoom, { animate: false })
      return
    }
    const next = { wheel: true, targetZoom, zoomChanged: true }
    flight = next
    map._moveStart(true)
    let last = performance.now()
    function step(now) {
      if (flight !== next) return
      const current = map.getZoom()
      const remaining = next.targetZoom - current
      const settled = Math.abs(remaining) < .0015
      const fraction = 1 - Math.exp(-(now - last) / WHEEL_RESPONSE_MS)
      const zoom = settled ? next.targetZoom : current + remaining * fraction
      last = now
      map._move(constrain(centerFor(position, zoom, screen), zoom), zoom, CAMERA_FRAME)
      if (settled) cancel()
      else frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
  }

  canvas.addEventListener('wheel', event => {
    if (!event.deltaY) return
    event.preventDefault()
    const units = event.deltaMode === 1 ? event.deltaY / 3 : event.deltaMode === 2 ? event.deltaY : event.deltaY / 100
    zoomBy(-clamp(units, -4, 4) * WHEEL_STEP)
  }, { passive: false, signal })
  canvas.addEventListener('pointerdown', cancel, { capture: true, signal })
  canvas.addEventListener('keydown', cancel, { capture: true, signal })
  const beginMotion = () => { shell.dataset.atlasMoving = '' }
  const endMotion = () => { delete shell.dataset.atlasMoving }
  map.on('movestart', beginMotion)
  map.on('moveend', endMotion)
  signal.addEventListener('abort', () => {
    cancelAnimationFrame(frame)
    flight = null
    endMotion()
    map.off('movestart', beginMotion)
    map.off('moveend', endMotion)
  }, { once: true })

  function markerVisibilityLevel(zoom = map.getZoom()) {
    const scale = 2 ** (zoom - overviewZoom)
    markerLevel ??= MARKER_THRESHOLDS.filter(value => scale >= value).length - 1
    while (markerLevel < 3 && scale >= MARKER_THRESHOLDS[markerLevel + 1] * 1.035) markerLevel++
    while (markerLevel >= 0 && scale < MARKER_THRESHOLDS[markerLevel] / 1.035) markerLevel--
    return markerLevel
  }

  resize()
  return {
    cancel, resize, move, focusPoint, focusRegion, zoomBy, markerVisibilityLevel,
    overview: options => move(bounds.getCenter(), overviewZoom, options),
    labelZoom: zoom => zoom - overviewZoom + 1.6,
  }
}
