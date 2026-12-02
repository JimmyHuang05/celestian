import { readFileSync, existsSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { randomUUID } from 'node:crypto'
import { createCopyStore } from './map-copy-store.js'
import { sceneCopyKey } from '../src/map-copy-keys.js'
import {culturalCity} from '../src/mapplus-culture.js'
import {countryDescriptions} from '../src/mapplus-country-descriptions.js'

const url = path => new URL('../' + path, import.meta.url)
const json = path => JSON.parse(readFileSync(url(path), 'utf8'))
const root = 'public/map/world-240705-base-v2/'
async function moduleAt(path) {
  const location = url(path)
  return import(`${location.href}?v=${statSync(location).mtimeMs}`)
}

export async function copyCatalogue() {
  const [{ cityScenes }, { regionScenes }, { newWorldMarker }, { mapPlusLandmarks }] = await Promise.all([
    moduleAt('src/map-ui/city-scenes.js'), moduleAt('src/map-ui/region-scenes.js'),
    moduleAt('src/map-marker-overrides.js'), moduleAt('src/map-landmarks.js'),
  ])
  const markers = json(root + 'markers.json').data.map(newWorldMarker)
  const regions = json(root + 'legacy-region-metadata.json').data
  const affiliations = json('public/mapplus/marker-countries.json')
  const assignments = json('public/mapplus/city-territory-assignments.json')
  const nodes = [], countries = new Map(), aliases = {}, regionNodes = new Map()
  const legacyGroupAlias = {
    '伊斯塔维拉王国': '伊士达维拉王国',
    '琥珀王国': '拿威亚王国',
    '琥珀共和国': '威玛利自治公社',
    '罗兰骑士团国': '圣兰德骑士团国',
  }
  const mapGroupName = name => legacyGroupAlias[name] || name
  function country(name, primary) {
    name = mapGroupName(name)
    if (countries.has(name)) return countries.get(name)
    const node = { id: primary ? `region:${primary.region_id}` : `country:${name}`, kind: 'country', title: name,
      foreignTitle: primary?.foreign_title || '', description: countryDescriptions[name] || '', parentId: null }
    countries.set(name, node); nodes.push(node)
    if (primary) regionNodes.set(primary.region_id, node)
    return node
  }
  for (const rawName of [...new Set(regions.map(r => r.group_id).filter(Boolean))]) {
    const primary = regions.find(r => r.group_id === rawName && r.is_primary && r.description)
      || regions.find(r => r.group_id === rawName && r.sub_group_id === '本土' && r.description)
      || regions.find(r => r.group_id === rawName && r.description)
    country(rawName, primary)
  }
  // This country is defined directly in the current map renderer, outside legacy metadata.
  const herdor = country('哈芬威王国')
  herdor.description = countryDescriptions['哈芬威王国'] || ''
  const brittonia=country('布列托尼亚公国',{region_id:'custom-armorica',foreign_title:'DUCATUS UNITUS ARMORICAE'})
  brittonia.description=countryDescriptions['布列托尼亚公国'] || ''
  country('香佩安自由市',{region_id:'custom-ciampiana',foreign_title:'Città Libera di Ciampiana'})
  for (const name of ['维洛戈里亚帝国', '希士伯尼亚', '东方帝国', '待确认归属']) country(name)
  // Include current authored countries, including the newly assigned regions.
  for (const row of json('public/mapplus/political-study-v2/vector-draft.json').countries || []) {
    country(row.title, row)
  }
  for (const region of regions.filter(r => r.description)) {
    const parent = countries.get(mapGroupName(region.group_id))
    if (!parent || regionNodes.has(region.region_id)) continue
    const existing = nodes.find(n => n.kind === 'region' && n.parentId === parent.id && n.title === region.title && n.description === region.description)
    if (existing) { regionNodes.set(region.region_id, existing); aliases[`region:${region.region_id}`] = existing.id; continue }
    const node = { id: `region:${region.region_id}`, kind: 'region', title: region.title || region.sub_group_id || region.group_id,
      foreignTitle: region.foreign_title || '', description: region.description, parentId: parent.id }
    nodes.push(node); regionNodes.set(region.region_id, node)
  }
  const placementFile = new URL('../../output/map-placement-backups/project-placements.json', import.meta.url)
  const positions = (existsSync(placementFile) ? JSON.parse(readFileSync(placementFile, 'utf8')) : json('public/mapplus/placements.json'))['celestian-placement-new-estra-20cbce0ed04d'] || {}
  const markerNodes = new Map()
  for (const row of markers) {
    let group = affiliations[row.id]?.country || '待确认归属'
    // Explicit textual affiliation is preferable to old continent-only polygon matches.
    if (row.description.includes('维洛戈里亚帝国') || ['伏棱', '北岬要塞', '奥斯奇里洛夫斯基掩体'].includes(row.title)) group = '维洛戈里亚帝国'
    if (['查士赫里忒', '克里奥里亚孔'].includes(row.title)) group = '希士伯尼亚'
    if (row.title === '塞利米耶') group = '东方帝国'
    if(assignments[row.id])group=assignments[row.id].country
    const parent = country(group)
    const node = { id: `marker:${row.id}`, markerId: row.id, kind: 'city', title: row.title,
      foreignTitle: row.foreign_title || '', description: row.description || '', parentId: parent.id,
      placed: Array.isArray(positions[row.id]), locationType: row.type || '地点' }
    if (node.placed) node.center = [positions[row.id][1] / 2048, -positions[row.id][0] / 1024]
    nodes.push(node); markerNodes.set(row.id, node)
  }
  function addScene(scene, parent) {
    const id = sceneCopyKey(scene)
    scene=culturalCity(scene)
    if (nodes.some(n => n.id === id)) return
    nodes.push({ id, kind: 'scene', title: scene.title, foreignTitle: scene.foreign_title || '',
      description: scene.description || '', parentId: parent.id, image: scene.image || '', alt: scene.alt || scene.title })
  }
  for (const [key, scenes] of Object.entries(cityScenes)) {
    const parent = markerNodes.get(key) || country('待确认归属')
    scenes.forEach(s => addScene(s, parent))
  }
  for (const [key, scenes] of Object.entries(regionScenes)) {
    const parent = regionNodes.get(key) || country('独立自然奇观')
    scenes.forEach(s => addScene(s, parent))
  }
  for (const item of mapPlusLandmarks) {
    nodes.push({ id: `landmark:${item.id}`, kind: 'region', title: item.title + ' · 地图简介',
      foreignTitle: item.foreign_title || '', description: item.description || '', parentId: country('独立自然奇观').id })
  }
  return { nodes, aliases, coordinates: json('public/mapplus/manifest.json').coordinateSystemSha256 }
}

export default function mapCopyEditor(options = {}) {
  const token = randomUUID()
  const store = createCopyStore(options.filename || fileURLToPath(new URL('../../output/map-copy-editor/content.json', import.meta.url)))
  let cache, signature
  async function catalogue() {
    const paths = ['src/map-ui/city-scenes.js', 'src/map-ui/region-scenes.js', 'src/map-marker-overrides.js',
      'src/map-landmarks.js', 'src/map-painter/mapplus-territories.js', 'src/mapplus-culture.js', 'public/mapplus/political-study-v2/vector-draft.json', 'public/mapplus/city-territory-assignments.json', root + 'markers.json', root + 'legacy-region-metadata.json', 'public/mapplus/marker-countries.json']
    const next = paths.map(p => statSync(url(p)).mtimeMs).join('|')
    if (!cache || next !== signature) { cache = await copyCatalogue(); signature = next }
    return cache
  }
  return { name: 'map-copy-editor', configureServer(server) {
    server.middlewares.use('/__mapplus/copy', async (req, res, next) => {
      const reply = (status, body) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(body)) }
      // Same-origin token handshake: no external page can drive local file writes.
      if (req.headers.origin && req.headers.origin !== `http://${req.headers.host}` && req.headers.origin !== `https://${req.headers.host}`) return reply(403, { error: '仅允许从本机编辑页面访问' })
      try {
        if (req.method === 'GET') {
          const data = store.read(), catalog = await catalogue()
          if (req.url.startsWith('/values')) {
            const entries = Object.fromEntries(Object.entries(data.entries).map(([id, e]) => [id, { description: e.description, revision: e.revision }]))
            return reply(200, { entries, aliases: catalog.aliases })
          }
          return reply(200, { ...catalog, entries: data.entries, token })
        }
        if (req.method !== 'POST') return next()
        if (req.headers['x-copy-token'] !== token) return reply(403, { error: '保存会话已更新，请刷新页面；本机草稿会保留' })
        const chunks = []; let length = 0
        req.on('data', chunk => { length += chunk.length; if (length <= 150000) chunks.push(chunk) })
        req.on('end', async () => {
          if (length > 150000) return reply(413, { error: '单次内容过长' })
          try {
            const input = JSON.parse(Buffer.concat(chunks).toString('utf8'))
            const entry = store.save(input, (await catalogue()).nodes)
            reply(200, { entry })
          } catch (error) { reply(error.status || (error instanceof SyntaxError ? 400 : 500), { error: error.message, current: error.current }) }
        })
      } catch (error) { reply(500, { error: error.message || '无法读取本地文案' }) }
    })
  } }
}
