import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import '../fonts/index.css'
import { migratedMarkers, migratedLabels } from '../map-migrated-resources.js'
import { stableImageOverlay, stableSvgOverlay } from '../map-stable-svg.js'
import { attachLabelDisplay } from '../map-labels.js'
import './map-celestial-study.css'

const root=document.querySelector('#atlas-study')
const paths={search:'m20 20-5-5M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0',plus:'M12 5v14M5 12h14',minus:'M5 12h14',close:'m6 6 12 12M6 18 18 6',layers:'m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5',reset:'M4 10a8 8 0 1 1 1 8M4 4v6h6',globe:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18Z'}
const icon=(n)=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[n]}"/></svg>`
const compass=`<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="39"/><circle cx="50" cy="50" r="34" stroke-dasharray="1 4"/><path d="M50 8 56 44 92 50 56 56 50 92 44 56 8 50 44 44Z"/><path d="M50 8V92M8 50H92M24 24 76 76M76 24 24 76"/><path d="M50 17 50 50 43 43Z" fill="currentColor"/><circle cx="50" cy="50" r="3"/></svg>`
root.innerHTML=`<main class="secret-atlas"><div id="study-map" aria-label="海陆图志，可拖动与缩放"></div><div class="atlas-grain" aria-hidden="true"></div>
<div class="instrument-frame" aria-hidden="true"><i></i><i></i><i></i><i></i><div class="frame-ticks top"></div><div class="frame-ticks bottom"></div><div class="frame-ticks left"></div><div class="frame-ticks right"></div></div>
<header class="atlas-index"><div class="index-heading"><span class="index-seal">${compass}</span><div><p class="eyebrow">CELESTIAN · ATLAS</p><h1>海陆图志</h1><p class="index-subtitle">山海有界，未知无垠</p></div><span class="plate-number">VII</span></div><form class="atlas-search" role="search">${icon('search')}<input aria-label="搜索地点" placeholder="寻找一处坐标…" autocomplete="off"><kbd>/</kbd></form><div class="search-results" hidden></div></header>
<div class="top-actions"><button class="round-button" data-action="reset" title="回到全图" aria-label="回到全图">${icon('reset')}</button><a class="round-button" href="/" title="返回主页" aria-label="返回主页">${icon('close')}</a></div>
<aside class="atlas-tools" aria-label="地图工具"><button class="round-button" data-action="layers" aria-expanded="false" aria-controls="layer-menu" title="图层" aria-label="图层">${icon('layers')}</button><span class="tool-divider"></span><button class="round-button" data-action="plus" title="放大" aria-label="放大">${icon('plus')}</button><button class="round-button" data-action="minus" title="缩小" aria-label="缩小">${icon('minus')}</button><span class="tool-divider"></span><button class="round-button" data-action="reset" title="全图" aria-label="全图">${icon('globe')}</button></aside>
<section id="layer-menu" class="atlas-layer-menu" aria-label="图层选择" hidden><p class="eyebrow">CHART LAYERS</p><h2>图志层次</h2><label><input type="checkbox" data-layer="symbols" checked><span>星仪测绘</span><small>CELESTIAL</small></label><label><input type="checkbox" data-layer="points" checked><span>地点坐标</span><small>LOCATIONS</small></label><label><input type="checkbox" data-layer="labels" checked><span>地理名称</span><small>TOPONYMS</small></label></section>
<div class="chart-signature"><div class="north-compass"><b>N</b>${compass}</div><div><p class="eyebrow">TERRA · MARE · SIDERA</p><p class="signature-quote">Beyond the known shores.</p><span>循星而行，越过已知的海岸。</span></div></div>
<section class="place-dossier" aria-label="地点档案" hidden><button class="dossier-close" aria-label="关闭地点档案">${icon('close')}</button><p class="eyebrow">LOCUS / 地点档案</p><h2></h2><p class="foreign-name"></p><span class="place-type"></span><p class="place-description"></p><p class="place-coordinates"></p></section>
<div class="study-error" role="alert" hidden>地图暂时未能展开。<button onclick="location.reload()">重试</button></div>
<footer class="atlas-colophon"><span>CELESTIAN</span><span class="colophon-motto">OMNIA SUB OCULO <b>✦</b> 万象皆在凝视之中</span><output class="coordinate-readout">—</output></footer></main>`

