import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {copyCatalogue} from './map-copy-editor.js'
import {createCopyStore} from './map-copy-store.js'
import {culturalCity,cultureText} from '../src/mapplus-culture.js'
const assignments=JSON.parse(readFileSync(new URL('../public/mapplus/city-territory-assignments.json',import.meta.url),'utf8'))
const store=createCopyStore(fileURLToPath(new URL('../../output/map-copy-editor/content.json',import.meta.url)))
const {nodes}=await copyCatalogue();let count=0
for(const node of nodes){
 const previous=store.read().entries[node.id];if(!previous)continue
 const description=node.kind==='city'?culturalCity({id:node.markerId,description:previous.description}).description:cultureText(previous.description)
 const parentId=node.kind==='city'&&assignments[node.markerId]?node.parentId:previous.parentId
 if(description===previous.description&&parentId===previous.parentId)continue
 store.save({id:node.id,description,parentId,expectedRevision:previous.revision},nodes);count++
}
console.log(`Updated ${count} saved MapPlus copy entries with revision history and backups.`)
