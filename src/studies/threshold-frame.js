// Adapter for the production star-ring transition; the classic page keeps its own adapter.
import { setPageCovered } from '../page-lifecycle.js'

const root = document.documentElement
const style = document.createElement('style')
style.textContent = `html[data-threshold-staged] .threshold,html[data-threshold-staged] .page-action{opacity:0;pointer-events:none}#celestian-dev-navigation{display:none!important}`
document.head.append(style)
let animations = []
const cancel = () => { animations.forEach(a => a.cancel()); animations = [] }
const elements = () => [...document.querySelectorAll('.threshold, .page-action')]
const stage = () => { cancel(); root.dataset.thresholdStaged = '' }
async function fade(entering, scale, reduced) {
  cancel()
  for (const element of elements()) animations.push(element.animate(
    [{ opacity: entering ? 0 : 1 }, { opacity: entering ? 1 : 0 }],
    { duration: reduced ? 120 : (entering ? 350 : 150) * scale, fill: 'both', easing: 'ease-in-out' },
  ))
  await Promise.all(animations.map(a => a.finished.catch(() => {})))
  if (entering) delete root.dataset.thresholdStaged
  else root.dataset.thresholdStaged = ''
  cancel()
}
window.__nightfallFrame = {
  ready: () => document.querySelector('.portrait-area')?.dataset.portraitState === 'ready'
    && document.querySelector('#threshold-portrait')?.naturalWidth > 0 && document.fonts.status === 'loaded',
  setActive: active => setPageCovered(!active), stage,
  reveal: (scale, reduced) => fade(true, scale, reduced),
  conceal: (scale, reduced) => fade(false, scale, reduced),
  finish: () => { delete root.dataset.thresholdStaged; cancel() },
}
document.addEventListener('click', event => {
  if (!event.target.closest?.('.page-action--close')) return
  event.preventDefault(); event.stopImmediatePropagation()
  window.parent.postMessage({ type: 'nightfall:close' }, location.origin)
}, true)
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || document.querySelector('.threshold')?.dataset.reading === 'true') return
  event.preventDefault()
  window.parent.postMessage({ type: 'nightfall:close' }, location.origin)
}, true)
