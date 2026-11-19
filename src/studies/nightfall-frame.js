// Loaded only when the original profile is embedded for the star-ring transition.
// At rest the original character page has no staging attributes or animation styles.
import { setPageCovered } from '../page-lifecycle.js'
import { mountProfileGalaxy } from '../profile-galaxy.jsx'

const root = document.documentElement
const style = document.createElement('style')
style.textContent = `
html[data-nightfall-staged] .roster,
html[data-nightfall-staged] .roster-astrolabe,
html[data-nightfall-staged] .identity,
html[data-nightfall-staged] .portrait-area,
html[data-nightfall-staged] .dossier-panel,
html[data-nightfall-staged] .page-action,
html[data-nightfall-staged] .mobile-archive{opacity:0;pointer-events:none}
#celestian-dev-navigation{display:none!important}
`
document.head.append(style)
let animations = [], mobileSky, unmountSky
const cancel = () => { animations.forEach(a => a.cancel()); animations = [] }
const groups = () => [
  ['.roster', 0, -14, 0], ['.roster-astrolabe', 0, 0, -4],
  ['.portrait-area', 35, 14, 0], ['.identity', 70, 0, 0],
  ['.dossier-panel', 105, 0, 0], ['.mobile-archive', 0, 0, 0],
  ['.page-action--close', 110, 0, 0], ['.page-action--sound', 110, 0, 0],
].map(([selector, delay, x, turn]) => ({ element: document.querySelector(selector), delay, x, turn }))
  .filter(({ element }) => element && getComputedStyle(element).display !== 'none')

function clearMobileSky() { unmountSky?.(); unmountSky = null; mobileSky?.remove(); mobileSky = null }
function stage() {
  cancel(); root.dataset.nightfallStaged = ''
  if (matchMedia('(max-width:1180px)').matches && !mobileSky) {
    mobileSky = document.createElement('div')
    mobileSky.className = 'profile-galaxy nightfall-mobile-sky'
    mobileSky.style.display = 'block'
    document.querySelector('.profile').prepend(mobileSky)
    unmountSky = mountProfileGalaxy(mobileSky)
  }
}
async function reveal(scale, reduced) {
  const duration = reduced ? 140 : 270 * scale
  for (const { element, delay, x, turn } of groups()) {
    const base = getComputedStyle(element).transform
    const transform = base === 'none' ? '' : base
    const from = reduced ? base : `${transform} translateX(${x}px) rotate(${turn}deg)`
    animations.push(element.animate([{ opacity: 0, transform: from }, { opacity: 1, transform: base }], {
      duration, delay: reduced ? 0 : delay * scale, easing: 'cubic-bezier(.22,.75,.25,1)', fill: 'both',
    }))
  }
  if (mobileSky) animations.push(mobileSky.animate([{opacity:1},{opacity:0}], { duration: 270 * scale, delay: reduced ? 0 : 110 * scale, fill:'both' }))
  await Promise.all(animations.map(a => a.finished.catch(() => {})))
  delete root.dataset.nightfallStaged; cancel(); clearMobileSky()
}
async function conceal(scale, reduced) {
  cancel()
  for (const { element } of groups()) animations.push(element.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: reduced ? 100 : 150 * scale, fill: 'both', easing: 'ease-out',
  }))
  await Promise.all(animations.map(a => a.finished.catch(() => {})))
  stage()
}
window.__nightfallFrame = {
  ready: () => document.querySelector('.portrait-area')?.dataset.portraitState === 'ready'
    && document.querySelector('#portrait')?.naturalWidth > 0 && document.fonts.status === 'loaded',
  setActive: active => setPageCovered(!active), stage, reveal, conceal,
  finish: () => { delete root.dataset.nightfallStaged; cancel(); clearMobileSky() },
}
document.addEventListener('click', event => {
  if (!event.target.closest?.('.page-action--close')) return
  event.preventDefault(); event.stopImmediatePropagation()
  window.parent.postMessage({ type: 'nightfall:close' }, location.origin)
}, true)
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return
  event.preventDefault()
  window.parent.postMessage({ type: 'nightfall:close' }, location.origin)
})
