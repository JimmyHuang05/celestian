import { defineConfig } from 'vite'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import { execSync } from 'child_process'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { gzipSync } from 'node:zlib'
import oldPreview from './scripts/old-preview.js'
import devNavigation from './scripts/dev-navigation.js'
import placementArchive from './scripts/placement-archive.js'
import mapRouteDraft from './scripts/map-route-draft.js'
import politicalVectorDraft from './scripts/political-vector-draft.js'
import mapShipDraft from './scripts/map-ship-draft.js'
import mapCopyEditor from './scripts/map-copy-editor.js'
import countryDescriptionsCompare from './scripts/country-descriptions-compare.js'
import waterDraft from './scripts/water-draft.js'
import parcelDraft from './scripts/parcel-draft.js'
import sharedMapPaint from './scripts/shared-map-paint.js'
import retiredEditor from './scripts/retired-editor.js'
import mapPlusRelease from './scripts/mapplus-release.js'

function mapProAssets() {
  function serve(server, directory) {
    const cache = new Map()
    server.middlewares.use((req, res, next) => {
      const pathname = req.url?.split('?')[0]
      if (/^\/mappro\/(?:tiles\/[0-9a-f]+\/1024\/\d+\/\d+|politics\/flags\/[a-z0-9-]+-[a-f0-9]{16})\.webp$/.test(pathname)
        && existsSync(resolve(directory, `.${pathname}`))) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
      }
      if (!/^\/mappro\/(?:politics\/(?:regions|reports)|cities\/(?:index|details-[0-3]-[0-1]))\.json$/.test(pathname)
        || !['GET', 'HEAD'].includes(req.method)) return next()
      res.setHeader('Vary', 'Accept-Encoding')
      const acceptsGzip = (req.headers['accept-encoding'] || '').split(',').some(encoding => {
        const [name, ...params] = encoding.trim().split(';')
        return name.trim().toLowerCase() === 'gzip' && !params.some(param => /^\s*q\s*=\s*0(?:\.0*)?\s*$/i.test(param))
      })
      if (!acceptsGzip) return next()

      const snapshot = resolve(directory, `.${pathname}`)
      const stat = statSync(snapshot, { throwIfNoEntry: false })
      if (!stat?.isFile()) return next()
      const etag = `W/"mappro-${stat.size}-${stat.mtimeMs}"`
      if (cache.get(pathname)?.etag !== etag) cache.set(pathname, { etag, body: gzipSync(readFileSync(snapshot), { level: 4 }) })
      const { body } = cache.get(pathname)
      res.setHeader('ETag', etag)
      res.setHeader('Cache-Control', 'no-cache')
      if (req.headers['if-none-match']?.split(/\s*,\s*/).includes(etag)) {
        res.statusCode = 304
        return res.end()
      }
      res.setHeader('Content-Type', 'application/json')
      res.setHeader('Content-Encoding', 'gzip')
      res.setHeader('Content-Length', body.length)
      res.end(req.method === 'HEAD' ? undefined : body)
    })
  }
  return {
    name: 'mappro-assets',
    configureServer(server) {
      serve(server, server.config.publicDir)
    },
    configurePreviewServer(server) {
      serve(server, resolve(server.config.root, server.config.build.outDir))
    },
  }
}

function avatarCropperSave() {
  return {
    name: 'avatar-cropper-save',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__save-avatar', (req, res, next) => {
        if (req.method !== 'POST') return next()
        let raw = ''
        req.on('data', chunk => { raw += chunk })
        req.on('end', () => {
          try {
            const { id, dataUrl } = JSON.parse(raw)
            const safeId = String(id || '').replace(/[^a-zA-Z0-9_-]/g, '')
            const base64 = String(dataUrl || '').replace(/^data:image\/\w+;base64,/, '')
            if (!safeId || !base64) throw new Error('Invalid payload')
            const dir = new URL('./public/character-profile/avatars/', import.meta.url)
            mkdirSync(dir, { recursive: true })
            const file = new URL(`${safeId}.webp`, dir)
            writeFileSync(file, Buffer.from(base64, 'base64'))
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ ok: true, path: `/character-profile/avatars/${safeId}.webp` }))
          } catch (err) {
            res.statusCode = 400
            res.end(JSON.stringify({ ok: false, error: err.message }))
          }
        })
      })
    },
  }
}

