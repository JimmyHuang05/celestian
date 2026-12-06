import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const SOURCE_URL = new URL('../src/mapplus-country-descriptions.js', import.meta.url)
const STORE_PATH = fileURLToPath(new URL('../../output/map-copy-editor/country-descriptions-compare.json', import.meta.url))
const ALIASES = {
  '霍亨泰因帝国': '神圣的霍亨泰因帝国',
  '萨亚马拉共和国': '萨亚马拉王国',
}

async function loadSourceDescriptions() {
  const mtime = statSync(SOURCE_URL).mtimeMs
  const mod = await import(`${SOURCE_URL.href}?v=${mtime}`)
  return mod.countryDescriptions || {}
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

function formatDescriptionsModule(map) {
  const lines = Object.entries(map).map(
    ([key, value]) => `  ${JSON.stringify(key)}: ${JSON.stringify(value ?? '')},`
  )
  return `export const countryDescriptions = {\n${lines.join('\n')}\n}\n`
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
        b: '',
        c: currentText,
        custom: '',
        active: 'c',
      }
    }
  }

  return { order, items }
}

function saveStore(state) {
  mkdirSync(dirname(STORE_PATH), { recursive: true })
  writeFileSync(STORE_PATH, JSON.stringify(state, null, 2), 'utf8')
}

function syncSourceModuleIfChanged(state) {
  const activeMap = buildActiveMap(state)
  const nextSource = formatDescriptionsModule(activeMap)
  const currentSource = existsSync(SOURCE_URL) ? readFileSync(SOURCE_URL, 'utf8') : ''
  if (nextSource !== currentSource) {
    writeFileSync(SOURCE_URL, nextSource, 'utf8')
  }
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
            writeJson(res, 200, { countryDescriptions: buildActiveMap(state) })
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
            writeJson(res, 200, state)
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
            syncSourceModuleIfChanged(state)
            writeJson(res, 200, state)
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
