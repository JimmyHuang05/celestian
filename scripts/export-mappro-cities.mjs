import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { newWorldMarker } from '../src/map-marker-overrides.js'
import { countryTitleOverrides } from '../src/mapplus-entity-overrides.js'
import { sanVidalMarkers } from '../src/san-vidal-places.js'
import { southernSettlementMarkers } from '../src/map-southern-nations.js'
import { sepalaneMarkers } from '../src/sepalane-places.js'
import { velogoriyaMarkers } from '../src/velogoriya-places.js'
import { hohenteinMarkers } from '../src/hohentein-places.js'
import { centralBasinMarkers } from '../src/central-basin-places.js'
import { westernSettlementMarkers } from '../src/western-settlements.js'
import { peninsulaMarkers } from '../src/peninsula-places.js'
import { northernMarkers } from '../src/northern-places.js'
import { easternHighlandMarkers } from '../src/eastern-highland-places.js'
import { hisperniaMarkers } from '../src/hispernia-places.js'
import { countryCharacters } from '../src/map-country-characters.js'
import { cityScenes } from '../src/map-ui/city-scenes.js'
import { cityDetailGroup, cityTypes } from '../src/mappro/city-data.js'

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
const placements = read('../public/mapplus/placements.json')['celestian-placement-new-estra-20cbce0ed04d']
const affiliations = read('../public/mapplus/marker-countries.json')
const countryTitles = new Set(read('../public/mappro/politics/regions.json').countries.map(country => country.title))
const previews = read('../src/map-ui/scene-previews.json')
const base = read('../public/map/world-240705-base-v2/markers.json').data.map(newWorldMarker)
const added = [
  sanVidalMarkers, southernSettlementMarkers, sepalaneMarkers, velogoriyaMarkers,
  hohenteinMarkers, centralBasinMarkers, westernSettlementMarkers, peninsulaMarkers,
  northernMarkers, easternHighlandMarkers, hisperniaMarkers,
].flat()
const sources = [
  ...base.flatMap(row => placements[row.id] ? [[row, placements[row.id][1], -placements[row.id][0]]] : []),
  ...added.map(row => [row, row.lng / 10800 * 2048, (1 - row.lat / 5200) * 1024]),
]
const rows = new Map()
const details = new Map()
for (const [row, x, y] of sources) {
  const tier = cityTypes.findIndex(type => type.label === row.type)
  if (tier < 0) continue
  if (!(x >= 0 && x <= 2048 && y >= 0 && y <= 1024)) throw new Error(`Invalid city coordinates: ${row.id}`)
  rows.set(row.id, [row.id, row.title, tier, x, y])
  const group = cityDetailGroup(x, y)
  if (!details.has(group)) details.set(group, {})
  const characters = Object.values(countryCharacters).flat().filter(person => person.cityId === row.id)
  const country = row.country ?? affiliations[row.id]?.country
  const affiliation = countryTitleOverrides[country]?.title ?? country
  if (affiliation && affiliation !== '待确认归属' && !countryTitles.has(affiliation)) {
    throw new Error(`Unknown MapPro country for ${row.title}: ${affiliation}`)
  }
  details.get(group)[row.id] = {
    foreignTitle: row.foreign_title,
    affiliation,
    description: row.description,
    characters: characters.length ? characters : undefined,
    scenes: cityScenes[row.id]?.map(scene => ({
      ...scene, image: previews[scene.image] ?? scene.image,
    })),
  }
}

const dir = new URL('../public/mappro/cities/', import.meta.url)
mkdirSync(dir, { recursive: true })
const write = (name, data) => writeFileSync(new URL(name, dir), `${JSON.stringify(data)}\n`)
write('index.json', [...rows.values()].sort((a, b) => a[2] - b[2] || a[0].localeCompare(b[0])))
for (const [group, cities] of details) write(`details-${group}.json`, cities)
console.log(`Exported ${rows.size} cities in ${details.size} detail groups.`)
