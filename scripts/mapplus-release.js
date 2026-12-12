import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream, existsSync, readFileSync } from 'node:fs'
import { stat } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { compilePoliticalStudy } from '../src/map-political-study.js'
import { flattenCoast, setPoliticalCoast } from '../src/political-coast.js'
import { buildCountryProfiles } from '../src/political-country-profiles.js'
import { pollutionGeometry, pollutionPath, pollutionWashLayers, pollutionWashOpacity, pollutionWashColor } from '../src/map-pollution.js'
import { initialPollution } from '../src/pollution-1818.js'
import { emitPaper, serveMapPlusPaper } from './mapplus-paper.js'
import { COUNTRY_FLAGS } from '../src/map-country-flags.js'

const publicFile = path => new URL(`../public/${path.replace(/^\//, '').split('?')[0]}`, import.meta.url)
const readJSON = path => JSON.parse(readFileSync(publicFile(path), 'utf8'))
const fingerprint = source => createHash('sha256').update(source).digest('hex').slice(0, 16)
const releaseModule = new URL('../src/mapplus-release-data.js', import.meta.url)
const releaseManifestPath = 'assets/mapplus-release.json'
const previewPrefix = '/__mapplus-release/'
const python = (script, args = [], input) => execFileSync(
  process.env.MAPPLUS_PYTHON || 'python',
  [fileURLToPath(new URL(script, import.meta.url)), ...args],
  { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, input },
)

function serveReleasePreview(server) {
  const output = resolve(server.config.root, server.config.build.outDir)
  server.middlewares.use(async (request, response, next) => {
    const path = request.url?.split('?')[0]
    if (!path?.startsWith(previewPrefix) || !['GET', 'HEAD'].includes(request.method)) return next()
    const name = path.slice(previewPrefix.length)
    const manifest = name === 'manifest.json'
    if (!manifest && !/^assets\/mapplus-[\w-]+(?:\/[\w-]+)*\.(?:webp|json)$/.test(name)) {
      response.statusCode = 404
      return response.end()
    }
    const file = resolve(output, manifest ? releaseManifestPath : name)
    try {
      const info = await stat(file)
      if (!info.isFile()) throw new Error('MapPlus release asset is missing.')
      response.setHeader('Content-Type', file.endsWith('.json') ? 'application/json' : 'image/webp')
      response.setHeader('Content-Length', info.size)
      response.setHeader('Cache-Control', manifest ? 'no-store' : 'public, max-age=31536000, immutable')
      if (request.method === 'HEAD') return response.end()
      createReadStream(file).on('error', error => response.destroy(error)).pipe(response)
    } catch {
      response.statusCode = 404
      response.end()
    }
  })
}

