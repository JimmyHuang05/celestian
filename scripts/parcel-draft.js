import { readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { cleanDraft } from '../src/map-parcels/model.js'

export default function parcelDraft() {
  const token = randomUUID(), target = new URL('../public/mapplus/parcels/draft.json', import.meta.url)
  const read = () => {
    try { return JSON.parse(readFileSync(target, 'utf8')) }
    catch (e) { if (e.code === 'ENOENT') return { revision: null, draft: null }; throw e }
  }
  return { name: 'parcel-draft', apply: 'serve', configureServer(server) {
    server.middlewares.use('/__mapplus/parcel-draft', (req, res, next) => {
      const reply = (status, data) => { res.statusCode = status; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(data)) }
      if (req.method === 'GET') { try { return reply(200, { token, ...read() }) } catch (e) { return reply(500, { error: e.message }) } }
      if (req.method !== 'POST') return next()
      if (req.headers['x-parcel-token'] !== token) return reply(403, { error: '保存凭据失效，请先导出备份再刷新' })
      const chunks = []; let size = 0, oversized = false
      req.on('data', chunk => { size += chunk.length; if (size > 3000000) { oversized = true; return }; chunks.push(chunk) })
      req.on('end', () => {
        if (oversized) return reply(413, { error: '草稿文件过大' })
        try {
          const input = JSON.parse(Buffer.concat(chunks).toString('utf8')), current = read()
          if (input.revision !== current.revision) return reply(409, { error: '另一页面更新了项目草稿，请导出当前备份后刷新' })
          const data = JSON.parse(readFileSync(new URL('../public/mapplus/parcels/cells.json', import.meta.url), 'utf8'))
          const draft = cleanDraft(input.draft, data), revision = randomUUID()
          if (current.draft) {
            const backup = new URL('../../output/parcel-backups/', import.meta.url)
            mkdirSync(backup, { recursive: true })
            writeFileSync(new URL(randomUUID() + '.json', backup), JSON.stringify(current))
          }
          const temp = new URL('./draft.tmp', target)
          writeFileSync(temp, JSON.stringify({ revision, draft }, null, 2)); renameSync(temp, target)
          reply(200, { revision })
        } catch (e) { reply(400, { error: e.message || '保存失败' }) }
      })
    })
  } }
}
