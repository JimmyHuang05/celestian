import { useEffect, useRef, useState } from 'react'
import { validRoutes } from './route-curves.js'

export default function useProjectRoutes() {
  const [data,setData]=useState({version:1,routes:[]})
  const [status,setStatus]=useState('正在载入项目航线…')
  const [ready,setReady]=useState(false)
  const state=useRef({data,revision:null,token:null,dirty:false,busy:false,alive:true,timer:null})
  async function refresh(force=false) {
    const s=state.current
    if(s.busy || (s.dirty&&!force))return
    try {
      const r=await fetch('/__map-routes',{cache:'no-store'})
      if(!r.ok)throw Error('项目航线读取失败')
      const next=await r.json()
      if(!validRoutes(next))throw Error('项目航线格式无效')
      if(!s.alive||s.busy||(s.dirty&&!force))return
      s.token=next.token
      if(force||s.revision!==next.revision){s.data={version:1,routes:next.routes};s.revision=next.revision;s.dirty=false;setData(s.data)}
      setReady(true);setStatus('已保存到项目 · 跨浏览器同步')
    }catch(e){if(s.alive)setStatus(e.message)}
  }
  async function save() {
    const s=state.current
    if(s.busy||!s.dirty||!s.revision||!s.alive)return
    s.busy=true
    const sent=s.data
    setStatus('正在保存到项目…')
    try {
      const response=await fetch('/__map-routes',{method:'PUT',headers:{'Content-Type':'application/json','X-Route-Token':s.token},body:JSON.stringify({...sent,revision:s.revision})})
      const result=await response.json()
      if(!response.ok)throw Error(result.error||'项目保存失败')
      s.revision=result.revision;s.dirty=s.data!==sent
      if(s.alive)setStatus(s.dirty?'正在保存到项目…':'已保存到项目 · 跨浏览器同步')
    }catch(e){s.busy=false;if(s.alive)setStatus(e.message);return}
    s.busy=false
    if(s.dirty)void save()
  }
  function replace(next) {
    const s=state.current;s.data=next;s.dirty=true;setData(next);setStatus('正在保存到项目…')
    clearTimeout(s.timer);s.timer=setTimeout(save,180)
  }
  useEffect(()=>{
    const s=state.current;s.alive=true;void refresh()
    const timer=setInterval(()=>void refresh(),2000)
    const unload=e=>{if(s.dirty){e.preventDefault();e.returnValue=''}}
    window.addEventListener('beforeunload',unload)
    return()=>{s.alive=false;clearInterval(timer);clearTimeout(s.timer);window.removeEventListener('beforeunload',unload)}
  },[])
  return {data,replace,status,ready,retry:save,reload:()=>refresh(true)}
}
