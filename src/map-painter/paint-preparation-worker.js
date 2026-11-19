import { CHUNK, PainterModel } from './model.js'
import { readLandCoverage } from './paint-land-coverage.js'
import { loadParcelFill } from './parcel-fill.js'

function recordPath() {
  const commands = []
  return {
    commands,
    moveTo: (x, y) => commands.push(`M${x} ${y}`),
    lineTo: (x, y) => commands.push(`L${x} ${y}`),
    closePath: () => commands.push('Z'),
  }
}

self.onmessage = async ({ data: { image, world, draft, metadata } }) => {
  try {
    if (draft) {
      const ctx = new OffscreenCanvas(CHUNK, CHUNK).getContext('2d', { willReadFrequently: true })
      const model = new PainterModel((cx, cy) => readLandCoverage(ctx, image, world, cx, cy).map(alpha => +(alpha >= 128)), undefined, world)
      model.importBackup(draft)
      const { regions, chunks, paletteOnly } = model
      self.postMessage({ regions, chunks, paletteOnly }, [...chunks.values()].map(({ labels }) => labels.buffer))
    } else {
      const { labels, spans, width, height, borders, outline } = await loadParcelFill(metadata, image, new AbortController().signal, {
        createCanvas: () => new OffscreenCanvas(1, 1), createPath: recordPath,
      })
      const paths = new Map([...spans.keys()].map(id => [id, outline(id).commands.join('')]))
      self.postMessage({ labels, spans, width, height, borders: borders.commands.join(''), paths }, [labels.buffer])
    }
  } catch (error) { self.postMessage({ error: error.message }) }
}
