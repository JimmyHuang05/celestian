import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import { stableSvgOverlay } from '../map-stable-svg.js'
import { routePath, validRoutes } from './route-curves.js'
import useProjectRoutes from './use-project-routes.js'
import './map-route-editor.css'

const ns = 'http://www.w3.org/2000/svg'
function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a'); a.href = url; a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export default function MapRouteEditor({ viewer, places }) {
  const { data, replace:setData, status, ready, retry, reload } = useProjectRoutes()
  const [open, setOpen] = useState(true)
  const [active, setActive] = useState(() => data.routes[0]?.id || '')
  const [adding, setAdding] = useState(false)
  const [selected, setSelected] = useState(-1)
  const [message, setMessage] = useState('')
  const [place, setPlace] = useState('')
  const [historyCount, setHistoryCount] = useState(0)
  const past = useRef([]), current = useRef(data), input = useRef(null)
  current.current = data
  const route = data.routes.find(r => r.id === active)
  const editable = open && !!route
  function commit(next) {
    past.current = [...past.current.slice(-39), current.current]
    setHistoryCount(past.current.length)
    current.current = next; setData(next)
  }
  function updateRoute(fn) {
    const old = current.current
    commit({ ...old, routes: old.routes.map(r => r.id === active ? fn(r) : r) })
  }
  function addPoint(point) {
    const r = current.current.routes.find(r => r.id === active)
    if (!r || r.points.length >= 300) return
    updateRoute(r => ({ ...r, points: [...r.points, point] }))
    setSelected(r.points.length)
  }

  useEffect(() => {
    if (!viewer) return
    const { map, bounds, metadata } = viewer
    if (!map.getPane('studyRoutes')) map.createPane('studyRoutes').style.zIndex = '460'
    if (!map.getPane('studyRouteHandles')) map.createPane('studyRouteHandles').style.zIndex = '650'
    const svg = document.createElementNS(ns, 'svg')
    svg.setAttribute('viewBox', `0 0 ${metadata.width} ${metadata.height}`)
    svg.setAttribute('preserveAspectRatio', 'none')
    svg.style.pointerEvents = 'none'
    // Exact original /map route style, in its 21600-unit coordinate system.
    for (const r of data.routes) {
      const path = document.createElementNS(ns, 'path')
      path.setAttribute('d', routePath(r.points, metadata.width, metadata.height, r.smooth))
      path.setAttribute('fill', 'none'); path.setAttribute('stroke', '#8e7249')
      path.setAttribute('stroke-width', '17'); path.setAttribute('stroke-dasharray', '55 47')
      path.setAttribute('stroke-linecap', 'butt'); path.setAttribute('stroke-linejoin', 'round')
      if (open && active && r.id !== active) path.setAttribute('opacity', '.45')
      svg.append(path)
    }
    const overlay = stableSvgOverlay(L, svg, bounds, { pane: 'studyRoutes', interactive: false }).addTo(map)
    const handles = []
    const ll = ([x,y]) => [bounds.getNorth() - y * (bounds.getNorth() - bounds.getSouth()), bounds.getWest() + x * (bounds.getEast() - bounds.getWest())]
    const xy = latlng => [
      Math.max(0, Math.min(1, (latlng.lng - bounds.getWest()) / (bounds.getEast() - bounds.getWest()))),
      Math.max(0, Math.min(1, (bounds.getNorth() - latlng.lat) / (bounds.getNorth() - bounds.getSouth()))),
    ]
    if (editable) route.points.forEach((point, index) => {
      const marker = L.marker(ll(point), { pane: 'studyRouteHandles', draggable: true, bubblingMouseEvents: false,
        icon: L.divIcon({ className: `route-keypoint${index === selected ? ' is-selected' : ''}`, html: `<span>${index+1}</span>`, iconSize:[26,26], iconAnchor:[13,13] }),
        title: `关键点 ${index+1}，可拖动`, keyboard: true,
      }).addTo(map)
      marker.on('click', () => setSelected(index))
      marker.on('drag', () => {
        const points = route.points.map((p,i) => i === index ? xy(marker.getLatLng()) : p)
        svg.children[data.routes.findIndex(r => r.id === active)]?.setAttribute('d', routePath(points, metadata.width, metadata.height, route.smooth))
      })
      marker.on('dragend', () => {
        updateRoute(r => ({ ...r, points: r.points.map((p,i) => i === index ? xy(marker.getLatLng()) : p) }))
        setSelected(index)
      })
      handles.push(marker)
    })
    const click = event => {
      if (editable && adding && bounds.contains(event.latlng)) addPoint(xy(event.latlng))
    }
    map.on('click', click)
    map.getContainer().classList.toggle('route-editing', editable)
    map.getContainer().classList.toggle('route-adding', editable && adding)
    const doubleZoom = map.doubleClickZoom.enabled()
    if (editable) map.doubleClickZoom.disable()
    return () => {
      map.off('click', click); handles.forEach(h => h.remove()); overlay.remove()
      map.getContainer().classList.remove('route-editing', 'route-adding')
      if (doubleZoom) map.doubleClickZoom.enable()
    }
  }, [viewer, data, active, open, adding, selected])

  async function importFile(event) {
    const file = event.target.files?.[0]; event.target.value = ''
    if (!file) return
    try {
      if (file.size > 2000000) throw Error('文件过大')
      const incoming = JSON.parse(await file.text())
      if (!validRoutes(incoming)) throw Error('航线文件格式无效')
      if (incoming.coordinateSystem && incoming.coordinateSystem !== viewer.metadata.coordinateSystemSha256) throw Error('文件属于其他版本的地图')
      const imported = incoming.routes.map(r => ({ ...r, id: crypto.randomUUID() }))
      if (data.routes.length + imported.length > 100) throw Error('最多保留 100 条航线')
      commit({ ...data, routes: [...data.routes, ...imported] }); setActive(imported[0]?.id || active)
      setSelected(-1); setAdding(false); setMessage(`已导入 ${imported.length} 条航线`)
    } catch (error) { setMessage(error.message) }
  }
  if (!viewer) return null
  return <>
    <button className="route-editor-toggle" onClick={() => { setOpen(!open); setAdding(false) }}>{open ? '收起航线编辑' : '航线编辑'}</button>
    {open && <section className="route-editor" aria-label="航线编辑器">
      <header><h2>航线编辑</h2><span>哑金虚线</span></header>
      <p>依次放置关键点，自动连成曲线。拖动编号点调整走向。</p>
      <div className="route-editor-row"><select aria-label="选择航线" value={active} onChange={e => { setActive(e.target.value); setSelected(-1); setAdding(false) }}><option value="">选择航线</option>{data.routes.map(r => <option key={r.id} value={r.id}>{r.name || '未命名航线'}</option>)}</select>
        <button disabled={!ready || data.routes.length >= 100} onClick={() => {
          const r = { id:crypto.randomUUID(), name:`航线 ${data.routes.length+1}`, points:[], smooth:.75 }
          commit({ ...data, routes:[...data.routes,r] }); setActive(r.id); setAdding(true); setSelected(-1)
        }}>新建</button></div>
      {route ? <>
        <label>名称<input value={route.name} maxLength={120} onChange={e => updateRoute(r => ({...r,name:e.target.value}))} /></label>
        <button className="route-editor-primary" aria-pressed={adding} onClick={() => setAdding(!adding)}>{adding ? '正在加点 · 点击停止' : '在地图上添加关键点'}</button>
        <div className="route-editor-row"><select aria-label="添加已有地点" value={place} onChange={e => setPlace(e.target.value)}><option value="">或选择已有地点…</option>{places.map(p => <option key={p.id} value={String(p.id)}>{p.title}</option>)}</select><button disabled={!place} onClick={() => { const p=places.find(p=>String(p.id)===place); if(p) addPoint([p.lng/10800,1-p.lat/5200]); setPlace('') }}>加入</button></div>
        <label>曲线柔和度 <input aria-label="曲线柔和度" type="range" min="0" max="1" step=".05" value={route.smooth} onChange={e=>updateRoute(r=>({...r,smooth:Number(e.target.value)}))}/></label>
        <div className="route-point-list">{route.points.map((p,i)=><div key={i} className={selected===i?'is-selected':''}><button onClick={()=>{setSelected(i);viewer.map.panTo([viewer.bounds.getNorth()-p[1]*(viewer.bounds.getNorth()-viewer.bounds.getSouth()),viewer.bounds.getWest()+p[0]*(viewer.bounds.getEast()-viewer.bounds.getWest())])}}>关键点 {i+1}</button><button aria-label={`删除关键点 ${i+1}`} onClick={()=>{updateRoute(r=>({...r,points:r.points.filter((_,j)=>j!==i)}));setSelected(-1)}}>×</button></div>)}</div>
        <small>{route.points.length} 个关键点 · 两点为直线，三点起平滑连接。绕陆地请添加途经点。</small>
        <button onClick={()=>{commit({...data,routes:data.routes.filter(r=>r.id!==active)});setActive('');setAdding(false);setSelected(-1)}}>删除此航线</button>
      </> : <p>新建一条航线，然后在地图上依次点击起点、途经点和终点。</p>}
      <footer><button disabled={!historyCount} onClick={()=>{const previous=past.current.pop();if(previous){current.current=previous;setData(previous);setHistoryCount(past.current.length);setSelected(-1)}}}>撤销</button>
        <button disabled={!data.routes.length} onClick={()=>download('celestian-routes.json',JSON.stringify({...data,coordinateSystem:viewer.metadata.coordinateSystemSha256},null,2),'application/json')}>导出 JSON</button>
        <button disabled={!data.routes.some(r=>r.points.length>1)} onClick={()=>{const m=viewer.metadata;download('celestian-routes.svg',`<svg xmlns="${ns}" viewBox="0 0 ${m.width} ${m.height}"><g fill="none" stroke="#8e7249" stroke-width="17" stroke-dasharray="55 47" stroke-linecap="butt" stroke-linejoin="round">${data.routes.map(r=>`<path d="${routePath(r.points,m.width,m.height,r.smooth)}"/>`).join('')}</g></svg>`,'image/svg+xml')}}>导出 SVG</button>
        <button disabled={!ready} onClick={()=>input.current.click()}>导入</button><input ref={input} type="file" accept=".json,application/json" hidden onChange={importFile}/></footer>
      <small role="status">{status}{message && ` · ${message}`}</small>
      {status.includes('失败') || status.includes('另一浏览器') || status.includes('过期') ? <div className="route-editor-row"><button onClick={retry}>重试保存</button><button onClick={()=>{void reload();past.current=[];setHistoryCount(0);setSelected(-1);setAdding(false)}}>载入项目版本</button></div> : null}
    </section>}
  </>
}
