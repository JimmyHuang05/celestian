const {chromium}=require('../../tools/civ-atlas/node_modules/playwright')
;(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true}),p=await browser.newPage()
 await p.goto('http://127.0.0.1:5173/political-study.html');await p.waitForFunction(()=>window.politicalStudy?.editor)
 const result=await p.evaluate(async()=>{
  const {migratedMarkers}=await import('/src/map-migrated-resources.js'),{loadPoliticalStudy}=await import('/src/map-political-study.js')
  const meta=await(await fetch('/mapplus/political-study-v2/countries.json')).json(),old=await(await fetch('/mapplus/marker-countries.json')).json()
  const [svg,rows]=await loadPoliticalStudy(meta,undefined,politicalStudy.editor.draft);svg.style.cssText='position:fixed;left:-10000px;width:2048px;height:1024px';document.body.append(svg)
  const point=svg.createSVGPoint(),paths=[...svg.querySelectorAll('path')],cities=await migratedMarkers(),result=[]
  for(const city of cities){point.x=city.lng/10800*2048;point.y=(1-city.lat/5200)*1024;const path=paths.find(p=>p.isPointInFill(point)),country=rows.find(r=>r.region_id===path?.dataset.regionId)
   result.push({id:city.id,name:city.title,foreign:city.foreign_title,type:city.type,old:city.country||old[city.id]?.country,new:country?.group_id||country?.title||null,countryId:country?.region_id,description:city.description})
  }
  svg.remove();return result
 })
 if(process.argv.includes('--write')){
  const fs=require('node:fs'),path=require('node:path')
  fs.writeFileSync(path.join(__dirname,'../public/mapplus/city-territory-assignments.json'),JSON.stringify(Object.fromEntries(result.filter(c=>c.new).map(c=>[c.id,{country:c.new,countryId:c.countryId}])),null,2))
 }
 console.log(JSON.stringify(result.filter(c=>c.new&&c.old!==c.new),null,2));console.log('SUMMARY',JSON.stringify(result.reduce((a,c)=>(a[c.new||'未分配']=(a[c.new||'未分配']||0)+1,a),{})))
 await browser.close()
})().catch(e=>{console.error(e);process.exit(1)})
