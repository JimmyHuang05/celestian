const sharp = require('sharp')
const { createHash } = require('node:crypto')
const { mkdirSync, writeFileSync } = require('node:fs')

const unit = v => Math.max(0, Math.min(1, v))

// The same blue and gold stops used by the original sea preview.
const stops = ['f2e8ce', 'f2e8ce', 'ecd9b0', 'dcc48f', 'aebed2', '869fbe', '506c9d', '395787', '25375f']
  .map(hex => Buffer.from(hex, 'hex'))
const sea = Array.from({ length: 256 }, (_, level) => {
  const t = level * (stops.length - 1) / 255
  const i = Math.min(Math.floor(t), stops.length - 2)
  return Array.from(stops[i], (v, c) => v + (stops[i + 1][c] - v) * (t - i))
})
const sourceGain = [.951, .949, .946]
// Neutralize the shared paper cast in the land midtones. Balance red and
// blue around Rec.709 luminance, leaving biome colour differences intact.
const temperature = [-.072 / .213, 0, 1]
// Lift the neutral land only. Use the same offset for all three channels
// to retain biome hues. Ease off near white to keep the snow relief.
const landLift = Array.from({ length: 256 }, (_, level) => {
  if (level <= 70) return level * .05
  if (level < 155) return 3.5 + (level - 70) * (18.6 - 3.5) / 85
  // A slope of .95 softens contrast across the main plains.
  if (level <= 205) return 18.6 - (level - 155) * .05
  return 16.1 * (255 - level) / 50
})
const iceWhite = [239, 244, 249]
const ridge = 'public/mapplus/natural-ridge-v2/'

async function alphaMask(file) {
  return sharp(ridge + file).resize(8192, 4096, { kernel: 'linear' }).extractChannel('alpha').raw().toBuffer()
}

// The land mask excludes floating ice. Distinguish its neutral grey from
// blue water in the original ecology layer, only in the southernmost quarter.
async function southernIce() {
  const source = await sharp(ridge + 'style-ecology.webp')
    .extract({ left: 0, top: 1536, width: 4096, height: 512 }).removeAlpha().raw().toBuffer()
  const mask = Buffer.alloc(4096 * 512)
  for (let i = 0; i < mask.length; i++) {
    const r = source[3 * i], b = source[3 * i + 2]
    mask[i] = Math.round(255 * unit((r / Math.max(1, b) - .4) * 2.4) * unit((r - 40) / 48))
  }
  return sharp(mask, { raw: { width: 4096, height: 512, channels: 1 } })
    .resize(8192, 1024, { kernel: 'linear' }).greyscale().raw().toBuffer()
}

// The former cotton texture was multiplied into the old WebP tiles. Start
// with the untextured 8K pyramid and composite the original cartography.
async function makeTileReader() {
  const overlays = []
  for (const path of [
    'public/mapplus/natural-ridge-v2/ocean-depth-parchment-v8-q98-v1.webp',
    'design/map-sources/mappro-ink/waterways-v1.webp',
    'design/map-sources/mappro-ink/labels.png',
  ]) {
    overlays.push(await sharp(path).resize(8192, 4096, { kernel: 'cubic' }).ensureAlpha().raw().toBuffer())
  }
  return async (x, y) => {
    const layers = []
    for (let dx = 0; dx < 2; dx++) {
      for (let dy = 0; dy < 2; dy++) {
        const input = 'public/mapplus/terrain-16k-clean-v1/5/' + (2 * x + dx) + '/' + (2 * y + dy) + '.webp'
        layers.push({ input, left: dx * 512, top: dy * 512 })
      }
    }
    for (const layer of overlays) {
      const input = Buffer.allocUnsafe(1024 * 1024 * 4)
      for (let row = 0; row < 1024; row++) {
        const start = ((y * 1024 + row) * 8192 + x * 1024) * 4
        layer.copy(input, row * 4096, start, start + 4096)
      }
      layers.push({ input, raw: { width: 1024, height: 1024, channels: 4 } })
    }
    return sharp({ create: { width: 1024, height: 1024, channels: 4, background: '#fff' } })
      .composite(layers).raw().toBuffer()
  }
}

async function bake() {
  const land = await alphaMask('land-color-mask.png')
  const snow = await alphaMask('polar-land-snow-v1.webp')
  const ice = await southernIce()
  const readTile = await makeTileReader()
  const hash = createHash('sha256')
  const tiles = []
  for (let x = 0; x < 8; x++) {
    for (let y = 0; y < 4; y++) {
      const file = x + '/' + y + '.webp'
      const base = await readTile(x, y)
      const pixels = Buffer.allocUnsafe(1024 * 1024 * 3)
      for (let row = 0; row < 1024; row++) {
        const offset = (y * 1024 + row) * 8192 + x * 1024
        for (let col = 0; col < 1024; col++) {
          const p = row * 1024 + col
          const i = p * 4, q = offset + col
          const level = Math.round((.213 * base[i] + .715 * base[i + 1] + .072 * base[i + 2]) * .943)
          const correction = (16 + .075 * level) * unit(level / 90)
          const lift = landLift[level]
          const solid = land[q] / 255
          const frozen = y === 3 ? (1 - solid) * ice[q - 3072 * 8192] / 255 +
            solid * unit(snow[q] / 166) : 0
          for (let c = 0; c < 3; c++) {
            const source = Math.floor(base[i + c] * sourceGain[c])
            const neutral = Math.max(0, Math.min(255, source + temperature[c] * correction + lift))
            const normal = sea[level][c] * (1 - solid) + neutral * solid
            const white = Math.max(0, Math.min(255, iceWhite[c] + (level - 218) * .94))
            pixels[p * 3 + c] = Math.round(normal + (white - normal) * frozen)
          }
        }
      }
      const bytes = await sharp(pixels, { raw: { width: 1024, height: 1024, channels: 3 } })
        .webp({ quality: 85, effort: 5, smartSubsample: true }).toBuffer()
      hash.update(bytes)
      tiles.push({ x, file, bytes })
    }
  }
  const url = '/mappro/tiles/' + hash.digest('hex').slice(0, 12) + '/1024/'
  for (const { x, file, bytes } of tiles) {
    mkdirSync('public' + url + x, { recursive: true })
    writeFileSync('public' + url + file, bytes)
  }
  writeFileSync('src/mappro/terrain.js', "// Generated by scripts/export-mappro-terrain.cjs\nexport const terrain = '" + url + "{x}/{y}.webp'\n")
  console.log(url, tiles.length, 'tiles, bytes:', tiles.reduce((n, t) => n + t.bytes.length, 0))
}

bake().catch(error => { console.error(error); process.exitCode = 1 })
