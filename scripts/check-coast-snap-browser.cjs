const {chromium}=require('../../tools/civ-atlas/node_modules/playwright')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true}),page=await browser.newPage({viewport:{width:1440,height:1000}})
 await page.goto('http://127.0.0.1:5173/political-study.html');await page.waitForFunction(()=>window.politicalStudy?.editor)
 const result=await page.evaluate(async()=>{
  const {snapOceanNode}=await import('/src/political-coast.js'),data=await fetch('/mapplus/political-study-v2/vector-draft.json').then(r=>r.json())
  const offshore=d=>Object.values(d.nodes).filter(p=>Math.hypot(...snapOceanNode(p).map((v,i)=>v-p[i]))>.001)
  const old=offshore(data),remaining=offshore(politicalStudy.editor.draft)
  let p=old[0]
  if(!p)for(let x=50;x<1000&&!p;x+=50)for(let y=100;y<700;y+=50){const q=[x,y],s=snapOceanNode(q);if(Math.hypot(q[0]-s[0],q[1]-s[1])>5){p=q;break}}
  const target=snapOceanNode(p),m=politicalStudy.map;m.setView([-p[1],p[0]],3,{animate:false})
  const rect=m.getContainer().getBoundingClientRect(),q=m.latLngToContainerPoint([-p[1],p[0]])
  return {old:old.length,remaining:remaining.length,point:p,target,screen:[rect.left+q.x,rect.top+q.y]}
 })
 assert.equal(result.remaining,0)
 await page.keyboard.press('Escape');await page.mouse.click(...result.screen)
 const closest=await page.evaluate(target=>Math.min(...Object.values(politicalStudy.editor.draft.nodes).map(p=>Math.hypot(p[0]-target[0],p[1]-target[1]))),result.target)
 assert(closest<.001)
 console.log('Passed actual map:',JSON.stringify({oldOffshore:result.old,remainingOffshore:result.remaining,clickDistanceToCoast:closest}))
 await browser.close()
})().catch(e=>{console.error(e);process.exit(1)})
