import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { COUNTRY_FLAGS, countryFlagUrl } from '../src/map-country-flags.js'
import { countryDisplayDraft } from '../src/map-country-display.js'

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
const base = read('../public/mapplus/political-study-v2/countries.json').data
const source = read('../public/mapplus/political-study-v2/vector-draft.json')
const draft = countryDisplayDraft(source)
const rows = [...base, ...draft.countries]
const ids = new Set(rows.map(row => row.region_id))
assert.equal(new Set(draft.countries.map(row => row.region_id)).size, draft.countries.length)
for (const [id, flag] of Object.entries(COUNTRY_FLAGS)) {
  assert(ids.has(id), `Unknown saved country ID: ${id}`)
  assert(existsSync(new URL('../public' + flag, import.meta.url)), `Missing flag: ${flag}`)
  const row = rows.find(row => row.region_id === id)
  assert.equal(countryFlagUrl(row), flag)
  assert.equal(countryFlagUrl({ ...row, title: '任意新国名', group_id: '任意新分组名' }), flag)
  assert.equal(countryFlagUrl({ sourceRegionId: id, title: '更名后的资料卡' }), flag)
}
// Names must not accidentally select a different country's flag.
assert.equal(
  countryFlagUrl({ region_id: 'custom-region-34341', title: '奥兰尼亚帝国' }),
  COUNTRY_FLAGS['custom-region-34341'],
)
assert.equal(countryFlagUrl({ region_id: 'unknown-country-id', title: '奥兰尼亚帝国' }), null)
assert.equal(countryFlagUrl({ title: '奥兰尼亚帝国' }), null)
for (const n of [57007, 60414, 63066, 64473, 61881]) {
  assert(countryFlagUrl({ region_id: `custom-region-${n}`, title: '改名后的专员辖区' }))
}
assert.deepEqual(source.rings, draft.rings)
console.log(`Passed: ${Object.keys(COUNTRY_FLAGS).length} ID-based flag mappings, rename stability, assets, five commissioner territories, no name fallback or geometry changes.`)
