import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { CHUNK, WORLD, PainterModel } from './model.js'
import { MAPPLUS_PAINT_CHANGED, openPaintDatabase, readPaint, writePaint } from './storage.js'
import { readSharedPaint, watchProjectData, writeSharedPaint } from './shared-draft.js'
import { downloadFile, exportPaintSVG } from './export.js'
import { MAP_ROOT as ROOT, fetchMapLabels, fetchLegacyRegions } from '../map-assets.js'
import { consolidateCountries, remapOwnership } from './countries.js'
import { loadCurrent, importCurrent } from './current.js'
import { collectCoastRepairs } from './coast-repair.js'
import { paintTexture } from './paint-texture.js'
import { readLandCoverage } from './paint-land-coverage.js'
import { prepareMapPlusData } from './paint-preparation.js'
import { assignEditorColors } from './editor-colors.js'
import { addMapPlusRegions } from './mapplus-regions.js'
import { attachMapPlusLayers } from '../mapplus-layers.js'
import { migratedLabels, migratedMarkers, watchMigratedResources } from '../map-migrated-resources.js'
import { markerIcon, markerPosition } from '../map-markers.js'
import { loadParcelFill, parcelPaintMasks } from './parcel-fill.js'

const makeCanvas = () => { const c = document.createElement('canvas'); c.width = c.height = CHUNK; return c }

