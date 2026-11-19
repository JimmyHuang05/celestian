import { paintOwnership, ownershipGeometry } from './political-ownership.js'

let base, peninsula, width, height, countries
async function image(url) {
  const response=await fetch(url);if(!response.ok)throw Error('疆域底稿读取失败')
  const bitmap=await createImageBitmap(await response.blob())
  const canvas=new OffscreenCanvas(bitmap.width,bitmap.height),ctx=canvas.getContext('2d',{willReadFrequently:true})
  ctx.drawImage(bitmap,0,0);bitmap.close()
  const rgba=ctx.getImageData(0,0,canvas.width,canvas.height).data, labels=new Uint8Array(canvas.width*canvas.height)
  for(let i=0;i<labels.length;i++)labels[i]=rgba[i*4]
  return {labels,width:canvas.width,height:canvas.height}
}
let ready
self.onmessage=async({data})=>{
  try {
    if(data.type==='init') {
      ready=(async()=>{
        const [owners,mask]=await Promise.all([image(data.root+'/ownership.png'),image(data.root+'/peninsula-mask.png')])
        base=owners.labels;width=owners.width;height=owners.height;peninsula=mask.labels;countries=data.countries
        if(mask.width!==width||mask.height!==height)throw Error('面积底稿尺寸不一致')
      })()
      await ready;self.postMessage({type:'ready'});return
    }
    await ready
    const labels=base.slice(), ids=new Map(countries.map((row,i)=>[row.region_id,i+1]))
    for(const stroke of data.strokes)paintOwnership(labels,width,height,stroke,ids)
    self.postMessage({type:'geometry',revision:data.revision,edited:data.strokes.length>0,...ownershipGeometry(labels,width,height,countries,peninsula)})
  }catch(error){self.postMessage({type:'error',revision:data.revision,message:error.message})}
}
