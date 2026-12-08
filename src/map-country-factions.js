// Faction definitions and country/region-to-faction mappings.
// When a country has no entry here, MapDetail renders the neutral Celestian astrolabe seal.
//
// Example:
// export const FACTIONS = Object.freeze({
//   entente: {
//     id: 'entente',
//     name: '协约同盟',
//     emblem: '/factions/entente-crest.webp',
//     color: '#88a7d6',
//   },
// })
// export const COUNTRY_FACTIONS = Object.freeze({
//   '奥兰尼亚帝国': 'entente',
// })
export const DEFAULT_FACTION_LABEL = '无阵营'

export const FACTIONS = Object.freeze({
  'orania-empire': {
    id: 'orania-empire',
    name: '帝国联邦',
    emblem: '/factions/orania-empire-crest.webp',
  },
  'hispernia-covenant': {
    id: 'hispernia-covenant',
    name: '查士赫里忒圣约',
    emblem: '/factions/hispernia-covenant-crest.webp',
  },
  'peoples-liberation-front': {
    id: 'peoples-liberation-front',
    name: '工团国际',
    emblem: '/factions/peoples-liberation-front-crest.webp',
  },
  'kalisande-pact': {
    id: 'kalisande-pact',
    name: '阿尔蒂库里翁同盟',
    emblem: '/factions/kalisande-pact-crest.webp',
  },
  'hohen-vishch-alliance': {
    id: 'hohen-vishch-alliance',
    name: '霍恩河-维什支海同盟',
    emblem: '/factions/hohen-vishch-alliance-crest.webp',
  },
})

export const COUNTRY_FACTIONS = Object.freeze({
  '奥兰尼亚王国': 'orania-empire',
  '奥兰尼亚帝国': 'orania-empire',
  '奥兰尼亚本土': 'orania-empire',
  '维斯廷自治领': 'orania-empire',
  '布列托尼亚亲王国': 'orania-empire',
  '布列托尼亚公国': 'orania-empire',
  'custom-armorica': 'orania-empire',
  '克莱蒙殖民地': 'orania-empire',
  '克莱曼尼殖民地': 'orania-empire',
  '英普顿殖民地': 'orania-empire',
  '北英普顿殖民地': 'orania-empire',
  '普罗维登提亚联合拓殖区': 'orania-empire',
  '昂格莱德联合拓殖区': 'orania-empire',
  '长湾殖民地': 'orania-empire',
  '克莱蒙自治领': 'orania-empire',
  '英普顿自治领': 'orania-empire',
  '马普利海峡城邦': 'orania-empire',
  '马普利保护国': 'orania-empire',
  'alania': 'orania-empire',
  'vestin': 'orania-empire',
  'clemeny': 'orania-empire',
  'north-ingleton': 'orania-empire',
  'ungerleider': 'orania-empire',
  'long-bay': 'orania-empire',
  '希士伯尼亚': 'hispernia-covenant',
  '塞利都': 'hispernia-covenant',
  '斐拉克斯': 'hispernia-covenant',
  '迈瑙斯': 'hispernia-covenant',
  '迦玛勒共和国': 'hispernia-covenant',
  'custom-ionia': 'hispernia-covenant',
  'custom-pharos': 'hispernia-covenant',
  'custom-delos': 'hispernia-covenant',
  'custom-east-illyria': 'hispernia-covenant',
  '威玛利自治公社': 'peoples-liberation-front',
  '自由的威玛利自治公社': 'peoples-liberation-front',
  '美佐兰公社联合': 'peoples-liberation-front',
  '勃里托纳先锋国': 'peoples-liberation-front',
  'political-4': 'peoples-liberation-front',
  'custom-region-34341': 'peoples-liberation-front',
  '提尔塞尼亚': 'kalisande-pact',
  '迦玛勒国': 'kalisande-pact',
  '哥拉尼共和国': 'kalisande-pact',
  '庇拉维国': 'kalisande-pact',
  'custom-38e5ee7b-44d1-42ec-bb8f-794a72e8b725': 'kalisande-pact',
  'custom-west-illyria': 'kalisande-pact',
  'custom-region-58112': 'kalisande-pact',
  'custom-region-34879': 'kalisande-pact',
  '全维洛戈里亚帝国': 'hohen-vishch-alliance',
  '维洛戈里亚帝国': 'hohen-vishch-alliance',
  '沃龙佐边疆区': 'hohen-vishch-alliance',
  '霍亨泰因君主国': 'hohen-vishch-alliance',
  '神圣的霍亨泰因君主国': 'hohen-vishch-alliance',
  '霍亨泰因帝国': 'hohen-vishch-alliance',
  '神圣的霍亨泰因帝国': 'hohen-vishch-alliance',
  'custom-hohentein': 'hohen-vishch-alliance',
  '波摩拉帝国专员辖区': 'hohen-vishch-alliance',
  '利希玛帝国专员辖区': 'hohen-vishch-alliance',
  '扎雷亚帝国专员辖区': 'hohen-vishch-alliance',
  '格吕纳帝国专员辖区': 'hohen-vishch-alliance',
  '布雷加帝国专员辖区': 'hohen-vishch-alliance',
  '林德河谷帝国专员辖区': 'hohen-vishch-alliance',
  '新法尔肯施塔特保护领': 'hohen-vishch-alliance',
  '木罗尼军政管区': 'hohen-vishch-alliance',
  'custom-region-60414': 'hohen-vishch-alliance',
  'custom-region-64473': 'hohen-vishch-alliance',
  'custom-region-61881': 'hohen-vishch-alliance',
  'custom-region-63066': 'hohen-vishch-alliance',
  '科尔基亚王国': 'hohen-vishch-alliance',
  '乌拉图王国': 'hohen-vishch-alliance',
})

