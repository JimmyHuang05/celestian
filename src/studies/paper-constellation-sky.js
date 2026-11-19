// A hanging blue ribbon and a cropped star dial rest on open paper.
// Pigment is confined to the ribbon's cut edge.
export function mountPaperConstellationSky(host) {
  const profile=host.closest('.profile'),canvas=document.createElement('canvas')
  canvas.setAttribute('aria-hidden','true');host.replaceChildren(canvas)
  const ink=canvas.getContext('2d')
  let scheduled=0,disposed=false
  const paper='#f2efe6',blue='#24438f',gold='#b99a61'
  function star(x,y,r,color=gold) {
    ink.fillStyle=color;ink.beginPath();ink.moveTo(x,y-r);ink.lineTo(x+r*.4,y)
    ink.lineTo(x,y+r);ink.lineTo(x-r*.4,y);ink.closePath();ink.fill()
  }
  function line(x1,y1,x2,y2,color=gold,weight=.6) {
    ink.beginPath();ink.moveTo(x1,y1);ink.lineTo(x2,y2);ink.strokeStyle=color;ink.lineWidth=weight;ink.stroke()
  }
  function build() {
    if(disposed)return
    const box=profile.getBoundingClientRect(),w=box.width,h=box.height,dpr=Math.min(devicePixelRatio||1,1.75)
    const compact=w<=1180
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
    ink.setTransform(dpr,0,0,dpr,0,0);ink.fillStyle=paper;ink.fillRect(0,0,w,h)
    let seed=52631
    const random=()=>{seed=Math.imul(seed,1664525)+1013904223>>>0;return seed/4294967296}
    if(!compact) {
      const band=profile.querySelector('.identity').getBoundingClientRect()
      const x=band.x-box.x,bw=band.width,bottom=band.height*.91
      const fall=band.height*.09
      const edge=bottom-fall*.35,depth=fall*1.35
      ink.fillStyle=blue;ink.fillRect(x,0,bw,edge)
      ink.save();ink.beginPath();ink.rect(x,edge,bw,depth);ink.clip()
      for(let y=0;y<depth;y+=1.4)for(let px=0;px<bw;px+=1.4) {
        if(random()>Math.pow(1-y/depth,2.4))continue
        const size=1.5+random()*.8
        ink.fillRect(x+px+random()*.3,edge+y+random()*.3,size,size)
      }
      ink.restore()
      line(x+12,0,x+12,bottom-14,'#e4d5ad38',.6)
      line(x+bw-12,0,x+bw-12,bottom-14,'#e4d5ad38',.6)
      const axis=x+bw*.21
      line(axis,bottom+fall*.65,axis,h*.93,'#24438f66',.65)
      star(axis,h*.93,5,blue)
      const moonX=w*.775,moonY=h*.06,space=Math.min(24,w*.016)
      line(moonX-space*3.5,moonY,moonX+space*3.5,moonY,'#24438f40',.5)
      for(let i=0;i<5;i++) {
        const mx=moonX+(i-2)*space
        ink.fillStyle=blue;ink.beginPath();ink.arc(mx,moonY,3.2,0,Math.PI*2);ink.fill()
        if(i!==2){ink.save();ink.beginPath();ink.arc(mx,moonY,3.2,0,Math.PI*2);ink.clip();ink.fillStyle=paper;ink.beginPath();ink.arc(mx+(i<2?-2.3:2.3),moonY,3.3,0,Math.PI*2);ink.fill();ink.restore()}
      }
      star(moonX-space*3.8,moonY,3);star(moonX+space*3.8,moonY,3)
      const dossier=profile.querySelector('.dossier-panel').getBoundingClientRect()
      const dx=dossier.x-box.x-26
      line(dx,h*.235,dx,h*.83,'#b99a6147',.6)
      star(dx,h*.235,3)
      ink.fillStyle=blue;ink.fillRect(0,h-12,w,12)
      line(0,h-17,w,h-17,'#b99a6166',.6)
    }
    const margin=compact?20:w*.032,top=compact?15:h*.032
    line(margin,top,w-margin,top,'#b99a6155',.55)
    line(margin,top,margin,compact?39:h*.088,'#b99a6177',.6)
    star(margin,top,3.5)
  }
  const schedule=()=>{cancelAnimationFrame(scheduled);scheduled=requestAnimationFrame(build)}
  const observer=new ResizeObserver(schedule)
  observer.observe(profile);observer.observe(profile.querySelector('.identity'))
  document.fonts.addEventListener('loadingdone',schedule)
  build()
  return ()=>{disposed=true;cancelAnimationFrame(scheduled);observer.disconnect();document.fonts.removeEventListener('loadingdone',schedule);canvas.remove()}
}
