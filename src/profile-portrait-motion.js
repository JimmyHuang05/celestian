import { pageIsActive, subscribePageActivity } from './page-lifecycle.js'
import './profile-portrait-motion.css'

const factories={
  'f967a2c8-252b-4a1e-8e55-9ac5fe1597e2':()=>import('./isabella-motion-renderer.js').then(module=>module.createIsabellaMotion),
  '2a9bf85c-f975-4054-9597-5f4f11414983':()=>import('./elowen-motion-renderer.js').then(module=>module.createElowenMotion),
  'bf217625-407b-4cff-ae92-4f1ba3ba8cca':()=>import('./sylvia-motion-renderer.js').then(module=>module.createSylviaMotion),
  '4ea0b64e-1c59-43a5-a082-caf6c6a5a790':()=>import('./euphemia-motion-renderer.js').then(module=>module.createEuphemiaMotion),
  '5bf8f6ab-da96-4cc6-a715-45050f289dd5':()=>import('./xianna-motion-renderer.js').then(module=>module.createXiannaMotion),
  'ec561630-2810-41a0-8524-857bfa8365e1':()=>import('./day-fourteen-motion-renderer.js').then(module=>module.createDayFourteenMotion),
}

export function mountPortraitMotion(portrait, options = {}){
  const host=portrait.parentElement,reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const cache=new Map()
  let active,entry,version=0,disposed=false,raf=0,last=0,time=0,frames=0,inspectionPaused=false
  const status=document.createElement('div')
  status.className='portrait-status';status.hidden=true
  status.innerHTML='<span class="portrait-loading-orbit" aria-hidden="true"><i></i></span><span class="portrait-status-text" role="status" aria-live="polite"></span><button type="button" class="portrait-retry" hidden>重试</button>'
  host.append(status)
  const statusText=status.querySelector('.portrait-status-text'),retry=status.querySelector('.portrait-retry')
  retry.onclick=()=>{if(entry)void select(entry)}
  function setState(state,character){
    host.dataset.portraitState=state
    host.setAttribute('aria-busy',String(state==='loading'))
    status.hidden=state==='ready'
    retry.hidden=state!=='error'
    statusText.textContent=state==='loading'?`正在加载${character.name}…`:state==='error'?'立绘暂时无法加载':''
  }

  function stop(){cancelAnimationFrame(raf);raf=0;last=0}
  function layout(){
    if(!active?.renderer||active.failed||disposed)return
    const box=portrait.getBoundingClientRect(),parent=host.getBoundingClientRect()
    if(!box.width||!box.height)return
    // Undo the renderer's 3% safety margin in CSS. The face/feet landmarks
    // match the approved static portrait exactly, while free tips get bleed.
    const width=box.width/.94,height=box.height/.94
    Object.assign(active.canvas.style,{
      width:`${width}px`,height:`${height}px`,
      left:`${box.left-parent.left-(width-box.width)/2}px`,
      top:`${box.top-parent.top-(height-box.height)/2}px`,
      filter:getComputedStyle(portrait).filter,
    })
    active.renderer.resize()
  }
  function tick(now){
    if(disposed||!active?.renderer||active.failed||!pageIsActive()||reduced.matches||inspectionPaused){stop();return}
    raf=requestAnimationFrame(tick)
    if(last&&now-last<1000/60)return
    time+=last?Math.min((now-last)/1000,.05):0
    last=now;active.renderer.render(time);frames++
  }
  function start(){stop();if(active&&!!pageIsActive()&&!reduced.matches&&!inspectionPaused)raf=requestAnimationFrame(tick)}
  function load(character){
    const previous=cache.get(character.id)
    if(previous?.failed){
      previous.renderer?.destroy();previous.canvas.remove();cache.delete(character.id)
    }
    if(cache.has(character.id))return cache.get(character.id)
    const canvas=document.createElement('canvas')
    canvas.className='portrait-motion';canvas.hidden=true;canvas.setAttribute('aria-hidden','true')
    canvas.dataset.characterId=character.id
    host.append(canvas)
    const item={canvas,renderer:null,failed:false,promise:null}
    cache.set(character.id,item)
    canvas.addEventListener('webglcontextlost',event=>{
      event.preventDefault();item.failed=true;canvas.hidden=true
      if(active===item){stop();active=null;portrait.classList.remove('has-motion')}
    })
    item.promise=factories[character.id]().then(factory=>factory(canvas,character.image)).then(renderer=>{
      if(disposed){renderer.destroy();canvas.getContext('webgl')?.getExtension('WEBGL_lose_context')?.loseContext();return null}
      item.renderer=renderer;return item
    }).catch(error=>{item.failed=true;console.warn(`${character.name}动态暂不可用，保留原立绘。`,error);return null})
    return item
  }
  const preparedImages = new Map()
  function prepare(character) {
    if (!preparedImages.has(character.image)) {
      const image = new Image()
      image.src = character.image
      const promise = image.decode().then(() => image).catch(error => {
        preparedImages.delete(character.image)
        throw error
      })
      preparedImages.set(character.image, promise)
    }
    return Promise.all([
      preparedImages.get(character.image),
      !reduced.matches && factories[character.id] ? load(character).promise : null,
    ])
  }
  async function selectSmooth(character) {
    if (disposed) return
    const request = ++version
    let image, ready
    try { [image, ready] = await prepare(character) } catch {
      if (!disposed && request === version) setState('error', character)
      return
    }
    if (disposed || request !== version) return
    // Both the decoded portrait and its first dynamic frame are ready before
    // replacing the previous character. The page owns one shared transition.
    stop(); active = null
    entry = character; time = 0; inspectionPaused = false
    cache.forEach(item => { item.canvas.hidden = true })
    portrait.src = image.src
    portrait.alt = character.name + '的角色立绘'
    portrait.hidden = false
    portrait.classList.remove('has-motion')
    if (ready && !ready.failed && !reduced.matches) {
      active = ready; ready.canvas.hidden = false
      layout(); ready.renderer.render(0)
      portrait.classList.add('has-motion')
      start()
    }
    setState('ready', character)
  }
  async function select(character){
    if (options.smooth) return selectSmooth(character)
    if(disposed)return
    entry=character;const request=++version
    stop();active=null;time=0;inspectionPaused=false
    // Hide the decoded previous image before changing src. Browsers may retain
    // its pixels while the replacement downloads, even when the URL is new.
    setState('loading',character)
    portrait.classList.remove('has-motion')
    cache.forEach(item=>{item.canvas.hidden=true})
    portrait.src=character.image
    portrait.alt=`${character.name}的角色立绘`
    portrait.hidden=false
    const motion=!reduced.matches&&factories[character.id]?load(character).promise:null
    let imageReady=false
    try{await portrait.decode();imageReady=portrait.naturalWidth>0}catch{/* Keep the loading failure separate from animation fallback. */}
    if(disposed||request!==version)return
    if(!imageReady){setState('error',character);return}
    // The correct static portrait can appear before its motion module is ready.
    setState('ready',character)
    if(!motion)return
    const ready=await motion
    if(disposed||request!==version||!ready||ready.failed)return
    active=ready;ready.canvas.hidden=false;layout();ready.renderer.render(0)
    portrait.classList.add('has-motion');start()
  }
  const observer=new ResizeObserver(layout)
  observer.observe(portrait);observer.observe(host)
  function onPreference(){if(entry)void select(entry)}
  function onVisibility(){if(!pageIsActive())stop();else start()}
  reduced.addEventListener('change',onPreference)
  const stopActivity=subscribePageActivity(onVisibility)
  function destroy(){
    if(disposed)return
    disposed=true;++version;stop();observer.disconnect()
    reduced.removeEventListener('change',onPreference)
    stopActivity()
    portrait.classList.remove('has-motion')
    status.remove();delete host.dataset.portraitState;host.removeAttribute('aria-busy')
    cache.forEach(item=>{item.renderer?.destroy();item.canvas.getContext('webgl')?.getExtension('WEBGL_lose_context')?.loseContext();item.canvas.remove()})
    cache.clear()
    window.removeEventListener('pagehide',onPageHide)
  }
  function onPageHide(event){if(!event.persisted)destroy()}
  window.addEventListener('pagehide',onPageHide)
  if(new URLSearchParams(location.search).has('inspect'))window.profileMotion={
    get state(){return {id:entry?.id,ready:Boolean(active),time,frames,contexts:cache.size}},
    frameAt(seconds){inspectionPaused=true;stop();time=seconds;active?.renderer?.render(time)},
  }
  return {select,prepare,destroy}
}
