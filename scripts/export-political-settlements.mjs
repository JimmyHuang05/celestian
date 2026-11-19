import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { newWorldMarker } from '../src/map-marker-overrides.js'

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
const placements = read('../public/mapplus/placements.json')['celestian-placement-new-estra-20cbce0ed04d']
const countries = read('../public/mapplus/marker-countries.json')
const rows = read('../public/map/world-240705-base-v2/markers.json').data.map(newWorldMarker)
  .filter(row => placements[row.id]).map(row => ({ id: row.id, title: row.title, type: row.type,
    description: row.description, position: placements[row.id], affiliation: countries[row.id]?.country }))
const target = new URL('../public/mapplus/political-study-v1/', import.meta.url)
mkdirSync(target, { recursive: true })
writeFileSync(new URL('settlements-source.json', target), JSON.stringify(rows, null, 2) + '\n')
console.log(`Exported ${rows.length} existing settlements, without territory geometry.`)
