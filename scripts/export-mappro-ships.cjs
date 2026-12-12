const sharp = require('sharp')
const { readFileSync, writeFileSync } = require('node:fs')
const { ships } = JSON.parse(readFileSync('public/map-ships/placements.json', 'utf8'))

// Pack the visible MapPlus ships at their native 8K map size. Transparent
// gutters keep nearby sprites out of the filter footprint during zoom.
async function pack() {
  const width = 1024
  const sprites = []
  const positions = []
  let left = 4, top = 4, row = 0
  for (const ship of ships) {
    const file = 'public/map-ships/ship-' + String(ship.asset).padStart(2, '0') + '.webp'
    const size = Math.round(ship.width * 8192 / 21600)
    if (size < 1 || size > width - 8) throw new Error('Invalid ship width: ' + ship.asset)
    const { data, info } = await sharp(file).resize(size, size, { fit: 'inside' })
      .linear([0, 0, 0, 1], [255, 220, 127, 0]) // Gold ink, original transparency.
      .png().toBuffer({ resolveWithObject: true })
    if (left + info.width + 4 > width) {
      left = 4
      top += row + 8
      row = 0
    }
    sprites.push({ input: data, left, top })
    positions.push({
      x: Math.round(ship.x * 8192 - info.width / 2),
      y: Math.round(ship.y * 4096 - info.height / 2),
      width: info.width, height: info.height, left, top,
    })
    left += info.width + 8
    row = Math.max(row, info.height)
  }
  const height = top + row + 4
  await sharp({ create: { width, height, channels: 4, background: '#0000' } })
    .composite(sprites).webp({ quality: 92, effort: 6 }).toFile('src/mappro/ships.webp')
  writeFileSync('src/mappro/ships.json', JSON.stringify(positions, null, 2) + '\n')
  console.log('Packed', ships.length, 'ships at', width, height)
}

pack().catch(error => { console.error(error); process.exitCode = 1 })
