import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const SOURCE_URL = new URL('../src/mapplus-country-descriptions.js', import.meta.url)
const ENTITY_OVERRIDES_URL = new URL('../src/mapplus-entity-overrides.js', import.meta.url)
const SETTLEMENTS_JSON_PATH = fileURLToPath(new URL('../public/mapplus/political-study-v2/settlements-source.json', import.meta.url))
const STORE_PATH = fileURLToPath(new URL('../../output/map-copy-editor/country-descriptions-compare.json', import.meta.url))

const ALIASES = {
  '霍亨泰因帝国': '神圣的霍亨泰因帝国',
  '萨亚马拉共和国': '萨亚马拉王国',
}

const CITY_MODULE_EXPORTS = [
  ['../src/san-vidal-places.js', 'sanVidalMarkers'],
  ['../src/hispernia-places.js', 'hisperniaMarkers'],
  ['../src/eastern-highland-places.js', 'easternHighlandMarkers'],
  ['../src/northern-places.js', 'northernMarkers'],
  ['../src/peninsula-places.js', 'peninsulaMarkers'],
  ['../src/western-settlements.js', 'westernSettlementMarkers'],
  ['../src/central-basin-places.js', 'centralBasinMarkers'],
  ['../src/hohentein-places.js', 'hohenteinMarkers'],
  ['../src/velogoriya-places.js', 'velogoriyaMarkers'],
  ['../src/sepalane-places.js', 'sepalaneMarkers'],
  ['../src/map-southern-nations.js', 'southernSettlementMarkers'],
]

async function loadModuleFresh(urlObj) {
  const mtime = statSync(urlObj).mtimeMs
  return import(`${urlObj.href}?v=${mtime}`)
}

async function loadSourceDescriptions() {
  const mod = await loadModuleFresh(SOURCE_URL)
  return mod.countryDescriptions || {}
}

function stripEmptyOverride(obj) {
  if (!obj || typeof obj !== 'object') return null
  const out = {}
  if (typeof obj.title === 'string' && obj.title !== '') out.title = obj.title
  if (typeof obj.foreign_title === 'string' && obj.foreign_title !== '') out.foreign_title = obj.foreign_title
  if (typeof obj.description === 'string' && obj.description !== '') out.description = obj.description
  return Object.keys(out).length ? out : null
}

function buildActiveMap(state) {
  const result = {}
  for (const name of state.order) {
    const item = state.items[name]
    if (!item) continue
    const slot = ['b', 'c', 'custom'].includes(item.active) ? item.active : 'c'
    result[name] = typeof item[slot] === 'string' ? item[slot] : ''
  }
  for (const [alias, canonical] of Object.entries(ALIASES)) {
    if (Object.hasOwn(result, canonical)) result[alias] = result[canonical]
  }
  return result
}

function buildCountryTitleMap(state) {
  const result = {}
  for (const [key, val] of Object.entries(state.countryTitles || {})) {
    const clean = {}
    if (typeof val?.title === 'string' && val.title.trim()) clean.title = val.title.trim()
    if (typeof val?.foreign_title === 'string') clean.foreign_title = val.foreign_title.trim()
    if (Object.keys(clean).length) result[key] = clean
  }
  for (const [alias, canonical] of Object.entries(ALIASES)) {
    if (Object.hasOwn(result, canonical)) result[alias] = result[canonical]
  }
  return result
}

function formatDescriptionsModule(map) {
  const lines = Object.entries(map).map(
    ([key, value]) => `  ${JSON.stringify(key)}: ${JSON.stringify(value ?? '')},`
  )
  return `export const countryDescriptions = {\n${lines.join('\n')}\n}\n`
}

function formatEntityOverridesModule(state) {
  const countryTitles = buildCountryTitleMap(state)
  const markers = state.markerOverrides || {}
  const cores = state.coreOverrides || {}
  return [
    `export const countryTitleOverrides = ${JSON.stringify(countryTitles, null, 2)}`,
    '',
    `export const markerOverrides = ${JSON.stringify(markers, null, 2)}`,
    '',
    `export const coreOverrides = ${JSON.stringify(cores, null, 2)}`,
    '',
  ].join('\n')
}

function writeJson(res, status, payload) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(payload))
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    req.on('data', chunk => chunks.push(chunk))
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8')
        resolve(text ? JSON.parse(text) : {})
      } catch (err) {
        reject(err)
      }
    })
    req.on('error', reject)
  })
}

