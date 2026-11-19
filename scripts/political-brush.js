import { readFileSync, writeFileSync, renameSync, existsSync } from 'node:fs'
import { createHash, randomUUID } from 'node:crypto'

export default function politicalBrush() {
  const target = new URL('../public/mapplus/political-study-v2/brush.json', import.meta.url)
  const temp = new URL('../public/mapplus/political-study-v2/brush.tmp', import.meta.url)
  const token = randomUUID()
  const read = () => {
    const raw = existsSync(target) ? readFileSync(target, 'utf8') : '{"version":1,"strokes":[]}'
    return { ...JSON.parse(raw), revision: createHash('sha256').update(raw).digest('hex'), token }
  }
  return { name: 'political-brush',
    config: () => ({ server: { watch: { ignored: ['**/political-study-v2/brush.json','**/political-study-v2/brush.tmp'] } } }),
    configureServer(server) {
      server.middlewares.use('/__political-brush', (req,res) => {
        const reply = (status,data) => { res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data)) }
        if (req.method === 'GET') { try { return reply(200,read()) } catch { return reply(500,{error:'草稿读取失败'}) } }
        if (req.method !== 'PUT') return reply(405,{error:'不支持此操作'})
        if (req.headers['x-political-token'] !== token) return reply(403,{error:'保存凭据过期，请导出备份后刷新'})
        let size=0;const chunks=[]
        req.on('data',chunk=>{size+=chunk.length;if(size<=4000000)chunks.push(chunk)})
        req.on('end',()=>{
          if(size>4000000)return reply(413,{error:'笔画过多，请先导出备份'})
          try {
            const data=JSON.parse(Buffer.concat(chunks).toString('utf8'))
            const ids=new Set(JSON.parse(readFileSync(new URL('countries.json',target),'utf8')).data.map(row=>row.region_id))
            if(!Array.isArray(data.strokes)||data.strokes.length>2000||!data.strokes.every(s=>
              (s.country===null||ids.has(s.country))&&Number.isFinite(s.size)&&s.size>=1&&s.size<=40&&
              Array.isArray(s.points)&&s.points.length>0&&s.points.length<=50000&&s.points.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&p[0]>=0&&p[0]<=2048&&p[1]>=0&&p[1]<=1024)))return reply(400,{error:'涂色数据无效'})
            if(data.revision!==read().revision)return reply(409,{error:'另一页面已更新草稿，请导出备份后刷新'})
            writeFileSync(temp,JSON.stringify({version:1,allowLakes:true,strokes:data.strokes})+'\n')
            renameSync(temp,target);reply(200,read())
          }catch{return reply(500,{error:'保存失败，编辑仍保留，请重试'})}
        })
      })
    },
  }
}
