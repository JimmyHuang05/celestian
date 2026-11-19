import { existsSync, readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs'
import { createHash, randomUUID } from 'node:crypto'

const keys = ['celestian-placement-new-estra-20cbce0ed04d', 'celestian-text-placement-v1', 'celestian-wonder-placement-v1']
const baseline = new URL('../public/mapplus/placements.json', import.meta.url)
const backup = new URL('../../output/map-placement-backups/', import.meta.url)
const target = new URL('project-placements.json', backup)
const temporary = new URL('project-placements.tmp', backup)

function readPlacements() {
  try { return readFileSync(target, 'utf8') }
  catch (error) {
    if (error.code !== 'ENOENT') throw error
    return readFileSync(baseline, 'utf8')
  }
}

function validEntry(key, id, item) {
  const pos = key === keys[0] ? item : item?.position
  return /^[\w-]+$/.test(id) && (pos === null || (
    Array.isArray(pos) && pos.length === 2 && pos.every(Number.isFinite) &&
    pos[0] >= -1024 && pos[0] <= 0 && pos[1] >= 0 && pos[1] <= 2048
  ))
}

export default function placementArchive() {
  const token = randomUUID()
  return { name: 'placement-archive', configureServer(server) {
    const reply = (res, status, body) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
      res.end(body)
    }
    server.middlewares.use('/mapplus/placements.json', (req, res, next) => {
      if (req.method !== 'GET') return next()
      try { reply(res, 200, readPlacements()) }
      catch (error) { console.error(error); reply(res, 500, JSON.stringify({ error: '无法读取项目定位' })) }
    })
    server.middlewares.use('/__mapplus/archive', (req, res, next) => {
      if (req.method === 'GET') return reply(res, 200, JSON.stringify({ token }))
      if (req.method !== 'POST') return next()
      if (req.headers['x-placement-token'] !== token) return reply(res, 403, JSON.stringify({ error: '定位保存凭据失效，请重试' }))
      const chunks = []
      let size = 0
      req.on('data', chunk => { size += chunk.length; if (size <= 2000000) chunks.push(chunk) })
      req.on('end', () => {
        if (size > 2000000) return reply(res, 413, JSON.stringify({ error: '定位数据过大' }))
        try {
          const input = JSON.parse(Buffer.concat(chunks).toString('utf8'))
          const original = readPlacements()
          const existing = JSON.parse(original)
          const { mode, key, entries } = input
          if (mode === 'patch' || mode === 'replace') {
            if (!keys.includes(key) || !entries || typeof entries !== 'object' || Array.isArray(entries) ||
                Object.entries(entries).some(([id, item]) => !validEntry(key, id, item))) {
              return reply(res, 400, JSON.stringify({ error: '定位数据无效' }))
            }
            existing[key] = mode === 'replace' ? entries : { ...existing[key], ...entries }
          } else {
            // The dormant wonder editor still uses the old timestamped archive format.
            const key = keys[2]
            for (const [id, item] of Object.entries(input[key] || {})) {
              if (!validEntry(key, id, item)) continue
              const merged = existing[key] ||= {}
              if (!merged[id] || (Number(item.updatedAt) || 0) > (Number(merged[id]?.updatedAt) || 0)) merged[id] = item
            }
          }
          const serialized = JSON.stringify(existing, null, 2)
          if (serialized !== original || !existsSync(target)) {
            mkdirSync(backup, { recursive: true })
            writeFileSync(new URL(createHash('sha256').update(original).digest('hex') + '.json', backup), original)
            writeFileSync(temporary, serialized)
            renameSync(temporary, target)
          }
          reply(res, 200, JSON.stringify({ saved: true }))
        } catch (error) {
          console.error('Placement archive failed:', error)
          reply(res, 500, JSON.stringify({ error: '无法写入项目定位，请重试' }))
        }
      })
    })
  } }
}
