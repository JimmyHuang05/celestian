const {chromium}=require('../../tools/civ-atlas/node_modules/playwright')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true})
 const context=await browser.newContext(),editor=await context.newPage(),map=await context.newPage()
 await editor.goto('http://127.0.0.1:5173/political-study.html')
 await editor.waitForFunction(()=>window.politicalStudy?.editor)
 await map.goto('http://127.0.0.1:5173/mapplus/')
 const path=map.locator('.map-territories [data-region-id="political-1"]')
 await path.waitFor({state:'attached',timeout:60000})
 const before=await path.getAttribute('d')
 assert(before.length>100)
 await editor.evaluate(()=>{
  const d=politicalStudy.editor.draft
  const id=d.rings[0].nodes[0];d.nodes[id][0]+=3
  // Trigger the same redraw used after edits, without saving test changes.
  politicalStudy.map.fire('moveend')
 })
 await map.waitForFunction(old=>document.querySelector('.map-territories [data-region-id="political-1"]')?.getAttribute('d')!==old,before)
 await path.dispatchEvent('click')
 await map.locator('.map-country-live-area').waitFor({state:'visible'})
 assert((await map.locator('.map-country-live-area').textContent()).includes('疆域面积'))
 console.log('Passed: saved geometry in map, editor change live-synced without saving/reloading, country detail and area available')
 await browser.close()
})().catch(e=>{console.error(e);process.exit(1)})
