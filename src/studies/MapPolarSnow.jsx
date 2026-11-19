import {useEffect} from 'react'
import L from 'leaflet'
import {stableImageOverlay} from '../map-stable-svg.js'

export default function MapPolarSnow({viewer,enabled=true}){
 useEffect(()=>{
  if(!viewer||!enabled)return
  const {map,bounds}=viewer
  const pane=map.getPane('mapPolarSnow')||map.createPane('mapPolarSnow')
  pane.style.zIndex='385';pane.style.pointerEvents='none'
  const image=document.createElement('img')
  image.alt='';image.setAttribute('aria-hidden','true')
  image.src='/mapplus/natural-ridge-v2/polar-land-snow-v1.webp'
  const overlay=stableImageOverlay(L,image,bounds,{pane:'mapPolarSnow',interactive:false}).addTo(map)
  return()=>overlay.remove()
 },[viewer,enabled])
 return null
}
