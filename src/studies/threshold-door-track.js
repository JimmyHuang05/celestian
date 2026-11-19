import { pageMotionAllowed, subscribePageActivity } from '../page-lifecycle.js'

const mod = (value, count) => ((value % count) + count) % count
const mix = (a, b, t) => a + (b - a) * t
const smooth = value => { const t = Math.max(0, Math.min(1, value)); return t * t * (3 - 2 * t) }

// All cards live on this circle, including the hidden selected card. The portrait
// is a separate layer: there is no central card position to flash through.
export function mountDoorTrack(buttons, initialGeometry) {
  let geometry = initialGeometry, phase = 0, target = 0, chosen = 0, initialized = false
  let raf = 0, start = 0, from = 0, duration = 0, disposed = false
  const count = buttons.length

  function pose(distance) {
    const q = Math.max(0, Math.min(6, distance))
    const i = Math.min(5, Math.floor(q)), t = q - i
    const widths = geometry.slots.map(slot => Math.min(slot[2] * geometry.width, slot[3] * geometry.height * (7 / 12)))
    const angles = [geometry.angles[0] - 12, ...geometry.angles, geometry.angles[4] + 13]
    const sizes = [widths[0] * 1.06, ...widths, widths[4] * .78]
    const rotations = [0, ...geometry.slots.map(slot => slot[4]), -32]
    const angle = mix(angles[i], angles[i + 1], t) * Math.PI / 180
    return {
      x: geometry.orbit.x + geometry.orbit.rx * Math.cos(angle),
      y: geometry.orbit.y + geometry.orbit.ry * Math.sin(angle),
      width: mix(sizes[i], sizes[i + 1], t),
      rotation: mix(rotations[i], rotations[i + 1], t),
      opacity: q < 1 ? smooth((q - .45) / .55) : q > 5 ? 1 - smooth((q - 5) / .55) : 1,
    }
  }

  function render() {
    if (!geometry || disposed) return
    buttons.forEach((button, index) => {
      const distance = mod(index - phase, count)
      const p = pose(distance)
      Object.assign(button.style, {
        left: `${p.x}px`, top: `${p.y}px`, width: `${p.width}px`, opacity: String(p.opacity),
        transform: `translate(-50%,-50%) rotate(${p.rotation}deg)`,
        visibility: p.opacity < .005 ? 'hidden' : 'visible',
        // Nearer, larger cards always cover the receding cards, regardless of ID.
        zIndex: String(Math.round((6 - distance) * 100)),
      })
      button.dataset.distance = String(Math.max(1, Math.min(5, Math.round(distance))))
    })
  }

  function settle() {
    cancelAnimationFrame(raf); raf = 0; phase = target; render()
  }
  function tick(time) {
    const progress = Math.min(1, (time - start) / duration)
    const eased = .5 - .5 * Math.cos(Math.PI * progress)
    phase = mix(from, target, eased); render()
    if (progress < 1) raf = requestAnimationFrame(tick)
    else { raf = 0; phase = target; render() }
  }
  const unsubscribe = subscribePageActivity((active, reduced) => { if (!active || reduced) settle() })
  return {
    layout(next) { geometry = next; render() },
    select(index, animate = true) {
      if (disposed) return
      cancelAnimationFrame(raf); raf = 0
      let delta = mod(index - chosen, count)
      if (delta > count / 2) delta -= count
      chosen = index
      if (!initialized) { target = phase = index; initialized = true }
      else target += delta
      buttons.forEach((button, i) => {
        button.setAttribute('aria-current', String(i === chosen)); button.tabIndex = i === chosen ? -1 : 0
      })
      if (!animate || !pageMotionAllowed() || Math.abs(target - phase) < .001) { settle(); return }
      from = phase; start = performance.now(); duration = 780 + Math.min(2, Math.abs(target - from) - 1) * 100
      raf = requestAnimationFrame(tick)
    },
    destroy() { disposed = true; cancelAnimationFrame(raf); unsubscribe() },
  }
}
