import { ETHER_TIDE_SITES } from './studies/ether-tide-artwork.js'
import { mapPlusLandmarks } from './map-landmarks.js'
import { pollutionCoreReports } from './map-pollution-reports.js'

const cores = {
  'monte-sombra': {
    title: '蒙特索姆布拉火山口',
    foreign_title: 'Cráter de Monte Sombra',
    date: '1729年2月',
    event: '首次观测时间',
    reading: '960 Dv/h',
    readingNote: '无法存活（核心区）',
    description: '1729 年 2 月 17 日，灰岛蒙特索姆布拉火山口发生非岩浆型喷发，伊士达维拉王室勘测署测得恶土性读数达 960 杜瓦。灰岛港市政厅于 2 月 21 日携全体平民完成海路撤离；王国陆军第十步兵师于 2 月 24 日进驻接管全岛防务。王室政府自即日起对灰岛及周边二十海里海域实施完全封锁，严禁一切船只驶近。',
  },
  'western-mountains': {
    title: '瓦什库特陷坑',
    foreign_title: 'Vaskút Sinkhole',
    date: '1729年3月',
    event: '首次观测时间',
    reading: '1,840 Dv/h',
    readingNote: '无法存活（核心区）',
    description: '1729 年 3 月 24 日，原马加孙矿镇瓦什库特在连续浅源微震后发生构造塌陷，奥兰尼亚皇家地质学会测得外围恶土性达 1,840 杜瓦。大量恶土化因子随水系急剧演替增殖，吞没马加孙腹地、美佐兰草原与波摩拉低地；马、美两国残存机构于 4 月 2 日退入高环境抗性的北部高岭及西岭避难带。霍亨泰因陆军第二集团军于 4 月 5 日接管波摩拉高地防务并封锁边境。',
  },
  'north-west': {
    title: '卡申海裂',
    foreign_title: 'Kashansky Razlom',
    date: '1729年4月',
    event: '首次观测时间',
    reading: '1,620 Dv/h',
    readingNote: '无法存活（核心区）',
    description: '确切形成日期不详。1729 年 4 月上旬，维洛戈里亚海军部北岸水文站首次录得 1,620 杜瓦的恶土性读数及严重地磁异律，奉命北上查探的破冰测量船队随即失联。4 月下旬起，恶土化前沿越过北角海岸向内陆推进，隔海的沃龙佐边疆区通讯中断；帝国北方军区已放弃北岸诸港，退守蓝海高地及东方铁路沿线构筑防线。',
  },
  'eastern-bay': {
    title: '麦肯齐测点',
    foreign_title: "Mackenzie's Station",
    date: '1729年4月',
    event: '首次观测时间',
    reading: '880 Dv/h',
    readingNote: '无法存活（核心区）',
    description: '1729 年 4 月 19 日，圣塔洛斯皇家特许公司设于诺比斯内陆大湖区的第七号勘测站拍回 880 杜瓦的恶土性警报并报告湖盆水体异化，随即与后方失联，该恶土源遂以驻站队长麦肯齐命名。5 月起，次生恶土沿南部水系大规模定殖，吞没英普顿殖民地逾八成辖区并波及克莱蒙东南海岸；两地总督署已退守残存内陆与沿海据点。',
  },
  'southern-islands': {
    title: '乌什卡伊裂隙',
    foreign_title: 'Ushkai Breach',
    date: '1729年5月',
    event: '首次观测时间',
    reading: '810 Dv/h',
    readingNote: '无法存活（核心区）',
    description: '确切形成时间不详。1729 年 5 月，西撤至马普利港的阿切莱岛民报告群岛东侧海床塌陷并出现恶土种活动，圣马德罗堡巡逻艇随后在外围测得 810 杜瓦的恶土性读数。目前阿切莱旧港及内岛已完成恶土演替，海峡引航公署已将群岛东侧水域列为禁区。',
  },
  'orthys-ocean': {
    title: '俄提斯中央裂脊',
    foreign_title: 'Mid-Orthys Rift',
    date: '1729年5月',
    event: '首次观测时间',
    reading: '1,550 Dv/h',
    readingNote: '无法存活（核心区）',
    description: '爆发时间不明。1729 年春末，三艘横跨赤道航线的远洋邮轮接连失联；奥兰尼亚海军部遂派皇家测量船赴失联海域外围探测，于赤道海脊上方测得 1,550 杜瓦恶土性读数及局部海表热异律。因核心海域无法驶近，海事局仅标定大致坐标，并宣布跨俄提斯洋主航道无限期停航。',
  },
  'proerth-ocean': {
    title: '潮汐之喉',
    foreign_title: 'Garganta de la Marea',
    date: '1729年6月',
    event: '首次观测时间',
    reading: '> 2,000 Dv/h',
    readingNote: '无法存活（超出仪限）',
    description: '形成时间与内部形态均无记录。1729 年 6 月起，澳斯兰与洛雷迪亚母国间的往来船队全部失联；仅一艘重创逃回卡门红港的商船在外围测得超出检蚀仪两千杜瓦量程上限的恶土性读数，总督府据此在南纬六十六度风暴带标定该恶土源概略位置。',
  },
  'far-north-east': {
    title: '大冰洞',
    foreign_title: 'Great Ice Cavern',
    date: '1729年7月',
    event: '首次观测时间',
    reading: '> 2,000 Dv/h',
    readingNote: '无法存活（超出仪限）',
    description: '形成时间未知。普罗维登提亚海默要塞观测所于 1729 年夏测得北方极地恶土性读数突破两千杜瓦量程上限，同期北部矿点遭自冰原南下的恶土种袭击而废弃。因北纬八十度以北已无人员生还记录，该恶土源的具体规模尚无法核实。',
  },
  'southern-ice': {
    title: '范德维尔冰裂带',
    foreign_title: 'Van der Veer Rift',
    date: '1729年6月',
    event: '首次观测时间',
    reading: '> 2,000 Dv/h',
    readingNote: '无法存活（超出仪限）',
    description: '爆发时间与确切坐标均不可考。1729 年中，澳斯兰总督辖区南岸监测站连续测得突破仪器量程上限的极高恶土性数值，曼萨湾等南岸牧区旋即遭遇自极南浮冰北上的恶土种袭击，总督府方才推定极南冰原深处存在一处超限恶土源。',
  },
}
const beyondScaleSites = new Set(['proerth-ocean', 'southern-ice', 'far-north-east'])
const hazards = {}
const [volcanoY, volcanoX] = mapPlusLandmarks.find(row => row.id === 'landmark-ash-island-volcano').position
const sites = [...ETHER_TIDE_SITES, { id: 'monte-sombra', x: volcanoX, y: -volcanoY }]

export const pollutionCoreMarkers = sites.map(({ id, x, y }) => {
  const core = cores[id]
  return {
    id: `pollution-core-${id}`,
    title: core.title,
    foreign_title: core.foreign_title,
    type: '污染原点',
    categoryLabel: '恶土源',
    lat: (1 - y / 1024) * 5200,
    lng: x / 2048 * 10800,
    pollutionCore: {
      date: core.date,
      event: core.event,
      reading: core.reading,
      readingNote: core.readingNote,
      beyondScale: beyondScaleSites.has(id),
      x,
      y,
      timeline: pollutionCoreReports[id] || [],
      hazard: hazards[id] || null,
    },
    description: core.description,
  }
})
