import {useEffect} from 'react'
import L from 'leaflet'
import {stableSvgOverlay} from '../map-stable-svg.js'
import {etherTideArtwork} from './ether-tide-artwork.js'

export default function MapEtherTide({viewer,enabled=true}) {
  useEffect(()=>{
    if(!viewer||!enabled)return
    const {map,bounds}=viewer
    const pane=map.getPane('mapEtherTide')||map.createPane('mapEtherTide')
    // Stain the printed paper; keep the cotton grain (640), metal frame (645)
    // and all controls above it. Multiply retains the original terrain ink.
    pane.style.zIndex='638'
    pane.style.pointerEvents='none'
    pane.style.mixBlendMode='multiply'
    const svg=new DOMParser().parseFromString(etherTideArtwork(),'image/svg+xml').documentElement
    const overlay=stableSvgOverlay(L,svg,bounds,{pane:'mapEtherTide',interactive:false}).addTo(map)
    return()=>overlay.remove()
  },[viewer,enabled])
  return null
}
