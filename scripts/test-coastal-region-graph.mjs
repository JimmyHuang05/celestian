import assert from 'node:assert/strict'
import {createCoastalGraph} from '../src/coastal-region-graph.js'
import {initializeGraph} from '../src/political-region-graph.js'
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
