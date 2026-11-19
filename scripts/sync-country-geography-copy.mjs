import {fileURLToPath} from 'node:url'
import {copyCatalogue} from './map-copy-editor.js'
import {createCopyStore} from './map-copy-store.js'
import {countryDescriptions} from '../src/mapplus-country-descriptions.js'
const store=createCopyStore(fileURLToPath(new URL('../../output/map-copy-editor/content.json',import.meta.url)))
const {nodes}=await copyCatalogue()
for(const [name,description] of Object.entries(countryDescriptions)){
 const node=nodes.find(n=>n.kind==='country'&&n.title===name)
 if(!node)throw Error('Country missing: '+name)
 const previous=store.read().entries[node.id]
 if(previous?.description===description)continue
 store.save({id:node.id,description,parentId:node.parentId,expectedRevision:previous?.revision??null},nodes)
 console.log('Updated '+name)
}
