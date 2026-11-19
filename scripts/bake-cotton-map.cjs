// One-time rendering of static coast geometry. No map tiles are generated.
const {readFileSync,writeFileSync}=require('node:fs')
const {resolve}=require('node:path')
const {Resvg}=require('../../output/map-render-tools/node_modules/@resvg/resvg-js')
const root=resolve(__dirname,'../public')
const source=readFileSync(resolve(root,'mapplus/natural-ridge-v2/coastal-geometry.svg'),'utf8')
const defs=source.match(/<defs>([\s\S]*?)<\/defs>/)[1]
const shapes=source.match(/<g class="mapplus-coast-outline"[^>]*>([\s\S]*?)<\/g>/)[1]
const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2048 1024"><defs>${defs}<mask id="sea" maskUnits="userSpaceOnUse" x="0" y="0" width="2048" height="1024"><rect width="2048" height="1024" fill="white"/><g fill="black">${shapes}</g></mask><pattern id="lines" width="52" height="26" patternUnits="userSpaceOnUse"><path d="M-10 16 Q12 8 32 16 T74 16" fill="none" stroke="#95866a" stroke-width=".3" opacity=".15"/></pattern></defs><g mask="url(#sea)"><rect width="2048" height="1024" fill="#e5d9bb"/><g fill="none" stroke-linejoin="round">${[[15,'#c1b395',.15],[9,'#998b70',.15],[8,'#e5d9bb',.25],[5,'#92836a',.2],[4,'#e5d9bb',.25],[1.6,'#81765e',.35]].map(([w,c,o])=>`<g stroke="${c}" stroke-width="${w}" opacity="${o}">${shapes}</g>`).join('')}</g><rect width="2048" height="1024" fill="url(#lines)" opacity=".5"/></g><g mask="url(#mapplus-land-clip)" fill="none" stroke="#73654e" stroke-opacity=".62" stroke-width=".68" stroke-linejoin="round">${shapes}</g></svg>`
writeFileSync(resolve(root,'map-cotton-study/coast-baked.png'),new Resvg(svg,{fitTo:{mode:'width',value:8192}}).render().asPng())
console.log('Static coast and ocean baked at 8192 × 4096')
