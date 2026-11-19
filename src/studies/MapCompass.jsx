import {useEffect} from 'react'
import L from 'leaflet'
import {stableImageOverlay} from '../map-stable-svg.js'

// Original compact ornament group, anchored to the terrain camera.
export default function MapCompass({viewer}){
 useEffect(()=>{
  if(!viewer)return
  const {map,bounds,metadata}=viewer
  const pane=map.getPane('mapCompass')||map.createPane('mapCompass')
  pane.style.zIndex='475';pane.style.pointerEvents='none'
  const width=.27*1.25,height=width*(2750/8900)*metadata.width/metadata.height
  const x=width/2+.006,y=1-height/2-.008
  const lat=v=>bounds.getNorth()-v*(bounds.getNorth()-bounds.getSouth())
  const lng=v=>bounds.getWest()+v*(bounds.getEast()-bounds.getWest())
  const extent=L.latLngBounds([[lat(y+height/2),lng(x-width/2)],[lat(y-height/2),lng(x+width/2)]])
  const image=document.createElement('img')
  image.alt='指北针、Eden、格言、龙族、人族、深渊种、泰坦、以太图例与署名'
  image.src='/mapplus/ornaments/map-ornaments-v4.webp'
  const overlay=stableImageOverlay(L,image,extent,{pane:'mapCompass',interactive:false,opacity:.86}).addTo(map)
  return()=>overlay.remove()
 },[viewer])
 return null
}
