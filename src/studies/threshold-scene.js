import { startPageLoop } from '../page-lifecycle.js'

const TAU = Math.PI * 2
const BLUE = '#233c91', PAPER = '#f1eee5', GOLD = '#ad8b51'

export function thresholdLayout(width, height) {
  const mobile = width <= 760
  // Both axes use one pixel radius. The instrument stays circular at every aspect ratio.
  const radius = mobile ? Math.max(width * .75, height * .60) : Math.min(width * .315, height * .48)
  const orbit = mobile
    ? { x: radius + .05 * width, y: .46 * height, rx: radius, ry: radius }
    : { x: radius + .06 * width, y: .25 * height, rx: radius, ry: radius }
  const angles = mobile ? [149, 166, 180, 192, 203] : [123, 145, 164, 181, 197]
  const slots = angles.map((angle, i) => {
      const radians = angle / 180 * Math.PI
      return [
        (orbit.x + orbit.rx * Math.cos(radians)) / width,
        (orbit.y + orbit.ry * Math.sin(radians)) / height,
        (mobile ? [.215, .18, .145, .115, .09] : [.15, .125, .10, .080, .062])[i],
        (mobile ? [.17, .14, .115, .085, .065] : [.31, .26, .21, .17, .125])[i],
        [-5, -10, -16, -22, -27][i],
      ]
    })
  return { mobile, orbit, slots, angles, width, height, ribbon: mobile ? [.34, .13, .40, .68] : [.28, .04, .22, .80] }
}

