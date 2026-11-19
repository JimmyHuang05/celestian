import { readFileSync, writeFileSync, renameSync, statSync } from 'node:fs'
import { randomUUID } from 'node:crypto'

export default function sharedMapPaint() {
  const token = randomUUID()
  const target = new URL('../../output/mapplus-shared-paint.json', import.meta.url)
  const temporary = new URL('../../output/mapplus-shared-paint.tmp', import.meta.url)
  let cached, lastModified
  function read() {
    try {
      const { mtimeMs } = statSync(target)
      if (!cached || lastModified !== mtimeMs) {
        cached = JSON.parse(readFileSync(target, 'utf8'))
        lastModified = mtimeMs
      }
      return cached
    }
    catch (error) { if (error.code !== 'ENOENT') throw error; return { revision: null, draft: null } }
  }
  return { name: 'shared-map-paint', configureServer(server) {
    server.middlewares.use('/__mapplus/paint-draft', (req, res, next) => {
      const reply = (status, data) => {
        res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
        res.end(JSON.stringify(data))
      }
      if (req.method === 'GET') {
        try {
          const current = read()
          return reply(200, req.url.includes('revision=1') ? { revision: current.revision } : { token, ...current })
        } catch { return reply(500, { error: '无法读取项目草稿' }) }
      }
      if (req.method !== 'POST') return next()
      if (req.headers['x-paint-token'] !== token) return reply(403, { error: '保存凭据失效，请备份后刷新' })
      const chunks = []
      let size = 0
      req.on('data', chunk => { size += chunk.length; if (size <= 100 * 1024 * 1024) chunks.push(chunk) })
      req.on('end', () => {
        if (size > 100 * 1024 * 1024) return reply(413, { error: '草稿文件过大' })
        try {
          const { draft, revision } = JSON.parse(Buffer.concat(chunks).toString('utf8'))
          if (revision !== read().revision) return reply(409, { error: '另一浏览器已保存更新，请先下载备份再刷新' })
          const meta = JSON.parse(readFileSync(new URL('../public/mapplus/manifest.json', import.meta.url), 'utf8'))
          if (draft?.format !== 'celestian-map-paint-v1' || draft.world?.sha !== meta.coordinateSystemSha256 ||
              !Array.isArray(draft.regions) || !draft.regions.length || !Array.isArray(draft.tiles)) return reply(400, { error: '草稿与当前地图不匹配' })
          const next = randomUUID()
          writeFileSync(temporary, JSON.stringify({ revision: next, draft }))
          renameSync(temporary, target)
          cached = null
          reply(200, { revision: next })
        } catch { reply(500, { error: '无法保存项目草稿' }) }
      })
    })
  } }
}
