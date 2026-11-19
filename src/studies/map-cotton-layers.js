import { normalizeBasemapStyle } from '../map-ui/basemap-styles.js'
import { stableImageOverlay } from '../map-stable-svg.js'

// Whole images only: static paper, coastline and ice are precomposed.
export function attachMapPlusLayers(L, map, bounds, metadata, initial, signal, onReady, onError, initialStyle = 'default') {
  const pane = map.createPane('cottonStudyTerrain')
  pane.style.zIndex = '200'
  pane.style.pointerEvents = 'none'
  let key, layer, currentImage, shownUrl, pendingUrl, generation = 0, disposed = signal.aborted
  const isClose = () => map.getZoom() >= 3.65
  async function show(detail = false) {
    if (disposed || !key) return
    const url = `/map-cotton-study/${key}-${detail ? 'full' : 'overview'}.jpg?v=1`
    if (shownUrl === url) {
      if (pendingUrl && pendingUrl !== url) { generation++; pendingUrl = null }
      return
    }
    if (pendingUrl === url) return
    const token = ++generation
    pendingUrl = url
    const image = new Image()
    image.decoding = 'async'
    image.src = url
    try {
      await image.decode()
      if (disposed || token !== generation) { image.src = ''; return }
      // Do not replace a surface halfway through a zoom gesture.
      if (map._animatingZoom || map.touchZoom?._zooming) {
        pendingUrl = null; image.src = ''; return
      }
      const next = stableImageOverlay(L, image, bounds, { pane: 'cottonStudyTerrain', interactive: false }).addTo(map)
      if (layer) map.removeLayer(layer)
      if (currentImage) currentImage.src = ''
      layer = next
      currentImage = image
      shownUrl = url
      pendingUrl = null
      onReady()
      if (!detail && key.startsWith('default-') && isClose()) void show(true)
    } catch {
      if (disposed || token !== generation) return
      pendingUrl = null
      onError()
    }
  }
  function updateResolution() { if (key) void show(key.startsWith('default-') && isClose()) }
  function configure(layers, value = 'default') {
    const next = `${normalizeBasemapStyle(value)}-w${layers.rivers === false ? 0 : 1}`
    if (next === key) return
    key = next
    void show(false)
  }
  map.on('zoomend', updateResolution)
  signal.addEventListener('abort', () => {
    disposed = true
    generation++
    map.off('zoomend', updateResolution)
    if (layer) map.removeLayer(layer)
    if (currentImage) currentImage.src = ''
  }, { once: true })
  configure(initial, initialStyle)
  return { configure }
}
