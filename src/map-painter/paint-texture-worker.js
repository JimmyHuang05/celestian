import { CHUNK } from './model.js'
import { paintTexture } from './paint-texture.js'
import { readLandCoverage } from './paint-land-coverage.js'

let context, image, world, parcelBorders
const coverages = new Map()
function coverage(cx, cy) {
  const key = `${cx},${cy}`
  let alpha = coverages.get(key)
  if (alpha) coverages.delete(key)
  else alpha = readLandCoverage(context, image, world, cx, cy)
  coverages.set(key, alpha)
  if (coverages.size > 384) coverages.delete(coverages.keys().next().value)
  return alpha
}

self.onmessage = ({ data }) => {
  if (data.image) {
    image = data.image
    world = data.world
    context = new OffscreenCanvas(CHUNK, CHUNK).getContext('2d', { willReadFrequently: true })
    return
  }
  if (data.borderPath) {
    parcelBorders = new Path2D(data.borderPath)
    return
  }
  if (data.borderView) {
    const { x, y, scaleX, scaleY, width, height, padding, dpr } = data.borderView
    const canvas = new OffscreenCanvas(Math.ceil((width + 2 * padding) * dpr), Math.ceil((height + 2 * padding) * dpr))
    const border = canvas.getContext('2d', { willReadFrequently: true })
    border.setTransform(scaleX * dpr, 0, 0, scaleY * dpr, (x + padding) * dpr, (y + padding) * dpr)
    border.strokeStyle = '#61442e9c'
    border.lineWidth = .85 / scaleX
    border.lineCap = 'round'
    border.stroke(parcelBorders)
    const bitmap = canvas.transferToImageBitmap()
    self.postMessage({ border: bitmap }, [bitmap])
    return
  }
  const palette = new Map(data.palette), results = []
  for (const { cx, cy, labels, halo, width, feather, resolution } of data.tiles) {
    const alpha = new Uint8Array(width * width)
    const x0 = cx * CHUNK - halo, y0 = cy * CHUNK - halo
    for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) {
      if (x < 0 || y < 0 || x * CHUNK >= world.width || y * CHUNK >= world.height) continue
      const source = coverage(x, y)
      const left = Math.max(x0, x * CHUNK), right = Math.min(x0 + width, (x + 1) * CHUNK)
      for (let py = Math.max(y0, y * CHUNK); py < Math.min(y0 + width, (y + 1) * CHUNK); py++) {
        const from = (py - y * CHUNK) * CHUNK + left - x * CHUNK, to = (py - y0) * width + left - x0
        alpha.set(source.subarray(from, from + right - left), to)
      }
    }
    const canvas = new OffscreenCanvas(resolution + 2, resolution + 2)
    const pixels = paintTexture(labels, alpha, width, halo, resolution, feather, palette)
    canvas.getContext('2d').putImageData(new ImageData(pixels, canvas.width, canvas.height), 0, 0)
    results.push(canvas.transferToImageBitmap())
  }
  self.postMessage({ images: results }, results)
}
