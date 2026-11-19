import '../profile-astrolabe.css'
import { pageMotionAllowed, subscribePageActivity } from '../page-lifecycle.js'

// Open concentric geometry and twelve lunar stations. The original roster API is retained.
export function mountRosterAstrolabe(host) {
  const p=(r,a)=>[500+Math.cos(a*Math.PI/180)*r,500+Math.sin(a*Math.PI/180)*r]
  const ticks=Array.from({length:120},(_,i)=>{
    const a=i*3,[x,y]=p(474,a),[xx,yy]=p(i%10===0?458:i%5===0?464:469,a)
    return `<path d="M${x} ${y}L${xx} ${yy}" opacity="${i%10===0?.7:.3}"/>`
  }).join('')
  const moons=Array.from({length:12},(_,i)=>{
    const [x,y]=p(488,i*30)
    return `<g transform="translate(${x} ${y})"><circle r="4.5" fill="#f2efe6"/><path d="M0-4.5A4.5 4.5 0 0 ${i%2} 0 4.5Z" fill="#24438f" stroke="none"/></g>`
  }).join('')
  host.innerHTML=`<svg viewBox="0 0 1000 1000" fill="none" stroke="currentColor" stroke-width=".8" aria-hidden="true">
    <circle cx="500" cy="500" r="488" stroke-width="1"/>
    <circle cx="500" cy="500" r="478" stroke="#b99a61" opacity=".75"/>
    <circle cx="500" cy="500" r="443" opacity=".25"/>
    <circle cx="500" cy="500" r="439" opacity=".1" stroke-width="5"/>
    <path d="M${p(488,-10).join(' ')}A488 488 0 0 1 ${p(488,10).join(' ')}" stroke-width="3"/>
    <g data-dial-rotor><g class="dial-clockwork dial-animated">${ticks}${moons}</g></g>
    <circle data-avatar-orbit cx="500" cy="500" r="350" opacity=".3"/>
    <circle data-avatar-orbit-inner cx="500" cy="500" r="300" opacity=".25"/>
    <circle cx="500" cy="500" r="245" opacity=".16"/>
    <path d="M500 400V600M400 500H600" opacity=".4"/>
    <path d="M500 440L509 491L560 500L509 509L500 560L491 509L440 500L491 491Z" fill="currentColor" opacity=".4"/>
    <g data-dial-stations></g>
    <path d="M480 500H991M987 496L991 500L987 504" opacity=".25"/>
  </svg>`
  const rotor=host.querySelector('[data-dial-rotor]')
  const stop=subscribePageActivity(()=>host.toggleAttribute('data-paused',!pageMotionAllowed()))
  host.toggleAttribute('data-paused',!pageMotionAllowed())
  return {
    rotate:angle=>rotor.setAttribute('transform',`rotate(${angle} 500 500)`),
    setOrbitRadius:(r,depth=0,step=38)=>{
      host.querySelector('[data-avatar-orbit]').setAttribute('r',r+depth)
      host.querySelector('[data-avatar-orbit-inner]').setAttribute('r',r-depth)
      host.querySelector('[data-dial-stations]').innerHTML=[-step,0,step].map(a=>{
        const [x,y]=p(488,a)
        return `<path d="M${x-4} ${y}L${x} ${y-4}L${x+4} ${y}L${x} ${y+4}Z" fill="#b99a61" stroke="#f2efe6"/>`
      }).join('')
    },
    destroy:stop,
  }
}
