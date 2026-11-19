import { cleanDraft } from './model.js'

// Cancel shared cell edges so the country outline never shows internal hexagons.
export function countryLoops(cells, owners, country) {
  const edges = new Map(), key = p => p.join(',')
  for (const cell of cells) {
    if (owners[cell.id] !== country) continue
    cell.polygon.forEach((a, i, pts) => {
      const b = pts[(i + 1) % pts.length], id = [key(a), key(b)].sort().join('|')
      if (edges.has(id)) edges.delete(id); else edges.set(id, [a, b])
    })
  }
  const adjacent = new Map()
  for (const [id, edge] of edges) for (const p of edge) {
    const k = key(p); if (!adjacent.has(k)) adjacent.set(k, [])
    adjacent.get(k).push(id)
  }
  const loops = []
  while (edges.size) {
    const [id, [a, b]] = edges.entries().next().value
    edges.delete(id); const points = [a, b]; let end = b
    while (key(end) !== key(a)) {
      const next = adjacent.get(key(end))?.find(id => edges.has(id))
      if (!next) break
      const edge = edges.get(next); edges.delete(next)
      end = key(edge[0]) === key(end) ? edge[1] : edge[0]; points.push(end)
    }
    loops.push(points)
  }
  return loops
}

// Trace the same terrain-shaped province raster used by the painting page.
// The raster excludes oceans/lakes; cell centres alone cannot define a coast.
export function provinceLoops(data, pixels, owners) {
  const { width: w, height: h, shift } = data.regionRaster
  const votes = new Map(), ownership = new Map()
  for (const cell of data.cells) {
    if (!votes.has(cell.province)) votes.set(cell.province, new Map())
    const v = votes.get(cell.province), owner = owners[cell.id] || 0
    v.set(owner, (v.get(owner) || 0) + 1)
  }
  for (const [id, v] of votes) if (id >= 0 && v.size === 1) ownership.set(id, v.keys().next().value)
  const edges = new Map(), stride = w + 1
  const add = (country, a, b) => {
    if (!country) return
    if (!edges.has(country)) edges.set(country, new Map())
    const group = edges.get(country)
    if (!group.has(a)) group.set(a, [])
    group.get(a).push(b)
  }
  const at = (x,y) => x < 0 || x >= w || y < 0 || y >= h ? 0 : ownership.get(pixels[y*w+x]) || 0
  for (let y=0;y<h;y++) for (let x=0;x<w;x++) {
    const c = at(x,y); if (!c) continue
    const a=y*stride+x, b=a+1, d=a+stride, e=d+1
    if(at(x,y-1)!==c)add(c,a,b)
    if(at(x+1,y)!==c)add(c,b,e)
    if(at(x,y+1)!==c)add(c,e,d)
    if(at(x-1,y)!==c)add(c,d,a)
  }
  const result = new Map()
  for (const [country, group] of edges) {
    const loops=[]
    while(group.size) {
      const start=group.keys().next().value, pts=[]; let next=start
      do {
        pts.push([next%stride*2048/w-shift,Math.floor(next/stride)*1024/h])
        const ends=group.get(next); if(!ends)break
        const end=ends.pop();if(!ends.length)group.delete(next);next=end
      } while(next!==start)
      if(pts.length<3)continue
      // Remove straight pixel runs, then soften only the half-pixel steps.
      const simple=pts.filter((p,i)=>{const a=pts[(i+pts.length-1)%pts.length],b=pts[(i+1)%pts.length];return (p[0]-a[0])*(b[1]-p[1])!==(p[1]-a[1])*(b[0]-p[0])})
      const smooth=[]
      simple.forEach((p,i)=>{const q=simple[(i+1)%simple.length];smooth.push([p[0]*.75+q[0]*.25,p[1]*.75+q[1]*.25],[p[0]*.25+q[0]*.75,p[1]*.25+q[1]*.75])})
      for(const dx of [-2048,0,2048]) {
        const moved=smooth.map(([x,y])=>[x+dx,y])
        if(moved.some(([x])=>x>=0&&x<=2048))loops.push(moved)
      }
    }
    result.set(country,loops)
  }
  // As in the editor, a partly painted province retains its individual cells.
  const partial = data.cells.filter(cell => owners[cell.id] && !ownership.has(cell.province))
  for (const country of new Set(partial.map(cell => owners[cell.id]))) {
    const loops = result.get(country) || []
    for (const points of countryLoops(partial, owners, country)) for (const dx of [-2048,0,2048]) {
      const moved = points.map(([x,y]) => [x+dx,y])
      if (moved.some(([x]) => x >= 0 && x <= 2048)) loops.push(moved)
    }
    result.set(country, loops)
  }
  return result
}

