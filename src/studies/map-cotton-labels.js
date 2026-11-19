import { migratedLabels as originalLabels } from '../map-migrated-resources.js'
export { migratedMarkers, watchMigratedResources } from '../map-migrated-resources.js'

export async function migratedLabels(metadata, signal) {
  const [svg, index] = await originalLabels(metadata, signal)
  for (const row of index.data) {
    const title = row.title || ''
    const ocean = /洋$/.test(title)
    const sea = ocean || /海$|海峡$|海湾$/.test(title)
    const waterLabel = sea || /湾$|灣$|海域$|深渊$|深淵$/.test(title) || /\b(sea|ocean|bay|gulf|strait|abyss)\b/i.test(row.foreignTitle || row.foreign_title || '')
    const region = /帝国$|王国$|公国$|大陆$|平原$|高原$|山脉$|群岛$/.test(title)
    const factor = ocean ? 1.4 : sea ? 1.18 : region ? 1.12 : .9
    const group = svg.querySelector(`[id="${row.parts[0]}"]`)
    if (!group) continue
    // Match the existing Twincape Bay lettering, including both language lines.
    group.setAttribute('fill', waterLabel ? '#584b38' : region ? '#705938' : '#584b38')
    group.setAttribute('opacity', '1')
    group.dataset.labelRole = ocean ? 'ocean' : sea ? 'sea' : region ? 'region' : 'local'
    for (const [i, text] of [...group.querySelectorAll('text')].entries()) {
      text.setAttribute('font-size', Number(text.getAttribute('font-size')) * factor)
      text.setAttribute('y', Number(text.getAttribute('y')) * factor)
      text.setAttribute('letter-spacing', i ? '.12em' : ocean ? '.38em' : sea ? '.24em' : region ? '.16em' : '.07em')
    }
    // Keep collision bounds consistent with the enlarged, more widely spaced lettering.
    const [x0,y0,x1,y1] = row.bounds, cx=(x0+x1)/2, cy=(y0+y1)/2
    const spread = factor * (ocean ? 1.26 : sea ? 1.13 : 1.06)
    row.bounds = [cx-(x1-x0)*spread/2,cy-(y1-y0)*factor/2,cx+(x1-x0)*spread/2,cy+(y1-y0)*factor/2]
    row.effectiveFontSize *= factor
    if (sea || region) {
      row.minZoom = Math.min(row.minZoom, ocean ? 0 : sea ? 1 : 1.5)
      row.priority = 0
    }
  }
  return [svg, index]
}