export default function mapPlusRelease() {
  let release = null
  let building = false
  return {
    name: 'mapplus-release',
    configResolved(config) {
      building = config.command === 'build'
    },
    configureServer(server) {
      serveReleasePreview(server)
      serveMapPlusPaper(server, publicFile('mapplus/manifest.json'))
    },
    transform(_source, id) {
      if (release && id.replaceAll('\\', '/') === fileURLToPath(releaseModule).replaceAll('\\', '/')) {
        return `export default ${JSON.stringify(release)}`
      }
    },
    async buildStart() {
      if (!building) return
      // Standalone page builds can run in checkouts without the MapPlus artwork.
      if (!existsSync(publicFile('mapplus/manifest.json'))) return
      const manifest = readJSON('mapplus/manifest.json')
      const coast = readFileSync(publicFile(manifest.coastalGeometryUrl), 'utf8')
      const shape = coast.match(/<path id="mapplus-land-shape" d="([^"]+)"/)?.[1]
      const mask = coast.match(/<mask id="mapplus-land-clip"[^>]*>([\s\S]*?)<\/mask>/)?.[1]
      const offsets = [...(mask || '').matchAll(/translate\(([-\d.]+) 0\)/g)].map(([, x]) => Number(x))
      if (!shape || !offsets.length) throw Error('Unable to read MapPlus release coastline')
      setPoliticalCoast(shape, offsets)
      const countries = readJSON('mapplus/political-study-v2/countries.json')
      const draft = readJSON('mapplus/political-study-v2/vector-draft.json')
      const legacy = readJSON('map/world-240705-base-v2/legacy-region-metadata.json')
      const demography = readJSON('mapplus/country-demography.json')
      const [svg, records] = await compilePoliticalStudy(
        manifest, draft, countries, buildCountryProfiles(countries.data, legacy.data), demography, true,
      )
      const paths = new Map([...svg.matchAll(/data-region-id="([^"]+)"[^>]*\sd="([^"]*)"/g)].map(([, id, path]) => [id, path]))
      const geometry = pollutionGeometry(paths, initialPollution)
      const pollutionBorder = pollutionPath(geometry, true)
      let pollutionImage
      try {
        pollutionImage = Buffer.from(python('./build-mapplus-pollution.py', [], JSON.stringify({
          geometry, shore: flattenCoast(shape), offsets, layers: pollutionWashLayers,
          opacity: pollutionWashOpacity, color: pollutionWashColor,
        })).trim(), 'base64')
      } catch (error) {
        throw new Error('MapPlus release requires Python with Pillow installed to generate the pollution wash.', { cause: error })
      }
      const pollutionFile = `assets/mapplus-pollution-${fingerprint(pollutionImage)}.webp`
      this.emitFile({ type: 'asset', fileName: pollutionFile, source: pollutionImage })

      const encoder = new URL('./build-mapplus-water-pyramid.py', import.meta.url)
      const source = publicFile(manifest.waterwaysImageUrl)
      const waterHash = createHash('sha256').update(readFileSync(source)).update(readFileSync(encoder)).digest('hex').slice(0, 16)
      const waterDir = `assets/mapplus-water-${waterHash}`
      let encoded
      try {
        encoded = python('./build-mapplus-water-pyramid.py', [fileURLToPath(source)])
      } catch (error) {
        throw new Error('MapPlus release requires Python with Pillow installed to generate water tiles.', { cause: error })
      }
      for (const line of encoded.trim().split(/\r?\n/)) {
        const [name, data] = JSON.parse(line)
        this.emitFile({ type: 'asset', fileName: `${waterDir}/${name}`, source: Buffer.from(data, 'base64') })
      }
      const flagSources = [...new Set(Object.values(COUNTRY_FLAGS))]
      const encodedFlags = python('./build-mapplus-flags.py', [], JSON.stringify(
        flagSources.map(url => [url, fileURLToPath(publicFile(url))]),
      ))
      const flags = {}
      const flagPreviews = {}
      for (const line of encodedFlags.trim().split(/\r?\n/)) {
        const [url, data, preview] = JSON.parse(line)
        const source = Buffer.from(data, 'base64')
        const fileName = `assets/mapplus-flags/${url.split('/').at(-1).replace(/\.webp$/, '')}-${fingerprint(source)}.webp`
        this.emitFile({ type: 'asset', fileName, source })
        flags[url] = '/' + fileName
        flagPreviews[url] = `data:image/webp;base64,${preview}`
      }
      for (const row of records) {
        const preview = flagPreviews[COUNTRY_FLAGS[row.region_id]]
        if (preview) row.flagPreview = preview
      }
      const politics = JSON.stringify({ coordinateSystemSha256: manifest.coordinateSystemSha256, svg, records, pollutionBorder })
      const politicalFile = `assets/mapplus-politics-${fingerprint(politics)}.json`
      this.emitFile({ type: 'asset', fileName: politicalFile, source: politics })
      release = {
        manifest: await emitPaper(manifest, asset => this.emitFile(asset)),
        politics: '/' + politicalFile,
        pollution: '/' + pollutionFile,
        flags,
        water: { source: manifest.waterwaysImageUrl, preview: `/${waterDir}/overview.webp`, tiles: `/${waterDir}/{z}/{x}/{y}.webp` },
      }
      this.emitFile({ type: 'asset', fileName: releaseManifestPath, source: JSON.stringify(release) })
    },
    transformIndexHtml: {
      order: 'post',
      handler(html, { bundle }) {
        if (!release) return html
        const detail = Object.keys(bundle || {}).find(name => /^assets\/MapDetail-[^/]+\.js$/.test(name))
        const { manifest, politics, pollution, water } = release
        const boot = { manifest, politics, pollution, water, detail: detail ? '/' + detail : undefined }
        return html.replace('/* mapplus-boot-release */ null', JSON.stringify(boot).replaceAll('<', '\\u003c'))
      },
    },
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const url = release?.manifest.terrainPyramid?.previewUrl
        const overview = url && bundle[url.slice(1)]
        const index = bundle['index.html']
        if (overview?.type !== 'asset' || index?.type !== 'asset') return
        const inline = `data:image/webp;base64,${Buffer.from(overview.source).toString('base64')}`
        const source = String(index.source).replace('/* mapplus-inline-overview */ null', JSON.stringify(inline))
        this.emitFile({ type: 'asset', fileName: 'mapplus/index.html', source })
      },
    },
  }
}