export class PaintRuntime {
  constructor(container, notify, { mapPlus = false } = {}) {
    this.container = container; this.notify = notify
    const requested = new URLSearchParams(location.search).get('project')
    this.mapPlus = mapPlus
    this.project = mapPlus ? 'mapplus' : ['legacy', 'countries', 'default'].includes(requested) ? requested : 'current'
    this.abort = new AbortController()
    this.tool = 'paint'; this.selected = 1; this.size = 32
    this.savedRevision = 0; this.saveStatus = '正在准备…'
    this.masks = new Map(); this.coverages = new Map(); this.images = new Map()
    this.imageBytes = 0
    this.listeners = []; this.destroyed = false
    this.model = new PainterModel((x, y) => this.landMask(x, y), () => this.changed())
  }
  on(target, event, fn, options) { target.addEventListener(event, fn, options); this.listeners.push(() => target.removeEventListener(event, fn, options)) }
  async loadMap() {
    const { signal } = this.abort
    const root = this.mapPlus ? '/mapplus' : ROOT
    const response = await fetch(`${root}/manifest.json`, { signal })
    if (!response.ok) throw Error('底图加载失败')
    const meta = await response.json()
    const sha = meta.coordinateSystemSha256 || meta.sourceSha256
    const world = this.mapPlus ? { width: meta.width, height: meta.height, sha } : WORLD
    if (!sha || sha !== world.sha || !Number.isSafeInteger(world.width) || world.width <= 0 || !Number.isSafeInteger(world.height) || world.height <= 0) throw Error('地图版本不匹配')
    const [mask, labels] = await Promise.all([
      fetch(this.mapPlus ? meta.landColorMaskUrl : `${ROOT}/land.svg`, { signal }).then(r => {
        if (!r.ok) throw Error('陆地蒙版加载失败')
        return this.mapPlus ? r.blob() : r.text()
      }),
      this.mapPlus ? migratedLabels(meta, signal).then(([svg]) => svg) : fetchMapLabels(signal),
    ])
    if (this.destroyed) return {}
    this.model.world = world
    if (this.mapPlus) {
      const image = await createImageBitmap(mask)
      if (this.destroyed) image.close()
      else this.landImage = image
    } else {
      const svg = new DOMParser().parseFromString(mask, 'image/svg+xml').documentElement
      if (svg.localName !== 'svg' || svg.getAttribute('viewBox') !== `0 0 ${world.width} ${world.height}`) throw Error('陆地蒙版尺寸不匹配')
      this.landMarkup = svg.innerHTML
      this.land = new Path2D()
      for (const path of svg.querySelectorAll('path')) {
        const matrix = path.transform.baseVal.consolidate()?.matrix
        this.land.addPath(new Path2D(path.getAttribute('d')), matrix ? new DOMMatrix([matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f]) : new DOMMatrix())
      }
    }
    return { meta, labels }
  }
  async open() {
    if (navigator.locks) {
      await new Promise((resolve, reject) => {
        navigator.locks.request(this.project === 'default' ? 'celestian-map-paint-writer' : `celestian-map-paint-writer-${this.project}`, { ifAvailable: true }, async lock => {
          if (!lock) { reject(new Error('编辑器已在另一个标签页打开，请先关闭它。')); return }
          await new Promise(release => { this.releaseLock = release; resolve() })
        }).catch(reject)
      })
    }
    if (this.destroyed) { this.releaseLock?.(); return }
    const { meta, labels } = await this.loadMap()
    if (this.destroyed) return
    this.metadata = meta
    const { width, height, sha } = this.model.world
    if (this.project === 'countries' && !this.model.chunks.size && !this.model.revision && this.saveStatus !== '已恢复本机草稿') {
      this.saveStatus = '正在整理国家，保留原分区备份…'; this.emit()
      const sourceDB = await openPaintDatabase('legacy')
      let original
      try { original = await readPaint(sourceDB) } finally { sourceDB.close() }
      if (this.destroyed) return
      if (original.meta) {
        if (original.meta.sha !== WORLD.sha) throw Error('原分区坐标不匹配')
        this.model.regions = original.meta.regions
        for (const [key, labels] of original.chunks) this.model.chunks.set(key, { labels: new Uint16Array(labels), version: 1 })
      } else {
        const response = await fetch(`${ROOT}/legacy-editable.json`, { signal: this.abort.signal })
        if (!response.ok) throw Error('原分区加载失败')
        const draft = await response.json()
        if (this.destroyed) return
        this.model.importBackup(draft)
      }
      const result = consolidateCountries(this.model.regions)
      this.model.regions = result.regions; this.mergeSummary = result.summary
      remapOwnership(this.model.chunks, result.mapping)
      this.model.dirty = new Set(this.model.chunks.keys())
      this.model.changed()
    }
    const current = this.project === 'current' ? await loadCurrent(this.abort.signal) : null
    try {
      if (this.mapPlus && import.meta.env.DEV) {
        this.sharedPaint = await readSharedPaint(this.abort.signal)
        if (this.destroyed) return
        if (this.sharedPaint.draft) {
          const prepared = await this.prepareDraft(this.sharedPaint.draft)
          if (this.destroyed) return
          this.applyDraft(this.sharedPaint.draft, prepared)
        }
        this.saveStatus = this.sharedPaint.draft ? '已载入项目草稿' : '尚无项目草稿'
      } else {
        this.db = await openPaintDatabase(current ? `current-${current.version}` : this.project)
        const saved = await readPaint(this.db)
        if (this.destroyed) { this.db.close(); return }
        if (saved.meta) {
          if (saved.meta.sha !== sha) throw Error('本机草稿地图版本不匹配')
          this.model.regions = saved.meta.regions
          this.model.paletteOnly = saved.meta.paletteOnly === true
          this.mergeSummary = saved.meta.mergeSummary
          for (const [key, labels] of saved.chunks) this.model.chunks.set(key, { labels: new Uint16Array(labels), version: 1 })
        }
        this.saveStatus = saved.meta ? '已恢复本机草稿' : '自动保存在本机'
      }
    } catch (error) {
      this.saveStatus = `${error.message}，请下载备份`
      this.db?.close(); this.db = null
    }
    if (this.destroyed) return
    if (current && this.saveStatus !== '已恢复本机草稿') {
      this.saveStatus = '正在载入前台分区与资料…'; this.emit()
      await importCurrent(this, current)
      if (this.destroyed) return
      await this.save()
      this.saveStatus = '已载入当前前台分区'
    }
    if (this.project === 'legacy' && !this.model.chunks.size && !this.model.revision) {
      // This project has its own database. Never replace the user's normal draft.
      const hasSavedProject = this.saveStatus === '已恢复本机草稿'
      if (!hasSavedProject) {
        this.saveStatus = '正在迁入旧区域与资料…'; this.emit()
        const response = await fetch(`${ROOT}/legacy-editable.json`, { signal: this.abort.signal })
        if (!response.ok) throw new Error('旧区域草稿加载失败，请重试。')
        const draft = await response.json()
        if (this.destroyed) return
        await new Promise(resolve => setTimeout(resolve, 0))
        if (this.destroyed) return
        this.model.importBackup(draft)
        this.saveStatus = this.db ? '旧区域已迁入，正在保存…' : '旧区域已迁入，请下载备份'
      }
    }
    if (this.mapPlus) {
      addMapPlusRegions(this.model, { fresh: !this.sharedPaint?.draft && this.saveStatus !== '已恢复本机草稿' })
      if (this.sharedPaint) {
        clearTimeout(this.saveTimer)
        this.savedRevision = this.model.revision
        this.model.dirty.clear()
        this.saveStatus = this.sharedPaint.draft ? '已载入项目草稿' : '项目草稿尚未初始化'
      }
    } else {
      assignEditorColors(this.model)
      this.model.changed()
    }
    this.scale = 2 ** meta.maxZoom
    this.bounds = L.latLngBounds([[-height / this.scale, 0], [0, width / this.scale]])
    this.map = L.map(this.container, { crs: L.CRS.Simple, zoomControl: false, attributionControl: false, minZoom: this.mapPlus ? -1 : 0, maxZoom: meta.maxZoom, zoomSnap: .25, zoomDelta: .5, maxBounds: this.bounds, maxBoundsViscosity: 1, zoomAnimation: false, fadeAnimation: false, inertia: false })
    this.map.fitBounds(this.bounds, { animate: false })
    if (this.mapPlus) {
      this.basemap = attachMapPlusLayers(L, this.map, this.bounds, meta, {}, this.abort.signal, () => {}, () => this.onBasemapError?.())
    } else {
      L.tileLayer(`${ROOT}/{z}/{x}/{y}.webp`, { tileSize: meta.tileSize, minZoom: 0, maxZoom: meta.maxZoom, bounds: this.bounds, noWrap: true, keepBuffer: 1, updateWhenIdle: true, updateWhenZooming: false }).addTo(this.map)
    }
    this.map.dragging.disable(); this.map.doubleClickZoom.disable(); this.map.boxZoom.disable()
    if (this.mapPlus) this.startTextureWorker()
    this.canvas = document.createElement('canvas'); this.canvas.className = 'paint-surface'; this.canvas.setAttribute('aria-label', '在陆地上涂色')
    this.container.append(this.canvas)
    this.labelsSVG = labels
    this.labelsSVG.classList.add('paint-labels-svg')
    this.labelHost = document.createElement('div'); this.labelHost.className = 'paint-labels'
    this.labelHost.append(this.labelsSVG); this.container.append(this.labelHost)
    this.cursor = document.createElement('div'); this.cursor.className = 'paint-cursor'; this.container.append(this.cursor)
    // The original editor syncs overlays immediately. MapPlus coalesces camera
    // events to avoid repainting its canvas multiple times in one frame.
    this.map.on('move zoom resize', () => this.redraw(!this.mapPlus))
    if (this.mapPlus) {
      this.canvas.style.transformOrigin = '0 0'
      this.labelsSVG.style.transformOrigin = '0 0'
      this.map.on('zoom', () => {
        this.zoomPreview = true
        clearTimeout(this.zoomSettleTimer)
        this.zoomSettleTimer = setTimeout(() => {
          this.zoomPreview = false
          this.redraw()
        }, 140)
      })
    }
    this.observer = new ResizeObserver(() => { this.end(); this.map.invalidateSize(); this.redraw() })
    this.observer.observe(this.container)
    this.bindInput()
    this.selected = this.model.regions[0].id
    this.ready = true; this.emit(); this.redraw()
    if (this.mapPlus) {
      this.cityLayer = L.layerGroup().addTo(this.map)
      const showNames = () => this.container.classList.toggle('paint-show-city-names', this.map.getZoom() >= 3.5)
      this.map.on('zoomend', showNames)
      showNames()
      const update = () => this.loadCityReferences().catch(() => {
        if (!this.destroyed) this.onCityReferenceError?.()
      })
      update()
      watchMigratedResources(this.abort.signal, update)
    }
    if (this.sharedPaint) {
      watchProjectData(this.abort.signal, async () => {
        if (this.saving || this.model.stroke || this.savedRevision !== this.model.revision) return this.sharedPaint.revision
        return (await readSharedPaint(this.abort.signal, true)).revision
      },
        revision => this.refreshSharedDraft(revision).catch(error => {
          if (!this.destroyed) { this.saveStatus = error.message; this.emit() }
        }))
    }
  }
  prepareDraft(draft) {
    return prepareMapPlusData({ image: this.landImage, world: this.model.world, draft }, this.abort.signal)
  }
  applyDraft(draft, prepared) {
    if (prepared) this.model.installBackup(prepared)
    else this.model.importBackup(draft)
  }
  async refreshSharedDraft(revision) {
    if (revision === this.sharedPaint.revision || this.saving || this.model.stroke || this.savedRevision !== this.model.revision) return
    const localRevision = this.model.revision
    const request = this.draftRefresh = (this.draftRefresh ?? 0) + 1
    const shared = await readSharedPaint(this.abort.signal)
    if (this.destroyed || request !== this.draftRefresh || this.saving || this.model.stroke || localRevision !== this.model.revision || !shared.draft) return
    const prepared = await this.prepareDraft(shared.draft)
    if (this.destroyed || request !== this.draftRefresh || this.saving || this.model.stroke || localRevision !== this.model.revision) return
    this.applyDraft(shared.draft, prepared)
    addMapPlusRegions(this.model)
    clearTimeout(this.saveTimer)
    this.savedRevision = this.model.revision
    this.model.dirty.clear()
    this.sharedPaint = shared
    if (!this.model.regions.some(region => region.id === this.selected)) this.selected = this.model.regions[0].id
    this.clearImages()
    this.saveStatus = '已载入另一浏览器保存的草稿'
    this.emit(); this.redraw()
  }
  async loadCityReferences() {
    const rows = await migratedMarkers(this.abort.signal)
    if (this.destroyed) return
    this.cityLayer.clearLayers()
    const types = new Set(['首都', '主要城市', '城市', '要塞', '基地', '观测站'])
    for (const row of rows) {
      if (!types.has(row.type)) continue
      const position = markerPosition(row, this.metadata)
      if (!position) continue
      const content = document.createElement('div')
      content.className = 'paint-city-reference'
      content.dataset.type = row.type
      content.innerHTML = markerIcon(row.type, '#563d29')
      const name = document.createElement('span')
      name.textContent = row.title
      content.append(name)
      L.marker(position, { interactive: false, keyboard: false,
        icon: L.divIcon({ className: 'paint-city-pin', html: content, iconSize: [18, 18], iconAnchor: [9, 9] }),
      }).addTo(this.cityLayer)
    }
  }
  landCoverage(x, y) {
    const key = `${x},${y}`
    if (this.coverages.has(key)) { const value = this.coverages.get(key); this.coverages.delete(key); this.coverages.set(key, value); return value }
    let alpha
    if (this.landImage) {
      const ctx = this.coverageContext ??= makeCanvas().getContext('2d', { willReadFrequently: true })
      alpha = readLandCoverage(ctx, this.landImage, this.model.world, x, y)
    } else {
      const canvas = makeCanvas(), ctx = canvas.getContext('2d', { willReadFrequently: true })
      const { width, height } = this.model.world
      ctx.translate(-x * CHUNK, -y * CHUNK)
      ctx.fill(this.land)
      const rgba = ctx.getImageData(0, 0, CHUNK, CHUNK).data
      alpha = new Uint8Array(CHUNK * CHUNK)
      for (let i = 0; i < alpha.length; i++) {
        if (x >= 0 && y >= 0 && x * CHUNK + i % CHUNK < width && y * CHUNK + Math.floor(i / CHUNK) < height) alpha[i] = rgba[i * 4 + 3]
      }
    }
    this.coverages.set(key, alpha)
    if (this.coverages.size > 256) this.coverages.delete(this.coverages.keys().next().value)
    return alpha
  }
  landMask(x, y) {
    const key = `${x},${y}`
    if (this.masks.has(key)) { const value = this.masks.get(key); this.masks.delete(key); this.masks.set(key, value); return value }
    const alpha = this.landCoverage(x, y), mask = new Uint8Array(CHUNK * CHUNK)
    let hasLand = false
    for (let i = 0; i < mask.length; i++) {
      if (alpha[i] >= 128) { mask[i] = 1; hasLand = true }
    }
    const result = hasLand ? mask : null
    this.masks.set(key, result)
    if (this.masks.size > 256) this.masks.delete(this.masks.keys().next().value)
    return result
  }
  emit() {
    if (!this.destroyed) this.notify({ ready: !!this.ready, legacyProject: this.project === 'legacy', countryProject: this.project === 'countries', paletteOnly: this.model.paletteOnly, mergeSummary: this.mergeSummary, regions: this.model.regions.map(r => ({ ...r })), selected: this.selected, undo: !!this.model.undoStack.length, redo: !!this.model.redoStack.length, saveStatus: this.saveStatus })
  }
  changed() {
    this.redraw()
    this.saveStatus = this.db || this.sharedPaint ? '正在保存…' : '未自动保存，请下载备份'
    this.emit(); clearTimeout(this.saveTimer)
    this.saveTimer = setTimeout(() => this.save(), 650)
  }
  async save() {
    if ((!this.db && !this.sharedPaint) || this.savedRevision === this.model.revision) return
    if (this.saving) { this.saveAgain = true; return this.saving }
    const revision = this.model.revision
    const chunks = [...this.model.dirty].map(key => { const c = this.model.chunks.get(key); return [key, { labels: c.labels.slice(), version: c.version, source: c }] })
    const meta = { sha: this.model.world.sha, regions: this.model.regions.map(r => ({ ...r })) }
    if (this.model.paletteOnly) meta.paletteOnly = true
    if (this.mergeSummary) meta.mergeSummary = this.mergeSummary
    const write = this.sharedPaint
      ? writeSharedPaint(this.sharedPaint, this.model.backup(this.backupRuns ??= new WeakMap()))
      : writePaint(this.db, meta, chunks)
    this.saving = write.then(() => {
      if (this.mapPlus && !this.sharedPaint) {
        try { localStorage.setItem(MAPPLUS_PAINT_CHANGED, crypto.randomUUID()) } catch { /* The draft is already saved. */ }
      }
      for (const [key, c] of chunks) if (this.model.chunks.get(key) === c.source && c.source.version === c.version) this.model.dirty.delete(key)
      this.savedRevision = revision
      this.saveStatus = revision === this.model.revision ? (this.sharedPaint ? '已保存到项目 · 跨浏览器同步' : '已自动保存到本机') : '正在保存…'
    }).catch(error => { this.saveStatus = this.sharedPaint ? error.message : '本机保存失败，请下载备份' }).finally(() => {
      this.saving = null; this.emit()
      if (this.saveAgain) { this.saveAgain = false; this.save() }
    })
    return this.saving
  }
  async migrateLocalDraft() {
    if (!this.sharedPaint) throw Error('项目草稿服务不可用')
    const db = await openPaintDatabase('mapplus')
    let saved
    try { saved = await readPaint(db) } finally { db.close() }
    if (!saved.meta) throw Error('当前浏览器没有旧疆域草稿')
    const local = new PainterModel(this.model.maskForChunk, undefined, this.model.world)
    if (saved.meta.sha !== local.world.sha) throw Error('旧草稿与当前地图不匹配')
    local.regions = saved.meta.regions
    local.paletteOnly = saved.meta.paletteOnly === true
    for (const [key, labels] of saved.chunks) local.chunks.set(key, { labels })
    await this.importFile(new Blob([JSON.stringify(local.backup())]))
    clearTimeout(this.saveTimer)
    await this.save()
  }
  startTextureWorker() {
    if (typeof OffscreenCanvas !== 'function' || typeof Worker !== 'function') return
    try {
      const worker = this.textureWorker = new Worker(new URL('./paint-texture-worker.js', import.meta.url), { type: 'module' })
      const fallback = () => {
        worker.terminate()
        this.textureWorker = null
        this.textureBatch = null
        this.parcelBorderPending = null
        this.parcelBorderCache?.canvas.close?.()
        this.parcelBorderCache = null
        this.redraw()
      }
      worker.onerror = worker.onmessageerror = fallback
      worker.onmessage = ({ data: { images, border } }) => {
        if (border) {
          this.parcelBorderCache?.canvas.close?.()
          this.parcelBorderCache = { ...this.parcelBorderPending, canvas: border }
          this.parcelBorderPending = null
          if (this.tool === 'parcel') this.redraw()
          return
        }
        const { requests, memoryLimit } = this.textureBatch
        this.textureBatch = null
        for (const [index, image] of images.entries()) {
          const { key, chunk, signature } = requests[index]
          if (this.model.chunks.get(key) === chunk) this.storeImage(key, chunk, signature, image, memoryLimit)
          else image.close()
        }
        this.redraw()
      }
      worker.postMessage({ image: this.landImage, world: this.model.world })
    } catch {
      this.textureWorker?.terminate()
      this.textureWorker = null
    }
  }
  clearImages() {
    for (const { canvas } of this.images.values()) canvas.close?.()
    this.images.clear()
    this.imageBytes = 0
  }
  storeImage(key, source, signature, canvas, memoryLimit) {
    const old = this.images.get(key)?.canvas
    if (old) {
      this.imageBytes -= old.width * old.height * 4
      old.close?.()
    }
    this.images.delete(key)
    this.images.set(key, { canvas, signature, source })
    this.imageBytes += canvas.width * canvas.height * 4
    while (this.imageBytes > memoryLimit && this.images.size > 1) {
      const first = this.images.keys().next().value, image = this.images.get(first).canvas
      this.imageBytes -= image.width * image.height * 4
      image.close?.()
      this.images.delete(first)
    }
  }
  textureInputs(cx, cy, halo, width, readCoverage) {
    const labels = new Uint16Array(width * width)
    const coverage = readCoverage && new Uint8Array(width * width)
    const x0 = cx * CHUNK - halo, y0 = cy * CHUNK - halo
    for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) {
      if (x < 0 || y < 0 || x * CHUNK >= this.model.world.width || y * CHUNK >= this.model.world.height) continue
      const source = this.model.chunks.get(`${x},${y}`)?.labels
      if (!source && !coverage) continue
      const alpha = coverage && this.landCoverage(x, y)
      const left = Math.max(x0, x * CHUNK), right = Math.min(x0 + width, (x + 1) * CHUNK)
      for (let py = Math.max(y0, y * CHUNK); py < Math.min(y0 + width, (y + 1) * CHUNK); py++) {
        const from = (py - y * CHUNK) * CHUNK + left - x * CHUNK, to = (py - y0) * width + left - x0
        if (alpha) coverage.set(alpha.subarray(from, from + right - left), to)
        if (source) labels.set(source.subarray(from, from + right - left), to)
      }
    }
    return { labels, coverage }
  }
  imageFor(key, chunk, cx, cy, resolution, ratio, palette, paletteKey, budget) {
    const feather = Math.max(1, Math.round(.8 / ratio)), step = CHUNK / resolution
    const halo = Math.max(feather, step) + 2, width = CHUNK + 2 * halo
    const neighbors = []
    for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) neighbors.push(this.model.chunks.get(`${x},${y}`)?.version || 0)
    const signature = `${resolution}:${feather}:${neighbors.join(',')}:${paletteKey}`
    const cached = this.images.get(key)
    if (cached) {
      this.images.delete(key)
      this.images.set(key, cached)
      if (cached.signature === signature && cached.source === chunk) return cached.canvas
    }
    if (this.textureWorker) {
      if (!this.textureBatch && budget.requests.length < 16) {
        const { labels } = this.textureInputs(cx, cy, halo, width, false)
        budget.requests.push({ key, chunk, signature, tile: { cx, cy, labels, halo, width, feather, resolution } })
      }
      return cached?.canvas
    }
    if (budget) {
      if (budget.generated && performance.now() > budget.deadline) {
        budget.pending = true
        return cached?.canvas
      }
      budget.generated = true
    }
    const canvas = makeCanvas()
    canvas.width = canvas.height = resolution + 2
    const { labels, coverage } = this.textureInputs(cx, cy, halo, width, true)
    const pixels = paintTexture(labels, coverage, width, halo, resolution, feather, palette)
    canvas.getContext('2d').putImageData(new ImageData(pixels, canvas.width, canvas.height), 0, 0)
    this.storeImage(key, chunk, signature, canvas, budget?.memoryLimit ?? 32 * 1024 * 1024)
    return canvas
  }
  drawParcelBorders(ctx, origin, scaleX, scaleY, size, dpr) {
    const padding = 192
    let cache = this.parcelBorderCache
    const x = Math.round(origin.x * dpr) / dpr, y = Math.round(origin.y * dpr) / dpr
    if (!cache || cache.scaleX !== scaleX || cache.dpr !== dpr ||
        cache.width !== size.x || cache.height !== size.y ||
        Math.abs(x - cache.x) > padding || Math.abs(y - cache.y) > padding) {
      if (this.textureWorker && this.parcels.borderPath) {
        if (!this.parcelBorderPending) {
          const view = { x, y, scaleX, scaleY, dpr, padding, width: size.x, height: size.y }
          this.parcelBorderPending = view
          this.textureWorker.postMessage({ borderView: view })
        }
      } else {
        const canvas = cache?.canvas || document.createElement('canvas')
        canvas.width = Math.ceil((size.x + 2 * padding) * dpr)
        canvas.height = Math.ceil((size.y + 2 * padding) * dpr)
        const border = canvas.getContext('2d')
        border.setTransform(scaleX * dpr, 0, 0, scaleY * dpr, (x + padding) * dpr, (y + padding) * dpr)
        border.strokeStyle = '#61442e9c'
        border.lineWidth = .85 / scaleX
        border.lineCap = 'round'
        border.stroke(this.parcels.borders ??= new Path2D(this.parcels.borderPath))
        cache = this.parcelBorderCache = { canvas, x, y, scaleX, dpr, width: size.x, height: size.y }
      }
    }
    if (cache) {
      const scale = scaleX / cache.scaleX
      ctx.drawImage(cache.canvas, x - (cache.x + padding) * scale, y - (cache.y + padding) * scale,
        cache.canvas.width / cache.dpr * scale, cache.canvas.height / cache.dpr * scale)
    }
  }
  redraw(immediate = false) {
    if (!this.canvas || this.destroyed) return
    if (immediate && this.frame) { cancelAnimationFrame(this.frame); this.frame = null }
    if (this.frame) return
    const draw = () => {
      this.frame = null
      const origin = this.map.latLngToContainerPoint([0, 0]), ratio = 2 ** this.map.getZoom() / this.scale
      const { width, height } = this.model.world
      for (const svg of [this.labelsSVG, this.legacySVG].filter(Boolean)) {
        if (this.mapPlus) {
          const layoutRatio = this.labelLayoutRatio ??= ratio
          svg.style.width = `${width * layoutRatio}px`
          svg.style.height = `${height * layoutRatio}px`
          svg.style.transform = `translate(${origin.x}px,${origin.y}px) scale(${ratio / layoutRatio})`
        } else Object.assign(svg.style, { width: `${width * ratio}px`, height: `${height * ratio}px`, transform: `translate(${origin.x}px,${origin.y}px)` })
      }
      if (this.zoomPreview && this.renderedView) {
        const scale = ratio / this.renderedView.ratio
        const x = origin.x - this.renderedView.origin.x * scale
        const y = origin.y - this.renderedView.origin.y * scale
        this.canvas.style.transform = `translate(${x}px,${y}px) scale(${scale})`
        return
      }
      this.canvas.style.transform = ''
      this.renderedView = { origin, ratio }
      const size = this.map.getSize(), dpr = Math.min(2, devicePixelRatio || 1)
      if (this.canvas.width !== Math.round(size.x * dpr) || this.canvas.height !== Math.round(size.y * dpr)) { this.canvas.width = Math.round(size.x * dpr); this.canvas.height = Math.round(size.y * dpr) }
      const ctx = this.canvas.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, size.x, size.y)
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'
      const visible = []
      let visibleBytes = 0
      for (const [key, chunk] of this.model.chunks) {
        const [cx, cy] = key.split(',').map(Number), x = origin.x + cx * CHUNK * ratio, y = origin.y + cy * CHUNK * ratio, side = CHUNK * ratio
        if (x > size.x || y > size.y || x + side < 0 || y + side < 0) continue
        const left = Math.round(x * dpr) / dpr, top = Math.round(y * dpr) / dpr
        const right = Math.round((x + side) * dpr) / dpr, bottom = Math.round((y + side) * dpr) / dpr
        const resolution = Math.min(CHUNK, Math.max(8, 2 ** Math.ceil(Math.log2(side * dpr))))
        visibleBytes += (resolution + 2) ** 2 * 4
        visible.push({ key, chunk, cx, cy, resolution, left, top, right, bottom })
      }
      const budget = this.mapPlus ? {
        deadline: performance.now() + 8, generated: false, pending: false,
        memoryLimit: Math.max(32 * 1024 * 1024, visibleBytes + 4 * 1024 * 1024), requests: [],
      } : null
      const palette = new Map(this.model.regions.map(({ id, color }) => [id, [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16))]))
      const paletteKey = this.model.regions.map(({ id, color }) => `${id}${color}`).join(',')
      for (const { key, chunk, cx, cy, resolution, left, top, right, bottom } of visible) {
        const tile = this.imageFor(key, chunk, cx, cy, resolution, ratio, palette, paletteKey, budget)
        if (tile) ctx.drawImage(tile, 1, 1, tile.width - 2, tile.height - 2, left, top, right - left, bottom - top)
      }
      if (this.tool === 'parcel' && this.parcels) {
        const scale = width * ratio / this.parcels.width
        const scaleY = height * ratio / this.parcels.height
        if (this.parcelHighlight) {
          ctx.save()
          ctx.translate(origin.x, origin.y)
          ctx.scale(scale, scaleY)
          ctx.fillStyle = '#f2db9eaa'
          ctx.fill(this.parcelHighlight)
          ctx.restore()
        }
        this.drawParcelBorders(ctx, origin, scale, scaleY, size, dpr)
      }
      if (budget?.requests.length) {
        const { requests, memoryLimit } = budget
        const tiles = requests.map(request => request.tile)
        this.textureBatch = { requests, memoryLimit }
        this.textureWorker.postMessage({ tiles, palette }, tiles.map(tile => tile.labels.buffer))
      }
      if (budget?.pending) this.redraw()
    }
    if (immediate) draw()
    else this.frame = requestAnimationFrame(draw)
  }
  setTool(tool) {
    this.end(); this.tool = tool
    this.highlightParcel(-1)
    const move = tool === 'move'
    if (move) this.map.dragging.enable(); else this.map.dragging.disable()
    this.canvas.style.pointerEvents = move ? 'none' : 'auto'
    this.cursor.style.display = 'none'
    this.redraw()
  }
  async prepareParcelFill() {
    if (this.parcels) return
    const prepared = await prepareMapPlusData({ metadata: this.metadata, image: this.landImage }, this.abort.signal)
    if (!prepared) {
      this.parcels = await loadParcelFill(this.metadata, this.landImage, this.abort.signal)
      return
    }
    const { paths, borders, ...parcel } = prepared
    this.textureWorker?.postMessage({ borderPath: borders })
    const outlines = new Map()
    this.parcels = {
      ...parcel, borderPath: borders,
      outline(id) {
        if (paths.has(id)) {
          outlines.set(id, new Path2D(paths.get(id)))
          paths.delete(id)
        }
        return outlines.get(id) || null
      },
    }
  }
  parcelAt(point) {
    const { width, height } = this.model.world
    const x = Math.floor(point.x), y = Math.floor(point.y)
    if (!this.parcels || x < 0 || y < 0 || x >= width || y >= height) return -1
    const mask = this.landMask(Math.floor(x / CHUNK), Math.floor(y / CHUNK))
    if (!mask?.[(y % CHUNK) * CHUNK + x % CHUNK]) return -1
    const { labels, width: columns, height: rows } = this.parcels
    return labels[Math.floor((y + .5) * rows / height) * columns + Math.floor((x + .5) * columns / width)]
  }
  highlightParcel(label) {
    if (label === this.hoveredParcel) return
    this.hoveredParcel = label
    this.parcelHighlight = this.parcels?.outline(label) || null
    this.redraw()
  }
  setBasemapStyle(style) { this.basemap?.configure({}, style) }
  setLabelsVisible(visible) { this.labelHost.style.display = visible ? '' : 'none' }
  async setLegacyVisible(visible) {
    if (visible && !this.legacySVG) {
      const svg = await fetchLegacyRegions(this.abort.signal)
      if (this.destroyed) return
      this.legacySVG = svg; svg.classList.add('paint-labels-svg')
      this.legacyHost = document.createElement('div'); this.legacyHost.className = 'paint-legacy-regions'
      this.legacyHost.append(svg); this.container.append(this.legacyHost)
      this.redraw()
    }
    if (this.legacyHost) this.legacyHost.style.display = visible ? '' : 'none'
  }
  point(event) {
    const rect = this.container.getBoundingClientRect(), screen = [event.clientX - rect.left, event.clientY - rect.top]
    const ll = this.map.containerPointToLatLng(screen)
    return { x: ll.lng * this.scale, y: -ll.lat * this.scale, radius: this.size / 2 * this.scale / 2 ** this.map.getZoom(), screen }
  }
  pickRegion(event) {
    const p = this.point(event), x = Math.floor(p.x), y = Math.floor(p.y)
    if (x < 0 || y < 0 || x >= this.model.world.width || y >= this.model.world.height) return
    const chunk = this.model.chunks.get(`${Math.floor(x / CHUNK)},${Math.floor(y / CHUNK)}`)
    const id = chunk?.labels[(y % CHUNK) * CHUNK + x % CHUNK]
    if (!id || !this.model.regions.some(r => r.id === id)) return
    this.selected = id
    this.setTool('paint'); this.emit()
    this.onPicked?.()
  }
  bindInput() {
    const displayCursor = event => {
      const p = this.point(event)
      if (this.tool === 'pick' || this.tool === 'parcel' || event.altKey) { this.cursor.style.display = 'none'; return p }
      const erase = this.model.stroke?.erase ?? (Boolean(event.buttons & 2) || event.shiftKey || this.tool === 'erase')
      Object.assign(this.cursor.style, { display: 'block', left: `${p.screen[0]}px`, top: `${p.screen[1]}px`, width: `${this.size}px`, height: `${this.size}px`, borderColor: erase ? '#fff' : this.model.regions.find(r => r.id === this.selected)?.color })
      return p
    }
    this.on(this.container, 'contextmenu', event => { event.preventDefault() })
    this.on(this.container, 'auxclick', event => { if (event.button === 1) event.preventDefault() })
    this.on(this.container, 'mousedown', event => { if (event.button === 1 || event.button === 2) event.preventDefault() }, true)
    this.on(this.container, 'pointerdown', event => {
      if (this.busy || this.pointer !== undefined || ![0, 1, 2].includes(event.button)) return
      if (this.tool === 'move' && event.button !== 1) return
      event.preventDefault(); event.stopPropagation()
      if (event.button === 0 && (this.tool === 'pick' || event.altKey)) { this.pickRegion(event); return }
      const erase = event.button === 2 || event.shiftKey || this.tool === 'erase'
      if (this.tool === 'parcel' && event.button !== 1) {
        const label = this.parcelAt(this.point(event))
        if (label < 0) return
        this.model.begin(this.selected, erase, { overwrite: !erase })
        this.model.fillParcel(parcelPaintMasks(this.parcels, label, this.model.world, (cx, cy) => this.landMask(cx, cy)))
        this.model.finish()
        return
      }
      this.container.setPointerCapture(event.pointerId); this.pointer = event.pointerId
      if (event.button === 1) {
        this.panGesture = { x: event.clientX, y: event.clientY }
        this.cursor.style.display = 'none'
        this.container.classList.add('paint-is-panning')
        return
      }
      this.strokeButton = event.button === 2 ? 2 : 1
      this.model.begin(this.selected, erase)
      this.previous = displayCursor(event)
      this.model.stamp(this.previous.x, this.previous.y, this.previous.radius); this.redraw()
    }, true)
    this.on(this.container, 'pointermove', event => {
      if (this.panGesture && this.pointer === event.pointerId) {
        if (!(event.buttons & 4)) { this.end(); return }
        event.preventDefault(); event.stopPropagation()
        this.map.panBy([this.panGesture.x - event.clientX, this.panGesture.y - event.clientY], { animate: false })
        this.panGesture = { x: event.clientX, y: event.clientY }
        return
      }
      if (this.tool === 'move') return
      if (this.tool === 'parcel') {
        this.highlightParcel(this.parcelAt(this.point(event)))
        return
      }
      if (this.pointer === event.pointerId && !(event.buttons & this.strokeButton)) { this.end(); return }
      const point = displayCursor(event)
      if (this.pointer !== event.pointerId || !this.model.stroke) return
      const previous = this.previous, distance = Math.hypot(point.x - previous.x, point.y - previous.y)
      const steps = Math.max(1, Math.ceil(distance / Math.max(1, point.radius / 2)))
      for (let i = 1; i <= steps; i++) this.model.stamp(previous.x + (point.x - previous.x) * i / steps, previous.y + (point.y - previous.y) * i / steps, point.radius)
      this.previous = point; this.redraw()
    }, true)
    this.on(this.container, 'pointerup', event => { if (this.pointer === event.pointerId) this.end() }, true)
    this.on(this.container, 'pointercancel', event => { if (this.pointer === event.pointerId) this.end() }, true)
    this.on(this.container, 'lostpointercapture', event => { if (this.pointer === event.pointerId) this.end() }, true)
    this.on(this.container, 'pointerleave', () => { this.cursor.style.display = 'none'; this.highlightParcel(-1) })
    this.on(window, 'blur', () => this.end())
    this.on(window, 'beforeunload', event => {
      if (this.savedRevision !== this.model.revision || this.model.stroke?.before.size) { event.preventDefault(); event.returnValue = '' }
    })
    this.on(window, 'keydown', event => {
      if (/INPUT|TEXTAREA|SELECT/.test(event.target.tagName) || event.target.closest('[role="dialog"]') || !this.ready || this.busy) return
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') { event.preventDefault(); this.end(); if (event.shiftKey) this.model.redo(); else this.model.undo() }
    })
    this.map.on('zoomstart', () => this.end())
  }
  end() {
    if (this.pointer !== undefined) {
      const pointer = this.pointer; this.pointer = undefined
      if (this.container.hasPointerCapture(pointer)) this.container.releasePointerCapture(pointer)
    }
    this.panGesture = null; this.strokeButton = null
    this.container.classList.remove('paint-is-panning')
    this.model.finish(); this.previous = null
  }
  backup() { this.end(); downloadFile(JSON.stringify(this.model.backup()), '海陆图志-涂色备份.json', 'application/json') }
  async repairCoasts() {
    if (this.busy) return
    this.end(); this.busy = true
    try {
      await this.save()
      const result = await collectCoastRepairs(this.model, {
        cancelled: () => this.destroyed,
        progress: (done, total) => { this.saveStatus = `正在检查海岸… ${Math.round(done / total * 100)}%`; this.emit() },
      })
      if (this.destroyed) return
      this.model.applyCoastRepairs(result.patches)
      await this.save()
      return result.pixels ? `已为 ${result.regions} 个区域补齐 ${result.pixels.toLocaleString()} 个海岸漏点，可撤销。` : '未发现可安全补齐的海岸漏点。'
    } finally {
      this.busy = false
      if (!this.destroyed) {
        if (this.saveStatus.startsWith('正在检查海岸')) this.saveStatus = this.sharedPaint ? '已同步项目草稿' : this.db ? '已自动保存到本机' : '请下载备份'
        this.emit()
      }
    }
  }
  exportSVG() { this.end(); downloadFile(exportPaintSVG(this.model, this.landMarkup), '海陆图志-国家区域.svg', 'image/svg+xml') }
  async importFile(file) {
    if (!file) return
    if (file.size > 100 * 1024 * 1024) throw Error('备份文件过大')
    this.end()
    const data = JSON.parse(await file.text())
    this.model.importBackup(data)
    if (this.mapPlus) addMapPlusRegions(this.model)
    else assignEditorColors(this.model)
    this.clearImages(); this.selected = this.model.regions[0].id; this.emit(); this.redraw()
  }
  destroy() {
    this.end(); clearTimeout(this.saveTimer); clearTimeout(this.zoomSettleTimer); this.destroyed = true
    this.abort.abort(); this.listeners.forEach(remove => remove()); this.observer?.disconnect()
    this.textureWorker?.terminate(); this.clearImages()
    this.parcelBorderCache?.canvas.close?.()
    this.landImage?.close()
    cancelAnimationFrame(this.frame); this.map?.off(); this.map?.remove(); this.canvas?.remove(); this.cursor?.remove(); this.labelHost?.remove(); this.legacyHost?.remove()
    // Flush the last completed stroke before closing persistence and releasing the writer lock.
    Promise.resolve(this.save()).then(async () => { if (this.saving) await this.saving; this.db?.close(); this.releaseLock?.() })
  }
}
