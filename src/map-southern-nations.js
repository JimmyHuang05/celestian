export const southernCountryDescriptions = {}

export const southernCountrySituations = {}

const settlements = [
  ['long-bay-ridgebrook', 'long-bay', '岭溪镇', 'Ridgebrook', '城市', 1532.0404, 526.5258, '长湾北部山前的牲畜市场。溪谷各处的牧户把牲畜赶到镇上，皮商、鞍匠和车行沿着通向海边的道路开店。'],
  ['long-bay-port', 'long-bay', '长湾港', 'Port Longbay', '主要城市', 1548.75, 558.5, '奥兰尼亚帝国长湾殖民地的行政驻地和远洋商港。关署、船行和修船场沿湾岸排列，北部的皮货和南部的面粉在这里集中装船。'],
  ['lindetal-river-fort', 'lindetal', '林德河口堡', 'Feste Lindemünde', '城市', 1254.68, 474.87, '新法尔肯施塔特保护领驻地。1811年首批驻员在河口北岸搭起木栈桥，后来修建仓房和关署。河船趁涨潮靠岸，运来上游农庄的粮食，再载回盐和铁器。'],
  ['lindetal-steinfurt', 'lindetal', '施泰因富特', 'Steinfurt', '城市', 1319.584, 423.25, '新法尔肯施塔特保护领的山前集镇。往来湖盆的驮队在此交换粮食和皮货，专员署派驻的收税员在集日登记货物。'],
  ['lindetal-osterwiek', 'lindetal', '奥斯特维克', 'Osterwiek', '城市', 1371.454, 445.86, '东部湾岸腹地的小城。商人把沿岸运来的铁器和盐寄存在货栈，附近农户在集市上出售谷物。驻员向林德河口堡的专员报账。'],
  ['australand-puerto-de-las-nasas', 'a4b74f76-7439-4c19-941a-1ca12b73808c', '纳萨斯港', 'Puerto de las Nasas', '城市', 382.6, 720.15, '澳斯兰西部外岛的渔港，港名来自渔户编结的鱼笼。渔船在岛南卸下渔获，岸上的盐鱼作坊把成桶的鱼货交给往返阿布里戈港的沿岸商船。'],
  ['australand-bahia-mansa', 'a4b74f76-7439-4c19-941a-1ca12b73808c', '曼萨湾', 'Bahía Mansa', '城市', 607, 794.2, '澳斯兰东南岸的牧货港镇。牧户在剪毛季把羊毛包运到湾内货栈，待沿岸商船来收。码头旁的牲畜围场与淡水槽也供赶集的牧人使用。'],
  ['san-telmo-fort', 'san-telmo', '圣马德罗堡', 'Fuerte de San Madero', '主要城市', 1495.5, 785.7, '伊士达维拉王国驻梅里迪亚的总督署与补给站。码头、营房、淡水设施和船材仓库集中在湾口。'],
  ['trelfen-port', 'trelfen', '马普利港', 'Mapulí', '城市', 1493.25, 708.5, '海峡南岸的港城，海湾议会在此集会。熟悉潮汐的家族轮流为过峡船只引航。船匠、帆匠和外来的商人住在港湾周围，腹地村社定期送来粮食与船材。'],
  ['trelfen-anchorage', 'trelfen', '北汊泊地', 'North Branch Anchorage', '据点', 1512, 713.25, '马普利港以东的海峡泊地。渡船在此候潮，岸上只有船棚、淡水井和供旅人暂住的长屋。'],
  ['kalluf-port', null, '卡卢圭港', 'Kallügue', '据点', 1459, 858, '卡卢圭湾村的渔港。邻湾渔户在捕鱼季共用泊地，在此修舟。'],
  ['kalluf-arume', null, '阿鲁梅湾', 'Arüme Bay', '据点', 1474, 868, '西岸的船材和干鱼集散点，也是向阿切莱送粮的驳船泊地。'],
  ['runanko-market', null, '吕尼扬科集镇', 'Rüñanko', '据点', 1520, 819, '吕尼扬科河谷各村定期赶集，在此交换粮食、商议修渠。'],
  ['runanko-crossing', null, '温科渡口', 'Wenko Crossing', '据点', 1541, 830, '下游渡口，接应走大陆通道转移的人群。'],
  ['acelai-tawelai', null, '塔韦莱港', 'Tawelai', '据点', 1615, 853, '大陆东岸的接应港。阿切莱旧港撤离后，岛民在这里借宿、接亲和转运物资。'],
  ['acelai-wela', null, '韦拉泊地', 'Wéla Anchorage', '据点', 1729, 767, '仍可使用的外岛泊地，船队在此补充淡水并接应居民。'],
  ['acelai-old-harbor', null, '阿切莱旧港（已弃）', 'Old Ačelai Harbor', '据点', 1674, 814, '原为岛社间的交易泊地。内岛出现恶土种后，居民撤离，旧港已经恶土化。'],
  ['shorek-camp', null, '图拉埃冬营', 'Tulaé Winter Camp', '据点', 1628, 925, '南端寒原上的越冬营地，几支亲族群体在入冬时会合。'],
  ['shorek-depot', null, '赫鲁岬储藏所', 'Herú Cape Depot', '据点', 1659, 933, '各冬营分季使用的公共储藏所，附近有可避风的小型泊地。'],
  ['long-bay-millbrook', 'long-bay', '卡斯克韦尔', 'Caskvale', '城市', 1528, 559, '长湾南部河谷的粮市。沿河农庄把谷物送到镇上磨粉，磨坊旁逐渐聚起箍桶铺、面包房和车行。面粉装桶后由沿岸道路运往长湾港。'],
  ['voronzo-confluence', '1d92e13a-b16c-47e6-a8aa-4764e2a01136', '索博尔斯坦', 'Sobolstan', '据点', 1455.25, 205.75, '沃龙佐内陆河流交汇处的皮货栈。每年开河后，猎户沿支流送来皮张，换取盐、面粉和铁器。入冬后只有几户人家留守仓房。'],
]

export const southernSettlementMarkers = settlements.map(([id, slug, title, foreign_title, type, x, y, description]) => ({
  id, title, foreign_title, type, description, ...(slug ? {countryId: 'custom-' + slug} : {}),
  lat: (1 - y / 1024) * 5200,
  lng: x / 2048 * 10800,
}))
