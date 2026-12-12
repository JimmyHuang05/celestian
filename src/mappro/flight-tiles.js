const vertex = `
attribute vec2 corner;
uniform vec4 rect;
varying vec2 uv;
void main() {
  uv = corner;
  gl_Position = vec4(rect.xy + corner * rect.zw, 0.0, 1.0);
}`

const fragment = `
precision mediump float;
uniform sampler2D tile;
varying vec2 uv;
void main() {
  gl_FragColor = texture2D(tile, uv);
}`

function tileProgram(gl) {
  const program = gl.createProgram()
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program
  gl.deleteProgram(program)
  return null
}

export function installFlightTiles(map, layer, tileSize, rasterWidth, rasterHeight) {
  const tiles = new Map()
  const columns = rasterWidth / tileSize
  const rows = rasterHeight / tileSize
  const key = (x, y) => y * columns + x
  // The entire 8K raster occupies 128 MiB (RGBA). On constrained devices
  // keep only the visible subset, or leave the full-resolution layer to Leaflet.
  const budget = (navigator.deviceMemory <= 4 ? 64 : 128) * 1024 ** 2
  const capacity = Math.floor(budget / (tileSize ** 2 * 4))
  const useIdle = window.requestIdleCallback && window.cancelIdleCallback
  const idle = useIdle ? window.requestIdleCallback.bind(window)
    : callback => setTimeout(() => callback({ timeRemaining: () => 0 }), 32)
  const cancelIdle = useIdle ? window.cancelIdleCallback.bind(window) : clearTimeout
  let renderer, idleJob, retirement, flying = false, failed = false, moving = false, composing = false

  function showLeaflet() {
    composing = false
    if (renderer) renderer.canvas.hidden = true
    layer.getContainer()?.classList.remove('mappro__raster--masked')
  }

  function clearTextures() {
    if (!renderer) return
    for (const tile of tiles.values()) {
      if (tile.texture) renderer.gl.deleteTexture(tile.texture)
      tile.texture = undefined
    }
    renderer.canvas.width = renderer.canvas.height = 1
  }

  function init() {
    if (failed) return
    if (renderer) return renderer
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl', { alpha: false, antialias: false, failIfMajorPerformanceCaveat: true })
    const program = gl && tileProgram(gl)
    if (!program) {
      failed = true
      return
    }
    canvas.className = 'mappro__flight-raster'
    canvas.hidden = true
    canvas.setAttribute('aria-hidden', 'true')
    canvas.addEventListener('webglcontextlost', () => {
      failed = true
      showLeaflet()
      clearTextures()
    }, { once: true })
    map.getContainer().prepend(canvas)
    const buffer = gl.createBuffer()
    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW)
    const corner = gl.getAttribLocation(program, 'corner')
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0)
    gl.enableVertexAttribArray(corner)
    renderer = { canvas, gl, buffer, program, rect: gl.getUniformLocation(program, 'rect') }
    return renderer
  }

  function warm() {
    if (idleJob !== undefined || failed || (moving && !flying) || document.hidden) return
    if (![...tiles.values()].some(tile => tile.wanted && !tile.texture)) return
    idleJob = idle(deadline => {
      idleJob = undefined
      if ((moving && !flying) || document.hidden) return
      const target = init()
      if (!target) return
      const { gl } = target
      let count = 0
      for (const tile of tiles.values()) {
        if (!tile.wanted || tile.texture) continue
        if (count && (count >= (flying ? 2 : 4) || deadline.timeRemaining() < 3)) break
        count++
        const texture = gl.createTexture()
        if (!texture) {
          failed = true
          clearTextures()
          return
        }
        gl.bindTexture(gl.TEXTURE_2D, texture)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
        try {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tile.image)
          tile.texture = texture
        } catch {
          gl.deleteTexture(texture)
          failed = true
          showLeaflet()
          clearTextures()
          return
        }
      }
      // Check the batch once. getError can synchronize the CPU and GPU.
      if (gl.getError() !== gl.NO_ERROR) {
        failed = true
        clearTextures()
        return
      }
      warm()
    })
  }

  function loaded({ tile, coords }) {
    const id = key(coords.x, coords.y)
    const old = tiles.get(id)
    if (old?.texture) renderer.gl.deleteTexture(old.texture)
    // Start decoding into textures while the remaining tiles are in flight.
    const wanted = capacity >= columns * rows
    tiles.set(id, { image: tile, coords, wanted })
    if (wanted) warm()
  }

  function unloaded({ tile, coords }) {
    const id = key(coords.x, coords.y)
    const saved = tiles.get(id)
    if (saved?.image !== tile) return
    if (saved.texture) renderer.gl.deleteTexture(saved.texture)
    tiles.delete(id)
  }

  function frame() {
    if (!flying || !renderer || failed) return
    // Adopt WebGL only when every visible tile is ready. If coverage is
    // lost later, stay on Leaflet for the rest of this flight.
    const { gl, canvas, rect } = renderer
    const { x: width, y: height } = map.getSize()
    if (!width || !height) return showLeaflet()
    const { min } = map.getPixelBounds()
    const span = map.getZoomScale(map.getZoom(), 0) * tileSize
    const originX = Math.min(Math.max(0, columns * span - width), Math.max(0, min.x))
    const originY = Math.min(Math.max(0, rows * span - height), Math.max(0, min.y))
    const left = Math.floor(originX / span)
    const right = Math.min(columns - 1, Math.ceil((originX + width) / span) - 1)
    const top = Math.floor(originY / span)
    const bottom = Math.min(rows - 1, Math.ceil((originY + height) / span) - 1)
    for (let y = top; y <= bottom; y++) for (let x = left; x <= right; x++) {
      if (!tiles.get(key(x, y))?.texture) {
        if (composing) {
          flying = false
          showLeaflet()
        }
        return
      }
    }
    const ratio = Math.min(2, devicePixelRatio || 1)
    const w = Math.round(width * ratio)
    const h = Math.round(height * ratio)
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
      gl.viewport(0, 0, w, h)
    }
    for (let y = top; y <= bottom; y++) for (let x = left; x <= right; x++) {
      gl.bindTexture(gl.TEXTURE_2D, tiles.get(key(x, y)).texture)
      gl.uniform4f(rect, (x * span - originX) * 2 / width - 1, 1 - (y * span - originY) * 2 / height,
        span * 2 / width, -span * 2 / height)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    }
    if (!composing) {
      composing = true
      canvas.hidden = false
      layer.getContainer()?.classList.add('mappro__raster--masked')
    }
  }

  function start() {
    flying = !failed && !document.hidden
    warm()
    frame()
  }

  function pause() {
    moving = true
    if (idleJob !== undefined) cancelIdle(idleJob)
    idleJob = undefined
  }

  function prepare() {
    if (moving || flying || document.hidden || failed) return
    const bounds = map.getBounds()
    const a = map.project(bounds.getNorthWest(), 0)
    const b = map.project(bounds.getSouthEast(), 0)
    const visible = [...tiles.values()].filter(({ coords: { x, y } }) =>
      (x + 1) * tileSize > a.x && x * tileSize < b.x &&
      (y + 1) * tileSize > a.y && y * tileSize < b.y)
    const wanted = new Set(visible.length <= capacity ? visible : [])
    if (wanted.size) {
      for (const tile of tiles.values()) {
        if (wanted.size >= capacity) break
        if (tile.texture) wanted.add(tile)
      }
    }
    for (const tile of tiles.values()) {
      tile.wanted = wanted.has(tile)
      if (!tile.wanted && tile.texture) {
        renderer.gl.deleteTexture(tile.texture)
        tile.texture = undefined
      }
    }
    warm()
  }

  function settle() {
    moving = false
    prepare()
  }

  function visibility() {
    clearTimeout(retirement)
    if (document.hidden) {
      retirement = setTimeout(() => {
        flying = false
        showLeaflet()
        clearTextures()
      }, 6000)
    } else prepare()
  }

  function stop() {
    flying = false
    showLeaflet()
    prepare()
  }

  document.addEventListener('visibilitychange', visibility)
  map.on('movestart', pause).on('moveend', settle)
  layer.on('tileload', loaded).on('tileunload', unloaded).on('load', prepare)
  const container = map.getContainer()
  container.addEventListener('pointerenter', prepare)
  map.on('mappro-pushstart', start).on('move', frame).on('mappro-pushend', stop)
  return () => {
    map.off('mappro-pushstart', start).off('move', frame).off('mappro-pushend', stop)
    layer.off('tileload', loaded).off('tileunload', unloaded).off('load', prepare)
    container.removeEventListener('pointerenter', prepare)
    clearTimeout(retirement)
    showLeaflet()
    document.removeEventListener('visibilitychange', visibility)
    map.off('movestart', pause).off('moveend', settle)
    pause()
    clearTextures()
    if (renderer) {
      const { gl, canvas, program, buffer } = renderer
      gl.deleteBuffer(buffer)
      gl.deleteProgram(program)
      canvas.remove()
    }
    tiles.clear()
  }
}
