import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createCopyStore } from './map-copy-store.js'
import mapCopyEditor, { copyCatalogue } from './map-copy-editor.js'
import { createServer } from 'node:http'
import { copyKeyForRow, sceneCopyKey } from '../src/map-copy-keys.js'

const nodes = [
  { id: 'country:A', kind: 'country', parentId: null, description: '国家原文' },
  { id: 'country:B', kind: 'country', parentId: null, description: '另一国' },
  { id: 'marker:city', kind: 'city', parentId: 'country:A', description: '城市原文' },
  { id: 'scene:test', kind: 'scene', parentId: 'marker:city', description: '景点原文' },
]
test('persistent copy, history and stale-tab protection', () => {
  const filename = join(mkdtempSync(join(tmpdir(), 'celestian-copy-')), 'content.json')
  const store = createCopyStore(filename)
  const first = store.save({ id: 'marker:city', description: '第一版\n第二段', expectedRevision: null }, nodes)
  assert.equal(first.history[0].description, '城市原文')
  assert.equal(createCopyStore(filename).read().entries['marker:city'].description, '第一版\n第二段')
  assert.throws(() => store.save({ id: 'marker:city', description: '过期覆盖', expectedRevision: null }, nodes), e => e.status === 409)
  const second = store.save({ id: 'marker:city', description: '', parentId: 'country:B', expectedRevision: first.revision }, nodes)
  assert.equal(second.description, '')
  assert.equal(second.parentId, 'country:B')
  assert.equal(second.history.at(-1).description, '第一版\n第二段')
  assert.equal(readdirSync(join(filename, '..', 'backups')).length, 1)
  assert.equal(JSON.parse(readFileSync(filename)).version, 1)
})
test('invalid IDs, oversized text and invalid parents cannot mutate data', () => {
  const store = createCopyStore(join(mkdtempSync(join(tmpdir(), 'celestian-copy-')), 'content.json'))
  for (const input of [
    { id: '../../bad', description: 'x' }, { id: 'marker:city', description: 'x'.repeat(20001) },
    { id: 'marker:city', description: 'x', parentId: 'scene:test' },
    { id: 'country:A', description: 'x', parentId: 'country:B' },
  ]) assert.throws(() => store.save(input, nodes), e => e.status === 400)
  assert.deepEqual(store.read().entries, {})
})
test('catalogue covers all markers and stable scene identities without orphans', async () => {
  const { nodes: catalog } = await copyCatalogue()
  assert.equal(catalog.filter(n => n.kind === 'city').length, 117)
  assert.equal(new Set(catalog.map(n => n.id)).size, catalog.length)
  for (const node of catalog) if (node.parentId) assert.ok(catalog.some(n => n.id === node.parentId), node.title)
  assert.ok(catalog.some(n => n.title === '哈芬威王国' && n.description === ''))
  assert.equal(copyKeyForRow({ isRegion: true, region_id: 'region_3_1', sourceRegionId: 'fragment' }), 'region:region_3_1')
  assert.equal(sceneCopyKey({ image: '/image.webp', title: '改名前' }), sceneCopyKey({ image: '/image.webp', title: '改名后' }))
  assert.equal(copyKeyForRow({ isRegion: true, group_id: '哈芬威王国', region_id: 'region_53_2_1' }), 'country:哈芬威王国')
})

test('HTTP save feeds the live-map endpoint; token, origin and conflicts are enforced', async () => {
  let handler
  const filename = join(mkdtempSync(join(tmpdir(), 'celestian-copy-api-')), 'content.json')
  mapCopyEditor({ filename }).configureServer({ middlewares: { use(path, fn) { handler = fn } } })
  const server = createServer((req, res) => handler(req, res, () => { res.statusCode = 404; res.end() }))
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const address = `http://127.0.0.1:${server.address().port}`
  try {
    const catalog = await (await fetch(address)).json()
    const city = catalog.nodes.find(n => n.kind === 'city')
    const send = (token, body, origin) => fetch(address, { method: 'POST', headers: {
      'Content-Type': 'application/json', 'X-Copy-Token': token, ...(origin ? { Origin: origin } : {}),
    }, body: JSON.stringify(body) })
    const input = { id: city.id, description: '接口验证：即时更新\n保留分段。', expectedRevision: null }
    assert.equal((await send('wrong', input)).status, 403)
    assert.equal((await send(catalog.token, input, 'https://external.invalid')).status, 403)
    const response = await send(catalog.token, input, address)
    assert.equal(response.status, 200)
    const saved = await response.json()
    const live = await (await fetch(address + '/values')).json()
    assert.equal(live.entries[city.id].description, input.description)
    assert.equal(live.entries[city.id].history, undefined)
    assert.equal((await send(catalog.token, input)).status, 409)
    const reopened = createCopyStore(filename).read()
    assert.equal(reopened.entries[city.id].revision, saved.entry.revision)
    for (const kind of ['country', 'scene']) {
      const item = catalog.nodes.find(n => n.kind === kind)
      const description = `验证${kind}保存与同步`
      assert.equal((await send(catalog.token, { id: item.id, description, expectedRevision: null })).status, 200)
      assert.equal((await (await fetch(address + '/values')).json()).entries[item.id].description, description)
    }
  } finally { await new Promise(resolve => server.close(resolve)) }
})
