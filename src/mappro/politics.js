import { panelWidth } from './camera.js'

const svgNS = 'http://www.w3.org/2000/svg'

function svgElement(name, attributes) {
  const element = document.createElementNS(svgNS, name)
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value)
  return element
}

export function attachPolitics(L, map, world, signal, camera, onSelect, regions) {
  const { viewBox: [width, height], countries } = regions
  signal.throwIfAborted()

  const east = world.getEast()
  const south = world.getSouth()
  const toWorld = (x, y) => L.latLng(y / height * south, x / width * east)
  const hitContext = document.createElement('canvas').getContext('2d')
  const paths = new Map()
  const container = map.getContainer()
  let hovered, active, focusing = false, moving = false

  function countryAt(latlng) {
    const x = latlng.lng / east * width
    const y = latlng.lat / south * height
    // Later paths sit above earlier ones in the source atlas.
    for (let i = countries.length - 1; i >= 0; i--) {
      const country = countries[i]
      const [left, top, right, bottom] = country.bounds
      if (x < left || x > right || y < top || y > bottom) continue
      if (!paths.has(country.id)) paths.set(country.id, new Path2D(country.path))
      if (hitContext.isPointInPath(paths.get(country.id), x, y, 'evenodd')) return country
    }
  }

  function drawCountry(country, mode) {
    const [left, top, right, bottom] = country.bounds
    const width = right - left
    const height = bottom - top
    const padding = 2
    const padded = L.latLngBounds(toWorld(left - padding, top - padding), toWorld(right + padding, bottom + padding))
    const svg = svgElement('svg', {
      viewBox: [left - padding, top - padding, width + 2 * padding, height + 2 * padding].join(' '),
      preserveAspectRatio: 'none',
      'aria-hidden': 'true',
      'data-country-id': country.id,
    })
    svg.dataset.countryState = mode
    const shape = svgElement('path', {
      d: country.path, 'fill-rule': 'evenodd', stroke: '#705334',
      fill: '#87603b', 'fill-opacity': mode === 'hover' ? '.16' : '.28',
      'stroke-linejoin': 'round', 'stroke-width': '1.6', 'vector-effect': 'non-scaling-stroke',
    })
    svg.append(shape)
    const overlay = L.svgOverlay(svg, padded, { className: 'mappro__country', interactive: false }).addTo(map)

    // Load during the push. A slow or missing flag leaves the highlight intact.
    const patternId = `mappro-flag-${country.id}`
    let loaded = false, ready = false
    function fadeIfReady() {
      if (!loaded || !ready || !svg.isConnected) return
      const fill = svgElement('path', {
        d: country.path, 'fill-rule': 'evenodd', fill: `url(#${patternId})`, 'fill-opacity': '.74',
      })
      svg.insertBefore(fill, shape)
      shape.setAttribute('fill-opacity', '0')
      if (matchMedia('(prefers-reduced-motion: reduce)').matches || !fill.animate) return
      const timing = { duration: 460, easing: 'cubic-bezier(.22,.61,.36,1)' }
      // Animate the paint, keeping the border and the SVG layer opacity fixed.
      fill.animate({ fillOpacity: [0, .74] }, timing)
      shape.animate({ fillOpacity: [.28, 0] }, timing)
    }

    if (mode === 'focus' && country.flag) {
      const defs = svgElement('defs', {})
      const pattern = svgElement('pattern', {
        id: patternId, patternUnits: 'userSpaceOnUse', x: left, y: top, width, height,
      })
      const flag = svgElement('image', { width, height, preserveAspectRatio: 'xMidYMid slice' })
      flag.addEventListener('load', () => {
        loaded = true
        fadeIfReady()
      }, { once: true })
      pattern.append(flag)
      defs.append(pattern)
      svg.prepend(defs)
      flag.setAttribute('href', country.flag)
    }

    return {
      country, overlay,
      reveal() {
        ready = true
        fadeIfReady()
      },
      settle() { svg.dataset.countryState = 'selected' },
    }
  }

  function clearActive() {
    active?.overlay.remove()
    active = undefined
  }

  function paintHover(country) {
    container.classList.toggle('mappro__map--country', Boolean(country))
    const target = country === active?.country ? undefined : country
    if (target === hovered?.country) return
    hovered?.overlay.remove()
    hovered = target ? drawCountry(target, 'hover') : undefined
  }

  function clearHover() {
    paintHover()
  }

  function hover(point) {
    paintHover(!moving && point ? countryAt(point) : undefined)
  }

  function movementStart() {
    moving = true
    clearHover()
  }

  function movementEnd() {
    moving = false
  }

  function focus(country, locate = false) {
    if (!country || (!locate && !focusing && active?.country === country)) return
    camera.cancel()
    if (!locate) {
      clearActive()
      onSelect(null)
    }
    clearHover()
    const [left, top, right, bottom] = country.bounds
    const territory = L.latLngBounds(toWorld(left, top), toWorld(right, bottom))
    const size = map.getSize()
    const available = panelWidth() ? size.subtract([panelWidth(), 0]) : L.point(size.x, size.y * .54)
    const extent = map.project(territory.getSouthEast(), 0).subtract(map.project(territory.getNorthWest(), 0))
    const fit = Math.log2(Math.min(available.x * .86 / extent.x, available.y * .86 / extent.y))
    const zoom = Math.min(map.getMaxZoom(), Math.max(map.getMinZoom(), fit))
    if (locate) {
      camera.push(territory.getCenter(), zoom, {})
      return
    }
    camera.push(territory.getCenter(), zoom, {
      start() {
        focusing = true
        active = drawCountry(country, 'focus')
      },
      prepare: () => onSelect({ ...country, preparing: true }),
      reveal: () => active.reveal(),
      cue: () => onSelect(country),
      settle() {
        focusing = false
        active.settle()
      },
      cancel() {
        focusing = false
        clearActive()
        onSelect(null)
      },
    })
  }

  function keyboard(event) {
    const target = hovered?.country ?? active?.country ?? countries[0]
    if (event.key === 'Enter') {
      event.preventDefault()
      focus(target)
    }
  }

  map.on('movestart', movementStart).on('moveend', movementEnd)
  container.addEventListener('keydown', keyboard, { signal })
  container.setAttribute('aria-keyshortcuts', 'Enter')

  return {
    hover,
    focus,
    locate() { if (!focusing && active) focus(active.country, true) },
    selectAt(latlng) {
      const country = countryAt(latlng)
      if (country) focus(country)
    },
    close() {
      if (focusing) camera.cancel()
      clearActive()
      clearHover()
    },
    remove() {
      map.off('movestart', movementStart).off('moveend', movementEnd)
      clearHover()
      clearActive()
      container.removeAttribute('aria-keyshortcuts')
    },
  }
}