function loadStore(sourceDescriptions) {
  let saved = null
  if (existsSync(STORE_PATH)) {
    try {
      saved = JSON.parse(readFileSync(STORE_PATH, 'utf8'))
    } catch {
      saved = null
    }
  }

  const sourceKeys = Object.keys(sourceDescriptions).filter(k => !Object.hasOwn(ALIASES, k))
  const savedOrder = (Array.isArray(saved?.order) ? saved.order : []).filter(k => !Object.hasOwn(ALIASES, k))
  const order = [...new Set([...sourceKeys, ...savedOrder])]
  const items = {}

  for (const name of order) {
    const prev = saved?.items?.[name]
    const currentText = typeof sourceDescriptions[name] === 'string' ? sourceDescriptions[name] : ''
    if (prev && typeof prev === 'object') {
      items[name] = {
        b: typeof prev.b === 'string' ? prev.b : '',
        c: typeof prev.c === 'string' ? prev.c : currentText,
        custom: typeof prev.custom === 'string' ? prev.custom : '',
        active: ['b', 'c', 'custom'].includes(prev.active) ? prev.active : 'c',
      }
    } else {
      items[name] = {
        b: currentText,
        c: '',
        custom: '',
        active: 'b',
      }
    }
  }

  return {
    order,
    items,
    countryTitles: saved?.countryTitles && typeof saved.countryTitles === 'object' ? saved.countryTitles : {},
    markerOverrides: saved?.markerOverrides && typeof saved.markerOverrides === 'object' ? saved.markerOverrides : {},
    coreOverrides: saved?.coreOverrides && typeof saved.coreOverrides === 'object' ? saved.coreOverrides : {},
  }
}

function saveStore(state) {
  mkdirSync(dirname(STORE_PATH), { recursive: true })
  writeFileSync(STORE_PATH, JSON.stringify(state, null, 2), 'utf8')
}

function syncSourceModules(state) {
  const activeMap = buildActiveMap(state)
  const nextSource = formatDescriptionsModule(activeMap)
  const currentSource = existsSync(SOURCE_URL) ? readFileSync(SOURCE_URL, 'utf8') : ''
  if (nextSource !== currentSource) {
    writeFileSync(SOURCE_URL, nextSource, 'utf8')
  }

  const nextOverrides = formatEntityOverridesModule(state)
  const currentOverrides = existsSync(ENTITY_OVERRIDES_URL) ? readFileSync(ENTITY_OVERRIDES_URL, 'utf8') : ''
  if (nextOverrides !== currentOverrides) {
    writeFileSync(ENTITY_OVERRIDES_URL, nextOverrides, 'utf8')
  }
}

async function loadEntities(state) {
  const cultureMod = await loadModuleFresh(new URL('../src/mapplus-culture.js', import.meta.url))
  const coresMod = await loadModuleFresh(new URL('../src/map-pollution-cores.js', import.meta.url))

  const countryMeta = {}
  for (const key of state.order) {
    const profile = cultureMod.countryCultureProfile({ region_id: key, title: key, group_id: key, isRegion: true })
    const defaultTitle = key === '神圣的霍亨泰因帝国' ? '霍亨泰因帝国' : key
    const ov = state.countryTitles?.[key] || {}
    countryMeta[key] = {
      defaultTitle,
      defaultForeign: profile.foreign_title || '',
      title: ov.title ?? defaultTitle,
      foreign_title: ov.foreign_title ?? (profile.foreign_title || ''),
    }
  }

  const cityMap = new Map()
  if (existsSync(SETTLEMENTS_JSON_PATH)) {
    const raw = JSON.parse(readFileSync(SETTLEMENTS_JSON_PATH, 'utf8'))
    const rows = Array.isArray(raw) ? raw : (raw.data || raw.rows || [])
    for (const r of rows) {
      if (!r?.id || r.isLandmark) continue
      cityMap.set(r.id, r)
    }
  }
  for (const [rel, exportName] of CITY_MODULE_EXPORTS) {
    const mod = await loadModuleFresh(new URL(rel, import.meta.url))
    for (const r of mod[exportName] || []) {
      if (r?.id) cityMap.set(r.id, r)
    }
  }

  const cities = []
  for (const baseRow of cityMap.values()) {
    // Strip any previously persisted override to read clean base values
    const base = { ...baseRow }
    const c = cultureMod.culturalCity(base)
    const ov = state.markerOverrides?.[baseRow.id]
    const defaultTitle = baseRow.title || c.title || ''
    const defaultForeign = baseRow.foreign_title || c.foreign_title || ''
    const defaultDescription = baseRow.description ?? c.description ?? ''
    cities.push({
      id: baseRow.id,
      country: c.country || c.group_id || baseRow.affiliation || '未归属',
      type: c.type || '城市',
      defaultTitle,
      defaultForeign,
      defaultDescription,
      title: ov?.title ?? c.title ?? defaultTitle,
      foreign_title: ov?.foreign_title ?? c.foreign_title ?? defaultForeign,
      description: ov?.description ?? c.description ?? defaultDescription,
      isEdited: Boolean(ov),
    })
  }

  const cores = (coresMod.pollutionCoreMarkers || []).map(row => {
    const ov = state.coreOverrides?.[row.id]
    return {
      id: row.id,
      date: row.pollutionCore?.date || '',
      reading: row.pollutionCore?.reading || '',
      defaultTitle: row.title || '',
      defaultForeign: row.foreign_title || '',
      defaultDescription: row.description || '',
      title: ov?.title ?? row.title ?? '',
      foreign_title: ov?.foreign_title ?? row.foreign_title ?? '',
      description: ov?.description ?? row.description ?? '',
      isEdited: Boolean(ov),
    }
  })

  return { countryMeta, cities, cores }
}

