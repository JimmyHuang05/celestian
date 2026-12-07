import { readdir, readFile, stat } from 'node:fs/promises'
import path from 'node:path'

export default function devNavigation() {
  let root
  const primary = [
    { title: '百科全书', url: '/encyclopedia/', group: '正式页面' },
    { title: '海陆图志', url: '/map/', group: '正式页面' },
    { title: '地图涂色工作台', url: '/map-painter/', group: '设计预览' },
    { title: 'MapPlus 工作台', url: '/mapplus/workbench', group: '设计预览' },
    { title: '众生录 · 角色档案', url: '/character-profile.html', group: '正式页面' },
    { title: '众生录 · 群星旧版（纪念）', url: '/character-profile-classic.html', group: '封存页面' },
    { title: '势力档案 · 通用模板', url: '/faction-profile.html', group: '正式页面' },
    { title: '📜 怀旧与历史版本演进廊', url: '/history/', group: '📜 历史怀旧' },
    { title: '🛠️ 开发者中心 · 门户', url: '/studio/', group: '🛠️ 创作者工坊' },
    { title: '👤 众生录 · 人物创作者工作台', url: '/studio/character.html', group: '🛠️ 创作者工坊' },
    { title: '🗺️ 海陆图志 · 地图测绘中心', url: '/studio/map.html', group: '🛠️ 创作者工坊' },
    { title: '🧭 MapPlus · 迁移工作台', url: '/studio/mapplus/migrate', group: '🛠️ 创作者工坊' },
    { title: '📖 MapPlus · 国家简介对照', url: '/studio/mapplus/descriptions', group: '🛠️ 创作者工坊' },
    { title: '🎨 MapPlus · 疆域涂色工作台', url: '/studio/mapplus/paint', group: '🛠️ 创作者工坊' },
    { title: '🌊 MapPlus · 水域编辑工作台', url: '/studio/mapplus/water', group: '🛠️ 创作者工坊' },
    { title: '✍️ MapPlus · 地图文案室', url: '/studio/mapplus/copy', group: '🛠️ 创作者工坊' },
    { title: '👁️ 有求必应 · 全知之眼', url: '/studio/functions', group: '🛠️ 创作者工坊' },
    { title: '🛡️ 统一制证服务平台', url: '/studio/functions/badge', group: '🛠️ 创作者工坊' },
    { title: '🖌️ 旧版地图涂色工作台', url: '/studio/painter', group: '🛠️ 创作者工坊' },
    { title: '📐 SVG 疆域测绘台', url: '/political-study.html', group: '🛠️ 创作者工坊' },
    { title: '🚢 船只编辑器', url: '/map-ship-editor.html', group: '🛠️ 创作者工坊' },
  ]
  async function catalog() {
    const entries = [...primary]
    const seen = new Set(entries.map(p => p.url))
    async function scan(directory, prefix, recursive) {
      for (const file of await readdir(directory, { withFileTypes: true })) {
        if (file.isSymbolicLink()) continue
        const full = path.join(directory, file.name)
        if (file.isDirectory() && recursive && !['assets', 'images', 'audio', 'old', 'editor'].includes(file.name)) {
          await scan(full, `${prefix}${file.name}/`, true)
        } else if (file.isFile() && file.name.endsWith('.html')) {
          const url = `${prefix}${file.name}`
          if (seen.has(url) || url === '/index.html' || url.endsWith('/index.html')) continue
          const html = await readFile(full, 'utf8')
          const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/\s+/g, ' ').trim() || file.name
          const group = prefix.startsWith('/history/') ? '📜 历史怀旧' : '设计预览'
          entries.push({ title, url, group })
          seen.add(url)
        }
      }
    }
    await scan(root, '/', false)
    try { await scan(path.join(root, 'history'), '/history/', true) } catch {}
    try { await scan(path.join(root, 'studio'), '/studio/', true) } catch {}
    await scan(path.join(root, 'public'), '/', true)
    return entries
  }
  return {
    name: 'local-development-navigation',
    apply: 'serve',
    configResolved(config) { root = config.root },
    transformIndexHtml() {
      return [{ tag: 'script', attrs: { type: 'module', src: '/src/devtools/navigation.js' }, injectTo: 'body' }]
    },
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!['GET', 'HEAD'].includes(req.method)) return next()
        try {
          const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
          if (pathname === '/__dev-navigation/pages.json') {
            res.setHeader('Content-Type', 'application/json; charset=utf-8')
            res.setHeader('Cache-Control', 'no-store')
            res.end(req.method === 'HEAD' ? undefined : JSON.stringify(await catalog()))
            return
          }
          // Vite serves public HTML verbatim; inject the same tool there as well.
          if (!pathname.endsWith('.html') && !pathname.endsWith('/')) return next()
          const publicRoot = path.resolve(root, 'public')
          const candidate = path.resolve(publicRoot, `.${pathname}${pathname.endsWith('/') ? 'index.html' : ''}`)
          if (!candidate.startsWith(publicRoot + path.sep)) return next()
          if (!(await stat(candidate).catch(() => null))?.isFile()) return next()
          const html = await server.transformIndexHtml(pathname, await readFile(candidate, 'utf8'))
          res.setHeader('Content-Type', 'text/html; charset=utf-8')
          res.setHeader('Cache-Control', 'no-cache')
          res.end(req.method === 'HEAD' ? undefined : html)
        } catch (error) { next(error) }
      })
    },
  }
}
