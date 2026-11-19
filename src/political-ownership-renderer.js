const ns='http://www.w3.org/2000/svg'

export function ownershipRenderer(svg,countries,onUpdate=()=>{}) {
  const worker=new Worker(new URL('./political-ownership-worker.js',import.meta.url),{type:'module'})
  let ready=false,busy=false,queued=null,revision=0
  const pending=[]
  const run=()=>{if(!ready||busy||!queued)return;busy=true;worker.postMessage(queued);queued=null}
  const fail=message=>{busy=false;queued=null;for(const p of pending.splice(0))p.reject(Error(message))}
  worker.onerror=event=>fail(event.message||'疆域计算失败')
  worker.onmessage=({data})=>{
    if(data.type==='ready'){ready=true;run();return}
    if(data.type==='error'){fail(data.message);return}
    busy=false
    if(data.revision===revision){
      svg.querySelectorAll('[data-brush-render]').forEach(node=>node.remove())
      svg.dataset.liveGeometry='true'
      svg.dataset.editedGeometry=String(data.edited)
      for(const row of countries){
        const path=svg.querySelector(`[data-region-id="${row.region_id}"]`)
        path?.setAttribute('d',data.paths[row.region_id]||'M0 0');path?.removeAttribute('mask')
        if(path)path.style.stroke='none'
        Object.assign(row,{liveArea:data.stats[row.region_id].area,liveAssignedShare:data.stats[row.region_id].assignedShare,livePeninsulaShare:data.stats[row.region_id].peninsulaShare})
      }
      // Static dispute corridors cease to be reliable after manual edits.
      const disputed=svg.querySelector('[data-political-disputes]')
      if(disputed)disputed.style.display=data.edited?'none':''
      let border=svg.querySelector('[data-live-border]')
      if(!border){border=document.createElementNS(ns,'path');border.dataset.liveBorder='';svg.append(border)}
      border.setAttribute('d',data.borders);border.setAttribute('fill','none');border.setAttribute('stroke','#766958');border.setAttribute('stroke-width','.55');border.style.pointerEvents='none'
      svg.liveOwnershipStats=data.stats
      onUpdate(data)
      for(const p of pending.splice(0))p.resolve(data)
    }
    run()
  }
  worker.postMessage({type:'init',root:'/mapplus/political-study-v2',countries})
  return {
    update(strokes){revision++;queued={type:'update',revision,strokes:structuredClone(strokes)};const promise=new Promise((resolve,reject)=>pending.push({resolve,reject}));run();return promise},
    destroy(){worker.terminate();fail('疆域计算已关闭')},
  }
}