function layeredMapPreview() {
  const assets = new Map([
    ['/__local-map/land.svg', new URL('../output/WorldMap_240705_陆地图_护边.svg', import.meta.url)],
    ['/__local-map/mountains.svg', new URL('../output/mountain-svg-audit/WorldMap_240705_山系_复用.svg', import.meta.url)],
    ['/__local-map/text-labels/texture.webp', new URL('../output/map-text-preview/texture.webp', import.meta.url)],
    ['/__local-map/text-labels/labels.svg', new URL('./public/map/world-240705-base-v2/labels.svg', import.meta.url)],
    ['/__local-map/text-labels/labels-index.json', new URL('./public/map/world-240705-base-v2/labels-index.json', import.meta.url)],
  ])
  return {
    name: 'layered-map-preview',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const tile = /^\/__local-map\/composite\/(\d+\/\d+\/\d+\.webp)$/.exec(request.url || '')
        if (tile && ['GET', 'HEAD'].includes(request.method)) {
          let body
          try {
            body = readFileSync(new URL(`./public/map/world-240705-composite-v2/${tile[1]}`, import.meta.url))
          } catch {
            response.statusCode = 404
            response.end()
            return
          }
          response.setHeader('Content-Type', 'image/webp')
          response.setHeader('Content-Length', body.length)
          response.end(request.method === 'HEAD' ? undefined : body)
          return
        }
        const asset = assets.get(request.url)
        if (!asset || !['GET', 'HEAD'].includes(request.method)) return next()
        let body
        try { body = readFileSync(asset) } catch { response.statusCode = 404; response.end(); return }
        response.setHeader('Content-Type', request.url.endsWith('.json') ? 'application/json' : request.url.endsWith('.webp') ? 'image/webp' : 'image/svg+xml')
        response.setHeader('Vary', 'Accept-Encoding')
        if (/\bgzip\b/.test(request.headers['accept-encoding'] || '')) {
          body = gzipSync(body)
          response.setHeader('Content-Encoding', 'gzip')
        }
        response.setHeader('Content-Length', body.length)
        response.end(request.method === 'HEAD' ? undefined : body)
      })
    },
    transformIndexHtml() {
      return [{
        tag: 'script', injectTo: 'head-prepend',
        children: `window.__celestianTextLabelPreview = new URLSearchParams(location.search).get('labelPreview') === 'text'
        if (/^\\/map\\/?$/.test(location.pathname) && [null, 'composite'].includes(new URLSearchParams(location.search).get('basemap'))) {
          window.__celestianCompositePreview = true
        } else if (/^\\/map\\/?$/.test(location.pathname) && new URLSearchParams(location.search).get('basemap') === 'layers') {
          window.__celestianLayeredPreview = true
          for (const name of ['land', 'mountains']) {
            const link = document.createElement('link')
            link.rel = 'preload'
            link.as = 'image'
            link.fetchPriority = name === 'land' ? 'high' : 'auto'
            link.href = '/__local-map/' + name + '.svg'
            document.head.append(link)
          }
        }`,
      }]
    },
  }
}

function getGitCommit() {
  try {
    return execSync('git rev-parse --short HEAD').toString().trim()
  } catch {
    return 'unknown'
  }
}

function getGitBranch() {
  try {
    return execSync('git rev-parse --abbrev-ref HEAD').toString().trim()
  } catch {
    return 'unknown'
  }
}

