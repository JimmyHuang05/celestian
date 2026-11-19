const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict')
const {chromium}=require('../../tools/civ-atlas/node_modules/playwright')
const root=path.resolve(__dirname,'../..'),out=path.join(root,'output/map-speed-optimization')
const mime={'.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.html':'text/html','.woff2':'font/woff2','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg'}
async function serve(build){const server=http.createServer((req,res)=>{
 const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\//,'')
 if(name==='__qa'){res.setHeader('Content-Type','text/html');res.end('<!doctype html><body>QA</body>');return}
 let file=[build,path.join(root,'github/public')].map(d=>path.join(d,name)).find(p=>fs.existsSync(p)&&fs.statSync(p).isFile())
 if(!file&&!path.extname(name))file=path.join(build,'index.html')
 if(!file){res.writeHead(404);res.end();return}
 res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res)
});await new Promise(r=>server.listen(0,'127.0.0.1',r));return {server,url:'http://127.0.0.1:'+server.address().port}}
;(async()=>{
 const before=await serve(path.join(root,'output/speed-before-build')),after=await serve(path.join(root,'deploy/mapplus-20261113/build')),browser=await chromium.launch({channel:'msedge',headless:true})
 try{
  const qa=await browser.newPage();await qa.goto(after.url+'/__qa')
  const svg=await qa.evaluate(async()=>{
   const result=[]
   async function pixels(url){const image=new Image();image.src=url;await image.decode();const canvas=document.createElement('canvas');canvas.width=512;canvas.height=512;canvas.getContext('2d').drawImage(image,0,0,512,512);return canvas.getContext('2d').getImageData(0,0,512,512).data}
   for(let i=1;i<=23;i++){const name='ship-'+String(i).padStart(2,'0')+'.svg',a=await pixels('/map-ships/'+name),b=await pixels('/map-ships/optimized-v1/'+name);let changed=0;for(let j=0;j<a.length;j++)if(a[j]!==b[j])changed++;if(changed)throw Error(name+' changed '+changed+' channels');result.push(name)}
   return result.length
  });console.log('Ship SVG raster equality passed: '+svg+' assets');await qa.close()
  const results=[]
  for(let round=1;round<=2;round++)for(const [name,target] of [['before',before],['after',after]]){
   const context=await browser.newContext({viewport:{width:1440,height:960}}),p=await context.newPage(),cdp=await context.newCDPSession(p)
   await context.route('https://assets.jimmyhuang.cn/**',r=>r.abort())
   await cdp.send('Network.enable');await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:40,downloadThroughput:1250000,uploadThroughput:625000})
   const requests=new Map(),errors=[];p.on('pageerror',e=>errors.push(e.message));cdp.on('Network.requestWillBeSent',e=>requests.set(e.requestId,{url:e.request.url}));cdp.on('Network.loadingFinished',e=>{const r=requests.get(e.requestId);if(r)r.bytes=e.encodedDataLength})
   const start=Date.now();await p.goto(target.url+'/mapplus/',{waitUntil:'domcontentloaded'})
   const overviewWait=p.waitForFunction(()=>document.querySelector('.mapplus-overview')?.complete,null,{timeout:60000}).then(()=>Date.now()-start)
   await p.waitForFunction(()=>document.documentElement.classList.contains('atlas-fonts-ready')&&[...document.querySelectorAll('.leaflet-tile')].some(i=>i.complete&&i.naturalWidth>0),null,{timeout:60000})
   const readyMs=Date.now()-start,overviewMs=await overviewWait
   await p.waitForTimeout(8000)
   const list=[...requests.values()],routeRequests=list.filter(r=>r.url.includes('/map-cotton-study/routes.json')).length,shipRequests=list.filter(r=>r.url.includes('/map-ships/placements.json')).length,coastRequests=list.filter(r=>r.url.includes('/coastal-geometry.svg')).length
   const result={name,round,overviewMs,readyMs,bytes:list.reduce((s,r)=>s+(r.bytes||0),0),requests:list.length,routeRequests,shipRequests,coastRequests,errors}
   if(name==='after'){assert.equal(routeRequests,1);assert.equal(shipRequests,1);assert.equal(coastRequests,1);assert.equal(errors.length,0,errors.join('\n'))}
   if(round===1)await p.screenshot({path:path.join(out,name+'.png')})
   results.push(result);console.log(JSON.stringify(result));await context.close()
  }
  fs.writeFileSync(path.join(out,'comparison.json'),JSON.stringify({conditions:'1440x960; isolated cache; 40ms latency; 10Mbps down; external audio blocked for both',results},null,2))
  console.log('Saved '+path.join(out,'comparison.json'))
 }finally{await browser.close();before.server.close();after.server.close()}
})().catch(e=>{console.error(e);process.exit(1)})
