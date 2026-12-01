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
  // Place the two true-scale parallels one sixth of the way in from each end.
  const inset = (maxY - minY) / 6
  const south = latitude(maxY - inset), northParallel = latitude(minY + inset)
  const phi0 = (south + northParallel) / 2
  const logTan = phi => Math.asinh(Math.tan(phi))
  const tSouth = logTan(south), t0 = logTan(phi0)
  const n = northParallel - south < 1e-8 ? Math.sin(phi0)
    : Math.log(Math.cos(south) / Math.cos(northParallel)) / (logTan(northParallel) - tSouth)
  const radius = height / Math.PI
  const scale = radius * Math.cos(south)
  const rho0 = Math.abs(n) > 1e-8 ? scale * Math.exp(n * (tSouth - t0)) / n : 0
  // Spherical Lambert conformal conic; symmetric parallels give its Mercator limit.
  function projectPath(d) {
    return d.replace(vertex, (_, command, x, y) => {
      const turns = (Number(x) - centerX) / width
      const delta = 2 * Math.PI * (turns - Math.round(turns))
      const t = logTan(latitude(Number(y)))
      const angle = n * delta
      const rho = rho0 * Math.exp(n * (t0 - t))
      const east = rho0 ? rho * Math.sin(angle) : scale * delta
      const down = rho0 ? rho0 * Math.expm1(n * (t0 - t)) - 2 * rho * Math.sin(angle / 2) ** 2 : scale * (t0 - t)
      return command + east.toFixed(4) + ',' + down.toFixed(4)
    })
  }
  for (const shape of shapes) shape.setAttribute('d', projectPath(shape.getAttribute('d')))
  const bounds = outline.getBBox()
  const pad = Math.max(bounds.width, bounds.height) * .08 + 4
  outline.setAttribute('viewBox', [bounds.x - pad, bounds.y - pad, bounds.width + 2 * pad, bounds.height + 2 * pad].join(' '))
  return projectPath
}