export default function countryDescriptionsCompare() {
  return {
    name: 'country-descriptions-compare',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = (req.url || '').split('?')[0]
        if (url === '/__mapplus/country-descriptions-live' && ['GET', 'HEAD'].includes(req.method)) {
          try {
            const source = await loadSourceDescriptions()
            const state = loadStore(source)
            writeJson(res, 200, {
              countryDescriptions: buildActiveMap(state),
              countryTitleOverrides: buildCountryTitleMap(state),
              markerOverrides: state.markerOverrides || {},
              coreOverrides: state.coreOverrides || {},
            })
          } catch (err) {
            writeJson(res, 500, { error: err.message || '读取实时简介失败' })
          }
          return
        }

        if (url !== '/__mapplus/country-descriptions-compare') return next()

        if (req.method === 'GET') {
          try {
            const source = await loadSourceDescriptions()
            const state = loadStore(source)
            saveStore(state)
            const entities = await loadEntities(state)
            writeJson(res, 200, { ...state, ...entities })
          } catch (err) {
            writeJson(res, 500, { error: err.message || '读取对比数据失败' })
          }
          return
        }

        if (req.method === 'POST') {
          try {
            const body = await readJsonBody(req)
            const source = await loadSourceDescriptions()
            const state = loadStore(source)

            if (body.action === 'import') {
              const target = ['b', 'c', 'custom'].includes(body.target) ? body.target : null
              if (!target || !body.entries || typeof body.entries !== 'object') {
                return writeJson(res, 400, { error: '导入参数无效' })
              }
              for (const [name, text] of Object.entries(body.entries)) {
                if (typeof text !== 'string') continue
                if (!state.items[name]) {
                  state.order.push(name)
                  state.items[name] = { b: '', c: '', custom: '', active: target }
                }
                state.items[name][target] = text
              }
            } else if (body.action === 'selectAll') {
              const active = ['b', 'c', 'custom'].includes(body.active) ? body.active : null
              if (!active) return writeJson(res, 400, { error: '无效的列选项' })
              for (const name of state.order) {
                const item = state.items[name]
                if (!item) continue
                if (body.onlyNonEmpty && !item[active]?.trim()) continue
                item.active = active
              }
            } else if (body.action === 'updateCountryTitle') {
              const name = body.country
              if (!name || typeof name !== 'string') return writeJson(res, 400, { error: '缺少国家名称' })
              const clean = {}
              if (typeof body.title === 'string' && body.title.trim()) clean.title = body.title.trim()
              if (typeof body.foreign_title === 'string') clean.foreign_title = body.foreign_title.trim()
              if (Object.keys(clean).length) {
                state.countryTitles[name] = clean
              } else {
                delete state.countryTitles[name]
              }
            } else if (body.action === 'resetCountryTitle') {
              if (body.country) delete state.countryTitles[body.country]
            } else if (body.action === 'updateCity') {
              const id = body.id
              if (!id || typeof id !== 'string') return writeJson(res, 400, { error: '缺少城市 ID' })
              const clean = stripEmptyOverride(body)
              if (clean) state.markerOverrides[id] = clean
              else delete state.markerOverrides[id]
            } else if (body.action === 'resetCity') {
              if (body.id) delete state.markerOverrides[body.id]
            } else if (body.action === 'updateCore') {
              const id = body.id
              if (!id || typeof id !== 'string') return writeJson(res, 400, { error: '缺少恶土源 ID' })
              const clean = stripEmptyOverride(body)
              if (clean) state.coreOverrides[id] = clean
              else delete state.coreOverrides[id]
            } else if (body.action === 'resetCore') {
              if (body.id) delete state.coreOverrides[body.id]
            } else {
              const name = body.country
              if (!name || typeof name !== 'string') {
                return writeJson(res, 400, { error: '缺少国家名称' })
              }
              if (!state.items[name]) {
                state.order.push(name)
                state.items[name] = { b: '', c: '', custom: '', active: 'c' }
              }
              const item = state.items[name]
              if (typeof body.b === 'string') item.b = body.b
              if (typeof body.c === 'string') item.c = body.c
              if (typeof body.custom === 'string') item.custom = body.custom
              if (['b', 'c', 'custom'].includes(body.active)) item.active = body.active
            }

            saveStore(state)
            syncSourceModules(state)
            const entities = await loadEntities(state)
            writeJson(res, 200, { ...state, ...entities })
          } catch (err) {
            writeJson(res, 400, { error: err.message || '保存失败' })
          }
          return
        }

        res.statusCode = 405
        res.end('Method not allowed')
      })
    },
  }
}
