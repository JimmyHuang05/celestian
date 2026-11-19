const {chromium}=require('../../tools/civ-atlas/node_modules/playwright')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true})
 try{
  const page=await browser.newPage()
  await page.goto('http://127.0.0.1:5173/mapplus/',{waitUntil:'domcontentloaded'})
  const report=await page.evaluate(async()=>{
   const [{landAreaModel,EARTH_LAND_KM2,sphericalArea,unionLandPolygons},{countryDisplayDraft},{loadPoliticalStudy},{countryPolygons},{ringArea}]=await Promise.all([
    import('/src/map-land-area.js'),import('/src/map-country-display.js'),import('/src/map-political-study.js'),import('/src/political-assignment.js'),import('/src/political-vector.js')
   ])
   const meta=await(await fetch('/mapplus/political-study-v2/countries.json')).json()
   const raw=await(await fetch('/mapplus/political-study-v2/vector-draft.json',{cache:'no-store'})).json(),before=JSON.stringify(raw),draft=countryDisplayDraft(raw)
   const [,rows]=await loadPoliticalStudy(meta,undefined,raw),model=await landAreaModel()
   const countries=rows.filter(r=>r.landAreaKm2>0).map(r=>({id:r.region_id,name:r.group_id||r.title,km2:r.landAreaKm2,display:r.countryOverview.territory,population:r.countryOverview.population??null}))
   const polygons=countries.map(c=>model.measure(countryPolygons(draft,c.id),'audit-'+c.id).polygons)
   const union=unionLandPolygons(polygons),assigned=sphericalArea(union)/model.total*EARTH_LAND_KM2
   const regions=[...new Set(draft.rings.filter(r=>!r.hole).map(r=>r.regionNumber))].map(number=>{
    const rings=draft.rings.filter(r=>r.regionNumber===number),id='audit-region-'+number
    const geometry=countryPolygons({...draft,rings:rings.map(r=>({...r,country:id}))},id)
    return {number,countryId:rings.find(r=>!r.hole)?.country??null,km2:model.measure(geometry,id).km2}
   })
   if(JSON.stringify(raw)!==before)throw Error('原始草案被修改')
   const areaAt=lat=>ringArea([[0,(90-lat-1)/180*1024],[10,(90-lat-1)/180*1024],[10,(90-lat+1)/180*1024],[0,(90-lat+1)/180*1024]])
   const latitudeTest=areaAt(60)/areaAt(0)
   return {basisKm2:EARTH_LAND_KM2,projection:'equirectangular; spherical latitude weighting',water:'coastline clipped to one world; inland lakes included per user convention; oceans excluded',source:'current saved political draft; display assignments applied in memory only',assignedKm2:assigned,unassignedKm2:EARTH_LAND_KM2-assigned,overlapKm2:countries.reduce((s,c)=>s+c.km2,0)-assigned,latitudeTest,countries:countries.sort((a,b)=>b.km2-a.km2),regions,createdAt:new Date().toISOString()}
  })
  assert.ok(Math.abs(report.latitudeTest-.5)<1e-10)
  assert.ok(Math.abs(report.assignedKm2+report.unassignedKm2-report.basisKm2)<.01)
  assert.ok(report.overlapKm2<1,'国家之间有重复面积，须先复核')
  const dir=path.resolve(__dirname,'../../output/land-area-audit');fs.mkdirSync(dir,{recursive:true})
  fs.writeFileSync(path.join(dir,'areas.json'),JSON.stringify(report,null,2))
  const fmt=n=>Math.round(n).toLocaleString('en-US'),esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  fs.writeFileSync(path.join(dir,'index.html'),'<!doctype html><meta charset="utf-8"><title>陆地面积核算</title><style>body{font:16px/1.7 system-ui;max-width:1100px;margin:40px auto;padding:0 24px;background:#f7f3e9;color:#282b2b}table{border-collapse:collapse;width:100%;margin:24px 0}td,th{text-align:left;border-bottom:1px solid #ccc;padding:8px}td:last-child{text-align:right}</style><h1>陆地面积核算</h1><p>总陆地面积固定为148,940,000平方公里。按等距圆柱投影进行球面纬度修正，扣除海洋，内陆湖泊按用户指定口径计入；此为固定全球合计的世界观面积标定。使用当前已保存草案，不修改国界、归属或人口。</p><p>已分配：'+fmt(report.assignedKm2)+'；未分配：'+fmt(report.unassignedKm2)+'平方公里。显示值四舍五入到整数，精度不代表测绘精度。</p><h2>国家及殖民地</h2><table><tr><th>地区</th><th>陆地面积（平方公里）</th></tr>'+report.countries.map(c=>'<tr><td>'+esc(c.name)+'</td><td>'+fmt(c.km2)+'</td></tr>').join('')+'</table><h2>全部绘图区域</h2><table><tr><th>区域编号</th><th>陆地面积（平方公里）</th></tr>'+report.regions.map(r=>'<tr><td>'+r.number+'</td><td>'+fmt(r.km2)+'</td></tr>').join('')+'</table>')
  console.log(JSON.stringify({countries:report.countries.length,regions:report.regions.length,assignedKm2:report.assignedKm2,unassignedKm2:report.unassignedKm2,overlapKm2:report.overlapKm2,output:dir,countryAreas:report.countries.map(c=>[c.name,Math.round(c.km2)])},null,2))
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)})
