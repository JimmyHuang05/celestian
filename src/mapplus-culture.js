import {peninsulaCapitals} from './peninsula-places.js'
import assignments from '../public/mapplus/city-territory-assignments.json' with {type:'json'}
import {countryDescriptions} from './mapplus-country-descriptions.js'
import {countryTitleOverrides,markerOverrides,coreOverrides} from './mapplus-entity-overrides.js'
import {brittoniaCities,brittoniaScenes} from './brittonia-cities.js'
import {countryGovernments} from './map-country-governments.js'
// Existing cultural prototypes retained; missing rulers and local religious
// traditions are authored additions documented in docs/mapplus-culture-update.md.
export const countryCulture={
 '长湾殖民地':{seatLabel:'行政驻地',government:'直辖殖民地',population:null,hideRulingParty:true},
 '林德河谷帝国专员辖区':{population:'约 3,000 人',government:'保护领',hideRulingParty:true},
 "澳斯兰总督辖区":{capital:'卡门红港',population:'约 20 万人',rulerTitle:'总督',monarch:'伊内斯·德·索里亚',government:'王室总督与市镇议会',rulingParty:'总督参议会',religion:'潮汐教会'},
 '圣马德罗总督辖区':{capital:'圣马德罗堡',seatLabel:'总督驻地',government:'王室直属总督辖区',leaderLabel:'总督',monarch:'莱昂·德·萨里亚',population:'约 2,400 人',hideRulingParty:true},
 '马普利海峡城邦':{capital:'马普利港',government:'海湾议会共治（奥兰尼亚受保护国）',leaderLabel:'议会首席',monarch:'莱乌·特雷芬',population:'约 3.8 万人',hideRulingParty:true},
 '沃龙佐边疆区':{capital:'斯韦特港',rulerTitle:'总督',monarch:'米哈伊尔·安德烈耶维奇·沃龙佐夫',population:'约 2 万人',ethnicity:'沃龙佐人（边疆驻民）',rulingParty:'边疆军区总督署'},
 '克莱蒙殖民地':{capital:'克莱蒙',rulerTitle:'总督',monarch:'阿瑟·威廉·哈德威克',population:'约 15 万人',territory:'约 2,440,000 平方公里',ethnicity:'克莱蒙人（拓殖民）',rulingParty:'圣塔洛斯皇家特许公司'},
 '英普顿殖民地':{capital:'英普顿',rulerTitle:'总督',monarch:'爱德华·亨利·阿什克罗夫特',population:'约 46 万人',territory:'约 1,300,000 平方公里',ethnicity:'英普顿人（拓殖民）',rulingParty:'皇帝陛下的帝国拓殖公司'},
 '普罗维登提亚联合拓殖区':{capital:'海默要塞',rulerTitle:'总督',monarch:'霍雷肖·埃德蒙·纳尔逊',population:'约 3 万人',ethnicity:'普罗维登提亚人',rulingParty:'普罗维登提亚联合管理委员会'},
 '迦玛勒共和国':{capital:'米纳沙尔',rulerTitle:'元老院首执政',monarch:'洛伦佐·法列罗',population:'约 360 万人',territory:'约 68,000 平方公里',ethnicity:'迦玛勒人',rulingParty:'协和进步会'},
 '迦玛勒国':{capital:'卡马尔萨',rulerTitle:'护国公',monarch:'莱昂纳多·瓦莱里乌斯',population:'约 280 万人',territory:'约 77,000 平方公里',ethnicity:'迦玛勒人',rulingParty:'迦玛勒复兴党'},
 '科尔基亚王国':{capital:'赫维萨尼'},
 '乌拉图王国':{capital:'萨尔达万'},
 '伊士法尔崇高国':{capital:'塞利米耶',rulerTitle:'沙阿',monarch:'阿尔达希尔四世·米赫兰',population:'约 8,200 万人',territory:'约 3,850,000 平方公里',ethnicity:'伊士法尔人',rulingParty:'内廷会议'},
 '香佩安自由市':{capital:'香佩安市',rulerTitle:'监督专员',monarch:'马尔科·切莱斯蒂尼',ethnicity:'香佩安人',rulingParty:'香料商会寡头议会'},
 '奥兰尼亚王国':{population:'约 8,900 万人',territory:'约 6,300,000 平方公里',rulingParty:'王党'},
 '布列托尼亚亲王国':{capital:'南特里亚',rulerTitle:'大公',monarch:'阿兰六世·德·蒙福尔',population:'约 4,800 万人',territory:'约 3,200,000 平方公里',ethnicity:'阿尔莫里卡人',rulingParty:'保王宪政派'},
 '奥克塔尼亚联省共和国':{capital:'米拉拉克',leaderLabel:'世袭大公',monarch:'雷蒙七世·德·图卢兹',population:'约 2,400 万人',territory:'约 1,150,000 平方公里',ethnicity:'奥克塔尼亚人',rulingParty:'联省公社同盟'},
 '沙瓦大公国':{capital:'科尔内维亚',rulerTitle:'大公',monarch:'维托里奥·阿梅迪奥二世·德·沙瓦',population:'约 420 万人',territory:'约 480,000 平方公里',ethnicity:'沙瓦人',rulingParty:'立宪王党'},
 '达梅拉同盟':{capital:'瓦尔坎比亚',rulerTitle:'国家元首',monarch:'联邦执政委员会',population:'约 1,650 万人',territory:'约 850,000 平方公里',ethnicity:'多民族（达梅拉人、伊士达维拉人等）',rulingParty:'中立诸邦协约派'},
 '斐拉克斯':{capital:'皮罗利门',rulerTitle:'海军执政',monarch:'尼阿库斯·纳瓦尔霍斯',population:'约 85 万人',territory:'约 22,000 平方公里',ethnicity:'斐拉克斯人',rulingParty:'舰队军官团'},
 '迈瑙斯':{capital:'克里索诺斯',rulerTitle:'大议长',monarch:'客里诺·阿波罗尼奥斯',population:'约 210 万人',territory:'约 65,000 平方公里',ethnicity:'迈瑙斯人',rulingParty:'航运与商贸行会联盟'},
 '塞利都':{capital:'塞利诺蒙',rulerTitle:'执政官',monarch:'佩里克里斯·科德洛斯',population:'约 1,450 万人',territory:'约 580,000 平方公里',ethnicity:'塞利都人',rulingParty:'协约温和派'},
 '提尔塞尼亚':{capital:'阿尔蒂库里翁',rulerTitle:'终身独裁官',monarch:'阿鲁恩斯·韦尔图姆纳',ethnicity:'提尔塞尼亚人',rulingParty:'国家复兴党'},
 '神圣的霍亨泰因君主国':{capital:'霍恩韦尔特',rulerTitle:'皇帝',monarch:'威廉三世·冯·霍亨泰因',ethnicity:'霍亨泰因人',rulingParty:'国家社会党',ideology:'法尔肯里德主义'},
 '维洛戈里亚帝国':{capital:'维洛斯拉夫尔',rulerTitle:'沙皇',monarch:'阿列克谢·伊万诺维奇',ethnicity:'维洛戈里亚人',rulingParty:'全维洛戈里亚统一党'},
 '东方帝国':{capital:'大都',rulerTitle:'大汗',monarch:'蒙哥·铁木尔',ethnicity:'东方人'},
 '伊士达维拉诸王国':{monarch:'费尔南多四世·德·瓦尔卡萨',ethnicity:'伊士达维拉人',religion:'潮汐教会',rulingParty:'王党'},
 '拿威亚王国':{monarch:'洛伦佐三世·迪·贝拉蒙特',ethnicity:'拿威亚人',religion:'无',rulingParty:'无党派'},
 '威玛利自治公社':{rulerTitle:'公社总执政',leaderLabel:'公社总执政',monarch:'维托里奥·贝兰迪',ethnicity:'威玛利人',religion:'无',rulingParty:'市镇公社联合会'},
 '海岸邦联':{rulerTitle:'邦联议长',monarch:'杜阿尔特·德·阿泽维多',ethnicity:'科斯塔人',religion:'香料与黄金之神',rulingParty:'最高邦联会议'},
 '圣兰德骑士团国':{rulerTitle:'大团长',monarch:'阿尔芒·德·沃克莱尔',ethnicity:'无',religion:'天命颁主 万军之尊',rulingParty:'大团长评议会'},
 '哈芬威王国':{capital:'廷斯沃格',monarch:'哈康·维尔加德',ethnicity:'哈芬威人',religion:'无',rulingParty:'诸湾联合议会'},
 '希士伯尼亚':{capital:'查士赫里忒',rulerTitle:'首席执政官',monarch:'尼基塔斯·阿尔吉罗斯',ethnicity:'希士伯尼亚人',religion:'无',rulingParty:'元老院与公民大会'},
}
const renames={
 '8699f08b-1495-439f-8831-b4cebc367eb1':{type:'基地'},
 '4a2a2ff9-7933-4975-9ed3-5276a101aa12':{title:'灰岛港',foreign_title:'Puerto Ceniza'},
 '1011a439-d51e-42e2-aa6d-7dde0438aaf6':{title:'弗洛拉港',foreign_title:'Flora do Mar'},
 '9a155ccf-9317-4a3b-9138-d77ba8cab01d':{title:'维吉亚湾',foreign_title:'Baía da Vigia'},
 '7e7e47dd-e6aa-49c5-9db0-7041e4c92f5b':{title:'国王港',foreign_title:'Porto Real'},
 '08b480d7-bc21-48e4-8902-5f3cac21534e':{title:'恩塞阿达',foreign_title:'Enseada'},
}
const replacements=[
 ['费伦扎·马里纳','弗洛拉港'],['弗洛伦萨港','弗洛拉港'],['Fiorenza Marina','Flora do Mar'],['Florença do Mar','Flora do Mar'],
 ['托雷瓜迪亚湾','维吉亚湾'],['Torreguardia Bay','Baía da Vigia'],
 ['国王城','国王港'],['Regalport','Porto Real'],
 ['恩塞纳达','恩塞阿达'],['Ensenada','Enseada'],
 ['Porto Cenere','Puerto Ceniza'],
 ['蒂尔安沙卡','提尔沙卡'],['沙托苏尔','夏托苏'],['卡斯泰尔梅尔','嘉斯德梅'],['蓬瓦尔','庞瓦'],
 ['托雷维恩托','托雷文托'],['佩尼亚尔瓦','佩纳瓦'],['里贝拉德尔马','滨海里贝拉'],['莱万特港','黎凡特港'],['奥利瓦雷斯','欧利瓦雷'],
 ['波托文托港','波托文托'],['蒙特克拉罗','科托瓦'],['Monte Claro','Kotova'],
 ['普雷斯科特','普斯考特'],['贝尔维克','贝尔威'],['布莱肯菲尔德','布拉肯原'],['埃尔姆斯福德','埃姆渡'],
 ['纳尔逊要塞','海默要塞'],['Fort Nelson','Fort Haymer'],['斯韦特洛加万','斯韦特港'],
 ['科夫雷山口镇','铜岭口'],['洛斯奥尔莫斯','罗索莫'],['彼德拉阿尔塔','高岩城'],
 ['科罗拉多港','卡门红港'],['Puerto Colorado','Puerto Carmín'],
 ['锡里亚共和国','迦玛勒共和国'],['锡里亚国','迦玛勒国'],['锡里亚','迦玛勒'],
 ['罗兰骑士团国','圣兰德骑士团国'],['罗兰骑士团','圣兰德骑士团'],
 ['伊斯塔维拉王国','伊士达维拉王国'],['伊斯塔维拉','伊士达维拉'],
 ['伊斯法尔崇高国','伊士法尔崇高国'],['伊斯法尔','伊士法尔'],
 ['赫尔铎王国','哈芬威王国'],['赫尔铎','哈芬威'],
 ['希斯伯尼亚','希士伯尼亚'],
 ['最尊贵的琥珀王国','最尊贵的拿威亚王国'],['自由的琥珀共和国','自由的威玛利自治公社'],
 ['琥珀王国','拿威亚王国'],['琥珀共和国','威玛利自治公社'],
 ['自由的威玛利共和国','自由的威玛利自治公社'],['威玛利共和国','威玛利自治公社'],
 ['琥珀两国','威玛利与拿威亚'],['两个琥珀','威玛利与拿威亚'],
 ['北英普顿殖民地','英普顿殖民地'],['北英普顿','英普顿'],
 ['克莱曼尼殖民地','克莱蒙殖民地'],['克莱曼尼','克莱蒙'],
 ['新洛雷迪亚总督区','澳斯兰总督辖区'],['新洛雷迪亚','澳斯兰'],
 ['奥克塔尼亚公国','奥克塔尼亚联省共和国'],
 ['萨瓦尔迪亚公国','沙瓦大公国'],['沙瓦公国','沙瓦大公国'],['萨瓦尔迪亚','沙瓦'],
 ['波赫兰共和国','波赫兰自由地'],
 ['舒马利共和国','舒马利自由邦'],
 ['美佐兰人民共和国','美佐兰公社联合'],
 ['瓦莱西亚同盟','达梅拉同盟'],['瓦莱西亚','达梅拉'],
 ['伊奥尼亚','塞利都'],
 ['提洛斯城邦','迈瑙斯'],['提洛斯','迈瑙斯'],
 ['法罗斯城邦','斐拉克斯'],['法罗斯','斐拉克斯'],
 ['塔特里亚国','马加孙民族国'],['马加孙国','马加孙民族国'],['塔特里亚','马加孙'],
 ['圣维达尔共和国','萨亚马拉共和国'],['圣维达尔','萨亚马拉'],
 ['昂格莱德联合拓殖区','普罗维登提亚联合拓殖区'],
]
const brittoniaNames=Object.values(brittoniaCities).flatMap(c=>[[c.old,c.title],[c.oldForeign,c.foreign_title]])
export function cultureText(text){return typeof text==='string'?[...replacements,...brittoniaNames].reduce((s,[a,b])=>s.replaceAll(a,b),text).replaceAll('Bahía de Enseada','Baía da Enseada'):text}
export function culturalCity(row){
 const next={...row,...renames[row.id],...assignments[row.id]}
 if(assignments[row.id])next.group_id=assignments[row.id].country
 for(const key of ['title','foreign_title','description','alt'])next[key]=cultureText(next[key])
 if(row.id==='b9a47c72-1169-468e-8b28-079af7598304')next.description=next.description?.replace('帝国统治时期兴建的旧自治领首府，现为独立维斯廷的行政中心','奥兰尼亚王国维斯廷地区的行政中心，由帝国统治时期的旧自治领首府发展而来')
 if(row.id==='59beda17-6397-4e39-9201-dc5545fcad96'&&/Catmere|卡特/.test(next.description))next.description='维斯廷湖畔的宁静小镇，本土语名称意为“猫湖”。湖边牧场、石砌屋舍与小集市沿旧渡口展开，居民仍沿用本地语言与乡间习俗。'
 if(row.id==='bf6645f2-df6e-494e-962c-0c82fa20faf5')next.description='坐落于独立岛屿上的商业自由市，由本地商人寡头在专员监督下主持市政。东方运来的胡椒、肉桂与丁香在此卸货交易，再经仓栈与商船销往大陆各地。'
 if(row.id==='4a2a2ff9-7933-4975-9ed3-5276a101aa12')next.description=next.description?.replace('灰岛上唯一的城市','伊士达维拉王国灰岛上的港城')
 if(row.id==='08b480d7-bc21-48e4-8902-5f3cac21534e')next.description=next.description?.replace(/^南部海湾北岸的港湾城市/,'海岸邦联南部海湾北岸的港湾城市')
 if(row.id==='08b480d7-bc21-48e4-8902-5f3cac21534e')next.description=next.description?.replace(/^东部海湾沿岸的港城/,'海岸邦联东部海湾沿岸的港城')
 if(row.id==='620e2693-629f-4f03-8c39-3f485111de9d')next.description=next.description?.replace(/^东北半岛的沿海城市/,'海岸邦联东北半岛的沿海城市')
 const city=brittoniaCities[row.id]
 if(city){const {old,oldForeign,...details}=city;Object.assign(next,details,{country:'布列托尼亚公国',countryId:'custom-armorica',group_id:'布列托尼亚公国'})}
 if(brittoniaScenes[row.image])Object.assign(next,brittoniaScenes[row.image])
 const override=row.pollutionCore?coreOverrides[row.id]:markerOverrides[row.id]
 if(override){
  if(override.title)next.title=override.title
  if(override.foreign_title!==undefined)next.foreign_title=override.foreign_title
  if(override.description!==undefined)next.description=override.description
 }
 return next
}
const foreignTitles={
 '提尔塞尼亚':'RES PUBLICA TYRSENIA',
 '全维洛戈里亚帝国':'Всевелогорийская империя',
 '维洛戈里亚帝国':'Всевелогорийская империя',
 '澳斯兰总督辖区':'Gobernación de Australand',
 '沃龙佐边疆区':'Воронцовский край',
 '克莱蒙殖民地':'Dominion of Clemont',
 '克莱蒙自治领':'Dominion of Clemont',
 '英普顿殖民地':'Dominion of Ingleton',
 '英普顿自治领':'Dominion of Ingleton',
 '长湾殖民地':'Crown Colony of Long Bay',
 '马普利海峡城邦':'Mapuli Protectorate',
 '马普利保护国':'Mapuli Protectorate',
 '林德河谷帝国专员辖区':'Schutzgebiet Neu-Falkenstadt',
 '新法尔肯施塔特保护领':'Schutzgebiet Neu-Falkenstadt',
 '普罗维登提亚联合拓殖区':'Providentia Joint Colonization Zone',
 '迦玛勒共和国':'Repubblica di Qamala',
 '迦玛勒国':'Stato di Qamala',
 '伊士法尔崇高国':'Dowlat-e Aliyye-ye Isfar',
 '神圣的霍亨泰因君主国':'Monarchie Hohentein',
 '香佩安自由市':'Città Libera di Ciampiana',
 '塞利都':'Selitos',
 '迈瑙斯':'Mainaus',
 '斐拉克斯':'Phylax',
 '达梅拉同盟':'Confoederatio Talmera',
 '奥克塔尼亚联省共和国':'Res Publica Foederata Occitaniae',
 '沙瓦大公国':'Granducato di Savoia',
 '布列托尼亚亲王国':'PRINCIPATUS UNITUS ARMORICAE',
 '希士伯尼亚':'Res Publica Hispernia',
}
export function countryCultureProfile(row){
 if(row.title==='罗德里亚开拓区'||row.group_id==='罗德里亚开拓区')row={...row,title:row.title==='罗德里亚开拓区'?'沃龙佐边疆区':row.title,...(row.group_id==='罗德里亚开拓区'?{group_id:'沃龙佐边疆区'}:{})}
 const key=row.group_id||row.title
 const capital=peninsulaCapitals[row.region_id]
 const culture=countryCulture[key] || (capital ? {capital} : undefined)
 const government=countryGovernments[key]
 const result=culture||government?{...row,countryOverview:{...row.countryOverview,...culture,...(government?{government}:{})}}:row
 if(countryDescriptions[key])result.description=countryDescriptions[key]
 if(foreignTitles[key])result.foreign_title=foreignTitles[key]
 if(Number.isFinite(row.landAreaKm2))result.countryOverview={...result.countryOverview,territory:row.landAreaKm2>0?(row.landAreaKm2<50000?'不足 100,000 平方公里':`约 ${(Math.round(row.landAreaKm2/100000)*100000).toLocaleString('en-US')} 平方公里`):null}
 if(result.title==='神圣的霍亨泰因帝国'||result.title==='神圣的霍亨泰因君主国'||result.title==='霍亨泰因帝国')result.title='霍亨泰因君主国'
 const titleOverride=countryTitleOverrides[key]
 if(titleOverride){
  if(titleOverride.title)result.title=titleOverride.title
  if(titleOverride.foreign_title!==undefined)result.foreign_title=titleOverride.foreign_title
 }
 return result
}
