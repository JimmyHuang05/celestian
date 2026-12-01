// The political renderer emits closed rings with absolute M/L coordinate pairs.
const vertex = /([ML])\s*([-+\d.eE]+)[\s,]+([-+\d.eE]+)/g

export function projectInset(outline) {
  if (!outline.dataset.worldBox) return
  const [, north, width, height] = outline.dataset.worldBox.split(' ').map(Number)
  const shapes = [...outline.querySelectorAll('path[data-region-id]')]
  const xs = new Set()
  let minY = Infinity, maxY = -Infinity
  for (const shape of shapes) {
    for (const [, , x, y] of shape.getAttribute('d').matchAll(vertex)) {
      xs.add(Number(x))
      minY = Math.min(minY, Number(y))
      maxY = Math.max(maxY, Number(y))
    }
  }
  if (!xs.size) return
  // Center the shortest occupied longitude interval, even across the world seam.
  const sorted = [...xs].sort((a, b) => a - b)
  let gap = sorted[0] + width - sorted.at(-1)
  let start = sorted[0]
  for (let i = 1; i < sorted.length; i++) {
    const nextGap = sorted[i] - sorted[i - 1]
    if (nextGap > gap) { gap = nextGap; start = sorted[i] }
  }
  const centerX = start + (width - gap) / 2
  const latitude = y => Math.PI * (.5 - (y - north) / height)
  const phi0 = latitude((minY + maxY) / 2)
  const sin0 = Math.sin(phi0), cos0 = Math.cos(phi0)
  const radius = height / Math.PI
  // Lambert azimuthal equal-area, north up at the center.
  function projectPath(d) {
    return d.replace(vertex, (_, command, x, y) => {
      const delta = 2 * Math.PI * (Number(x) - centerX) / width
      const phi = latitude(Number(y))
      const sin = Math.sin(phi), cos = Math.cos(phi), east = cos * Math.cos(delta)
      const k = radius * Math.sqrt(2 / Math.max(1e-12, 1 + sin0 * sin + cos0 * east))
      return command + (k * cos * Math.sin(delta)).toFixed(4) + ',' +
        (k * (sin0 * east - cos0 * sin)).toFixed(4)
    })
  }
  for (const shape of shapes) shape.setAttribute('d', projectPath(shape.getAttribute('d')))
  const bounds = outline.getBBox()
  const pad = Math.max(bounds.width, bounds.height) * .08 + 4
  outline.setAttribute('viewBox', [bounds.x - pad, bounds.y - pad, bounds.width + 2 * pad, bounds.height + 2 * pad].join(' '))
  return projectPath
}
