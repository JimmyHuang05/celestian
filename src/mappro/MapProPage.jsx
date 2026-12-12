import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import './mappro.css'
import { atlasGrainOpacity, createAtlasGrain } from '../atlas-grain.js'
import { prefetchMapTiles } from './tile-prefetch.js'
import MapDetail from './MapDetail.jsx'
import { mapData } from './data.js'
import { terrain } from './terrain.js'
import { createMapProCamera, panelWidth } from './camera.js'
import { bitmapLayer, supportsBitmapTiles } from './bitmap-tiles.js'
import { installFlightTiles } from './flight-tiles.js'
import { attachOverlays } from './overlays.js'

const world = L.latLngBounds([[-10800, 0], [0, 21600]])
const rasterWidth = 8192
const rasterHeight = 4096
const rasterScale = rasterWidth / world.getEast()
const projection = { ...L.CRS.Simple, transformation: L.transformation(rasterScale, 0, -rasterScale, 0) }
const zoomRange = 1.5

export default function MapProPage() {
  const container = useRef(null)
  const drawer = useRef(null)
  const map = useRef(null)
  const camera = useRef(null)
  const politics = useRef(null)
  const points = useRef(null)
  const [countries, setCountries] = useState([])
  const [overlayError, setOverlayError] = useState(null)
  const pointSelection = useRef(null)
  const [imageFailed, setImageFailed] = useState(false)
  const [politicsFailed, setPoliticsFailed] = useState(false)
  const [citiesFailed, setCitiesFailed] = useState(false)
  const [detail, setDetail] = useState(null)

  function clearPoint() {
    pointSelection.current = null
    points.current?.select(null)
    setDetail(null)
  }

  function share(selection) {
    const viewer = map.current
    const url = new URL(window.location.pathname, window.location.origin)
    if (viewer) {
      const { lat, lng } = viewer.getCenter()
      url.searchParams.set('view', [lat, lng, viewer.getZoom() - viewer.getMinZoom()].map(n => n.toFixed(4)).join(','))
    }
    if (selection) url.searchParams.set(selection.kind === 'country' ? 'region' : 'point', selection.id)
    return url.href
  }

  function closeDetail() {
    camera.current?.cancel()
    politics.current?.close()
    clearPoint()
    container.current?.focus({ preventScroll: true })
  }

  useEffect(() => {
    const element = container.current
    const viewer = L.map(element, {
      crs: projection,
      fadeAnimation: false,
      zoomControl: false,
      attributionControl: false,
      trackResize: false,
      zoomSnap: 0,
      zoomDelta: 0.5,
      maxBounds: world,
      maxBoundsViscosity: 1,
      zoomAnimation: !matchMedia('(prefers-reduced-motion: reduce)').matches,
    })
    map.current = viewer
    const lifecycle = new AbortController()
    const { signal } = lifecycle
    const params = new URLSearchParams(window.location.search)
    const motion = createMapProCamera(viewer, world)
    camera.current = motion
    element.addEventListener('pointerdown', motion.cancel, { capture: true, signal })
    element.addEventListener('wheel', motion.cancel, { capture: true, passive: true, signal })
    element.addEventListener('keydown', motion.cancel, { capture: true, signal })

    let overviewZoom
    function resize() {
      if (!element.clientWidth || !element.clientHeight) return
      motion.cancel()
      const previous = overviewZoom
      const wasOverview = previous === undefined || viewer.getZoom() <= previous + 0.001
      if (previous !== undefined) viewer.invalidateSize({ animate: false, pan: false })
      const center = wasOverview ? world.getCenter() : viewer.getCenter()
      overviewZoom = Math.log2(Math.max(element.clientWidth / rasterWidth, element.clientHeight / rasterHeight))
      const zoom = wasOverview ? overviewZoom : overviewZoom + viewer.getZoom() - previous
      viewer.setMinZoom(overviewZoom)
      viewer.setMaxZoom(overviewZoom + zoomRange)
      viewer.setView(center, zoom, { animate: false })
    }

    resize()
    const view = params.get('view')?.split(',').map(Number)
    if (view?.length === 3 && view.every(Number.isFinite) && world.contains(view.slice(0, 2))) {
      viewer.setView(view.slice(0, 2), overviewZoom + Math.max(0, Math.min(zoomRange, view[2])), { animate: false })
    }
    const hideCities = import.meta.env.DEV && params.get('cities') === 'off'
    const tileSize = 1024
    const bitmapTiles = supportsBitmapTiles() && !(import.meta.env.DEV && params.has('tileMotion'))
    const Tiles = bitmapTiles ? bitmapLayer(L, signal) : L.TileLayer
    const layer = new Tiles(terrain, {
      bounds: world,
      tileSize,
      minZoom: -Infinity,
      minNativeZoom: 0,
      maxNativeZoom: 0,
      noWrap: true,
      updateWhenIdle: true,
      updateWhenZooming: false,
    }).on('tileerror', () => setImageFailed(true))
    const stopPrefetch = import.meta.env.DEV && params.get('prefetch') === 'off'
      ? () => {}
      : prefetchMapTiles(viewer, layer, tileSize, rasterWidth, rasterHeight)
    // Bitmap tiles already have a compositor surface. Avoid a second 8K texture cache.
    const stopFlightTiles = bitmapTiles || (import.meta.env.DEV && params.get('tileMotion') === 'off')
      ? () => {}
      : installFlightTiles(viewer, layer, tileSize, rasterWidth, rasterHeight)
    async function loadPolitics() {
      try {
        const [{ attachPolitics }, regions] = await Promise.all([import('./politics.js'), mapData('politics/regions', signal)])
        if (signal.aborted) return
        politics.current = attachPolitics(L, viewer, world, signal, motion, country => {
          if (country) setDetail({ ...country, kind: 'country' })
          else clearPoint()
        }, regions)
        const shared = regions.countries.find(item => item.id === params.get('region'))
        if (shared) politics.current.focus(shared)
        setCountries(regions.countries)
      } catch {
        if (!signal.aborted) setPoliticsFailed(true)
      }
    }
    const allowPollution = !(import.meta.env.DEV && params.get('pollution') === 'off')
    async function loadPoints() {
      try {
        const [{ attachPoints }, rows] = await Promise.all([
          import('./points.js'),
          hideCities ? [] : mapData('cities/index', signal).catch(() => {
            if (!signal.aborted) setCitiesFailed(true)
            return []
          }),
        ])
        if (!signal.aborted) {
          points.current = attachPoints(L, viewer, world, signal, rows, {
            showCores: allowPollution,
            onActivate: focusPoint,
          })
          const shared = !params.has('region') && points.current.points.find(item => item.id === params.get('point'))
          if (shared) void focusPoint(shared)
        }
      } catch {
        if (!signal.aborted) setCitiesFailed(true)
      }
    }
    let hoverFrame, pointer
    function leave() {
      cancelAnimationFrame(hoverFrame)
      hoverFrame = undefined
      points.current?.setHover()
      politics.current?.hover()
    }
    viewer.on('mouseout movestart', leave)
    viewer.on('mousemove', event => {
      if (event.originalEvent.pointerType === 'touch') return
      pointer = event
      if (hoverFrame !== undefined) return
      hoverFrame = requestAnimationFrame(() => {
        hoverFrame = undefined
        const point = points.current?.at(pointer.containerPoint)
        points.current?.setHover(point)
        politics.current?.hover(point ? undefined : pointer.latlng)
      })
    })

    viewer.on('click', event => {
      const point = points.current?.at(event.containerPoint)
      if (point) void focusPoint(point)
      else politics.current?.selectAt(event.latlng)
    })

    async function focusPoint(point) {
      const pointLayer = points.current
      if (!pointLayer || pointSelection.current?.point === point) return
      motion.cancel()
      const isCore = point.kind === 'core'
      const zoom = viewer.getMaxZoom()
      const eastMargin = viewer.project(world.getSouthEast(), zoom).x - viewer.project(point.latlng, zoom).x
      const width = panelWidth()
      const panelLeft = width > 0 && eastMargin < width + 18
      const selection = { point, value: { ...point, panelLeft }, revealed: false }
      pointSelection.current = selection
      politics.current?.close()
      setDetail(null)
      motion.push(point.latlng, zoom, {
        start: () => pointLayer.select(point),
        prepare() {
          selection.preparing = true
          setDetail({ ...selection.value, preparing: true })
        },
        cue() {
          selection.revealed = true
          setDetail(selection.value)
        },
        cancel: clearPoint,
      })
      if (isCore) return
      try {
        const detail = await pointLayer.detail(point)
        if (pointSelection.current !== selection) return
        selection.value = { ...selection.value, ...detail }
        if (detail?.scenes?.[0]?.image && !selection.revealed && !selection.preparing) {
          selection.preview = new Image()
          selection.preview.src = detail.scenes[0].image
        }
      } catch {
        if (pointSelection.current !== selection) return
        selection.value = { ...selection.value, detailFailed: true }
      }
      if (selection.revealed) setDetail(selection.value)
      else if (selection.preparing) setDetail({ ...selection.value, preparing: true })
    }
    let grain
    // Leaflet queues visible tiles center-first before lower-priority data.
    queueMicrotask(() => {
      if (signal.aborted) return
      layer.addTo(viewer)
      attachOverlays(L, viewer, world, signal, { pollution: allowPollution, onError: setOverlayError })
      void loadPolitics()
      void loadPoints()
      grain = createAtlasGrain()
      grain.className = 'mappro__grain'
      grain.style.opacity = atlasGrainOpacity
      grain.setAttribute('aria-hidden', 'true')
      element.after(grain)
    })
    const observer = new ResizeObserver(resize)
    observer.observe(element)

    return () => {
      cancelAnimationFrame(hoverFrame)
      pointSelection.current = null
      lifecycle.abort()
      grain?.remove()
      observer.disconnect()
      stopPrefetch()
      motion.remove()
      stopFlightTiles()
      camera.current = null
      politics.current?.remove()
      politics.current = null
      points.current?.remove()
      points.current = null
      viewer.remove()
      map.current = null
    }
  }, [])

  return (
    <main className="mappro" aria-label="MapPro" onKeyDown={event => {
      if (event.key === 'Escape') {
        if (detail && !detail.preparing) drawer.current?.close()
        else camera.current?.cancel()
      }
    }}>
      <div ref={container} className="mappro__map" aria-label="新埃斯特拉地图，可拖动和缩放" />
      {detail && <MapDetail ref={drawer} onLocate={() => politics.current?.locate()} countries={countries} onCountry={item => politics.current?.focus(item)} key={detail.kind + '/' + detail.id} entry={detail} onClose={closeDetail} onShare={() => share(detail)} />}
      {overlayError && <p className="mappro__status" role="alert">{overlayError === 'ships' ? '装饰船' : '污染区'}图层加载失败。请刷新页面重试。</p>}
      {imageFailed && <p className="mappro__status" role="alert">地图图片加载失败。请刷新页面重试。</p>}
      {!imageFailed && politicsFailed && <p className="mappro__status" role="alert">政区资料加载失败。请刷新页面重试。</p>}
      {!imageFailed && !politicsFailed && citiesFailed && <p className="mappro__status" role="alert">城市列表加载失败。请刷新页面重试。</p>}
    </main>
  )
}
