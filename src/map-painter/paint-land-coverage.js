import { CHUNK } from './model.js'

// Draw only the intersecting source rectangle, with a sampling margin. Keep
// the same global image transform so adjacent chunks sample the same coast.
export function readLandCoverage(ctx, image, world, cx, cy) {
  const { width, height } = world
  const x = cx * CHUNK, y = cy * CHUNK
  const sx = width / image.width, sy = height / image.height
  const left = Math.max(0, Math.floor(x / sx) - 1), top = Math.max(0, Math.floor(y / sy) - 1)
  const right = Math.min(image.width, Math.ceil((x + CHUNK) / sx) + 1)
  const bottom = Math.min(image.height, Math.ceil((y + CHUNK) / sy) + 1)
  ctx.clearRect(0, 0, CHUNK, CHUNK)
  ctx.setTransform(sx, 0, 0, sy, -x, -y)
  ctx.drawImage(image, left, top, right - left, bottom - top, left, top, right - left, bottom - top)
  ctx.resetTransform()
  const rgba = ctx.getImageData(0, 0, CHUNK, CHUNK).data
  const alpha = new Uint8Array(CHUNK * CHUNK)
  const rows = Math.min(CHUNK, height - y), columns = Math.min(CHUNK, width - x)
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      const i = row * CHUNK + col
      alpha[i] = rgba[i * 4 + 3]
    }
  }
  return alpha
}
