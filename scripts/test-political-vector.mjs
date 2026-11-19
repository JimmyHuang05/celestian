import assert from 'node:assert/strict'
import {emptyDraft,validateDraft,splitEdge,removeNode,vectorSVG} from '../src/political-vector.js'
const d=emptyDraft()
d.nodes={v1:[100,100],v2:[200,100],v3:[200,200],v4:[100,200],v5:[300,100],v6:[300,200]}
d.rings=[{country:'a',nodes:['v1','v2','v3','v4']},{country:'b',nodes:['v2','v5','v6','v3']}]
assert(validateDraft(d,new Set(['a','b'])))
splitEdge(d,'v2','v3','v7',[200,150])
assert(d.rings.every(r=>r.nodes.includes('v7')))
const countries=[{region_id:'a',politicalColor:'#aabbcc'},{region_id:'b',politicalColor:'#ddeeff'}]
vectorSVG(d,countries);const areas=countries.map(c=>c.liveArea)
d.nodes.v7=[220,150];vectorSVG(d,countries)
assert(countries[0].liveArea>areas[0]);assert(countries[1].liveArea<areas[1])
assert(Math.abs(countries.reduce((n,c)=>n+c.liveArea,0)-areas.reduce((n,a)=>n+a,0))<1e-8)
assert(removeNode(d,'v7'));assert(d.rings.every(r=>!r.nodes.includes('v7')))
assert(validateDraft(JSON.parse(JSON.stringify(d)),new Set(['a','b'])))
assert(!validateDraft({...d,nodes:{v1:[-10,0]}},new Set(['a','b'])))
console.log('Passed: shared edge insertion, vertex movement, area conservation, deletion and persistence validation')
