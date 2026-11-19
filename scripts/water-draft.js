import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { cleanWaterDraft } from '../src/map-water-draft.js'

export default function waterDraft() {
  const token = randomUUID(), target = new URL('../../output/water-editor/draft.json', import.meta.url)
  const read = () => { try { return JSON.parse(readFileSync(target, 'utf8')) } catch { return { revision: null, draft: null } } }
  return { name: 'water-editor-draft', apply: 'serve', configureServer(server) {
    server.middlewares.use('/__mapplus/water-draft', (req, res, next) => {
      const reply = (status, data) => { res.statusCode = status; res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(data)) }
      if (req.method === 'GET') return reply(200, { token, ...read() })
      if (req.method !== 'POST') return next()
      if (req.headers['x-water-token'] !== token) return reply(403, { error: '保存凭据失效，请刷新后重试' })
      let body = '', size = 0
      req.on('data', chunk => { size += chunk.length; if (size > 2000000) { req.destroy(); return } body += chunk })
      req.on('end', () => {
        try {
          const input = JSON.parse(body), current = read()
          if (input.revision !== current.revision) return reply(409, { error: '另一页面更新了项目草稿；当前草稿已留在本机，请先下载备份再刷新' })
          const draft = cleanWaterDraft(input.draft), revision = randomUUID()
          if (current.draft) {
            const backup = new URL('../../output/water-draft-backups/', import.meta.url)
            mkdirSync(backup, { recursive: true }); writeFileSync(new URL(current.revision + '.json', backup), JSON.stringify(current))
          }
          mkdirSync(new URL('./', target), { recursive: true })
          writeFileSync(target, JSON.stringify({ revision, draft }, null, 2))
          reply(200, { revision })
        } catch (error) { reply(400, { error: error.message || '草稿保存失败' }) }
      })
    })
  } }
}
