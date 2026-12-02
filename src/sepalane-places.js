const cities = [
  ['riverbend', '河曲城', 1636.107, 247.971, '城旁的河湾汇入支流，周边村庄在两岸耕种。'],
  ['lakeshore', '湖岸城', 1683.157, 279.154, '辖地包括东北湖岸、东部湖湾和滨湖农田。'],
  ['granary', '禾仓城', 1660.278, 301.781, '河谷农庄经城旁渡口运粮。'],
  ['potters-market', '陶市城', 1697.259, 309.709, '边湖西岸的集市接待来自克莱蒙的商队。'],
]

export const sepalaneMarkers = cities.map(([id, title, x, y, description]) => ({
  id: 'sepalane-' + id, title, type: '城市', description,
  country: '塞帕兰诸城同盟', group_id: '塞帕兰诸城同盟', countryId: 'custom-sepalane',
  lat: (1 - y / 1024) * 5200, lng: x / 2048 * 10800,
}))
