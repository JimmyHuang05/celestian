function fragmentGlyph(glyph, index, scale) {
  const image = document.createElement('canvas')
  image.width = Math.max(1, Math.ceil(glyph.width * scale))
  image.height = Math.max(1, Math.ceil(glyph.height * scale))
  const ctx = image.getContext('2d', { willReadFrequently: true })
  ctx.scale(scale, scale)
  ctx.font = glyph.font
  ctx.fillStyle = glyph.color
  const metrics = ctx.measureText(glyph.char)
  const ascent = metrics.fontBoundingBoxAscent ?? metrics.actualBoundingBoxAscent
  const descent = metrics.fontBoundingBoxDescent ?? metrics.actualBoundingBoxDescent
  ctx.fillText(glyph.char, 0, (glyph.height + ascent - descent) / 2)
  const { data } = ctx.getImageData(0, 0, image.width, image.height)
  const size = Math.max(3, glyph.height / 22) * scale
  const step = () => Math.max(2, Math.round(size * (0.55 + Math.random() * 0.9)))
  const pieces = []
  for (let y = 0, h; y < image.height; y += h) {
    h = Math.min(step(), image.height - y)
    for (let x = 0, w; x < image.width; x += w) {
      w = Math.min(step(), image.width - x)
      let mass = 0, momentX = 0, momentY = 0
      for (let j = y; j < y + h; j++) {
        for (let i = x; i < x + w; i++) {
          const alpha = data[(j * image.width + i) * 4 + 3] / 255
          mass += alpha
          momentX += (i + 0.5) * alpha
          momentY += (j + 0.5) * alpha
        }
      }
      if (!mass) continue
      const cx = momentX / mass, cy = momentY / mass
      const unit = glyph.height
      pieces.push({
        image, x, y, w, h, ox: (x - cx) / scale, oy: (y - cy) / scale,
        left: glyph.left + cx / scale, top: glyph.top + cy / scale,
        vx: unit * (1.8 * (cx / image.width - 0.5) + Math.random() - 0.3),
        vy: -unit * (0.3 + Math.random() * 1.15),
        wind: unit * 0.75, gravity: unit * 4.8,
        drag: Math.min(5, 0.8 + size / Math.sqrt(mass)),
        spin: (Math.random() - 0.5) * 14,
        delay: Math.min(index, 12) * 0.014 + cx / image.width * 0.06,
        life: 0.65 + Math.random() * 0.32,
      })
    }
  }
  return pieces
}

export function scatterInk(layer, glyphs, opacity, done) {
  const scale = Math.min(2, window.devicePixelRatio || 1)
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(layer.clientWidth * scale)
  canvas.height = Math.ceil(layer.clientHeight * scale)
  canvas.style.cssText = 'display:block;width:100%;height:100%'
  layer.append(canvas)
  const ctx = canvas.getContext('2d')
  const pieces = glyphs.flatMap((glyph, index) => fragmentGlyph(glyph, index, scale))
  const start = performance.now()
  let frame
  function paint(now) {
    ctx.resetTransform()
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    let alive = false
    for (const p of pieces) {
      const t = Math.max(0, (now - start) / 1000 - p.delay)
      if (t >= p.life) continue
      alive = true
      // Exact displacement under gravity and linear drag toward the wind velocity.
      const travel = -Math.expm1(-p.drag * t) / p.drag
      const left = p.left + p.vx * travel + p.wind * (t - travel)
      const top = p.top + p.vy * travel + p.gravity / p.drag * (t - travel)
      ctx.setTransform(scale, 0, 0, scale, left * scale, top * scale)
      ctx.rotate(p.spin * travel)
      ctx.globalAlpha = opacity * Math.min(1, (1 - t / p.life) / 0.4)
      ctx.drawImage(p.image, p.x, p.y, p.w, p.h, p.ox, p.oy, p.w / scale, p.h / scale)
    }
    if (alive || now === start) frame = requestAnimationFrame(paint)
    else done()
  }
  paint(start)
  return () => { cancelAnimationFrame(frame); canvas.remove() }
}