// Fixed print grain; it never intercepts the map or controls.
const grain=document.createElement('canvas');grain.width=700;grain.height=700
const ctx=grain.getContext('2d'),pixels=ctx.createImageData(700,700)
let seed=73499
const random=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
for(let i=0;i<pixels.data.length;i+=4){const c=random()>.5?255:0;pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=c;pixels.data[i+3]=random()*24}
ctx.putImageData(pixels,0,0);root.querySelector('.atlas-grain').style.backgroundImage=`url(${grain.toDataURL()})`
const ns='http://www.w3.org/2000/svg',controller=new AbortController()
let map,extent,pointGroup,labelLayer,seaSvg,labelDisplay,selectedMarker,rows=[]
const $=s=>root.querySelector(s)
function svgNode(markup){return new DOMParser().parseFromString(markup,'image/svg+xml').documentElement}
function star(x,y,r=6){return `<path d="M${x} ${y-r}Q${x+1} ${y-1} ${x+r} ${y}Q${x+1} ${y+1} ${x} ${y+r}Q${x-1} ${y+1} ${x-r} ${y}Q${x-1} ${y-1} ${x} ${y-r}Z" fill="#d4c29b"/>`}
function instrument(x,y,r){let ticks='';for(let a=0;a<360;a+=5){const t=a*Math.PI/180,rr=r-(a%30===0?9:a%10===0?5:2);ticks+=`<path d="M${x+rr*Math.cos(t)} ${y+rr*Math.sin(t)}L${x+r*Math.cos(t)} ${y+r*Math.sin(t)}"/>`}
return `<g fill="none" stroke="#d2c3a3" stroke-width=".6" opacity=".36"><circle cx="${x}" cy="${y}" r="${r}" stroke-dasharray="${r*2.5} 20 ${r} 32"/><circle cx="${x}" cy="${y}" r="${r-13}" opacity=".55"/><circle cx="${x}" cy="${y}" r="${r*.58}" stroke-dasharray="1 6"/>${ticks}<path d="M${x-r-45} ${y}H${x+r+45}M${x} ${y-r-55}V${y+r+55}" opacity=".55"/><path d="M${x-r*.8} ${y+r*.8}L${x+r*.8} ${y-r*.8}"/>${star(x,y,12)}${star(x,y-r,5)}<circle cx="${x+r}" cy="${y}" r="3" fill="#d2c3a3"/></g>`}
async function oceanArt(geometry){const parsed=svgNode(geometry),shape=parsed.querySelector('defs path').outerHTML.replaceAll('mapplus-land-shape','study-land-shape'),uses=[...parsed.querySelectorAll('.mapplus-coast-outline use')].map(e=>e.outerHTML.replaceAll('mapplus-land-shape','study-land-shape')).join('')
const svg=svgNode(`<svg xmlns="${ns}" viewBox="0 0 2048 1024"><defs>${shape}<mask id="study-sea" maskUnits="userSpaceOnUse" x="0" y="0" width="2048" height="1024"><rect width="2048" height="1024" fill="white"/><g fill="black">${uses}</g></mask><linearGradient id="sea-tone" x2=".8" y2="1"><stop stop-color="#485a72"/><stop offset="1" stop-color="#313f5d"/></linearGradient></defs><g mask="url(#study-sea)"><rect width="2048" height="1024" fill="url(#sea-tone)"/><g class="sea-instruments">${instrument(1100,390,270)}${instrument(1670,870,200)}<g fill="none" stroke="#cbb990" stroke-width=".5" opacity=".16"><path d="M0 512H2048M0 256H2048M0 768H2048" stroke-dasharray="2 8"/><path d="M650 0 1670 1024M830 1024 1400 0"/></g><g opacity=".25">${Array.from({length:110},()=>star(random()*2048,random()*1024,random()*1.5+.5)).join('')}</g><g fill="#d9c9a6" opacity=".45" font-family="Georgia,serif" font-size="6" letter-spacing="2"><text x="1100" y="687" text-anchor="middle">MARE · INCOGNITUM</text><text x="1435" y="913">SIDERA DUCUNT</text></g></g><g fill="none" stroke="#cfbea0" stroke-width="5" opacity=".12">${uses}</g><g fill="none" stroke="#cdbb95" stroke-width=".7" opacity=".65">${uses}</g></g></svg>`)
// The same coast determines label contrast, rather than guessing from a place name.
const maskSvg=`<svg xmlns="${ns}" width="2048" height="1024" viewBox="0 0 2048 1024"><defs>${shape}</defs><g fill="white">${uses}</g></svg>`
const url=URL.createObjectURL(new Blob([maskSvg],{type:'image/svg+xml'})),im=new Image();im.src=url;await im.decode()
const c=document.createElement('canvas');c.width=2048;c.height=1024;const cx=c.getContext('2d',{willReadFrequently:true});cx.drawImage(im,0,0);URL.revokeObjectURL(url)
return {svg,isLand:(x,y)=>cx.getImageData(Math.max(0,Math.min(2047,Math.round(x))),Math.max(0,Math.min(1023,Math.round(y))),1,1).data[3]>127}}

