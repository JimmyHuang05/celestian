import fs from 'node:fs'
import assert from 'node:assert/strict'
import {parse} from '@babel/parser'
import {moveNode,insertNode,deleteNode,nodeIdsOf,nodesOf} from '../src/studies/route-node-geometry.js'
import {applySharedRouteEdit,validJunctions,junctionMembers} from '../src/studies/route-junctions.js'
import {validRoutes} from '../src/studies/route-curves.js'
const data=JSON.parse(fs.readFileSync(new URL('../../output/maritime-plan/routes-shared-prepared.json',import.meta.url)))
assert(validRoutes(data));assert(validJunctions(data))
for(const [id,members] of junctionMembers(data)){
 if(members.length<2)continue
 assert.equal(members.length,2)
 for(const member of members){
  const route=data.routes.find(r=>r.id===member.routeId),p=nodesOf(route)[member.index]
  const moved=moveNode(route,member.index,[p[0]+.0001,p[1]+.0001])
  const result=applySharedRouteEdit(data,moved)
  assert(validRoutes(result));assert(validJunctions(result))
  for(const other of members){const r=result.routes.find(r=>r.id===other.routeId),old=data.routes.find(r=>r.id===other.routeId),q=nodesOf(r)[other.index],before=nodesOf(old)[other.index];assert(Math.abs(q[0]-before[0]-.0001)<1e-10);assert(Math.abs(q[1]-before[1]-.0001)<1e-10)}
  for(const r of result.routes)if(!members.some(m=>m.routeId===r.id))assert.strictEqual(r,data.routes.find(x=>x.id===r.id))
 }
}
const primary=data.routes.find(r=>r.id==='spice-8')
const inserted=insertNode(primary,0,.5)
assert(nodeIdsOf(inserted).includes('junction-monteran-outbound'))
const deleted=deleteNode(inserted,1)
assert.deepEqual(nodeIdsOf(deleted),nodeIdsOf(primary))
const invalid=structuredClone(data);invalid.routes.find(r=>r.id==='victoria-1').curves[0][0][1]+=.001
assert(!validJunctions(invalid))
parse(fs.readFileSync(new URL('../src/studies/MapRouteNodeEditor.jsx',import.meta.url),'utf8'),{sourceType:'module',plugins:['jsx']})
console.log('PASS: bidirectional junction movement, seam wrapping, unaffected routes, stable IDs on insertion/deletion, mismatched-junction rejection, JSX syntax.')
