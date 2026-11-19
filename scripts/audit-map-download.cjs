const {chromium}=require('../../tools/civ-atlas/node_modules/playwright')
const fs=require('node:fs'),path=require('node:path')
const out=path.resolve(__dirname,'../../output/map-download-audit');fs.mkdirSync(out,{recursive:true})
const group=url=>/\/terrain-16k|\/tiles-/.test(url)?'terrain-tiles':/\/gallery\//.test(url)?'scenes':/\/flags\//.test(url)?'flags':/\.(woff2?|ttf)(\?|$)/.test(url)?'fonts':/\.(mp3|ogg|m4a|wav)(\?|$)/.test(url)?'audio':/\.(js|css)(\?|$)/.test(url)?'JS-CSS':/\.(png|jpe?g|webp|svg)(\?|$)/.test(url)?'other-images-SVG':'data-HTML'
;(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true})
 try{
  const context=await browser.newContext({viewport:{width:1440,height:960}}),page=await context.newPage(),cdp=await context.newCDPSession(page)
  await cdp.send('Network.enable');let phase='initial',start=Date.now();const requests=new Map(),snapshots=[]
  cdp.on('Network.requestWillBeSent',e=>requests.set(e.requestId,{id:e.requestId,url:e.request.url,phase,kind:group(e.request.url),start:Date.now()-start}))
  cdp.on('Network.responseReceived',e=>{const r=requests.get(e.requestId);if(r)Object.assign(r,{status:e.response.status,mime:e.response.mimeType,cache:e.response.fromDiskCache||e.response.fromServiceWorker||false})})
  cdp.on('Network.loadingFinished',e=>{const r=requests.get(e.requestId);if(r)Object.assign(r,{bytes:e.encodedDataLength,complete:true,end:Date.now()-start})})
  cdp.on('Network.loadingFailed',e=>{const r=requests.get(e.requestId);if(r)Object.assign(r,{failed:e.errorText,end:Date.now()-start})})
  function snapshot(name){const done=[...requests.values()].filter(r=>r.complete),byKind={};for(const r of done){const a=byKind[r.kind]||={requests:0,bytes:0};a.requests++;a.bytes+=r.bytes}const s={name,elapsedMs:Date.now()-start,requests:done.length,bytes:done.reduce((s,r)=>s+r.bytes,0),pending:[...requests.values()].filter(r=>!r.complete&&!r.failed).length,byKind};snapshots.push(s);console.log(JSON.stringify(s),flush=true)}
  await page.goto('https://celestian.jimmyhuang.cn/mapplus/',{waitUntil:'domcontentloaded',timeout:60000})
  await page.waitForFunction(()=>document.documentElement.classList.contains('atlas-fonts-ready')&&[...document.querySelectorAll('.leaflet-tile')].some(i=>i.complete&&i.naturalWidth>0),null,{timeout:90000})
  await page.waitForTimeout(4000);snapshot('initial-cold-visible')
  phase='flag-and-country-zoom'
  const empire=page.locator('[data-region-id="political-1"]');await empire.waitFor({state:'attached'});await empire.dispatchEvent('keydown',{key:'Enter'})
  await page.waitForTimeout(10000);snapshot('selected-country-and-flag')
  phase='city-and-scenes'
  const input=page.getByPlaceholder('搜索地点');await input.fill('洛丽华');await page.locator('[role=option]').first().click()
  await page.waitForSelector('.map-city-scene img',{state:'attached'});await page.waitForTimeout(6000)
  await page.locator('.map-marker-detail__scroll').evaluate(e=>e.scrollTop=e.scrollHeight);await page.waitForTimeout(6000)
  snapshot('city-and-scene-images')
  const sceneImages=await page.locator('.map-city-scene img').evaluateAll(images=>images.map(i=>({url:i.currentSrc,complete:i.complete,width:i.naturalWidth})))
  const list=[...requests.values()],report={viewport:{width:1440,height:960},cache:'new isolated browser context; normal browser cache within session',snapshots,sceneImages,failures:list.filter(r=>r.failed||r.status>=400),largest:list.filter(r=>r.complete).sort((a,b)=>b.bytes-a.bytes).slice(0,25),requests:list}
  fs.writeFileSync(path.join(out,'network.json'),JSON.stringify(report,null,2));console.log('REPORT '+path.join(out,'network.json'));console.log('LARGEST '+JSON.stringify(report.largest.map(r=>({kind:r.kind,bytes:r.bytes,url:r.url,status:r.status}))));console.log('FAILURES '+JSON.stringify(report.failures));console.log('SCENES '+JSON.stringify(sceneImages))
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)})
