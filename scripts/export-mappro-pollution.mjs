import { copyFileSync, readFileSync, writeFileSync } from 'node:fs'
import { pollutionCoreMarkers } from '../src/map-pollution-cores.js'
import { markerIcon } from '../src/map-markers.js'

const assets = new URL('../dist/assets/', import.meta.url)
const output = new URL('../src/mappro/', import.meta.url)
const release = JSON.parse(readFileSync(new URL('mapplus-release.json', assets), 'utf8'))
const wash = release.pollution?.match(/^\/assets\/(mapplus-pollution-[a-f0-9]+\.webp)$/)?.[1]
if (!wash) throw new Error('Missing published pollution wash')

const cores = pollutionCoreMarkers.map(({ id, title, foreign_title, description, pollutionCore }) => {
  const { x, y, date, event, reading, readingNote, beyondScale } = pollutionCore
  if (!(x >= 0 && x <= 2048 && y >= 0 && y <= 1024)) throw new Error('Invalid coordinates for ' + id)
  return { id, title, foreignTitle: foreign_title, x, y, date, event, reading, readingNote, beyondScale, description }
})
const arc = markerIcon('污染原点').match(/<path d="([^"]+)"/)?.[1]
if (!arc) throw new Error('Missing MapPlus pollution ring')
const data = { arc, cores }
copyFileSync(new URL(wash, assets), new URL('pollution.webp', output))
writeFileSync(new URL('pollution.json', output), JSON.stringify(data, null, 2) + '\n')
console.log(wash, cores.length, 'cores')
