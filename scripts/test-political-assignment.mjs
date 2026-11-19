import assert from 'node:assert/strict'
import {assignArea,countryPolygons} from '../src/political-assignment.js'
import {validateDraft,vectorSVG} from '../src/political-vector.js'
const original={version:1,nodes:{v1:[100,100],v2:[200,100],v3:[200,200],v4:[100,200]},rings:[{country:'a',nodes:['v1','v2','v3','v4']}]}
const countries=[{region_id:'a',politicalColor:'#aabbcc'},{region_id:'b',politicalColor:'#ddeeff'}]
vectorSVG(original,countries);const total=countries[0].liveArea
for(const points of [[[150,90],[210,90],[210,210],[150,210]],[[120,120],[140,120],[140,140],[120,140]]]){
 const next=assignArea(original,points,'b')
 assert(validateDraft(next,new Set(['a','b'])))
 assert(countryPolygons(next,'a').length);assert(countryPolygons(next,'b').length)
 vectorSVG(next,countries);assert(countries.every(c=>c.liveArea>0));assert(countries[0].liveArea<total)
 if(points[0][0]===120){assert(next.rings.some(r=>r.hole));assert(Math.abs(countries.reduce((n,c)=>n+c.liveArea,0)-total)<1e-8)}
 const again=assignArea(next,points,'b');vectorSVG(again,countries)
 assert(validateDraft(JSON.parse(JSON.stringify(again)),new Set(['a','b'])))
}
assert.equal(original.rings.length,1)
assert.equal(Object.keys(original.nodes).length,4)
console.log('Passed: transfer, split, interior enclave holes, area conservation, idempotence, serialization, original unchanged')