function getBuildDate() {
  const d = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`
}

// The public gallery is served by the same API used in production.
// Restrict the development proxy to this read-only endpoint.
const galleryProxy = {
  '/api/system/logs': {
    target: 'https://celestian.jimmyhuang.cn',
    changeOrigin: true,
    secure: true,
    bypass(req, res) {
      if (!['GET', 'HEAD'].includes(req.method)) {
        res.statusCode = 405
        res.end('Method not allowed')
        return false
      }
    },
  },
  '/api/entries/node/gallery': {
    target: 'https://celestian.jimmyhuang.cn',
    changeOrigin: true,
    secure: true,
    bypass(req, res) {
      if (!['GET', 'HEAD'].includes(req.method)) {
        res.statusCode = 405
        res.end('Method not allowed')
        return false
      }
    },
  },
}

// Keep layout CSS render-blocking. Vite can bundle font rules and application
// layout into the same stylesheet, so @font-face does not make it safe to defer.
function optimizeMapEntry() {
  return {
    name: 'optimize-map-entry',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html, { path, bundle }) {
        if (path !== '/index.html') return html
        const atlasCSS=readFileSync(new URL('./src/fonts/atlas.css',import.meta.url),'utf8')
        const atlasFonts=[...atlasCSS.matchAll(/url\("([^\"]*(?:atlas-zh-names|atlas-en)[^\"]*\.woff2)"\)/g)].map(m=>m[1])
        html=html.replace('</head>',`<script>if(/^\\/mapplus(?:\\/|$)/.test(location.pathname)){for(const href of ${JSON.stringify(atlasFonts)}){const l=document.createElement('link');l.rel='preload';l.as='font';l.type='font/woff2';l.crossOrigin='anonymous';l.href=href;document.head.append(l)}}</script></head>`)
        const emblems = Object.keys(bundle || {}).filter(file => /^assets\/node-emblem-.+\.svg$/.test(file))
        const homeBoot = `<script>if (/^\\/(?:encyclopedia\\/?)?$/.test(location.pathname)) {
          window.__celestianNodeEmblems = {}
          for (const url of ${JSON.stringify(emblems.map(file => '/' + file))}) {
            if (/node-emblem-(characters|enemies|factions|gallery)-/.test(url)) {
              window.__celestianNodeEmblems[url] = fetch(url, {priority:'high'}).then(r => r.ok ? r.text() : null).catch(() => null)
            } else {
              const link = document.createElement('link'); link.rel = 'preload'; link.as = 'image'; link.href = url; link.fetchPriority = 'high'; document.head.append(link)
            }
          }
        }</script>`
        html = html.replace('<meta charset="UTF-8">', '<meta charset="UTF-8">' + homeBoot)
        const { width, height, tileSize, minZoom, maxZoom, coordinateSystemSha256 } = JSON.parse(readFileSync(
          new URL('./public/map/world-240705-base-v2/manifest.json', import.meta.url), 'utf8',
        ))
        html = html.replace('/* map-boot-geometry */ null', JSON.stringify({ width, height, tileSize, minZoom, maxZoom, coordinateSystemSha256 }))
        // Map lettering has its own embedded font subset. Let UI fonts load from
        // CSS when needed, instead of competing with tiles at high priority.
        return html.replace(/<link\b[^>]*rel="preload"[^>]*as="font"[^>]*>/g, link =>
          link.replace('>', ' media="not all">') +
          '<script>if (!/^\\/map\\/?$/.test(location.pathname)) document.currentScript.previousElementSibling.media = "all"</script>')
      },
    },
  }
}

export default defineConfig({
  cacheDir: '../output/vite-local-deps',
  server: { proxy: galleryProxy },
  preview: { proxy: galleryProxy },
  build: { rollupOptions: { input: {
    main: 'index.html',
    politicalStudy: 'political-study.html',
    mapShipEditor: 'map-ship-editor.html',
    characters: 'character-profile.html',
    charactersClassic: 'character-profile-classic.html',
    astrology: 'faction-profile.html',
    affairs: 'unconventional-affairs.html',
    imperial: 'imperial-knights.html',
  } } },
  define: {
    __BUILD_INFO__: JSON.stringify({
      commit: getGitCommit(),
      branch: getGitBranch(),
      date: getBuildDate(),
      env: 'production',
    }),
  },
  plugins: [
    mapCopyEditor(),
    countryDescriptionsCompare(),
    placementArchive(),
    mapRouteDraft(), // Shared, file-backed route editor drafts.
    politicalVectorDraft(),
    mapShipDraft(),
    waterDraft(),
    parcelDraft(),
    sharedMapPaint(),
    avatarCropperSave(),
    layeredMapPreview(),
    mapPlusRelease(),
    mapProAssets(),
    optimizeMapEntry(),
    retiredEditor(),
    devNavigation(),
    oldPreview(),
    react(),
    babel({ include: /[\/]src[\/].*\.[jt]sx?$/, presets: [reactCompilerPreset()] })
  ],
})
