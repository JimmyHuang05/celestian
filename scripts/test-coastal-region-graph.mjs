import assert from 'node:assert/strict'
import {createCoastalGraph} from '../src/coastal-region-graph.js'
import {initializeGraph,splitGraphEdge,removeGraphNode,removeGraphLine} from '../src/political-region-graph.js'
const coast=[[0,0],[100,0],[100,100],[70,100],[70,60],[30,60],[30,100],[0,100]]
const rebuild=createCoastalGraph([{points:coast}])
const d=initializeGraph({version:1,nodes:{va:[30,100],vb:[70,100]},edges:[['va','vb']],rings:[]})
rebuild(d)
assert(d.edgeRoutes[0].points.some(p=>p[0]===30&&p[1]===60))
assert(d.edgeRoutes[0].points.some(p=>p[0]===70&&p[1]===60))
assert.equal(d.rings.filter(r=>!r.hole).length,0)
const inland=initializeGraph({version:1,nodes:{va:[0,20],vb:[50,20],vc:[50,0]},edges:[['va','vb'],['vb','vc']],rings:[]})
rebuild(inland)
assert.equal(inland.rings.filter(r=>!r.hole).length,1)
assert(inland.rings[0].nodes.some(id=>id.startsWith('vshore-')))
assert.equal(inland.edges.length,2)
const once=JSON.stringify(inland.rings);rebuild(inland);assert.equal(JSON.stringify(inland.rings),once)
console.log('Passed: bay follows concave coastline, coastline alone creates no false face, inland line closes with coast, rebuild stable')
const wavy=createCoastalGraph([{points:[[0,0],[100,0],[98,20],[102,40],[98,60],[102,80],[100,100],[0,100]]}])
const nearCoast=initializeGraph({version:1,nodes:{va:[100,0],vb:[99,90],vc:[0,100],vd:[0,0]},edges:[['va','vb'],['vb','vc'],['vc','vd'],['vd','va']],rings:[]})
wavy(nearCoast);assert.equal(nearCoast.rings.filter(r=>!r.hole).length,1)
wavy(nearCoast);assert.equal(nearCoast.rings.filter(r=>!r.hole).length,1)
console.log('Passed: near-coastal intersections do not create numbered slivers; repeated rebuild stable')

// Two surveyed enclaves along the same bay already have complete boundaries.
// Connecting their shore contacts a second time would enclose unwanted land.
const enclaves=initializeGraph({version:1,nodes:{
 va:[0,10],vb:[12,20],vc:[0,30],vd:[0,40],ve:[15,50],vf:[0,60],
 vg:[80,0],vh:[80,10],vi:[100,10]
},edges:[['va','vb'],['vb','vc'],['vc','va'],['vd','ve'],['ve','vf'],['vf','vd'],['vg','vh'],['vh','vi']],rings:[
 {regionNumber:10,country:'a',nodes:['va','vb','vc']},{regionNumber:11,country:'a',nodes:['vd','ve','vf']}
]})
enclaves.tracedEdges=enclaves.edges.slice(0,6)
rebuild(enclaves)
assert.equal(enclaves.rings.length,3)
assert.equal(enclaves.rings.filter(r=>r.country==='a').length,2)
assert.equal(enclaves.edgeRoutes.filter(r=>r.a==='vc'&&r.b==='vd').length,0)
splitGraphEdge(enclaves,'vc','va','vj',[1,20])
rebuild(enclaves)
assert.equal(enclaves.tracedEdges.length,7)
assert.equal(enclaves.rings.length,3)
removeGraphNode(enclaves,'vj')
rebuild(enclaves)
assert.equal(enclaves.tracedEdges.length,6)
removeGraphLine(enclaves,'va','vb')
rebuild(enclaves)
assert.equal(enclaves.tracedEdges.length,3)
assert.deepEqual(enclaves.rings.map(r=>r.regionNumber).filter(n=>n<=11),[11])
