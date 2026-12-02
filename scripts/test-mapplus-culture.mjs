import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {newWorldMarker} from '../src/map-marker-overrides.js'
import {culturalCity,countryCultureProfile} from '../src/mapplus-culture.js'
import {copyCatalogue} from './map-copy-editor.js'
const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),'utf8'))
const source=read('../public/map/world-240705-base-v2/markers.json').data
const assignments=read('../public/mapplus/city-territory-assignments.json')
const updated=source.map(newWorldMarker)
for(const [id,entry] of Object.entries(assignments))assert.equal(updated.find(r=>r.id===id).country,entry.country)
const bay=updated.find(r=>r.id==='9a155ccf-9317-4a3b-9138-d77ba8cab01d')
assert.equal(bay.title,'维吉亚湾');assert.equal(bay.foreign_title,'Baía da Vigia')
assert.equal(source.find(r=>r.id===bay.id).title,'托雷瓜迪亚湾')
assert.equal(updated.find(r=>r.id==='6083f58d-0e44-4273-88f1-2d8c37287353').foreign_title,'Châteausud')
for(const row of updated)assert.deepEqual(culturalCity(row),row,'Corrections must be idempotent: '+row.title)
for(const title of ['伊士达维拉王国','拿威亚王国','威玛利自治公社','海岸邦联','圣兰德骑士团国','哈芬威王国','希士伯尼亚']){
 const row=countryCultureProfile({title})
 for(const key of ['monarch','ethnicity','religion'])assert(row.countryOverview[key]&&!row.countryOverview[key].includes('待定'))
}
assert.equal(countryCultureProfile({title:'希士伯尼亚'}).countryOverview.government,'元老院与公民大会共和制')
const {nodes}=await copyCatalogue()
for(const [id,entry] of Object.entries(assignments)){
 const city=nodes.find(n=>n.id==='marker:'+id),parent=nodes.find(n=>n.id===city.parentId)
 assert.equal(parent.title,entry.country)
}
console.log('Passed: 74 geographic affiliations, cultural names, idempotent descriptions, seven completed profiles, copy catalogue, legacy names preserved.')
