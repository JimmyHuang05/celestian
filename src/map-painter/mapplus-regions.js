import { colorAt } from './countries.js'

const groups = [
  ['奥兰尼亚王国', [
    ['alania', '奥兰尼亚本土'],
    ['vestin', '维斯廷自治领'],
    ['north-ingleton', '英普顿殖民地'],
    ['clemeny', '克莱蒙殖民地'],
    ['ungerleider', '普罗维登提亚联合拓殖区'],
    ['whitecliff', '白崖角'],
    ['whitecliff-zone', '白崖污染区'],
    ['north-sea-zone', '北海以太能污染区'],
  ]],
  ['海岸邦联', [
    ['coastal-confederation', '海岸邦联'],
    ['cross-isles', '十字群岛'],
  ]],
  ['伊士达维拉王国', [
    ['meridia-dominion', '澳斯兰总督辖区'],
    ['wilhelmina', '阿布里戈岛'],
    ['estavira', '伊士达维拉王国'],
    ['ash-island', '灰岛'],
    ['ash-island-outer', '灰岛外围'],
    ['ash-island-exclusion', '灰岛环火山封锁区'],
    ['ash-island-core', '灰岛火山核心区'],
  ]],
  ['拿威亚王国', [['ambra-kingdom', '最尊贵的拿威亚王国']]],
  ['威玛利自治公社', [['ambra-republic', '自由的威玛利自治公社']]],
  ['圣兰德骑士团国', [['roland', '圣兰德骑士团国'], ['dawn-island', '晨曦岛']]],
  ['琥珀地区', [['ambra-peninsula', '琥珀半岛']]],
  ['地点资料中提到的国家', [
    ['velogoriya', '维洛戈里亚帝国'],
    ['eastern-empire', '东方帝国'],
  ]],
  ['苏拉尔大陆', [['meridia', '苏拉尔大陆']]],
  ['梅里迪亚大陆', [['meridia-continent', '梅里迪亚大陆']]],
  ['诺比斯大陆', [
    ['rodria', '诺比斯大陆'],
    ['oskrilovsky', '奥斯奇里洛夫斯基岛'],
  ]],
  ['特殊地区', [
    ['continental-barrier', '大陆屏障'],
    ['draconis', '有龙之地'],
  ]],
]

const entries = groups.flatMap(([group, regions]) => regions.map(([preset, name]) => ({ preset, group, name })))
const byPreset = new Map(entries.map(entry => [entry.preset, entry]))
export const mapPlusRegionPreset = preset => byPreset.get(preset)

export function addMapPlusRegions(model, { fresh = false } = {}) {
  if (model.paletteOnly) return
  if (fresh) model.regions = []
  const ids = new Set(model.regions.map(region => region.id))
  const known = new Set(model.regions.map(region => region.preset))
  let nextId = 1
  let changed = false
  for (const [index, { preset, name }] of entries.entries()) {
    if (known.has(preset)) continue
    const existing = model.regions.find(region => !region.preset && region.name === name)
    if (existing) {
      existing.preset = preset
    } else {
      while (ids.has(nextId)) nextId++
      if (nextId > 65534) break
      ids.add(nextId)
      model.regions.push({ id: nextId, name, preset, color: colorAt(index) })
    }
    changed = true
  }
  if (changed) model.changed()
}

export function groupMapPlusRegions(regions) {
  const sections = new Map(groups.map(([group]) => [group, []]))
  sections.set('自定义条目', [])
  for (const region of regions) {
    sections.get(mapPlusRegionPreset(region.preset)?.group || '自定义条目').push(region)
  }
  return [...sections].filter(([, items]) => items.length)
}
