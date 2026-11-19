export function parcelContours(labels, width, height, createPath = () => new Path2D()) {
  const stride = width + 1
  const contours = traceContours(width, height, add => {
    for (let y = 0; y <= height; y++) {
      const top = (y - 1) * width, bottom = y * width, row = y * stride
      for (let x = 0; x <= width; x++) {
        const id = row + x
        if (x < width) add(id, id + 1, y === height ? -1 : labels[bottom + x], y ? labels[top + x] : -1, 0)
        if (y < height) add(id, id + stride, x ? labels[bottom + x - 1] : -1, x === width ? -1 : labels[bottom + x], 1)
      }
    }
  }, createPath)
  return { borders: contours.borders, outline: contours.outline }
}

export function traceContours(width, height, visitEdges, createPath, {
  drawBorders = true, smoothingPasses = 4, maxDisplacement = .55,
} = {}) {
  const stride = width + 1
  const vertices = new Map(), boundaries = [], byLabel = new Map()
  const vertex = id => {
    if (!vertices.has(id)) vertices.set(id, { x: id % stride, y: Math.floor(id / stride), neighbors: [] })
    return vertices.get(id)
  }
  const addSide = (label, from, to, direction) => {
    if (label < 0) return
    if (!byLabel.has(label)) byLabel.set(label, [])
    byLabel.get(label).push({ from, to, direction })
  }
  const add = (from, to, right, left, direction) => {
    if (right === left) return
    const a = vertex(from), b = vertex(to)
    a.neighbors.push(b); b.neighbors.push(a)
    if (drawBorders) boundaries.push([a, b])
    addSide(right, from, to, direction)
    addSide(left, to, from, (direction + 2) % 4)
  }
  visitEdges(add)
  // Smooth the shared graph once. Junctions and map-edge vertices stay fixed,
  // so neighboring regions cannot pull their common boundary apart.
  const movable = [...vertices.values()].filter(v => v.neighbors.length === 2 && v.x > 0 && v.x < width && v.y > 0 && v.y < height)
  for (const v of movable) { v.originX = v.x; v.originY = v.y }
  // Leave nearby sides of thin features on the conservative smoothing budget.
  if (maxDisplacement > .55) {
    for (const v of movable) {
      const local = new Set([v])
      for (const start of v.neighbors) {
        let previous = v, next = start
        for (let step = 0; next && step < 8; step++) {
          local.add(next)
          if (next.neighbors.length !== 2) break
          const following = next.neighbors.find(candidate => candidate !== previous)
          previous = next
          next = following
        }
      }
      v.limit = local.size < 12 ? .55 : maxDisplacement
      for (let dy = -3; dy <= 3 && v.limit > .55; dy++) {
        for (let dx = -3; dx <= 3; dx++) {
          if (Math.abs(dx) + Math.abs(dy) > 3) continue
          const x = v.x + dx, y = v.y + dy
          if (x < 0 || x > width || y < 0 || y > height) continue
          const nearby = vertices.get(y * stride + x)
          if (nearby && !local.has(nearby)) { v.limit = .55; break }
        }
      }
    }
  }
  for (let pass = 0; pass < smoothingPasses; pass++) {
    for (const v of movable) {
      const [a, b] = v.neighbors
      v.nextX = (a.x + 2 * v.x + b.x) / 4
      v.nextY = (a.y + 2 * v.y + b.y) / 4
    }
    for (const v of movable) {
      const dx = v.nextX - v.originX, dy = v.nextY - v.originY
      const factor = Math.min(1, (v.limit ?? maxDisplacement) / (Math.hypot(dx, dy) || 1))
      v.x = v.originX + dx * factor
      v.y = v.originY + dy * factor
    }
  }
  const borders = drawBorders ? createPath() : null
  for (const [a, b] of boundaries) {
    borders.moveTo(a.x, a.y)
    borders.lineTo(b.x, b.y)
  }
  const outlines = new Map()
  function outline(label) {
    if (!byLabel.has(label)) return null
    if (outlines.has(label)) return outlines.get(label)
    const edges = byLabel.get(label), outgoing = new Map(), used = new Set()
    for (const edge of edges) {
      if (!outgoing.has(edge.from)) outgoing.set(edge.from, [])
      outgoing.get(edge.from).push(edge)
    }
    const path = createPath()
    for (const start of edges) {
      if (used.has(start)) continue
      const origin = vertices.get(start.from)
      path.moveTo(origin.x, origin.y)
      let edge = start
      while (edge) {
        used.add(edge)
        const end = vertices.get(edge.to)
        path.lineTo(end.x, end.y)
        if (edge.to === start.from) break
        const candidates = outgoing.get(edge.to).filter(next => !used.has(next))
        // At a diagonal contact, keep the region on the right of the path.
        edge = candidates.find(next => next.direction === (edge.direction + 1) % 4) || candidates[0]
      }
      path.closePath()
    }
    outlines.set(label, path)
    return path
  }
  return { borders, outline }
}
