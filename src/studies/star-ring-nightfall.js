import { createStarRingMotion } from './star-ring-motion.js'
import { setPageCovered } from '../page-lifecycle.js'
import { getMusicManager } from '../music-manager.js'

export function createNightfall(host, { onPhase = () => {}, onMessage = () => {}, preview = false } = {}) {
  const frame = host.querySelector('.nightfall-destination iframe')
  const destination = host.querySelector('.nightfall-destination')
  const canvas = host.querySelector('.nightfall-effects')
  const home = host.querySelector('.nightfall-home')
  const events = new AbortController()
  const homeTitle = document.title
  const durationScale = 2
  let phase = 'home', slow = false, disposed = false, ready = false, bridge
  let preloadTimer, waiterTimer, generation = 0
  let restoring = location.hash === '#characters'
  const setPhase = value => { phase = value; host.dataset.phase = value; onPhase(value) }
  const characterButton = () => host.querySelector('[data-node-id="characters"]')
  const motion = createStarRingMotion({ destination, canvas, home, button: characterButton })
  function attachBridge() {
    try {
      const doc = frame.contentDocument
      if(!doc?.querySelector('.profile, .threshold')) return
      bridge=frame.contentWindow.__nightfallFrame
      if(!bridge?.ready()) return
      if(innerWidth>1180 && doc.querySelector('.profile') && !doc.querySelector('.celestian-starfield-canvas')) return
      ready=true;host.dataset.ready='true'
      bridge.stage();bridge.setActive(false)
      getMusicManager().setPage('/encyclopedia')
      clearInterval(preloadTimer)
      if(restoring){restoring=false;void enter(true)}
    } catch { /* Same-origin frame may still be navigating. */ }
  }
  function preload(characterId) {
    ready=false;host.dataset.ready='false';bridge=null
    let id=characterId || ''
    try { id ||= sessionStorage.getItem('celestian-nightfall-character') || '' } catch { /* Storage is optional. */ }
    frame.src='/character-profile.html?embedded=1&nightfall=1'+(id?'&id='+encodeURIComponent(id):'')
    clearInterval(preloadTimer)
    preloadTimer=setInterval(attachBridge,100)
  }
  async function waitUntilReady() {
    if(ready) return true
    onMessage('正在展开人物档案…')
    const start=performance.now()
    return new Promise(resolve => {
      clearInterval(waiterTimer)
      waiterTimer=setInterval(()=>{
        if(ready||disposed||performance.now()-start>18000){clearInterval(waiterTimer);resolve(ready&&!disposed)}
      },80)
    })
  }
  async function enter(fromHistory=false, characterId) {
    if(phase!=='home'||disposed) return
    const openedWithKeyboard = document.activeElement?.matches(':focus-visible')
    const version=++generation
    setPhase('preparing')
    if(characterId && new URL(frame.src, location.origin).searchParams.get('id') !== characterId)preload(characterId)
    if(!await waitUntilReady()) {
      if(disposed)return
      setPhase('home');onMessage('档案仍在加载，请稍后重试。');return
    }
    if(version!==generation||disposed)return
    frame.contentWindow.scrollTo(0,0)
    bridge.stage();bridge.setActive(true)
    setPhase('entering');home.inert=true
    const scale=durationScale*(slow?2:1)
    await motion.enter(scale, (...args) => bridge.reveal(...args), progress => { host.dataset.transitionProgress = progress.toFixed(3) })
    if(disposed)return
    bridge.finish()
    setPhase('profile');setPageCovered(true)
    getMusicManager().setPage('/character-profile.html')
    document.title=frame.contentDocument.title+(preview?' · 星环入夜预览':'')
    if(!fromHistory) {
      const state={...history.state,nightfall:true}
      if(Number.isInteger(state.idx))state.idx+=1
      history.pushState(state,'',location.pathname+location.search+'#characters')
    }
    frame.focus()
    if(openedWithKeyboard)frame.contentDocument.querySelector('.page-action--close')?.focus({preventScroll:true})
    onMessage('点击角色页右上角关闭按钮，星空会收回圆环。')
  }
  async function leave() {
    if(phase!=='profile'||disposed)return
    setPhase('leaving');destination.inert=true;setPageCovered(false)
    getMusicManager().setPage('/encyclopedia')
    // Measure again: the origin must follow the home layout after a resize.
    await new Promise(requestAnimationFrame)
    const scale=durationScale*(slow?2:1)
    await motion.leave(scale, (...args) => bridge.conceal(...args))
    if(disposed)return
    bridge.stage();bridge.setActive(false)
    setPhase('home');home.inert=false;document.title=homeTitle
    characterButton()?.focus({preventScroll:true});onMessage('点击「角色」，再次进入群星')
  }
  function requestClose() {
    if(phase!=='profile')return
    if(history.state?.nightfall&&location.hash==='#characters')history.back()
    else {history.replaceState(null,'',location.pathname+location.search);void leave()}
  }
  window.addEventListener('message',event=>{
    if(event.origin!==location.origin||event.source!==frame.contentWindow)return
    if(event.data?.type==='nightfall:close'||event.data?.type==='profile:close')requestClose()
    if(event.data?.type==='profile:selection'&&typeof event.data.id==='string'){
      try{sessionStorage.setItem('celestian-nightfall-character',event.data.id)}catch{/* Optional. */}
    }
  },{signal:events.signal})
  window.addEventListener('popstate',()=>{
    if(location.hash==='#characters'&&phase==='home')void enter(true)
    else if(location.hash!=='#characters'&&phase==='profile')void leave()
  },{signal:events.signal})
  window.addEventListener('resize',()=>{
    motion.sizeCanvas()
    if(phase==='profile')destination.style.clipPath='none'
  },{signal:events.signal})
  document.addEventListener('keydown',event=>{if(event.key==='Escape')requestClose()},{signal:events.signal})
  motion.sizeCanvas();preload()
  return {
    enter, leave:requestClose, setSlow:value=>{slow=value},
    destroy(){disposed=true;++generation;events.abort();clearInterval(preloadTimer);clearInterval(waiterTimer);motion.destroy();bridge?.finish();setPageCovered(false)},
  }
}
