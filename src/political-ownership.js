import { traceContours } from './map-painter/parcel-contours.js'

// A single integer owner per pixel: paint replaces ownership, including lakes.
export function paintOwnership(labels, width, height, stroke, countryIDs) {
  const scale = width / 2048, radius = stroke.size * scale / 2
  const owner = stroke.country === null ? 0 : countryIDs.get(stroke.country)
  if (owner === undefined) throw Error('笔画引用了不存在的国家')
  const points = stroke.points.map(([x,y]) => [x * scale, y * scale])
  for (let i = 0; i < points.length; i++) {
    const a = points[Math.max(0,i-1)], b = points[i], dx = b[0]-a[0], dy = b[1]-a[1], length2 = dx*dx+dy*dy
    const left = Math.max(0,Math.floor(Math.min(a[0],b[0])-radius)), right = Math.min(width-1,Math.ceil(Math.max(a[0],b[0])+radius))
    const top = Math.max(0,Math.floor(Math.min(a[1],b[1])-radius)), bottom = Math.min(height-1,Math.ceil(Math.max(a[1],b[1])+radius))
    for (let y=top;y<=bottom;y++) for(let x=left;x<=right;x++) {
      const t = length2 ? Math.max(0,Math.min(1,((x+.5-a[0])*dx+(y+.5-a[1])*dy)/length2)) : 0
      if ((x+.5-a[0]-t*dx)**2+(y+.5-a[1]-t*dy)**2<=radius*radius) labels[y*width+x]=owner
    }
  }
}

export function ownershipGeometry(labels,width,height,countries,peninsula) {
  const scale=width/2048, stride=width+1
  const area=new Float64Array(countries.length+1), penArea=new Float64Array(countries.length+1)
  let peninsulaTotal=0
  const path = () => {
    const parts=[]
    return {parts,moveTo:(x,y)=>parts.push(`M${+(x/scale).toFixed(3)} ${+(y/scale).toFixed(3)}`),lineTo:(x,y)=>parts.push(`L${+(x/scale).toFixed(3)} ${+(y/scale).toFixed(3)}`),closePath:()=>parts.push('Z')}
  }
  const contours=traceContours(width,height,add=>{
    for(let y=0;y<height;y++) {
      const weight=Math.cos(((y+.5)/height-.5)*Math.PI)/(scale*scale)
      for(let x=0;x<width;x++) {
        const i=y*width+x, owner=labels[i], id=y*stride+x
        area[owner]+=weight
        if(peninsula?.[i]) {peninsulaTotal+=weight;penArea[owner]+=weight}
        const left=x?labels[i-1]:0, top=y?labels[i-width]:0
        if(owner!==top)add(id,id+1,owner||-1,top||-1,0)
        if(owner!==left)add(id,id+stride,left||-1,owner||-1,1)
        if(x===width-1&&owner)add(id+1,id+stride+1,owner,-1,1)
        if(y===height-1&&owner)add(id+stride,id+stride+1,-1,owner,0)
      }
    }
  },path,{drawBorders:true,smoothingPasses:4,maxDisplacement:.55})
  const assigned=area.slice(1).reduce((sum,a)=>sum+a,0)
  return {
    paths:Object.fromEntries(countries.map((row,i)=>[row.region_id,contours.outline(i+1)?.parts.join('')||''])),
    borders:contours.borders.parts.join(''),
    stats:Object.fromEntries(countries.map((row,i)=>[row.region_id,{area:area[i+1],assignedShare:assigned?area[i+1]/assigned:0,peninsulaShare:peninsulaTotal?penArea[i+1]/peninsulaTotal:0}])),
  }
}
