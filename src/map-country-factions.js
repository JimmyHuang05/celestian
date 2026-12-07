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
    name: '奥兰尼亚帝国',
  },
  'hispernia-covenant': {
    id: 'hispernia-covenant',
    name: '查士赫里忒圣约',
  },
  'coastal-bloc': {
    id: 'coastal-bloc',
    name: '滨海国家集团',
  },
  'hohen-vishch-alliance': {
    id: 'hohen-vishch-alliance',
    name: '霍恩河-维什支海同盟',
  },
  'peoples-liberation-front': {
    id: 'peoples-liberation-front',
    name: '人民解放阵线',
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
  '海岸邦联': 'coastal-bloc',
  '伊士达维拉诸王国': 'coastal-bloc',
  '伊士达维拉王国': 'coastal-bloc',
  '拿威亚王国': 'coastal-bloc',
  'coastal-confederation': 'coastal-bloc',
  'estavira': 'coastal-bloc',
  'political-2': 'coastal-bloc',
  'political-3': 'coastal-bloc',
  '澳斯兰总督辖区': 'coastal-bloc',
  '圣马德罗总督辖区': 'coastal-bloc',
  'meridia-dominion': 'coastal-bloc',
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
  '木罗尼军政管区': 'hohen-vishch-alliance',
  'custom-region-60414': 'hohen-vishch-alliance',
  'custom-region-64473': 'hohen-vishch-alliance',
  'custom-region-61881': 'hohen-vishch-alliance',
  'custom-region-63066': 'hohen-vishch-alliance',
  '科尔基亚王国': 'hohen-vishch-alliance',
  '乌拉图王国': 'hohen-vishch-alliance',
  '威玛利自治公社': 'peoples-liberation-front',
  '自由的威玛利自治公社': 'peoples-liberation-front',
  '美佐兰公社联合': 'peoples-liberation-front',
  '勃里托纳先锋国': 'peoples-liberation-front',
  'political-4': 'peoples-liberation-front',
  'custom-region-34341': 'peoples-liberation-front',
})

export function countryFaction(row) {
  if (!row) return null
  const key = [row.region_id, row.sourceRegionId, row.group_id, row.title].find(
    value => value && COUNTRY_FACTIONS[value]
  )
  if (!key) return null
  return FACTIONS[COUNTRY_FACTIONS[key]] || null
}
