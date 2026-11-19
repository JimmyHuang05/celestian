import {useEffect,useRef,useState} from 'react'
import L from 'leaflet'
import {stableSvgOverlay} from '../map-stable-svg.js'
import {routePath,validRoutes} from './route-curves.js'
import {routeCurves,curvePoint,insertNode,moveNode,deleteNode,withCurves,nodeIdsOf} from './route-node-geometry.js'
import {applySharedRouteEdit,junctionMembers,validJunctions} from './route-junctions.js'
import useProjectRoutes from './use-project-routes.js'
import './route-node-editor.css'

export default function MapRouteNodeEditor({viewer}){
 const {data,replace,status,ready,retry}=useProjectRoutes()
 const [active,setActive]=useState(''),[adding,setAdding]=useState(false),[history,setHistory]=useState([]),[notice,setNotice]=useState(''),[mask,setMask]=useState(null)
 const latest=useRef(data);latest.current=data
 const id=active||data.routes[0]?.id
 function commit(next){if(!validRoutes(next)||!validJunctions(next)){setNotice('节点超出范围或共用交汇点不一致，请调整。');return}setHistory(h=>[...h.slice(-29),latest.current]);latest.current=next;replace(next)}
 function update(r){commit(applySharedRouteEdit(latest.current,r))}
 useEffect(()=>{let alive=true;const img=new Image();img.onload=()=>{const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0);if(alive)setMask({pixels:ctx.getImageData(0,0,c.width,c.height).data,w:c.width,h:c.height})};img.onerror=()=>setNotice('避陆检查图未载入，请暂勿确认航线。');img.src='/map-cotton-study/route-land-mask.png';return()=>{alive=false}},[])
 useEffect(()=>{
  if(!viewer)return
  const {map,bounds,metadata:m}=viewer,ns='http://www.w3.org/2000/svg'
  const pane=map.getPane('routeNodeLines')||map.createPane('routeNodeLines');pane.style.zIndex='465';pane.style.pointerEvents='none'
  const hp=map.getPane('routeNodeHandles')||map.createPane('routeNodeHandles');hp.style.zIndex='650'
  const svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox',`0 0 ${m.width} ${m.height}`)
  const ll=([x,y])=>L.latLng(bounds.getNorth()-y*(bounds.getNorth()-bounds.getSouth()),bounds.getWest()+x*(bounds.getEast()-bounds.getWest()))
  const xy=p=>[(p.lng-bounds.getWest())/(bounds.getEast()-bounds.getWest()),Math.max(0,Math.min(1,(bounds.getNorth()-p.lat)/(bounds.getNorth()-bounds.getSouth())))]
  const wraps=r=>{const cs=routeCurves(r),out=[0];if(cs.some(c=>c.some(p=>p[0]<0)))out.push(1);if(cs.some(c=>c.some(p=>p[0]>1)))out.push(-1);return out}
  const elements=new Map();let frame=0,dragging=false
  const isLand=([x,y])=>mask&&mask.pixels[(Math.min(mask.h-1,Math.max(0,Math.round(y*mask.h)))*mask.w+Math.floor(((x%1)+1)%1*mask.w))*4]>127
  function draw(r){
   const cs=routeCurves(r);let red='',collision=false
   for(const c of cs){const n=Math.max(12,Math.ceil(c.slice(1).reduce((s,p,i)=>s+Math.hypot((p[0]-c[i][0])*2048,(p[1]-c[i][1])*1024),0)*2));let pre=c[0];for(let j=1;j<=n;j++){const p=curvePoint(c,j/n);if(isLand(p)||isLand(pre)){red+=`M${pre[0]*m.width} ${pre[1]*m.height}L${p[0]*m.width} ${p[1]*m.height}`;collision=true}pre=p}}
   for(const {path,warn} of elements.get(r.id)||[]){path.setAttribute('d',routePath(r.points,m.width,m.height,r.smooth,cs,r.id===id?[]:r.hiddenCurves));warn.setAttribute('d',red)}
   if(r.id===id)setNotice(collision?'红色部分穿陆，请拖动节点避开。':mask?'':'正在载入避陆检查…')
  }
  for(const r of data.routes){const refs=[];for(const offset of wraps(r)){const g=document.createElementNS(ns,'g');g.setAttribute('transform',`translate(${offset*m.width})`);const path=document.createElementNS(ns,'path'),warn=document.createElementNS(ns,'path');for(const p of [path,warn]){p.setAttribute('fill','none');p.setAttribute('stroke-linejoin','round');g.append(p)}path.setAttribute('stroke',r.id===id?'#795a32':'#8e7249');path.setAttribute('stroke-width',String(17*m.width/21600));path.setAttribute('opacity',r.id===id?'1':'.6');warn.setAttribute('stroke','#bc4435');warn.setAttribute('stroke-width',String(22*m.width/21600));svg.append(g);refs.push({path,warn})}elements.set(r.id,refs);draw(r)}
  const overlay=stableSvgOverlay(L,svg,bounds,{pane:'routeNodeLines',interactive:false}).addTo(map)
  const route=data.routes.find(r=>r.id===id),handles=[],junctions=junctionMembers(data)
  const cs=route?routeCurves(route):[],nodes=cs.length?[cs[0][0],...cs.map(c=>c[3])]:route?.points||[]
  if(route)for(const offset of wraps(route))nodes.forEach((p,i)=>{
   if(p[0]+offset<0||p[0]+offset>1)return
   const shared=(junctions.get(nodeIdsOf(route)[i])?.length||0)>1
   const h=L.marker(ll([p[0]+offset,p[1]]),{pane:'routeNodeHandles',draggable:true,bubblingMouseEvents:false,icon:L.divIcon({className:`route-node${shared?' route-node-shared':''}`,html:'',iconSize:[12,12],iconAnchor:[6,6]}),title:shared?'共用交汇点 · 拖动时相连航线一起更新':`节点 ${i+1} · 拖动调整，右键删除`}).addTo(map)
   const position=()=>{const q=xy(h.getLatLng());return [Math.max(-1,Math.min(2,q[0]-offset)),q[1]]}
   h.on('dragstart',()=>{dragging=true});h.on('drag',()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{const next=applySharedRouteEdit(data,moveNode(route,i,position()));next.routes.forEach((r,j)=>{if(r!==data.routes[j])draw(r)})})})
   h.on('dragend',()=>{cancelAnimationFrame(frame);update(moveNode(route,i,position()));setTimeout(()=>{dragging=false},0)})
   h.on('contextmenu',e=>{L.DomEvent.stop(e.originalEvent);if(shared){setNotice('这是共用交汇点，可拖动调整，不能直接删除。');return}if(nodes.length<=2){setNotice('一条航线至少保留两个节点。');return}update(deleteNode(route,i))})
   h.on('click',e=>L.DomEvent.stop(e.originalEvent));handles.push(h)
  })
  function click(e){
   if(dragging||!ready)return
   if(adding&&route){const p=xy(e.latlng);if(p[0]<0||p[0]>1)return;const old=routeCurves(route);if(!route.points.length)update({...route,points:[p]});else {const points=old.length?[old[0][0],...old.map(c=>c[3]),p]:[route.points[0],p];if(points.length>300)return;update(withCurves(route,routeCurves({...route,curves:undefined,points})))}return}
   const mouse=map.latLngToContainerPoint(e.latlng);let best=null
   for(const r of data.routes)for(const offset of wraps(r))routeCurves(r).forEach((c,i)=>{const n=Math.max(20,Math.ceil(c.slice(1).reduce((s,p,k)=>s+map.latLngToContainerPoint(ll(p)).distanceTo(map.latLngToContainerPoint(ll(c[k]))),0)/4));for(let j=0;j<=n;j++){const t=j/n,p=curvePoint(c,t),d=mouse.distanceTo(map.latLngToContainerPoint(ll([p[0]+offset,p[1]])));if(d<10&&(!best||d<best.d))best={r,i,t,d}}})
   if(!best)return
   if(best.r.id!==id){setActive(best.r.id);return}
   if(best.t<.015||best.t>.985)return
   if(routeCurves(best.r).length>=299){setNotice('此航线节点已达上限。');return}update(insertNode(best.r,best.i,best.t))
  }
  map.on('click',click);map.getContainer().classList.add('route-node-editing')
  return()=>{cancelAnimationFrame(frame);map.off('click',click);handles.forEach(h=>h.remove());overlay.remove();map.getContainer().classList.remove('route-node-editing')}
 },[viewer,data,id,adding,mask,ready])
 return <section className="route-node-toolbar" aria-label="航线编辑">
  <div><select aria-label="选择航线" value={id||''} onChange={e=>{setActive(e.target.value);setAdding(false)}}>{data.routes.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select>
  <button disabled={!ready||data.routes.length>=100} onClick={()=>{const r={id:crypto.randomUUID(),name:`新航线 ${data.routes.length+1}`,points:[],smooth:1};commit({...data,routes:[...data.routes,r]});setActive(r.id);setAdding(true)}}>新建</button>
  {adding&&<button onClick={()=>setAdding(false)}>完成加点</button>}
  <button disabled={!history.length} onClick={()=>{const previous=history.at(-1);setHistory(h=>h.slice(0,-1));replace(previous);setAdding(false)}}>撤销</button><a href="/mapplus">返回地图</a></div>
  <p>{adding?'点击地图放置节点，完成后可继续拖动。':'点线加点 · 拖点调整 · 右键删点'} <span role="status">{[notice,status].filter(Boolean).join(' · ')}</span></p>
  {status.includes('失败')||status.includes('另一浏览器')||status.includes('过期')?<button onClick={retry}>{status} · 重试保存</button>:null}
 </section>
}
