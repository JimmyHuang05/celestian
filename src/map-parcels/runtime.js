import L from 'leaflet'
import { inside, segmentDistance } from './model.js'
const W = 2048, H = 1024, BIN = 32
export class ParcelRuntime {
  constructor(host, model, notify, inspect) {
    this.host = host; this.model = model; this.notify = notify; this.inspect = inspect
    this.options = { tool: 'move', unit: 'province', radius: 1, country: 1, grid: false, provinces: true, opacity: .48 }
    this.map = L.map(host, { crs: L.CRS.Simple, minZoom: -2, maxZoom: 5, zoomSnap: .25, zoomAnimation: false, attributionControl: false, maxBounds: [[-H-80,-80],[80,W+80]] })
    this.map.fitBounds([[-H,0],[0,W]])
    this.canvas = document.createElement('canvas'); this.canvas.className = 'parcel-canvas'; host.append(this.canvas)
    this.bins = new Map(); this.shapes = []; const edgeMap = new Map()
    for (const cell of model.data.cells) for (const shift of [-W, 0, W]) {
      const pts = cell.polygon.map(([x,y]) => [x+shift,y])
      const xs=pts.map(p=>p[0]), ys=pts.map(p=>p[1]), box=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]
      if (box[2] < 0 || box[0] > W) continue
      const shape = { cell, pts, box, center: [cell.center[0]+shift,cell.center[1]], path: new Path2D() }
      pts.forEach(([x,y],i)=> i ? shape.path.lineTo(x,y) : shape.path.moveTo(x,y)); shape.path.closePath()
      this.shapes.push(shape)
      for(let x=Math.floor(box[0]/BIN);x<=Math.floor(box[2]/BIN);x++) for(let y=Math.floor(box[1]/BIN);y<=Math.floor(box[3]/BIN);y++) {
        const key=`${x},${y}`; if(!this.bins.has(key))this.bins.set(key,new Set());this.bins.get(key).add(shape)
      }
      pts.forEach((a,i)=>{const b=pts[(i+1)%pts.length], key=[a.join(','),b.join(',')].sort().join('|')
        if(edgeMap.has(key))edgeMap.get(key).other=cell
        else edgeMap.set(key,{a,b,cell,other:null})
      })
    }
    this.edges=[...edgeMap.values()]
    this.smooth=[];this.fillDirty=true
    for(const line of model.data.boundaries||[])for(const shift of [-W,0,W]){
      const path=new Path2D(),p=line.pts
      for(let i=0;i<p.length;i+=2){if(i)path.lineTo(p[i]+shift,p[i+1]);else path.moveTo(p[i]+shift,p[i+1])}
      this.smooth.push({...line,path})
    }
    this.regionCell=new Map();for(const cell of model.data.cells)if(!this.regionCell.has(cell.province))this.regionCell.set(cell.province,cell)
    this.schedule=()=>{if(!this.frame)this.frame=requestAnimationFrame(()=>{this.frame=0;this.draw()})}
    this.map.on('move zoom resize', this.schedule)
    this.resize=new ResizeObserver(()=>this.map.invalidateSize());this.resize.observe(host)
    this.listeners=[]
    const on=(name,fn)=>{host.addEventListener(name,fn,true);this.listeners.push(()=>host.removeEventListener(name,fn,true))}
    const point=e=>{const p=this.map.mouseEventToLatLng(e);return [p.lng,-p.lat]}
    on('pointerdown',e=>{
      if(e.button!==0 || e.target.closest('.leaflet-control') || this.options.tool==='move')return
      e.preventDefault();e.stopPropagation();host.setPointerCapture(e.pointerId)
      const p=point(e)
      if(this.options.tool==='pick'){const c=this.hit(...p); if(c)this.inspect(c, true);return}
      this.drawing=true;this.last=p;this.model.begin();this.paint(p,p);this.schedule()
    })
    on('pointermove',e=>{
      const p=point(e);this.pointer=p
      if(this.drawing){e.preventDefault();e.stopPropagation();this.paint(this.last,p);this.last=p}
      else {const c=this.hit(...p);if(c?.id!==this.hover?.id){this.hover=c;this.inspect(c,false)}}
      this.schedule()
    })
    const finish=e=>{if(!this.drawing)return;this.drawing=false; if(host.hasPointerCapture(e.pointerId))host.releasePointerCapture(e.pointerId);if(this.model.end())this.notify();this.schedule()}
    on('pointerup',finish);on('pointercancel',finish);on('lostpointercapture',finish)
    on('pointerleave',()=>{if(!this.drawing){this.pointer=null;this.schedule()}})
    this.schedule()
  }
  setOptions(options){if(options.unit!==this.options.unit)this.fillDirty=true;Object.assign(this.options,options);this.options.tool==='move'?this.map.dragging.enable():this.map.dragging.disable();this.host.style.cursor=this.options.tool==='move'?'grab':'crosshair';this.schedule()}
  candidates(box){const set=new Set();for(let x=Math.floor(box[0]/BIN);x<=Math.floor(box[2]/BIN);x++)for(let y=Math.floor(box[1]/BIN);y<=Math.floor(box[3]/BIN);y++)for(const s of this.bins.get(`${x},${y}`)||[])set.add(s);return set}
  hit(x,y){if(x<0||x>=W||y<0||y>=H)return null;
    const data=this.model.data,r=data.regionRaster
    if(this.options.unit==='province'&&data.regionPixels){const px=Math.floor(((x+r.shift)%W+W)%W*r.width/W),py=Math.floor(y*r.height/H);return this.regionCell.get(data.regionPixels[py*r.width+px])||null}
    return [...this.candidates([x,y,x,y])].find(s=>inside(x,y,s.pts))?.cell||null}
  paint(a,b){
    this.fillDirty=true
    const o=this.options, r=o.radius/this.map.options.crs.scale(this.map.getZoom()), owner=o.tool==='erase'?0:o.country
    if(o.radius===1){const steps=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/1.5));for(let i=0;i<=steps;i++){const c=this.hit(a[0]+(b[0]-a[0])*i/steps,a[1]+(b[1]-a[1])*i/steps);if(c)this.model.paint(c,owner,o.unit)}}
    else {
      for(const s of this.candidates([Math.min(a[0],b[0])-r,Math.min(a[1],b[1])-r,Math.max(a[0],b[0])+r,Math.max(a[1],b[1])+r]))if(segmentDistance(s.center,a,b)<=r)this.model.paint(s.cell,owner,o.unit)
      const c=this.hit(...b);if(c)this.model.paint(c,owner,o.unit)
    }
  }
  setBase(url){this.base?.remove();this.base=L.imageOverlay(url,[[-H,0],[0,W]],{interactive:false}).addTo(this.map)}
  draw(){
    const size=this.map.getSize(),dpr=Math.min(devicePixelRatio||1,2), c=this.canvas,ctx=c.getContext('2d')
    if(c.width!==Math.round(size.x*dpr)||c.height!==Math.round(size.y*dpr)){c.width=Math.round(size.x*dpr);c.height=Math.round(size.y*dpr);c.style.width=size.x+'px';c.style.height=size.y+'px'}
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,size.x,size.y)
    const origin=this.map.latLngToContainerPoint([0,0]),scale=this.map.options.crs.scale(this.map.getZoom())
    ctx.translate(origin.x,origin.y);ctx.scale(scale,scale);ctx.save();ctx.beginPath();ctx.rect(0,0,W,H);ctx.clip()
    const box=[-origin.x/scale,-origin.y/scale,(size.x-origin.x)/scale,(size.y-origin.y)/scale],o=this.options,owners=this.model.draft.owners,colors=new Map(this.model.draft.countries.map(c=>[c.id,c.color]))
    const visible=this.candidates(box)
    ctx.globalAlpha=o.opacity
    const data=this.model.data
    if(data.regionPixels&&o.unit==='province'){
      if(this.fillDirty){
        const r=data.regionRaster
        if(!this.fillCanvas){this.fillCanvas=document.createElement('canvas');this.fillCanvas.width=r.width;this.fillCanvas.height=r.height}
        const groups=new Map();for(const cell of data.cells){let group=groups.get(cell.province);if(!group)groups.set(cell.province,group=new Map());const owner=owners[cell.id]||0;group.set(owner,(group.get(owner)||0)+1)}
        this.regionOwners=new Map([...groups].map(([id,g])=>[id,[...g].sort((a,b)=>b[1]-a[1])[0][0]]))
        this.mixedRegions=new Set([...groups].filter(([,g])=>g.size>1).map(([id])=>id))
        const rgba=new Map([...colors].map(([id,hex])=>[id,[parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16)]]))
        const image=new ImageData(r.width,r.height),px=image.data
        for(let i=0;i<data.regionPixels.length;i++){const region=data.regionPixels[i],color=this.mixedRegions.has(region)?null:rgba.get(this.regionOwners.get(region));if(color){px[i*4]=color[0];px[i*4+1]=color[1];px[i*4+2]=color[2];px[i*4+3]=255}}
        this.fillCanvas.getContext('2d').putImageData(image,0,0);this.fillDirty=false
      }
      for(const shift of [-W,0,W])ctx.drawImage(this.fillCanvas,shift-data.regionRaster.shift,0,W,H)
      for(const s of visible)if(this.mixedRegions.has(s.cell.province)&&owners[s.cell.id]){ctx.fillStyle=colors.get(owners[s.cell.id]);ctx.fill(s.path)}
    }else for(const s of visible){const id=owners[s.cell.id];if(id){ctx.fillStyle=colors.get(id);ctx.fill(s.path)}}
    ctx.globalAlpha=1
    if(o.grid&&scale>=1){ctx.strokeStyle='rgba(55,44,29,.23)';ctx.lineWidth=.55/scale;for(const s of visible)ctx.stroke(s.path)}
    ctx.lineJoin='round';ctx.lineCap='round'
    if(this.smooth.length&&o.unit==='province')for(const line of this.smooth){
      const border=(this.regionOwners?.get(line.left)||0)!==(this.regionOwners?.get(line.right)||0)
      const hover=this.hover&&o.tool!=='move'&&(line.left===this.hover.province||line.right===this.hover.province)
      if(!border&&!o.provinces&&!hover)continue
      ctx.strokeStyle=hover?'#fff0bf':border?'#443221':'rgba(68,50,33,.5)';ctx.lineWidth=(hover?2:border?1.6:.8)/scale;ctx.stroke(line.path)
    }
    else for(const e of this.edges){const {a,b,cell,other}=e;if(Math.max(a[0],b[0])<box[0]||Math.min(a[0],b[0])>box[2]||Math.max(a[1],b[1])<box[1]||Math.min(a[1],b[1])>box[3])continue
      const mine=owners[cell.id]||0, theirs=other?owners[other.id]||0:0, border=mine!==theirs, province=o.provinces&&other&&cell.province!==other.province
      if(!border&&!province)continue
      ctx.strokeStyle=border?'#443221':'rgba(68,50,33,.5)';ctx.lineWidth=(border?1.6:.8)/scale
      ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke()
    }
    if(this.hover&&o.tool!=='move'&&!(this.smooth.length&&o.unit==='province')){
      ctx.strokeStyle='#fff0bf';ctx.lineWidth=2/scale
      if(o.unit==='province'&&this.hover.province>=0){
        const region=this.hover.province
        ctx.beginPath()
        for(const e of this.edges)if((e.cell.province===region)!==(e.other?.province===region)){ctx.moveTo(...e.a);ctx.lineTo(...e.b)}
        ctx.stroke()
      }else for(const s of visible)if(s.cell.id===this.hover.id)ctx.stroke(s.path)
    }
    if(this.pointer&&['paint','erase'].includes(o.tool)&&o.radius>1){ctx.strokeStyle='#493c2a';ctx.lineWidth=1/scale;ctx.beginPath();ctx.arc(...this.pointer,o.radius/scale,0,Math.PI*2);ctx.stroke()}
    ctx.restore()
  }
  destroy(){cancelAnimationFrame(this.frame);this.resize.disconnect();this.listeners.forEach(fn=>fn());this.map.remove();this.canvas.remove()}
}
