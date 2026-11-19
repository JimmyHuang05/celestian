import { drawPaperGrain } from './paper-grain.js'
import { renderDossier } from '../profile-content.js'
import { mountPortraitMotion } from '../profile-portrait-motion.js'
import { mountProfileSound } from '../profile-sound.js'
import { setPageCovered } from '../page-lifecycle.js'
import { connectProfileNavigation } from '../profile-navigation.js'
import { mountThresholdScene } from './threshold-scene.js'
import { mountDoorTrack } from './threshold-door-track.js'
import { characterPalettes, mountCardPigments } from './character-palettes.js'
import '../page-colophon.css'
import './character-threshold-study.css'
connectProfileNavigation()
if (window.parent !== window && new URLSearchParams(location.search).get('nightfall') === '1') void import('./threshold-frame.js')
const root = document.querySelector('.threshold')
const $ = selector => root.querySelector(selector)
const masthead = document.createElement('div')
masthead.className = 'threshold-masthead'
$('.threshold-brand').before(masthead)
masthead.append($('.threshold-brand'), $('.threshold-section'))
const events = new AbortController()
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const removeCardPigments = mountCardPigments()
const romans = ['I', 'II', 'III', 'IV', 'V', 'VI']
const portrait = mountPortraitMotion($('#threshold-portrait'), { smooth: true })
const story = $('#story')
// Keep the decorative inscription beneath the portrait, independent of the heading.
$('.threshold-world').append($('.threshold-vertical'))
const courtBackground = document.createElement('div')
courtBackground.className = 'threshold-court-background'
courtBackground.alt = ''
courtBackground.setAttribute('aria-hidden', 'true')
courtBackground.hidden = true
root.prepend(courtBackground)
const pageColophon = document.createElement('footer')
pageColophon.className = 'page-colophon threshold-page-colophon'
pageColophon.textContent = 'OMNIA SUB OCULO · 万象皆在凝视之中'
root.append(pageColophon)
const paperGrain = document.createElement('canvas')
drawPaperGrain(paperGrain)
$('.threshold-paper').style.backgroundImage = `url(${paperGrain.toDataURL()})`
let entries = [], current = 0, geometry, doorTrack, disposed = false, selection = 0
let doorButtons = [], indexButtons = [], animations = []
const sound = mountProfileSound(() => entries[current]?.id)
const scene = mountThresholdScene($('.threshold-canvas'), layout => { geometry = layout; doorTrack?.layout(layout) })
function updateReadingHint() {
  const remaining = story.scrollHeight - story.clientHeight - story.scrollTop
  $('#threshold-reading-hint').textContent = remaining < 5 ? '已读至末尾' : '向下阅读 ↓'
}
async function select(index, user = true) {
  if (!entries.length || disposed) return
  const next = (index + entries.length) % entries.length
  if (user && next === current && selection) return
  current = next
  const entry = entries[current], request = ++selection
  // Retain the complete previous scene while preparing the next portrait.
  try { await portrait.prepare(entry) } catch { /* select exposes the loading error */ }
  if (disposed || request !== selection) return
  const surfaces = ['.threshold-identity', '.threshold-vertical', '.threshold-dossier', '.threshold-figure', '.threshold-shadow']
    .map(selector => $(selector))
  const opacities = surfaces.map(element => getComputedStyle(element).opacity)
  animations.forEach(animation => animation.cancel()); animations = []
  if (user && !reduced.matches) {
    animations = surfaces.map((element, i) => element.animate(
      [{ opacity: opacities[i] }, { opacity: 0 }],
      { duration: 160, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' }
    ))
    await Promise.all(animations.map(animation => animation.finished.catch(() => {})))
    if (disposed || request !== selection) return
  }
  courtBackground.hidden = true
  courtBackground.dataset.babel = String(current === 4)
  courtBackground.dataset.repeat = String((current >= 1 && current <= 3) || current === 5)
  courtBackground.style.setProperty('--frieze-scale', current === 1 || current === 2 || current === 5 ? '65%' : '100%')
  pageColophon.style.backgroundColor = characterPalettes[current].ink
  sound.cancel()
  if (user) { sound.unlock(); sound.prepare(entry.id); sound.schedule(entry.id, 230) }
  $('#threshold-name').textContent = entry.name
  $('#threshold-title').textContent = entry.title || ''
  $('#threshold-role').textContent = entry.dossierSubtitle || ''
  $('#threshold-roman').textContent = romans[current]
  $('.threshold-portal-number').textContent = romans[current]
  $('#threshold-emblem').src = entry.emblem
  $('#threshold-emblem').hidden = !entry.emblem
  renderDossier(entry)
  document.title = entry.name + ' · 众生录'
  const url = new URL(location.href); url.searchParams.set('id', entry.id); history.replaceState(null, '', url)
  if (window.parent !== window) window.parent.postMessage({ type: 'profile:selection', id: entry.id }, location.origin)
  indexButtons.forEach((button, i) => button.setAttribute('aria-current', String(i === current)))
  doorTrack.select(current, user); scene.select(current, characterPalettes[current].ink)
  $('.threshold-live').textContent = entry.name + '，' + (entry.title || '')
  const shadow = $('#threshold-shadow')
  shadow.src = entry.image
  await portrait.select(entry)
  if (disposed || request !== selection) return
  animations.forEach(animation => animation.cancel()); animations = []
  if (user && !reduced.matches) {
    animations = surfaces.map(element => element.animate(
      [{ opacity: 0 }, { opacity: 1 }],
      { duration: 400, easing: 'cubic-bezier(.16,1,.3,1)' }
    ))
  }
  requestAnimationFrame(updateReadingHint)
}

function createNavigation() {
  doorTrack?.destroy()
  doorButtons = entries.map((entry, index) => {
    const button = document.createElement('button')
    button.type = 'button'; button.className = 'threshold-door'; button.setAttribute('aria-label', `查看${entry.name}`)
    const frame = document.createElement('span'); frame.className = 'threshold-door-frame'
    const sky = document.createElement('span'); sky.className = 'threshold-door-sky'; sky.setAttribute('aria-hidden', 'true')
    sky.innerHTML = '<svg viewBox="0 0 180 240" fill="none"><circle cx="90" cy="99" r="65"/><circle cx="90" cy="99" r="58" stroke-dasharray="1 5"/><path d="M19 99h142M90 28v142M32 159l116-118"/><path d="m90 22 2 6-2 6-2-6ZM19 99l4-2 4 2-4 2ZM153 99l4-2 4 2-4 2Z" fill="currentColor"/></svg>'
    const cardArt = {
      '2a9bf85c-f975-4054-9597-5f4f11414983': 'elowen',
      'bf217625-407b-4cff-ae92-4f1ba3ba8cca': 'sylvia',
      '4ea0b64e-1c59-43a5-a082-caf6c6a5a790': 'euphemia',
      '5bf8f6ab-da96-4cc6-a715-45050f289dd5': 'xianna',
      'ec561630-2810-41a0-8524-857bfa8365e1': 'day-fourteen',
      'f967a2c8-252b-4a1e-8e55-9ac5fe1597e2': 'isabella',
    }[entry.id]
    const illustrated = Boolean(cardArt)
    button.classList.toggle('has-illustration', illustrated)
    button.classList.toggle('has-tarot', cardArt === 'elowen')
    const img = document.createElement('img'); img.className = 'threshold-door-image'; img.src = illustrated ? `/character-profile/redraws/${cardArt}-illustration-card-v1.png` : entry.avatar || entry.image; img.alt = ''; img.draggable = false
    const number = document.createElement('span'); number.className = 'threshold-door-no'; number.textContent = romans[index]
    if (cardArt === 'elowen') img.src = '/character-profile/redraws/elowen-tarot-card-v1.webp'
    const mark = document.createElement('span'); mark.className = 'threshold-door-mark'; mark.textContent = 'PERSONA'; mark.setAttribute('aria-hidden', 'true')
    const emblem = document.createElement('img'); emblem.className = 'threshold-door-emblem'; emblem.src = entry.emblem; emblem.alt = ''; emblem.hidden = !entry.emblem
    const edging = document.createElement('span'); edging.className = 'threshold-door-edging'; edging.setAttribute('aria-hidden', 'true')
    edging.innerHTML = '<svg viewBox="0 0 180 240" fill="none"><path class="card-blue" d="M.7.7h178.6v238.6H.7Z M5 22V5h17M158 5h17v17M5 218v17h17M158 235h17v-17"/><path class="card-gold" d="M10 30V10h61M109 10h61v20M10 210v20h61M109 230h61v-20M10 30v180M170 30v180 M12 195h156"/><path class="card-gold-fill" d="m90 5 3 8 8 3-8 3-3 8-3-8-8-3 8-3Z M7 7h6v6H7Z M167 7h6v6h-6Z"/></svg>'
    const caption = document.createElement('span'); caption.className = 'threshold-door-caption'; caption.textContent = entry.name
    frame.append(sky, img, edging, number, mark, emblem); button.append(frame, caption)
    if (['xianna', 'euphemia', 'elowen', 'sylvia', 'isabella', 'day-fourteen'].includes(cardArt)) {
      button.classList.add('has-tarot', 'has-layered-tarot')
      img.src = `/character-profile/redraws/${cardArt}-tarot-unframed-${cardArt === 'xianna' ? 'v3' : ['day-fourteen', 'elowen'].includes(cardArt) ? 'v2' : 'v1'}.webp`
      const overlay = document.createElement('img')
      overlay.className = 'threshold-tarot-overlay'; overlay.alt = ''; overlay.draggable = false
      overlay.src = '/character-profile/tarot-frame-ornate-v3.webp'
      overlay.style.filter = `url(#card-pigment-${index})`
      const numeral = document.createElement('span')
      numeral.className = 'threshold-tarot-numeral'; numeral.textContent = romans[index]
      frame.append(overlay, numeral)
    }
    button.addEventListener('click', () => {
      void select(index)
      indexButtons[index]?.focus({ preventScroll: true })
    }, { signal: events.signal })
    return button
  })
  $('.threshold-doors').replaceChildren(...doorButtons)
  indexButtons = entries.map((entry, index) => {
    const button = document.createElement('button')
    button.type = 'button'; button.textContent = String(index + 1).padStart(2, '0'); button.setAttribute('aria-label', `${index + 1}，${entry.name}`)
    button.addEventListener('click', () => select(index), { signal: events.signal })
    return button
  })
  $('.threshold-index-items').replaceChildren(...indexButtons)
  doorTrack = mountDoorTrack(doorButtons, geometry)
}

async function load() {
  root.classList.remove('has-error')
  try {
    const response = await fetch('/character-profile/characters.json', { signal: events.signal })
    if (!response.ok) throw new Error('Character data unavailable')
    const data = await response.json()
    if (!Array.isArray(data) || !data.length) throw new Error('Character data empty')
    entries = data
    createNavigation()
    const requested = new URLSearchParams(location.search).get('id')
    current = Math.max(0, entries.findIndex(entry => entry.id === requested))
    void select(current, false)
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('is-ready')))
  } catch (error) {
    if (disposed || error.name === 'AbortError') return
    root.classList.add('has-error')
    const live = $('.threshold-live'), retry = document.createElement('button')
    live.textContent = '档案暂时未能展开。 '
    retry.type = 'button'; retry.textContent = '重新加载'
    retry.addEventListener('click', load, { once: true, signal: events.signal }); live.append(retry)
  }
}

