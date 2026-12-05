// World coordinates in the 2048 × 1024 MapPlus frame.
const settlements = [
  ['havnevik', '廷斯沃格', 'Tingsvåg', '首都', 260.5, 123.25, 'political-10', '哈芬威王国',
    '哈芬威王国首都，诸湾联合议会在此集会。河流在南岸湾内入海，沿岸渔船和南来的粮船共用港埠。暖流让这里的通航季较长，船坞、盐仓和鱼行养活了常年定居的居民。各湾代表乘船赴会时，王室在旧码头旁的议事厅接待来客。'],
  ['austnes', '德里夫沃格', 'Drivvåg', '城市', 366.75, 117.75, 'political-10', '哈芬威王国',
    '东湾内岸的商港。东部各村把鱼干、油脂和皮货送到这里，换取海船运来的粮食、盐和木料。入冬前，船主会在湾内修船备货。沿岸村落相距很远，东湾的商事多在本港办结。'],
  ['jokimaki', '库拉瓦拉', 'Kuuravaara', '城市', 188.5, 114.25, 'custom-region-69809', '波赫兰自由地',
    '波赫兰西南河谷的常住市镇。河岸较高处聚集着皮货仓、制革坊和常年开门的铺户。入冬以后，牧户和猎人沿雪道来此交易，南方商人带来面粉、盐和铁器。各地聚落自行议事，河市只在会期接待前来商议牧路与互济的代表。'],
]

export const northernMarkers = settlements.map(([id, title, foreign_title, type, x, y, countryId, country, description]) => ({
  id: countryId + '-' + id, title, foreign_title, type, description,
  countryId, country, group_id: country,
  lat: (1 - y / 1024) * 5200, lng: x / 2048 * 10800,
}))
