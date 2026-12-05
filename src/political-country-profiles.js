const legacyIDs=['region_3_1','region_70_1_2','region_3_2_2','region_3_2_1_2','region_70_2_2','region_138']
const profileOverrides=[
  {title:'奥兰尼亚帝国',group_id:'奥兰尼亚帝国',foreign_title:'Her Majesty’s Alania Empire'},
  {title:'伊士达维拉王国',group_id:'伊士达维拉王国',foreign_title:'Reino de Estavira'},
  {title:'拿威亚王国',group_id:'拿威亚王国',foreign_title:'Regno di Naveria'},
  {title:'威玛利自治公社',group_id:'威玛利自治公社',foreign_title:'Comune Autonomo di Vermaria'},
  {title:'海岸邦联',group_id:'海岸邦联',foreign_title:'Confederação Costeira'},
  {title:'圣兰德骑士团国',group_id:'圣兰德骑士团国',foreign_title:'Ordre de Saint-Lande'},
]
export async function countryProfiles(countries,signal){
 const response=await fetch('/map/world-240705-base-v2/legacy-region-metadata.json',{signal})
 if(!response.ok)throw Error('国家资料暂时无法加载')
 const {data}=await response.json()
 return buildCountryProfiles(countries,data)
}
export function buildCountryProfiles(countries,data){
 const profiles=legacyIDs.map((id,i)=>({...countries.find(c=>c.region_id===`political-${i+1}`),...data.find(c=>c.region_id===id),...profileOverrides[i],description:'',region_id:`political-${i+1}`,legacyRegionId:id,is_primary:true,is_sub_primary:false,sub_group_id:null}))
 profiles[0].countryOverview={capital:'翡兰珀',government:'君主制帝国',monarch:'伊莎贝拉二世',territory:'约 9,500,000 平方公里',population:'约 13700 万人',ethnicity:'奥兰人',religion:''}
 const overviews=[null,{capital:'洛雷迪亚',government:'君主制王国'},
  {capital:'宏伟的琥珀城',government:'君主制王国'},
  {capital:'新琥珀城',government:'城镇自治公社制',monarch:'不适用'},
  {capital:'欧佩里亚',government:'商业邦联',monarch:'不适用'},
  {capital:'瓦尔蒙城',government:'骑士团教会国家',monarch:'不适用'}]
 for(let i=1;i<profiles.length;i++)profiles[i].countryOverview={...overviews[i],...profiles[i].countryOverview}
 profiles.push({...countries.find(c=>c.region_id==='political-10'||c.title==='哈芬威王国'),region_id:'political-10',group_id:'哈芬威王国',title:'哈芬威王国',foreign_title:'Kongeriket Hafnveg',is_primary:true,
 countryOverview:{capital:'廷斯沃格',government:'峡湾共治王政',monarch:'哈康·维尔加德',territory:'1,359,472 平方公里'},
 description:''})
 return profiles
}
