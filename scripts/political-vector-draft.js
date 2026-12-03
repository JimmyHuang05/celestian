import {readFileSync,writeFileSync,renameSync,existsSync} from 'node:fs'
import {createHash,randomUUID} from 'node:crypto'
import {emptyDraft,validateDraft} from '../src/political-vector.js'
export default function politicalVectorDraft(){
 const target=new URL('../public/mapplus/political-study-v2/vector-draft.json',import.meta.url),temp=new URL('vector-draft.tmp',target),token=randomUUID()
 const read=()=>{const raw=existsSync(target)?readFileSync(target,'utf8'):JSON.stringify(emptyDraft());return {draft:JSON.parse(raw),revision:createHash('sha256').update(raw).digest('hex'),token}}
 return {name:'political-vector-draft',config:()=>({server:{watch:{ignored:['**/vector-draft.json','**/vector-draft.tmp']}}}),configureServer(server){
 server.middlewares.use('/mapplus/political-study-v2/vector-draft.json',(req,res)=>{
  try{res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(read().draft))}catch{res.writeHead(500);res.end('Draft read failed')}
 })
 server.middlewares.use('/__political-vector',(req,res)=>{
 const reply=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))}
 if(req.method==='HEAD'){try{res.writeHead(200,{'X-Draft-Revision':read().revision,'Cache-Control':'no-store'});return res.end()}catch{res.writeHead(500);return res.end()}}
 if(req.method==='GET'){try{return reply(200,read())}catch{return reply(500,{error:'疆域读取失败'})}}
 if(req.method!=='PUT')return reply(405,{error:'不支持此操作'})
 if(req.headers['x-political-token']!==token)return reply(403,{error:'保存凭据过期，请导出备份后刷新'})
 let size=0;const chunks=[]
 req.on('data',c=>{size+=c.length;if(size<=8000000)chunks.push(c)})
 req.on('end',()=>{if(size>8000000)return reply(413,{error:'文件过大'});try{
 const body=JSON.parse(Buffer.concat(chunks).toString('utf8'))
 const ids=new Set(JSON.parse(readFileSync(new URL('countries.json',target),'utf8')).data.map(c=>c.region_id))
 if(!validateDraft(body.draft,ids))return reply(400,{error:'疆域数据无效'})
 if(body.revision!==read().revision)return reply(409,{error:'另一页面已保存，请先导出备份'})
 writeFileSync(temp,JSON.stringify(body.draft)+'\n');renameSync(temp,target);reply(200,read())
 }catch{return reply(500,{error:'保存失败，请重试或导出备份'})}})
 })}}
}
