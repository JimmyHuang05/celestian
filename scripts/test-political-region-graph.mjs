import assert from 'node:assert/strict'
import {initializeGraph,rebuildRegions,removeGraphNode} from '../src/political-region-graph.js'
const d=initializeGraph({version:1,nodes:{va:[100,100],vb:[200,100],vc:[200,200],vd:[100,200]},rings:[],edges:[['va','vb'],['vb','vc'],['vc','vd']]})
rebuildRegions(d);assert.equal(d.rings.length,0)
d.edges.push(['vd','va']);rebuildRegions(d);assert.equal(d.rings.length,1);const n=d.rings[0].regionNumber
d.nodes.va=[90,90];rebuildRegions(d);assert.equal(d.rings[0].regionNumber,n)
d.edges.push(['va','vc']);rebuildRegions(d);assert.equal(d.rings.length,2);assert.equal(new Set(d.rings.map(r=>r.regionNumber)).size,2)
assert(d.rings.every(r=>r.country===null))
removeGraphNode(d,'vb');rebuildRegions(d);assert.equal(d.rings.length,1)
const crossing=initializeGraph({version:1,nodes:{va:[0,0],vb:[100,100],vc:[0,100],vd:[100,0]},rings:[],edges:[['va','vb'],['vb','vc'],['vc','vd'],['vd','va']]})
rebuildRegions(crossing);assert.equal(crossing.rings.length,2)
console.log('Passed: open chain, automatic closure, stable IDs, dividing line, deletion, intersecting edges')
const nested=initializeGraph({version:1,nodes:{va:[0,0],vb:[100,0],vc:[100,100],vd:[0,100],ve:[20,20],vf:[40,20],vg:[40,40],vh:[20,40],vi:[70,70]},rings:[],edges:[['va','vb'],['vb','vc'],['vc','vd'],['vd','va'],['ve','vf'],['vf','vg'],['vg','vh'],['vh','ve'],['vc','vi']]})
rebuildRegions(nested)
assert.equal(nested.rings.filter(r=>!r.hole).length,2)
assert.equal(nested.rings.filter(r=>r.hole).length,1)
assert(nested.rings.every(r=>!r.nodes.includes('vi')))
console.log('Passed: nested regions create hole, dangling interior stroke excluded')