// The drawing is vector geometry and seeded ink, independent of the portrait assets.
export function mountThresholdScene(canvas, onLayout) {
  const ctx = canvas.getContext('2d')
  const plate = document.createElement('canvas')
  const ink = plate.getContext('2d')
  let width = 0, height = 0, dpr = 1, geometry, selected = 0, clock = 0, previous = 0
  let ribbonInk = BLUE

  function seeded(seed) {
    let value = seed
    return () => { value = (value * 1664525 + 1013904223) >>> 0; return value / 4294967296 }
  }
  function line(c, points, color, weight = .65) {
    c.beginPath(); c.moveTo(...points[0]); points.slice(1).forEach(p => c.lineTo(...p)); c.strokeStyle = color; c.lineWidth = weight; c.stroke()
  }
  function polygon(c, points, color) {
    c.beginPath(); c.moveTo(...points[0]); points.slice(1).forEach(p => c.lineTo(...p)); c.closePath(); c.fillStyle = color; c.fill()
  }
  function ellipse(c, orbit, factor, color, start = 0, end = TAU, weight = .65) {
    c.beginPath(); c.ellipse(orbit.x, orbit.y, orbit.rx * factor, orbit.ry * factor, 0, start, end); c.strokeStyle = color; c.lineWidth = weight; c.stroke()
  }
  function diamond(c, x, y, size, color) { polygon(c, [[x, y - size], [x + size * .45, y], [x, y + size], [x - size * .45, y]], color) }
  function moon(c, x, y, r, phase) {
    c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = PAPER; c.fill(); c.clip()
    c.fillStyle = BLUE; c.beginPath(); c.arc(x + r * Math.sin(phase) * 1.2, y, r, 0, TAU); c.fill()
    c.restore(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.strokeStyle = '#233c9166'; c.lineWidth = .65; c.stroke()
  }

  function paintPlate() {
    const { mobile, orbit, ribbon } = geometry
    const random = seeded(20261111)
    const [x, y, w, h] = [ribbon[0] * width, ribbon[1] * height, ribbon[2] * width, ribbon[3] * height]
    ink.clearRect(0, 0, width, height)

    // A cropped instrument, with its marks on the rim rather than scattered on the page.
    ellipse(ink, orbit, 1.045, '#233c9122')
    ellipse(ink, orbit, 1.015, '#ad8b5166')
    ellipse(ink, orbit, .965, '#233c914d')
    ellipse(ink, orbit, .935, '#233c9117')
    ellipse(ink, orbit, .988, BLUE, .80 * Math.PI, 1.47 * Math.PI, mobile ? 2 : 5)
    for (let i = 0; i < 180; i++) {
      const a = i / 180 * TAU, major = i % 5 === 0
      const p = [orbit.x + orbit.rx * 1.015 * Math.cos(a), orbit.y + orbit.ry * 1.015 * Math.sin(a)]
      const q = [orbit.x + orbit.rx * (major ? .995 : 1.006) * Math.cos(a), orbit.y + orbit.ry * (major ? .995 : 1.006) * Math.sin(a)]
      line(ink, [p, q], major ? '#ad8b5180' : '#233c912c')
    }

    // The suspended band dissolves directly into paper, without a floor or pedestal.
    const fadingInk = ink.createLinearGradient(0, y + h * .75, 0, y + h * 1.01)
    fadingInk.addColorStop(0, ribbonInk); fadingInk.addColorStop(.35, ribbonInk + 'cf'); fadingInk.addColorStop(1, ribbonInk + '00')
    ink.fillStyle = fadingInk; ink.fillRect(x, y, w, h * 1.01)
    polygon(ink, [[x + w * .92, y], [x + w, y], [x + w, y + h * .79], [x + w * .92, y + h * .82]], '#17202b30')

    // The band loses its edge into printed pigment; no full-page star confetti.
    ink.fillStyle = ribbonInk
    for (let i = 0; i < 18000; i++) {
      const xx = x + random() * w, t = random(), yy = y + h * (.77 + t * .30)
      if (random() < Math.pow(1 - t, 1.55)) {
        const size = .45 + random() * 1.25
        ink.fillRect(xx, yy, size, size)
      }
    }
    ink.save(); ink.beginPath(); ink.rect(x, y, w, h * .87); ink.clip()
    for (let i = 0; i < 4700; i++) {
      ink.fillStyle = random() > .94 ? '#f1eee57d' : '#f1eee516'
      const s = .35 + random() * .7
      ink.fillRect(x + random() * w, y + random() * h, s, s)
    }
    ink.restore()

    line(ink, [[x - 13, y + h * .95], [x - 13, y - 16], [x + w + 20, y - 16], [x + w + 20, y + h * .95]], ribbonInk + '55')
    line(ink, [[x - 19, y + h * .35], [x - 19, y - 22], [x + w * .52, y - 22]], '#ad8b5180')
    diamond(ink, x - 13, y - 16, 3, GOLD)
    line(ink, [[x + w, y + h * .94], [x + w, height * .965]], '#233c9188')
    diamond(ink, x + w, height * .965, 4, BLUE)

    if (!mobile) {
      // A small printed lunar study balances the large doorway, leaving the dossier quiet.
      const mx = width * .235, my = height * .18, r = Math.min(width, height) * .029
      ink.beginPath(); ink.arc(mx, my, r, 0, TAU); ink.fillStyle = BLUE; ink.fill()
      ink.save(); ink.beginPath(); ink.arc(mx, my, r, 0, TAU); ink.clip(); ink.fillStyle = PAPER
      for (let i = 0; i < 1900; i++) {
        const xx = random() * r * 2 - r, yy = random() * r * 2 - r
        if (random() < (xx + yy + r) / (r * 3)) ink.fillRect(mx + xx, my + yy, .7 + random(), .7 + random())
      }
      ink.restore()
      line(ink, [[mx, my + r + 8], [mx, my + r + 35]], '#ad8b5177')
      ink.fillStyle = '#233c9177'; ink.font = '7px Georgia'; ink.textAlign = 'center'; ink.fillText('LUNA / VI', mx, my + r + 47)
      // Broken architectural construction lines, intentionally stopped before the reading column.
      line(ink, [[width * .025, height * .82], [width * .66, height * .31]], '#233c911c')
      line(ink, [[width * .66, height * .31], [width * .66, height * .74]], '#233c9118')
      line(ink, [[width * .545, height * .075], [width * .63, height * .075]], '#ad8b5155')
      diamond(ink, width * .63, height * .075, 3, GOLD)
      ink.fillStyle = '#233c9155'; ink.font = '8px Georgia'; ink.textAlign = 'left'; ink.fillText('FIG. 01   /   LIMEN', width * .545, height * .075 - 10)
    }
  }

  function draw(time) {
    if (!geometry) return
    if (previous && time - previous < 200) clock += (time - previous) / 1000
    previous = time
    ctx.clearRect(0, 0, width, height); ctx.drawImage(plate, 0, 0, width, height)
    const { orbit, mobile } = geometry
    for (let i = 0; i < 4; i++) {
      const a = (mobile ? 2.35 + i * .22 : .08 + i * .51) + clock * .012
      const x = orbit.x + orbit.rx * Math.cos(a), y = orbit.y + orbit.ry * Math.sin(a)
      moon(ctx, x, y, mobile ? 2.2 : 3.5, i + clock * .04)
    }
    const a = (geometry.angles[0] + selected * 3) / 180 * Math.PI
    const x = orbit.x + orbit.rx * .935 * Math.cos(a), y = orbit.y + orbit.ry * .935 * Math.sin(a)
    diamond(ctx, x, y, mobile ? 3 : 5, BLUE)
  }
  function resize() {
    const bounds = canvas.getBoundingClientRect()
    width = bounds.width; height = bounds.height; dpr = Math.min(devicePixelRatio || 1, 2)
    canvas.width = plate.width = Math.round(width * dpr); canvas.height = plate.height = Math.round(height * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ink.setTransform(dpr, 0, 0, dpr, 0, 0)
    geometry = thresholdLayout(width, height); paintPlate(); onLayout?.(geometry); draw(performance.now())
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas); resize()
  const stopLoop = startPageLoop(draw)
  return {
    select(index, pigment = BLUE) { selected = index; ribbonInk = pigment; if (geometry) paintPlate(); draw(performance.now()) },
    destroy() { stopLoop(); observer.disconnect() },
  }
}
