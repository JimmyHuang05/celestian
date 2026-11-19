import { CHUNK, PainterModel } from './model.js'
import { readSharedPaint } from './shared-draft.js'
import { traceContours } from './parcel-contours.js'
import { mapPlusRegionPreset } from './mapplus-regions.js'

const sourceIDs = {
  alania: 'region_3_1',
  clemeny: 'region_12_2_1',
  'ash-island': 'region_89',
  'ash-island-outer': 'region_89_2',
}

const empireTerritoryIDs = new Set([1, 2, 33])

function draftOutlines(chunks, width, height) {
  const tiles = new Map(chunks), stride = width + 1
  return traceContours(width, height, add => {
    for (const [key, labels] of tiles) {
      const [cx, cy] = key.split(',').map(Number)
      const west = tiles.get(`${cx - 1},${cy}`), north = tiles.get(`${cx},${cy - 1}`)
      const east = tiles.has(`${cx + 1},${cy}`), south = tiles.has(`${cx},${cy + 1}`)
      const columns = Math.min(CHUNK, width - cx * CHUNK), rows = Math.min(CHUNK, height - cy * CHUNK)
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < columns; x++) {
          const i = y * CHUNK + x, id = (cy * CHUNK + y) * stride + cx * CHUNK + x
          const owner = labels[i] || -1
          const left = (x ? labels[i - 1] : west?.[i + CHUNK - 1]) || -1
          const top = (y ? labels[i - CHUNK] : north?.[i + CHUNK * (CHUNK - 1)]) || -1
          add(id, id + 1, owner, top, 0)
          add(id, id + stride, left, owner, 1)
          if (x === columns - 1 && !east) add(id + 1, id + 1 + stride, owner, -1, 1)
          if (y === rows - 1 && !south) add(id + stride, id + stride + 1, -1, owner, 0)
        }
      }
    }
  }, () => {
    const commands = []
    const point = (command, x, y) => commands.push(`${command}${+x.toFixed(2)} ${+y.toFixed(2)}`)
    return { commands, moveTo: (x, y) => point('M', x, y), lineTo: (x, y) => point('L', x, y), closePath: () => commands.push('Z') }
  }, { drawBorders: false, smoothingPasses: 20, maxDisplacement: 1.65 }).outline
}

export function buildMapPlusTerritories(draft, metadata) {
  const mask = new Uint8Array(CHUNK * CHUNK).fill(1)
  const model = new PainterModel(() => mask, undefined, {
    width: metadata.width, height: metadata.height, sha: metadata.coordinateSystemSha256,
  })
  model.importBackup(draft)
  const chunks = [...model.chunks].map(([key, chunk]) => [key, chunk.labels])
  const outline = draftOutlines(chunks, metadata.width, metadata.height)
  const regions = model.regions.flatMap(region => {
    const geometry = outline(region.id)
    return geometry ? [{ ...region, path: geometry.commands.join('') }] : []
  })
  return { sha: model.world.sha, regions }
}

export async function loadMapPlusTerritories(metadata, originals, signal) {
  let territories
  if (import.meta.env.DEV) {
    const { draft } = await readSharedPaint(signal)
    if (draft) territories = buildMapPlusTerritories(draft, metadata)
  }
  if (!territories) {
    const response = await fetch('/mapplus/territories.json', { signal })
    if (!response.ok) throw Error('无法读取 MapPlus 选区')
    territories = await response.json()
  }
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('viewBox', `0 0 ${metadata.width} ${metadata.height}`)
  svg.setAttribute('preserveAspectRatio', 'none')
  // Leaflet mounts these paths before measuring them and applying the selection styles.
  svg.setAttribute('fill', 'transparent')
  if (territories.sha !== metadata.coordinateSystemSha256) throw Error('MapPlus 选区与当前地图版本不匹配')

  const records = []
  const empire = originals.find(row => row.region_id === sourceIDs.alania)
  const empireParts = territories.regions.filter(region => empireTerritoryIDs.has(region.id))
  const regions = empire && empireParts.length
    ? [...territories.regions.filter(region => !empireTerritoryIDs.has(region.id)), {
        path: empireParts.map(region => region.path).join(''), mergedEmpire: true,
      }]
    : territories.regions
  for (const region of regions) {
    if (region.mergedEmpire) {
      records.push({
        ...empire, mergedEmpire: true,
        countryOverview: {
          capital: '翡兰珀',
          government: '君主制帝国',
          monarch: '伊莎贝拉二世',
          territory: '约 9,500,000 平方公里',
          population: '约 13700 万人',
          ethnicity: '奥兰人',
          religion: '',
        },
      })
      const path = document.createElementNS(ns, 'path')
      path.dataset.regionId = empire.region_id
      path.setAttribute('d', region.path)
      svg.append(path)
      continue
    }
    const preset = mapPlusRegionPreset(region.preset)
    const sourceID = Object.hasOwn(sourceIDs, region.preset) ? sourceIDs[region.preset] : null
    const original = preset && originals.find(row => sourceID ? row.region_id === sourceID : row.title === preset.name)
    const regionID = original?.region_id || (preset ? `paint-${preset.preset}` : `paint-custom-${region.id}`)
    const group = preset && originals.some(row => row.group_id === preset.group) ? preset.group : region.name
    records.push(region.id === 9
      ? {
          region_id: regionID, group_id: '赫尔铎王国',
          title: '赫尔铎王国', foreign_title: 'Kongeriket Herdor',
          countryOverview: {
            government: '峡湾共治王政',
            monarch: '哈康·维尔加德',
            territory: '1,359,472 平方公里',
          },
          description: '赫尔铎王国位于大陆北部，疆域沿峡湾密布的海岸展开，向内陆延伸至群山之间。王国实行峡湾共治王政。王位世袭，新君继位须经诸湾议会承认。现任国王哈康·维尔加德（Håkon Værgard）主持外交与海防，各峡湾的地方事务由各自的议会管理。沿岸航路维系着王国各地，也是赫尔铎通往南方诸国的贸易通道。',
        }
      : original
      ? { ...original, title: original.title || region.name }
      : { region_id: regionID, group_id: group, title: region.name,
          ...(region.preset === 'meridia-dominion' ? { sub_group_id: '梅里迪亚自治领', is_sub_primary: true } : {}) })
    const path = document.createElementNS(ns, 'path')
    path.dataset.regionId = regionID
    path.setAttribute('d', region.path)
    svg.append(path)
  }
  return [svg, records]
}
