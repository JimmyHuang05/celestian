import { readFileSync, writeFileSync } from 'node:fs'
import { buildMapPlusTerritories } from '../src/map-painter/mapplus-territories.js'

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
const { revision, draft } = read('../../output/mapplus-shared-paint.json')
const metadata = read('../public/mapplus/manifest.json')
const territories = buildMapPlusTerritories(draft, metadata)
if (!territories.regions.length) throw Error('草稿中没有已涂色的选区')
writeFileSync(new URL('../public/mapplus/territories.json', import.meta.url), JSON.stringify(territories) + '\n')
console.log(`Exported ${territories.regions.length} MapPlus regions from draft ${revision}`)
