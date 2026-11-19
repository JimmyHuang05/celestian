import {readFileSync,writeFileSync,renameSync} from 'node:fs'
import {createHash,randomUUID} from 'node:crypto'
export function validShips(d){return d?.version===1&&Array.isArray(d.ships)&&d.ships.length<=200&&new Set(d.ships.map(s=>s.id)).size===d.ships.length&&d.ships.every(s=>typeof s.id==='string'&&/^[\w-]{1,80}$/.test(s.id)&&Number.isInteger(s.asset)&&s.asset>=1&&s.asset<=23&&Number.isFinite(s.x)&&s.x>=0&&s.x<=1&&Number.isFinite(s.y)&&s.y>=0&&s.y<=1&&Number.isFinite(s.width)&&s.width>=40&&s.width<=2000)}
export default function mapShipDraft(){
 const file=new URL('../public/map-ships/placements.json',import.meta.url),temp=new URL('../public/map-ships/placements.tmp',import.meta.url),token=randomUUID()
 const read=()=>{const raw=readFileSync(file,'utf8');return {...JSON.parse(raw),revision:createHash('sha256').update(raw).digest('hex'),token}}
 return {name:'map-ship-draft',config:()=>({server:{watch:{ignored:['**/map-ships/placements.json','**/map-ships/placements.tmp']}}}),configureServer(server){server.middlewares.use('/__map-ships',(req,res)=>{
  const reply=(status,d)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(d))}
  if(req.headers.origin&&req.headers.origin!==`http://${req.headers.host}`&&req.headers.origin!==`https://${req.headers.host}`)return reply(403,{error:'仅允许同源保存'})
  if(req.method==='GET')return reply(200,read())
  if(req.method!=='PUT')return reply(405,{error:'不支持此操作'})
  if(req.headers['x-ship-token']!==token)return reply(403,{error:'会话已更新，请刷新'})
  let body='',size=0;req.on('data',b=>{size+=b.length;if(size<200000)body+=b});req.on('end',()=>{try{
   if(size>=200000)return reply(413,{error:'数据过大'})
   const d=JSON.parse(body);if(!validShips(d))return reply(400,{error:'船只数据无效'})
   if(d.revision!==read().revision)return reply(409,{error:'其他页面已更新，请重新载入后编辑'})
   writeFileSync(temp,JSON.stringify({version:1,ships:d.ships},null,2));renameSync(temp,file)
   server.ws.send({type:'custom',event:'map-ships-updated',data:{}});reply(200,read())
  }catch{reply(500,{error:'保存失败，请重试'})}})
 })}}
}
