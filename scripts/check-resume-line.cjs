const {chromium}=require('../../tools/civ-atlas/node_modules/playwright')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true})
 for(const legacy of [true,false]){
  const p=await browser.newPage({viewport:{width:1440,height:1000}})
  const draft={version:1,nodes:{va:[275,255],vb:[325,255],vc:[325,305],vd:[275,305]},edges:[['va','vb'],['vb','vc'],['vd','va']],rings:[],...(legacy?{activeNode:'vc'}:{drawing:false})}
  await p.route('**/__political-vector',r=>r.fulfill({contentType:'application/json',body:JSON.stringify({draft,token:'test',revision:'test'})}))
  await p.goto('http://127.0.0.1:5173/political-study.html');await p.waitForFunction(()=>window.politicalStudy?.editor)
  const coords=await p.evaluate(()=>{const m=politicalStudy.map;m.setView([-280,300],2,{animate:false});const rect=m.getContainer().getBoundingClientRect();return ['vc','vd'].map(id=>{const q=politicalStudy.editor.draft.nodes[id],s=m.latLngToContainerPoint([-q[1],q[0]]);return [rect.left+s.x,rect.top+s.y]})})
  if(!legacy)await p.mouse.click(...coords[0])
  assert.equal(await p.evaluate(()=>politicalStudy.editor.draft.drawing),true)
  await p.mouse.click(...coords[1])
  assert(await p.evaluate(()=>politicalStudy.editor.draft.edges.some(e=>e.includes('vc')&&e.includes('vd'))))
  assert.equal(await p.evaluate(()=>politicalStudy.editor.draft.rings.filter(r=>!r.hole).length),1)
  await p.locator('#vector-undo').click();assert.equal(await p.evaluate(()=>politicalStudy.editor.draft.rings.filter(r=>!r.hole).length),0)
  await p.locator('#vector-redo').click();assert.equal(await p.evaluate(()=>politicalStudy.editor.draft.rings.filter(r=>!r.hole).length),1)
  await p.close()
 }
 console.log('Passed: old saved active endpoint resumes; selecting existing open endpoint resumes; clicking other endpoint connects/closes; undo/redo. No user data saved.')
 await browser.close()
})().catch(e=>{console.error(e);process.exit(1)})
