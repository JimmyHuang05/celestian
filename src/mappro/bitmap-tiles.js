// Transfer the original WebP pixels once. Scaling <img> elements during a
// flight can trigger another decode across the viewport at the same zoom.
export function supportsBitmapTiles() {
  return typeof createImageBitmap === 'function' &&
    !(navigator.deviceMemory <= 4) &&
    Boolean(document.createElement('canvas').getContext('bitmaprenderer'))
}

async function loadBitmap(url, signal) {
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error('MapPro image: HTTP ' + response.status)
  const blob = await response.blob()
  signal.throwIfAborted()
  return createImageBitmap(blob)
}

// Single images can transfer immediately. Only terrain needs the upload queue.
export async function paintBitmap(canvas, url, signal) {
  const context = window.createImageBitmap && canvas.getContext('bitmaprenderer')
  if (!context) throw new Error('Bitmap renderer unavailable')
  const bitmap = await loadBitmap(url, signal)
  try {
    signal.throwIfAborted()
    canvas.width = bitmap.width
    canvas.height = bitmap.height
    context.transferFromImageBitmap(bitmap)
  } finally {
    bitmap.close()
  }
}

export function bitmapLayer(L, signal) {
  // Keep fetch and decoding parallel, but spread compositor uploads over
  // several frames instead of submitting 128 MiB of surfaces at once.
  const queue = []
  let frame
  function present() {
    frame = undefined
    queue.shift()()
    if (queue.length) frame = requestAnimationFrame(present)
  }
  signal.addEventListener('abort', () => {
    cancelAnimationFrame(frame)
    for (const commit of queue.splice(0)) commit()
  }, { once: true })
  return L.TileLayer.extend({
    createTile(coords, done) {
      const tile = document.createElement('canvas')
      const context = tile.getContext('bitmaprenderer')
      if (!context) return L.TileLayer.prototype.createTile.call(this, coords, done)
      const url = this.getTileUrl(coords)
      const size = this.getTileSize()
      tile.width = size.x
      tile.height = size.y
      const stale = () => signal.aborted || !tile.isConnected
      function fallback(error) {
        if (stale()) return
        // Some browsers expose the API but reject WebP bitmap transfers.
        const image = new Image()
        image.onload = () => {
          if (stale()) return
          tile.style.background = 'url("' + url + '") center / cover'
          done(null, tile)
        }
        image.onerror = () => { if (!stale()) done(error, tile) }
        image.src = url
      }
      loadBitmap(url, signal).then(bitmap => {
        if (stale()) return bitmap.close()
        queue.push(() => {
          if (stale()) return bitmap.close()
          try {
            context.transferFromImageBitmap(bitmap)
          } catch (error) {
            bitmap.close()
            return fallback(error)
          }
          done(null, tile)
        })
        frame ??= requestAnimationFrame(present)
      }, fallback)
      return tile
    },
  })
}
