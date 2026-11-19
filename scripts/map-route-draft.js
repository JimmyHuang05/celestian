import { readFileSync, writeFileSync, renameSync } from 'node:fs'
import { createHash, randomUUID } from 'node:crypto'
import { validRoutes } from '../src/studies/route-curves.js'
import { validJunctions } from '../src/studies/route-junctions.js'

export default function mapRouteDraft() {
  const target = new URL('../public/map-cotton-study/routes.json', import.meta.url)
  const temp = new URL('../public/map-cotton-study/routes.tmp', import.meta.url)
  const token = randomUUID()
  const read = () => {
    const raw = readFileSync(target, 'utf8')
    return { ...JSON.parse(raw), revision:createHash('sha256').update(raw).digest('hex') }
  }
  return { name:'map-route-draft',
    // Persisting a point must not trigger Vite's full-page reload mid-edit.
    config: () => ({ server:{ watch:{ ignored:['**/map-cotton-study/routes.json','**/map-cotton-study/routes.tmp'] } } }),
    configureServer(server) {
    server.middlewares.use('/__map-routes', (req,res) => {
      const reply=(status,value)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(value))}
      if(req.method==='GET') {try{return reply(200,{...read(),token})}catch{return reply(500,{error:'航线文件读取失败'})}}
      if(req.method!=='PUT') return reply(405,{error:'不支持此操作'})
      if(req.headers['x-route-token']!==token) return reply(403,{error:'保存凭据过期，请重试'})
      let size=0;const chunks=[]
      req.on('data',chunk=>{size+=chunk.length;if(size<=2000000)chunks.push(chunk)})
      req.on('end',()=>{
        if(size>2000000)return reply(413,{error:'航线文件过大'})
        try {
          const input=JSON.parse(Buffer.concat(chunks).toString('utf8'))
          if(!validRoutes(input))return reply(400,{error:'航线数据无效'})
          if(!validJunctions(input))return reply(400,{error:'共用交汇点位置不一致，请刷新后重试'})
          if(input.revision!==read().revision)return reply(409,{error:'另一浏览器更新了航线，请先导出草稿，再载入项目版本'})
          const {revision:ignoredRevision,token:ignoredToken,...existing}=read()
          const data={...existing,version:1,routes:input.routes}
          writeFileSync(temp,JSON.stringify(data,null,2)+'\n')
          try { renameSync(temp,target) }
          catch(error) {
            if(!['EPERM','EACCES','EBUSY'].includes(error.code))throw error
            // Windows readers can hold the destination without delete sharing.
            // Preserve both versions before updating the existing file in place.
            writeFileSync(new URL('routes.previous.json',target),readFileSync(target))
            writeFileSync(target,readFileSync(temp))
          }
          server.ws.send({type:'custom',event:'map-routes-updated',data:{revision:read().revision}})
          reply(200,read())
        }catch(error){console.error('Route project save failed:',error);reply(500,{error:`航线保存失败（${error.code || 'UNKNOWN'}），请重试`})}
      })
    })
  } }
}