export async function migratedTerritories(meta, signal) {
  const get = async url => { const r = await fetch(url, { signal, cache: 'no-store' }); if (!r.ok) throw Error(url); return r.json() }
  const [data, legacy, remote] = await Promise.all([
    get('/mapplus/parcels/cells.json'), get('/map/world-240705-base-v2/legacy-region-metadata.json'),
    get('/__mapplus/parcel-draft').catch(() => get('/mapplus/parcels/draft.json')).catch(() => ({ draft: null })),
  ])
  let local = null
  try { local = cleanDraft(JSON.parse(localStorage.getItem('celestian-parcel-draft-v1')), data) } catch {}
  const shared = remote.draft ? cleanDraft(remote.draft, data) : null
  const draft = local && (!shared || local.updatedAt > shared.updatedAt) ? local : shared
  const response = await fetch(data.regionRaster.url, { signal })
  if (!response.ok) throw Error('州界数据加载失败')
  const pixels = new Int16Array(await response.arrayBuffer())
  if (pixels.length !== data.regionRaster.width * data.regionRaster.height) throw Error('州界数据不完整')
  const shapes = provinceLoops(data, pixels, draft?.owners || {})
  const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('viewBox', `0 0 ${meta.width} ${meta.height}`)
  const coastResponse = await fetch(meta.vectorLayers.rivers.url, { signal })
  if (!coastResponse.ok) throw Error('陆地裁切轮廓加载失败')
  const coast = new DOMParser().parseFromString(await coastResponse.text(), 'image/svg+xml')
  const land = coast.querySelector('#river-land')
  if (!land) throw Error('缺少陆地裁切轮廓')
  const defs=document.createElementNS(ns,'defs'),clip=document.createElementNS(ns,'clipPath')
  clip.id='parcel-land-clip';clip.setAttribute('clipPathUnits','userSpaceOnUse')
  for(const dx of [-2048,0,2048]) {
    // clipPath accepts geometry directly; a nested g can produce an empty
    // clipping/hit-test region in Chromium even though the path has a bbox.
    for(const child of land.children) {
      const shape=document.importNode(child,true)
      shape.setAttribute('transform',`scale(${meta.width/2048} ${meta.height/1024}) translate(${dx-data.regionRaster.shift} 0)`)
      clip.append(shape)
    }
  }
  defs.append(clip);svg.append(defs)
  const records = []
  for (const country of draft?.countries || []) {
    const loops = shapes.get(country.id) || []
    if (!loops.length) continue
    const region_id = `parcel-country-${country.id}`
    const original = legacy.data.find(r => r.group_id === country.name && r.is_primary)
    records.push({ ...original, id: region_id, region_id, group_id: country.name, sub_group_id: null,
      title: original?.title || country.name, color: country.color, status: country.name,
      is_primary: true, is_sub_primary: false, follow_primary: false })
    const path = document.createElementNS(ns, 'path')
    path.dataset.regionId = region_id; path.setAttribute('fill-rule', 'evenodd')
    path.setAttribute('clip-path','url(#parcel-land-clip)')
    path.setAttribute('d', loops.map(points => points.map(([x,y],i) => `${i?'L':'M'}${(x*meta.width/2048).toFixed(3)},${(y*meta.height/1024).toFixed(3)}`).join(' ')+'Z').join(' '))
    svg.append(path)
  }
  return [svg, { data: records }]
}