$('#threshold-previous').addEventListener('click', () => select(current - 1), { signal: events.signal })
$('#threshold-next').addEventListener('click', () => select(current + 1), { signal: events.signal })
window.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.target.closest('input,textarea,select,[contenteditable=true]')) return
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault(); void select(current + (event.key === 'ArrowRight' ? 1 : -1))
  }
  if (event.key === 'Escape' && root.dataset.reading === 'true') $('#threshold-read').click()
}, { signal: events.signal })
$('#threshold-read').addEventListener('click', () => {
  const reading = root.dataset.reading !== 'true'
  root.dataset.reading = String(reading)
  $('#threshold-read').setAttribute('aria-expanded', String(reading))
  $('#threshold-read span').textContent = reading ? '合上书页' : '展阅全文'
  if (reading) story.focus({ preventScroll: true })
}, { signal: events.signal })
story.addEventListener('scroll', updateReadingHint, { passive: true, signal: events.signal })
const readingObserver = new ResizeObserver(updateReadingHint)
readingObserver.observe(story)
void load()

function destroy() {
  if (disposed) return
  disposed = true; ++selection; events.abort(); readingObserver.disconnect()
  animations.forEach(animation => animation.cancel()); doorTrack?.destroy(); portrait.destroy(); sound.destroy(); scene.destroy(); courtBackground.remove(); pageColophon.remove(); removeCardPigments(); setPageCovered(false)
}
window.addEventListener('pagehide', event => { if (!event.persisted) destroy() }, { signal: events.signal })
if (import.meta.hot) import.meta.hot.dispose(destroy)
