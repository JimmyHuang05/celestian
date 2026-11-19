import {nodesOf,nodeIdsOf,moveNode} from './route-node-geometry.js'

export function junctionMembers(data){
 const members=new Map()
 for(const route of data.routes)nodeIdsOf(route).forEach((id,index)=>{if(!members.has(id))members.set(id,[]);members.get(id).push({routeId:route.id,index})})
 return members
}

// A junction is one geographic point even when a route crosses the world seam.
export function applySharedRouteEdit(data,edited){
 const original=data.routes.find(r=>r.id===edited.id)
 if(!original)return data
 const ids=nodeIdsOf(edited),nodes=nodesOf(edited),oldIds=new Set(nodeIdsOf(original))
 const positions=new Map(ids.map((id,i)=>[id,nodes[i]]).filter(([id])=>oldIds.has(id)))
 return {...data,routes:data.routes.map(route=>{
  if(route.id===edited.id)return edited
  let next=route
  nodeIdsOf(route).forEach((id,i)=>{
   const p=positions.get(id);if(!p)return
   const old=nodesOf(next)[i],q=[p[0]+Math.round(old[0]-p[0]),p[1]]
   if(Math.hypot(old[0]-q[0],old[1]-q[1])>1e-12)next=moveNode(next,i,q,true)
  })
  return next
 })}
}

export function validJunctions(data){
 const points=new Map()
 for(const r of data.routes){
  if(!r.nodeIds)continue
  const nodes=nodesOf(r)
  if(r.nodeIds.length!==nodes.length||new Set(r.nodeIds).size!==r.nodeIds.length)return false
  for(let i=0;i<nodes.length;i++){
   const id=r.nodeIds[i],p=nodes[i]
   if(typeof id!=='string'||id.length>160||!id.length)return false
   const old=points.get(id)
   if(old){const dx=p[0]-old[0];if(Math.abs(dx-Math.round(dx))>1e-8||Math.abs(p[1]-old[1])>1e-8)return false}
   else points.set(id,p)
  }
 }
 return true
}
