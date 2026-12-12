const sharp = require('sharp')
const { mkdirSync } = require('node:fs')
const { cores } = require('../src/mappro/pollution.json')

// Derive fixed-size local crops from the exact 8K release. Never decode
// the entire terrain or submit neighbouring 1024px tiles in the drawer.
async function exportInsets() {
  const { terrain: source } = await import('../src/mappro/terrain.js')
  mkdirSync('src/mappro/insets', { recursive: true })
  for (const { id, x, y } of cores) {
    const width = 1760, height = 550
    const ox = Math.round(x * 4 - width / 2), oy = Math.round(y * 4 - height / 2)
    const pieces = []
    for (let j = Math.floor(oy / 1024); j * 1024 < oy + height; j++) {
      for (let i = Math.floor(ox / 1024); i * 1024 < ox + width; i++) {
        const file = 'public' + source.replace('{x}', (i + 8) % 8).replace('{y}', Math.max(0, Math.min(3, j)))
        const left = Math.max(0, i * 1024 - ox), top = Math.max(0, j * 1024 - oy)
        const sx = left + ox - i * 1024, sy = top + oy - j * 1024
        const image = sharp(file)
        if (j < 0 || j > 3) image.flip()
        const input = await image.extract({ left: sx, top: sy, width: Math.min(width - left, 1024 - sx), height: Math.min(height - top, 1024 - sy) }).png().toBuffer()
        pieces.push({ input, left, top })
      }
    }
    const crop = await sharp({ create: { width, height, channels: 3, background: '#cbbd9e' } }).composite(pieces).png().toBuffer()
    await sharp(crop).resize(1408, 440).modulate({ saturation: .7 }).webp({ quality: 86 }).toFile('src/mappro/insets/' + id + '.webp')
  }
  console.log('Exported', cores.length, 'core insets')
}
exportInsets().catch(error => { console.error(error); process.exitCode = 1 })