// Legacy /map and /mapplus use different region vocabularies. A few keys only
// ever match on one side; keep them scoped to that atlas so a dossier opened in
// one map cannot pick up a faction from the other map's names.
const LEGACY_ONLY_KEYS = new Set([
  '克莱曼尼殖民地',
  '北英普顿殖民地',
])

const MAPPLUS_ONLY_KEYS = new Set([
  '奥兰尼亚王国',
  '奥兰尼亚本土',
  '布列托尼亚亲王国',
  '布列托尼亚公国',
  'custom-armorica',
  '克莱蒙殖民地',
  '英普顿殖民地',
  '长湾殖民地',
  'alania',
  'vestin',
  'clemeny',
  'north-ingleton',
  'ungerleider',
  '希士伯尼亚',
  '塞利都',
  '斐拉克斯',
  '迈瑙斯',
  '迦玛勒共和国',
  'custom-ionia',
  'custom-pharos',
  'custom-delos',
  'custom-east-illyria',
  '威玛利自治公社',
  '自由的威玛利自治公社',
  '美佐兰公社联合',
  '勃里托纳先锋国',
  'political-4',
  'custom-region-34341',
  '提尔塞尼亚',
  '迦玛勒国',
  '哥拉尼共和国',
  '庇拉维国',
  'custom-38e5ee7b-44d1-42ec-bb8f-794a72e8b725',
  'custom-west-illyria',
  'custom-region-58112',
  'custom-region-34879',
  'long-bay',
  '长湾殖民地',
  '克莱蒙自治领',
  '英普顿自治领',
  '马普利海峡城邦',
  '马普利保护国',
  '全维洛戈里亚帝国',
  '维洛戈里亚帝国',
  '沃龙佐边疆区',
  '霍亨泰因君主国',
  '神圣的霍亨泰因君主国',
  '霍亨泰因帝国',
  '神圣的霍亨泰因帝国',
  'custom-hohentein',
  '波摩拉帝国专员辖区',
  '利希玛帝国专员辖区',
  '扎雷亚帝国专员辖区',
  '格吕纳帝国专员辖区',
  '布雷加帝国专员辖区',
  '林德河谷帝国专员辖区',
  '新法尔肯施塔特保护领',
  '木罗尼军政管区',
  'custom-region-60414',
  'custom-region-64473',
  'custom-region-61881',
  'custom-region-63066',
  '科尔基亚王国',
  '乌拉图王国',
])

// atlas: 'map' | 'mapplus'. Omitting it keeps the historical all-keys behavior.
export function countryFaction(row, atlas) {
  if (!row) return null
  const excluded = atlas === 'mapplus' ? LEGACY_ONLY_KEYS
    : atlas === 'map' ? MAPPLUS_ONLY_KEYS : null
  const key = [row.region_id, row.sourceRegionId, row.group_id, row.title].find(
    value => value && COUNTRY_FACTIONS[value] && !(excluded && excluded.has(value))
  )
  if (!key) return null
  return FACTIONS[COUNTRY_FACTIONS[key]] || null
}
