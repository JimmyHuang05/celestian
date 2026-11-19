import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { ParcelRuntime } from '../map-parcels/runtime.js'
import { ParcelModel, cleanDraft, freshDraft, seedCountries, PALETTE } from '../map-parcels/model.js'
import { newWorldMarker } from '../map-marker-overrides.js'
import './map-parcels.css'

const KEY='celestian-parcel-draft-v1'
const get=async url=>{const r=await fetch(url,{cache:'no-store'});if(!r.ok)throw Error('资料加载失败：'+url);return r.json()}
const download=(name,value)=>{const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
export default function MapParcelPage(){
  const host=useRef(null),rt=useRef(null),session=useRef(null),file=useRef(null)
  const [ready,setReady]=useState(false),[revision,setRevision]=useState(0),[error,setError]=useState(''),[status,setStatus]=useState('正在读取原生地块…'),[hover,setHover]=useState(null)
  const [country,setCountry]=useState(1),[tool,setTool]=useState('move'),[unit,setUnit]=useState('province'),[radius,setRadius]=useState(1),[opacity,setOpacity]=useState(.48),[grid,setGrid]=useState(false),[provinces,setProvinces]=useState(true),[cities,setCities]=useState(true),[base,setBase]=useState('geo'),[saving,setSaving]=useState(false)
  function changed(){
    const draft=rt.current.model.draft;draft.updatedAt=Date.now()
    try{localStorage.setItem(KEY,JSON.stringify(draft));setStatus('已存本机 · 可保存到项目供其他浏览器读取')}catch{setError('本机存储空间不足，请导出备份或保存到项目')}
    setRevision(v=>v+1);rt.current.fillDirty=true;rt.current.schedule()
  }
  useEffect(()=>{
    let alive=true
    ;(async()=>{try{
      const [data,meta,remote]=await Promise.all([get('/mapplus/parcels/cells.json'),get('/mapplus/manifest.json'),get('/__mapplus/parcel-draft').catch(()=>get('/mapplus/parcels/draft.json').catch(()=>({draft:null,revision:null})))])
      if(!alive)return
      if(data.worldCheck!==meta.worldCheck||data.centralMeridian!==meta.sourceCentralMeridian)throw Error('地块与底图坐标不匹配，请重新导出地块')
      let local=null
      try{const raw=localStorage.getItem(KEY);if(raw)local=cleanDraft(JSON.parse(raw),data)}catch{setError('本机草稿版本不匹配，已保留原备份；当前载入项目草稿')}
      const shared=remote.draft?cleanDraft(remote.draft,data):null
      const chosen=seedCountries(local&&(!shared||local.updatedAt>shared.updatedAt)?local:shared||freshDraft(data))
      localStorage.setItem(KEY,JSON.stringify(chosen))
      if(data.regionRaster){const response=await fetch(data.regionRaster.url);if(!response.ok)throw Error('州块区域加载失败');data.regionPixels=new Int16Array(await response.arrayBuffer());if(data.regionPixels.length!==data.regionRaster.width*data.regionRaster.height)throw Error('州块数据不完整')}
      if(!alive)return
      const model=new ParcelModel(data,chosen)
      const runtime=new ParcelRuntime(host.current,model,changed,(cell,pick)=>{
        setHover(cell)
        if(pick&&cell){const id=model.draft.owners[cell.id];if(id){setCountry(id);setTool('paint')}}
      })
      rt.current=runtime;runtime.meta=meta;runtime.setBase(meta.basemapStyles.geo.url);session.current=remote.token?{token:remote.token,revision:remote.revision}:null
      runtime.cities=L.layerGroup().addTo(runtime.map)
      setCountry(chosen.countries[0].id);setReady(true);setStatus(local===chosen?'已恢复本机草稿':shared?'已载入项目草稿':'选择国家，再用画笔分配地块')
      const [markers,placements]=await Promise.all([get('/map/world-240705-base-v2/markers.json'),get('/mapplus/placements.json')])
      if(!alive)return
      const positions=placements['celestian-placement-new-estra-20cbce0ed04d']||{}
      for(const row of markers.data.map(newWorldMarker)){const p=positions[row.id];if(p)L.circleMarker(p,{radius:3,color:'#473826',weight:1.5,fillColor:'#f9e8bd',fillOpacity:1}).bindTooltip(document.createTextNode(row.title)).addTo(runtime.cities)}
    }catch(e){if(alive)setError(e.message)}})()
    return()=>{alive=false;rt.current?.destroy();rt.current=null}
  },[])
  useEffect(()=>{if(ready)rt.current.setOptions({country,tool,unit,radius,opacity,grid,provinces})},[ready,country,tool,unit,radius,opacity,grid,provinces])
  useEffect(()=>{if(!ready)return;const r=rt.current;r.setBase(base==='geo'?r.meta.basemapStyles.geo.url:r.meta.compositeImageUrl)},[ready,base])
  useEffect(()=>{if(ready){const r=rt.current;cities?r.cities.addTo(r.map):r.cities.remove()}},[ready,cities])
  const model=rt.current?.model,draft=model?.draft,selected=draft?.countries.find(c=>c.id===country)
  const counts={};for(const id of Object.values(draft?.owners||{}))counts[id]=(counts[id]||0)+1
  const travel=back=>{if(model?.travel(back))changed()}
  useEffect(()=>{
    const key=e=>{if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();const m=rt.current?.model;if(m?.travel(!e.shiftKey))changed()}else if(e.key==='Escape')setTool('move')}
    window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)
  },[])
  const add=()=>{if(!model||draft.countries.length>=500)return;const id=Math.max(...draft.countries.map(c=>c.id))+1;draft.countries.push({id,name:`国家 ${id}`,color:PALETTE[(id-1)%PALETTE.length]});setCountry(id);changed()}
  const update=(key,value)=>{if(!selected)return;selected[key]=value;changed()}
  const save=async()=>{
    if(!session.current){setError('当前为静态预览，可导出备份；保存到项目需要本地开发预览。');return}
    setSaving(true);setError('')
    try{const submitted=cleanDraft(draft,model.data),savedAt=submitted.updatedAt,r=await fetch('/__mapplus/parcel-draft',{method:'POST',headers:{'Content-Type':'application/json','x-parcel-token':session.current.token},body:JSON.stringify({revision:session.current.revision,draft:submitted})}),out=await r.json();if(!r.ok)throw Error(out.error||'保存失败');session.current.revision=out.revision;setStatus(draft.updatedAt===savedAt?'已保存到项目 · 其他浏览器可读取':'已保存上一版 · 当前还有新修改')}catch(e){setError(e.message)}finally{setSaving(false)}
  }
  const load=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{if(f.size>3000000)throw Error('备份文件过大');const incoming=cleanDraft(JSON.parse(await f.text()),model.data);model.draft=incoming;model.undo=[];model.redo=[];setCountry(incoming.countries[0].id);changed();setError('')}catch(err){setError(err.message)}}
  return <div className="parcel-page">
    <aside className="parcel-sidebar">
      <header><span className="parcel-eyebrow">海陆图志 / 疆域工作台</span><h1>地块涂色</h1><p>沿山河分州，逐地块定疆。</p><a href="/mapplus/">← 返回世界地图</a></header>
      {error&&<div className="parcel-error" role="alert">{error}<button onClick={()=>setError('')} aria-label="关闭提示">×</button></div>}
      <fieldset disabled={!ready}>
        <section><h2>绘制工具</h2><div className="parcel-tools">{[['move','移动'],['paint','涂色'],['erase','擦除'],['pick','吸取归属']].map(([id,name])=><button key={id} aria-pressed={tool===id} onClick={()=>setTool(id)}>{name}</button>)}</div>
          <div className="parcel-segment">{[['cell','逐块'],['province','整州']].map(([id,name])=><button key={id} aria-pressed={unit===id} onClick={()=>setUnit(id)}>{name}涂色</button>)}</div>
          <label>画笔范围 <span>{radius===1?'单块':radius+' px'}</span><input aria-label="画笔范围" type="range" min="1" max="90" value={radius} onChange={e=>setRadius(+e.target.value)}/></label>
          <div className="parcel-row"><button onClick={()=>setRadius(1)}>精确单块</button><button disabled={!model?.undo.length} onClick={()=>travel(true)}>撤销</button><button disabled={!model?.redo.length} onClick={()=>travel(false)}>重做</button></div>
        </section>
        <section><h2>国家 <button onClick={add}>＋ 新建</button></h2><div className="parcel-countries">{draft?.countries.map(c=><button key={c.id} className={country===c.id?'selected':''} onClick={()=>setCountry(c.id)}><i style={{background:c.color}}/><span>{c.name||'未命名国家'}</span><small>{counts[c.id]||0} 块</small></button>)}</div>
          <div className="parcel-name"><input aria-label="国家颜色" type="color" value={selected?.color||PALETTE[0]} onChange={e=>update('color',e.target.value)}/><input aria-label="国家名称" maxLength="80" value={selected?.name||''} onChange={e=>update('name',e.target.value)} onBlur={()=>{if(selected&&!selected.name.trim())update('name',`国家 ${country}`)}}/></div>
        </section>
        <section><h2>底图与边界</h2><div className="parcel-segment">{[['geo','地形图'],['paper','手绘图']].map(([id,name])=><button key={id} aria-pressed={base===id} onClick={()=>setBase(id)}>{name}</button>)}</div>
          {[[grid,setGrid,'地块细线（放大显示）'],[provinces,setProvinces,'原生州界'],[cities,setCities,'已定位城市']].map(([value,set,label])=><label className="parcel-check" key={label}><input type="checkbox" checked={value} onChange={e=>set(e.target.checked)}/>{label}</label>)}
          <label>填色透明度 <span>{Math.round(opacity*100)}%</span><input aria-label="填色透明度" type="range" min=".1" max=".85" step=".05" value={opacity} onChange={e=>setOpacity(+e.target.value)}/></label>
        </section>
        <section><button className="parcel-save" disabled={saving} onClick={save}>{saving?'保存中…':'保存到项目'}</button><div className="parcel-row"><button onClick={()=>download('新埃斯特拉-地块疆域.json',cleanDraft(draft,model.data))}>导出备份</button><button onClick={()=>file.current.click()}>导入备份</button></div><input ref={file} hidden type="file" accept=".json,application/json" onChange={load}/></section>
      </fieldset>
      <footer><p role="status">{status}</p><small>拖动画笔涂色 · 滚轮缩放 · Esc 移动<br/>Ctrl / ⌘ Z 撤销 · Shift Z 重做</small><p className="parcel-attribution">地块与州界来自 <a href="https://github.com/guaner-334/civ-atlas" target="_blank" rel="noreferrer">Civ Atlas</a></p></footer>
    </aside>
    <main className="parcel-main"><div className="parcel-map" ref={host}/><div className="parcel-map-title"><strong>新埃斯特拉</strong><span>{ready?`${model.data.cells.length.toLocaleString()} 个陆地块 · ${model.data.provinces.length} 个原生州`:'正在准备地图'}</span></div><div className="parcel-map-bottom"><span>{hover?`地块 ${hover.id} · ${model.data.provinces.find(p=>p.id===hover.province)?.name||'未划州'} · ${draft.countries.find(c=>c.id===draft.owners[hover.id])?.name||'未分配'}`:'选择国家后，在地图上涂色'}</span><button onClick={()=>rt.current?.map.fitBounds([[-1024,0],[0,2048]])}>全图</button><span>{Object.keys(draft?.owners||{}).length.toLocaleString()} 块已分配</span></div></main>
  </div>
}
