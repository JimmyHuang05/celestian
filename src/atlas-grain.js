export const atlasGrainOpacity = .34

// Keep the generator local to each scene. The atlas continues its sequence
// after the paper has been drawn to place stars and eye specks.
export function createAtlasRandom() {
  let seed = 170031
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export function createAtlasGrain(random = createAtlasRandom()) {
  const canvas = document.createElement('canvas')
  canvas.width = 1000
  canvas.height = 850
  const context = canvas.getContext('2d')
  const image = context.createImageData(canvas.width, canvas.height)
  const pixels = image.data
  for (let i = 0; i < pixels.length; i += 4) {
    const gray = random() < .53 ? 0 : 255
    pixels[i] = pixels[i + 1] = pixels[i + 2] = gray
    pixels[i + 3] = random() ** 2 * 37
  }
  context.putImageData(image, 0, 0)
  return canvas
}
