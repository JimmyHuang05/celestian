import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { COUNTRY_FLAGS } from '../src/map-country-flags.js'
import { countryCultureProfile } from '../src/mapplus-culture.js'
import { countryCharacters } from '../src/map-country-characters.js'
import { countryHistories, countryHistoryTimelines } from '../src/map-country-histories.js'
import { countrySituation1818 } from '../src/map-country-1818.js'
import { regionScenes } from '../src/map-ui/region-scenes.js'
import { SPECIAL_STATUSES, statusLabel } from '../src/map-ui/region-presentation.js'
import { resolveRegion } from '../src/map-regions.js'

const dist = new URL('../dist/', import.meta.url)
const release = JSON.parse(readFileSync(new URL('assets/mapplus-release.json', dist), 'utf8'))
const snapshot = JSON.parse(readFileSync(new URL(release.politics.slice(1), dist), 'utf8'))
if (!snapshot.svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2048 1024">')) {
  throw new Error('Unexpected political coordinate system')
}
const rows = new Map(snapshot.records.map(row => [row.region_id, row]))
const flags = new Map()
const outputDir = new URL('../public/mappro/politics/', import.meta.url)

function exportFlag(original) {
  if (!original) return undefined
  if (!flags.has(original)) {
    const source = release.flags?.[original]
    const name = source?.match(/^\/assets\/mapplus-flags\/([a-z0-9-]+-[a-f0-9]{16}\.webp)$/)?.[1]
    if (!name) throw new Error(`No atlas-size flag in the release for ${original}`)
    mkdirSync(new URL('flags/', outputDir), { recursive: true })
    copyFileSync(new URL(source.slice(1), dist), new URL(`flags/${name}`, outputDir))
    flags.set(original, `/mappro/politics/flags/${name}`)
  }
  return flags.get(original)
}

function countryBounds(path) {
  if (!path) return null
  // The compact release uses only absolute M/L/Z commands with explicit pairs.
  const points = [...path.matchAll(/[ML](-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g)]
  if (path.replace(/[ML]-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?|Z/g, '')) {
    throw new Error('Unsupported political path syntax')
  }
  const xs = points.map(point => Number(point[1]))
  const ys = points.map(point => Number(point[2]))
  const bounds = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
  return bounds[0] < bounds[2] && bounds[1] < bounds[3] ? bounds : null
}

const previews = JSON.parse(readFileSync(new URL('../src/map-ui/scene-previews.json', import.meta.url), 'utf8'))
const countries = []
const reports = {}
for (const [, id, path] of snapshot.svg.matchAll(/data-region-id="([^"]+)"[^>]*\sd="([^"]*)"/g)) {
  const bounds = countryBounds(path)
  if (!bounds) continue
  const row = rows.get(id)
  if (!row) throw new Error(`Political path ${id} has no record`)
  const country = countryCultureProfile({ ...resolveRegion(row, snapshot.records) })
  const key = country.group_id || country.title
  const overview = country.countryOverview || {}
  const extra = {
    characters: countryCharacters[country.title] || countryCharacters[key],
    history: countryHistories[key],
    timeline: countryHistoryTimelines[key],
    scenes: regionScenes[country.legacyRegionId || id]?.map(scene => ({
      ...scene, image: previews[scene.image] ?? scene.image,
    })),
  }
  if (Object.values(extra).some(Boolean)) reports[id] = extra
  const flag = exportFlag(COUNTRY_FLAGS[id] ?? COUNTRY_FLAGS[row.sourceRegionId] ??
    COUNTRY_FLAGS[country.region_id] ?? COUNTRY_FLAGS[country.sourceRegionId])
  countries.push({
    id, bounds, path, title: country.title, foreignTitle: country.foreign_title,
    description: [country.description, countrySituation1818[key]?.[0]].filter(Boolean).join('\n\n'),
    flag, report: reports[id] ? true : undefined,
    status: SPECIAL_STATUSES.includes(row.status) ? statusLabel(row) : undefined,
    overview: Object.fromEntries(['capital', 'temporarySeat', 'government', 'monarch', 'rulingParty',
      'population', 'territory', 'seatLabel', 'leaderLabel', 'hideRulingParty', 'councilSeat']
      .map(field => [field, overview[field]])),
  })
}

writeFileSync(new URL('reports.json', outputDir), JSON.stringify(reports) + '\n')
const output = new URL('regions.json', outputDir)
writeFileSync(output, `{"viewBox":[2048,1024],"countries":[\n${countries.map(row => JSON.stringify(row)).join(',\n')}\n]}\n`)
console.log(`Exported ${countries.length} regions, ${countries.filter(row => row.flag).length} with flags.`)