async function start(){const metadata=await fetch('/mapplus/manifest.json').then(r=>r.json()),scale=2**metadata.maxZoom
extent=L.latLngBounds([[-metadata.height/scale,0],[0,metadata.width/scale]])
map=L.map('study-map',{crs:L.CRS.Simple,zoomControl:false,attributionControl:false,zoomSnap:0,zoomDelta:.5,minZoom:0,maxZoom:5.3,maxBounds:extent,maxBoundsViscosity:1,zoomAnimation:!matchMedia('(prefers-reduced-motion: reduce)').matches})
for(const [name,z] of [['paperTerrain',200],['mysticSea',230],['atlasLabels',450]]){map.createPane(name).style.zIndex=z;map.getPane(name).style.pointerEvents='none'}
function fit(){map.setMinZoom(0);map.setView(extent.getCenter(),map.getBoundsZoom(extent,true),{animate:false});map.setMinZoom(map.getZoom())}
fit();new ResizeObserver(()=>{map.invalidateSize();fit()}).observe($('#study-map'))
const image=new Image();image.src=metadata.terrainUrl;await image.decode()
stableImageOverlay(L,image,extent,{pane:'paperTerrain',className:'study-terrain',interactive:false}).addTo(map)
const pyramid=metadata.terrainPyramid
const terrain=L.tileLayer(pyramid.url,{pane:'paperTerrain',tileSize:metadata.width/pyramid.width*pyramid.tileSize,minNativeZoom:pyramid.minZoom,maxNativeZoom:pyramid.maxZoom,maxZoom:5.3,bounds:extent,noWrap:true,keepBuffer:1,updateWhenIdle:true,updateWhenZooming:false,className:'study-terrain'})
const initTile=terrain._initTile
terrain._initTile=function(tile){initTile.call(this,tile);const size=this.getTileSize();tile.style.width=`${size.x+1}px`;tile.style.height=`${size.y+1}px`}
terrain.addTo(map)
const [geometry,markerRows,labelData]=await Promise.all([fetch(metadata.coastalGeometryUrl).then(r=>r.text()),migratedMarkers(controller.signal),migratedLabels(metadata,controller.signal)])
const ocean=await oceanArt(geometry);seaSvg=ocean.svg
stableSvgOverlay(L,seaSvg,extent,{pane:'mysticSea',interactive:false}).addTo(map)
const [labels,index]=labelData
for(const g of labels.querySelectorAll('[data-map-text]')){const xy=g.getAttribute('transform').match(/translate\(([^ ]+) ([^)]+)\)/);const land=ocean.isLand(Number(xy[1])/metadata.width*2048,Number(xy[2])/metadata.height*1024);g.setAttribute('fill',land?'#344765':'#e5ddc8');g.style.opacity=land?'.88':'.9';g.classList.add(land?'land-label':'sea-label')}
labelLayer=stableSvgOverlay(L,labels,extent,{pane:'atlasLabels',interactive:false}).addTo(map)
labelDisplay=attachLabelDisplay(map,labels,index,metadata)
rows=markerRows;pointGroup=L.layerGroup().addTo(map)
for(const row of rows){const pos=[-metadata.height*(1-row.lat/5200)/scale,metadata.width*row.lng/10800/scale]
row._position=pos
const marker=L.marker(pos,{icon:L.divIcon({className:'atlas-location',html:'<span></span>',iconSize:[20,20],iconAnchor:[10,10]}),title:row.title,keyboard:true}).addTo(pointGroup)
row._marker=marker;marker.on('click',()=>openPlace(row));marker.bindTooltip(row.title,{direction:'top',offset:[0,-9],className:'atlas-tooltip'})}
function spaceMarkers(){const occupied=[];for(const row of rows){const el=row._marker.getElement();if(!el)continue;const p=map.latLngToContainerPoint(row._position),visible=!occupied.some(q=>p.distanceTo(q)<24);el.style.display=visible?'':'none';if(visible)occupied.push(p)}}
map.on('zoomend moveend',spaceMarkers);spaceMarkers()
map.on('mousemove',e=>{const lng=e.latlng.lng/(metadata.width/scale)*360-180,lat=90+e.latlng.lat/(metadata.height/scale)*180;$('.coordinate-readout').textContent=`${Math.abs(lat).toFixed(1)}° ${lat>=0?'N':'S'}  /  ${Math.abs(lng).toFixed(1)}° ${lng>=0?'E':'W'}`})
$('.coordinate-readout').textContent='90° N — 90° S'
window.__celestialAtlasStudy={map,fit,rows}
root.dataset.ready='true'
}
function openPlace(row){selectedMarker?.getElement()?.classList.remove('is-selected');selectedMarker=row._marker;selectedMarker?.getElement()?.classList.add('is-selected');const dossier=$('.place-dossier');dossier.hidden=false;dossier.querySelector('h2').textContent=row.title;dossier.querySelector('.foreign-name').textContent=row.foreign_title||'';dossier.querySelector('.place-type').textContent=row.type||'地点';dossier.querySelector('.place-description').textContent=row.description||'这处坐标已收录于海陆图志。';dossier.querySelector('.place-coordinates').textContent=`LOCUS / ${String(rows.indexOf(row)+1).padStart(3,'0')}`;$('.search-results').hidden=true}
function closeDossier(){$('.place-dossier').hidden=true;selectedMarker?.getElement()?.classList.remove('is-selected');selectedMarker=null}
$('.dossier-close').onclick=closeDossier
root.addEventListener('click',e=>{const action=e.target.closest('[data-action]')?.dataset.action;if(!action||!map)return;if(action==='plus')map.zoomIn(.5);if(action==='minus')map.zoomOut(.5);if(action==='reset'){window.__celestialAtlasStudy.fit();closeDossier()}if(action==='layers'){const panel=$('#layer-menu');panel.hidden=!panel.hidden;$('[data-action="layers"]').setAttribute('aria-expanded',String(!panel.hidden))}})
root.addEventListener('change',e=>{const layer=e.target.dataset.layer,on=e.target.checked;if(layer==='symbols'&&seaSvg)seaSvg.querySelector('.sea-instruments').style.display=on?'':'none';if(layer==='points'&&pointGroup){if(on)pointGroup.addTo(map);else map.removeLayer(pointGroup)}if(layer==='labels'&&labelLayer){if(on)labelLayer.addTo(map);else map.removeLayer(labelLayer)}})
function search(){const q=$('input[aria-label="搜索地点"]').value.trim().toLowerCase(),list=$('.search-results');list.replaceChildren();list.hidden=!q;if(!q)return;const matches=rows.filter(r=>(r.title+' '+(r.foreign_title||'')).toLowerCase().includes(q)).slice(0,7);if(!matches.length){list.textContent='未找到这处坐标';return}for(const row of matches){const b=document.createElement('button'),name=document.createElement('span'),type=document.createElement('small');name.textContent=row.title;type.textContent=row.type||'地点';b.append(name,type);b.onclick=()=>{map.setView(row._position,Math.max(map.getZoom(),3.5));openPlace(row)};list.append(b)}}
$('.atlas-search').onsubmit=e=>{e.preventDefault();$('.search-results button')?.click()}
$('input[aria-label="搜索地点"]').oninput=search
document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeDossier();$('.search-results').hidden=true;$('#layer-menu').hidden=true;$('[data-action="layers"]').setAttribute('aria-expanded','false')}if(e.key==='/'&&e.target.tagName!=='INPUT'){e.preventDefault();$('input[aria-label="搜索地点"]').focus()}})
start().catch(e=>{console.error(e);$('.study-error').hidden=false})
