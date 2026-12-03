const NAME='celestian-political-vector-live-v2'
// Request the editor's current draft when a map tab is opened later.
export function politicalPublisher(getDraft,getRevision){
 if(!globalThis.BroadcastChannel)return {update(){},destroy(){}}
 const channel=new BroadcastChannel(NAME)
 const send=()=>channel.postMessage({type:'draft',draft:getDraft(),revision:getRevision()})
 channel.onmessage=e=>{if(e.data?.type==='request')send()}
 return {update:send,destroy:()=>channel.close()}
}
export function watchPoliticalDraft(receive){
 if(!globalThis.BroadcastChannel)return ()=>{}
 const channel=new BroadcastChannel(NAME)
 let sequence=0
 channel.onmessage=async e=>{
  if(e.data?.type!=='draft')return
  const current=++sequence
  try{
   const response=await fetch('/__political-vector',{method:'HEAD',cache:'no-store'})
   const revision=response.headers.get('X-Draft-Revision')||(await (await fetch('/__political-vector',{cache:'no-store'})).json()).revision
   if(current===sequence)receive(revision&&revision===e.data.revision?e.data.draft:null)
  }catch{if(current===sequence)receive(null)}
 }
 channel.postMessage({type:'request'})
 const request=()=>channel.postMessage({type:'request'})
 window.addEventListener('focus',request)
 return ()=>{sequence++;window.removeEventListener('focus',request);channel.close()}
}
