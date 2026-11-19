// Shift Atlas into the displayed meridian, then propagate only through land.
export function alignParcelLabels(source, alpha, width, height, shift) {
  const labels = new Int16Array(source.length).fill(-1)
  for (let y = 0; y < height; y++) {
    const row = y * width
    for (let x = 0; x < width; x++) {
      if (alpha[(row + x) * 4 + 3] >= 128) labels[row + x] = source[row + (x + shift) % width]
    }
  }
  const queue = []
  const visit = (index, label) => {
    if (labels[index] >= 0 || alpha[index * 4 + 3] < 128) return
    labels[index] = label
    queue.push(index)
  }
  // Seed only from the original labels. Each subsequent wave travels one
  // orthogonal land pixel, so isolated islands cannot inherit across water.
  const neighbors = (index, label) => {
    const x = index % width
    visit(x ? index - 1 : index + width - 1, label)
    visit(x === width - 1 ? index - width + 1 : index + 1, label)
    if (index >= width) visit(index - width, label)
    if (index < labels.length - width) visit(index + width, label)
  }
  for (let index = 0; index < labels.length; index++) {
    const x = index % width
    if (labels[index] >= 0 || alpha[index * 4 + 3] < 128) continue
    const near = [x ? index - 1 : index + width - 1, x === width - 1 ? index - width + 1 : index + 1,
      index - width, index + width]
    const seed = near.find(i => sourceLabel(i) >= 0)
    if (seed !== undefined) visit(index, sourceLabel(seed))
  }
  function sourceLabel(index) {
    if (index < 0 || index >= labels.length || alpha[index * 4 + 3] < 128) return -1
    const x = index % width
    return source[index - x + (x + shift) % width]
  }
  for (let head = 0; head < queue.length; head++) neighbors(queue[head], labels[queue[head]])
  return labels
}

export async function loadParcelFill(metadata, landImage, signal, { createCanvas = () => document.createElement('canvas'), createPath } = {}) {
  const index = await fetch('/mapplus/parcels/cells.json', { signal })
  if (!index.ok) throw Error('地块索引加载失败')
  const data = await index.json()
  if (data.worldCheck !== metadata.worldCheck || data.centralMeridian !== metadata.sourceCentralMeridian || !data.regionRaster) throw Error('地块与当前底图版本不匹配')
  const { width, height, shift, url } = data.regionRaster
  const response = await fetch(url, { signal })
  if (!response.ok) throw Error('地块栅格加载失败')
  const source = new Int16Array(await response.arrayBuffer())
  if (source.length !== width * height) throw Error('地块栅格尺寸不匹配')
  signal.throwIfAborted()
  const canvas = createCanvas()
  canvas.width = width; canvas.height = height
  const ctx = canvas.getContext('2d')
  ctx.drawImage(landImage, 0, 0, width, height)
  const offset = ((Math.round(shift * width / data.width) % width) + width) % width
  const labels = alignParcelLabels(source, ctx.getImageData(0, 0, width, height).data, width, height, offset)
  const spans = new Map()
  for (let y = 0; y < height; y++) {
    const row = y * width
    for (let x = 0; x < width;) {
      const label = labels[row + x], start = x++
      while (x < width && labels[row + x] === label) x++
      if (label < 0) continue
      if (!spans.has(label)) spans.set(label, [])
      spans.get(label).push(start, x, y)
    }
  }
  return { labels, spans, width, height, ...parcelContours(labels, width, height, createPath) }
}
import { parcelContours } from './parcel-contours.js'
import { CHUNK } from './model.js'

export function* parcelPaintMasks(parcel, label, world, landMask) {
  const path = parcel.outline(label), spans = parcel.spans.get(label)
  if (!path || !spans) return
  const sx = world.width / parcel.width, sy = world.height / parcel.height
  const columns = Math.ceil(world.width / CHUNK), rows = Math.ceil(world.height / CHUNK)
  const chunks = new Set()
  for (let i = 0; i < spans.length; i += 3) {
    // The contour can extend into an adjacent chunk by less than one source pixel.
    const left = Math.max(0, Math.floor((spans[i] - 1) * sx / CHUNK))
    const right = Math.min(columns - 1, Math.floor((spans[i + 1] + 1) * sx / CHUNK))
    const top = Math.max(0, Math.floor((spans[i + 2] - 1) * sy / CHUNK))
    const bottom = Math.min(rows - 1, Math.floor((spans[i + 2] + 2) * sy / CHUNK))
    for (let cy = top; cy <= bottom; cy++) {
      for (let cx = left; cx <= right; cx++) chunks.add(cy * columns + cx)
    }
  }
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = CHUNK
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  for (const key of chunks) {
    const cx = key % columns, cy = Math.floor(key / columns)
    const land = landMask(cx, cy)
    if (!land) continue
    ctx.resetTransform()
    ctx.clearRect(0, 0, CHUNK, CHUNK)
    ctx.setTransform(sx, 0, 0, sy, -cx * CHUNK, -cy * CHUNK)
    ctx.fill(path)
    const rgba = ctx.getImageData(0, 0, CHUNK, CHUNK).data
    const mask = new Uint8Array(CHUNK * CHUNK)
    for (let i = 0; i < mask.length; i++) mask[i] = land[i] && rgba[i * 4 + 3] >= 128
    yield { cx, cy, mask }
  }
}

