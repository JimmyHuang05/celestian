export function createStarRingMotion({ destination, canvas, home, button, measureCircle }) {
  const ctx = canvas.getContext('2d')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let frameTick = 0, homeAnimations = [], disposed = false
  let origin = { x: innerWidth * .32, y: innerHeight * .66, radius: 64 }
  let seed = 13871
  const random = () => { seed = seed * 16807 % 2147483647; return (seed - 1) / 2147483646 }
  const dust = Array.from({ length: 300 }, () => ({ angle: random() * Math.PI * 2, shift: random(), size: .4 + random() * 1.2, gold: random() > .7 }))
  const clamp = value => Math.max(0, Math.min(1, value))
  const smooth = value => { const t = clamp(value); return t * t * (3 - 2 * t) }
  const ease = value => { const t = clamp(value); return t < .5 ? 4*t*t*t : 1 - Math.pow(-2*t+2,3)/2 }
  const farthest = () => Math.max(...[[0,0],[innerWidth,0],[0,innerHeight],[innerWidth,innerHeight]].map(([x,y]) => Math.hypot(x-origin.x,y-origin.y))) + 40
  const clip = radius => { destination.style.clipPath = `circle(${Math.max(0,radius).toFixed(2)}px at ${origin.x.toFixed(2)}px ${origin.y.toFixed(2)}px)` }
  function measureOrigin() {
    const paintedCircle = measureCircle?.()
    if (paintedCircle) {
      origin = paintedCircle
      return origin.radius
    }
    const rect = button().querySelector('.ca-symbol').getBoundingClientRect()
    origin = { x: rect.x + rect.width/2, y: rect.y + rect.height/2, radius: Math.min(rect.width,rect.height)/2 }
    return origin.radius * .96
  }
  function sizeCanvas() {
    const dpr = Math.min(devicePixelRatio || 1, 1.5)
    canvas.width = Math.round(innerWidth*dpr); canvas.height = Math.round(innerHeight*dpr)
    ctx.setTransform(dpr,0,0,dpr,0,0)
  }
  function clearEffects() {
    ctx.clearRect(0,0,innerWidth,innerHeight)
    canvas.style.visibility = 'hidden'
  }
  function drawEdge(radius, opacity, progress) {
    ctx.clearRect(0,0,innerWidth,innerHeight)
    if (opacity <= 0) return
    ctx.strokeStyle = `rgba(218,190,133,${opacity*.85})`; ctx.lineWidth = 1
    ctx.beginPath(); ctx.arc(origin.x,origin.y,radius+1,0,Math.PI*2); ctx.stroke()
    ctx.strokeStyle = `rgba(242,239,230,${opacity*.35})`; ctx.lineWidth = .6
    ctx.beginPath(); ctx.arc(origin.x,origin.y,Math.max(1,radius-4),0,Math.PI*2); ctx.stroke()
    for (const point of dust) {
      const drift = Math.sin(point.shift*31 + progress*8)
      const distance = radius + (point.shift-.55) * (8+28*Math.sin(Math.PI*clamp(progress)))
      const x = origin.x + Math.cos(point.angle)*distance, y = origin.y + Math.sin(point.angle)*distance
      if(x < -4 || x > innerWidth+4 || y < -4 || y > innerHeight+4) continue
      ctx.fillStyle = point.gold ? `rgba(212,181,142,${opacity*.65})` : `rgba(242,239,230,${opacity*(.2+point.shift*.6)})`
      ctx.fillRect(x,y+drift*2,point.size,point.size)
    }
    if (radius < origin.radius*1.2) {
      for (let i=0;i<4;i++) {
        const angle = i*Math.PI/2, x=origin.x+Math.cos(angle)*radius, y=origin.y+Math.sin(angle)*radius
        ctx.fillStyle=`rgba(228,201,151,${opacity})`
        ctx.beginPath();ctx.moveTo(x,y-3);ctx.lineTo(x+2,y);ctx.lineTo(x,y+3);ctx.lineTo(x-2,y);ctx.closePath();ctx.fill()
      }
    }
  }
  function cancelHomeAnimations() { homeAnimations.forEach(a => a.cancel()); homeAnimations = [] }
  function dimHome(scale) {
    cancelHomeAnimations()
    const selected = button()
    const targets = [...home.querySelectorAll('.ca-node')].filter(node => node !== selected)
    targets.push(...home.querySelectorAll('.ca-header,.ca-note,.ca-phase,.ca-motion,.ca-edge-note,.atlas-music,.atlas-refresh-control'))
    for (const node of targets) homeAnimations.push(node.animate([{opacity:1},{opacity:.2}], {duration:320*scale,fill:'both',easing:'ease-out'}))
    for (const node of selected.querySelectorAll('.animated-emblem,.ca-name,.ca-sub,.ca-count,.ca-latin')) {
      const opacity = getComputedStyle(node).opacity
      homeAnimations.push(node.animate([{opacity},{opacity:0}],{duration:140*scale,fill:'both',easing:'ease-out'}))
    }
    const symbol = selected.querySelector('.ca-symbol')
    homeAnimations.push(symbol.animate([{transform:'scale(1)'},{transform:'scale(.965)'},{transform:'scale(1)'}],{duration:180*scale,easing:'ease-out'}))
  }
  function animate(duration, draw) {
    return new Promise(resolve => {
      let started
      const tick = now => {
        if(disposed){resolve();return}
        started ??= now
        const elapsed = Math.min(duration,now-started)
        draw(elapsed,duration)
        if(elapsed < duration) frameTick = requestAnimationFrame(tick)
        else {frameTick=0;resolve()}
      }
      frameTick=requestAnimationFrame(tick)
    })
  }

  async function enter(scale, reveal = () => {}, onProgress = () => {}) {
    const openingRadius = measureOrigin()
    sizeCanvas()
    destination.style.visibility='visible';destination.style.opacity='1';clip(0)
    canvas.style.visibility=reduced.matches?'hidden':'visible'
    let revealPromise, revealed=false
    if(reduced.matches) {
      destination.style.clipPath='none'
      const fade=destination.animate([{opacity:0},{opacity:1}],{duration:160,fill:'both'})
      await Promise.all([fade.finished,reveal(1,true)]);fade.cancel()
    } else {
      dimHome(scale)
      await animate(860*scale,elapsed=>{
        const time=elapsed/scale
        const expand=ease((time-240)/390)
        const radius=time<110?0:openingRadius+(farthest()-openingRadius)*expand
        clip(radius)
        destination.style.opacity=String(smooth((time-110)/110))
        const edgeRadius=time<110?origin.radius*(measureCircle?1:1-.025*Math.sin(time/110*Math.PI)):radius
        drawEdge(edgeRadius,(time<110?.5+.5*smooth(time/110):1)*(1-smooth((time-610)/100)),time/860)
        if(time>=480&&!revealed){revealed=true;revealPromise=reveal(scale,false)}
        onProgress(time/860)
      })
      await revealPromise
    }
    destination.style.clipPath='none';destination.style.opacity='1';clearEffects()
  }

  async function leave(scale, concealPage = () => {}) {
    const closingRadius = measureOrigin()
    sizeCanvas();canvas.style.visibility=reduced.matches?'hidden':'visible'
    const conceal=concealPage(scale,reduced.matches)
    let homeRestoring=false
    if(reduced.matches) {
      await conceal
      const fade=destination.animate([{opacity:1},{opacity:0}],{duration:140,fill:'both'})
      await fade.finished;fade.cancel()
    } else {
      await animate(650*scale,elapsed=>{
        const time=elapsed/scale,p=ease((time-100)/430)
        const radius=farthest()+(closingRadius-farthest())*p
        clip(radius);destination.style.opacity=String(1-smooth((time-535)/110))
        drawEdge(radius,smooth(time/120)*(1-smooth((time-540)/110)),1-time/650)
        if(time>300&&!homeRestoring){homeRestoring=true;for(const animation of homeAnimations){animation.playbackRate=-1/scale;animation.play()}}
      })
      await conceal
    }
    destination.style.visibility='hidden';destination.style.opacity='1';clip(0);clearEffects()
    cancelHomeAnimations()
  }

  return {
    enter, leave, sizeCanvas,
    destroy(){disposed=true;cancelAnimationFrame(frameTick);cancelHomeAnimations();clearEffects()},
  }
}
