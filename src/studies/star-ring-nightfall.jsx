import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import StarAtlas from '../components/encyclopedia/StarAtlas.jsx'
import AtlasMusicControl from '../components/AtlasMusicControl.jsx'
import { getMusicManager } from '../music-manager.js'
import { createNightfall } from './star-ring-nightfall.js'
import '../page-actions.css'
import './star-ring-nightfall.css'

// Reuse the approved home artwork. The study handles only the character entry.
const nodes = [
  { id: 'aeons', current: 0, total: 14 },
  { id: 'characters', current: 6, total: 7 },
  { id: 'enemies', current: 0, total: 27 },
  { id: 'factions', current: 3, total: 25 },
  { id: 'terms', current: 0, total: 129 },
  { id: 'relics', current: 0, total: 12 },
  { id: 'gallery', current: 0, total: 11 },
]

function NightfallStudy() {
  const host = useRef(null), control = useRef(null)
  const [phase, setPhase] = useState('home')
  const [message, setMessage] = useState('点击「角色」，进入群星')
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    getMusicManager().setPage('/encyclopedia')
    control.current = createNightfall(host.current, { onPhase: setPhase, onMessage: setMessage, preview: true })
    return () => control.current?.destroy()
  }, [])
  return <main ref={host} className="nightfall-study" data-phase={phase}>
    <div id="encyclopedia-app" className="nightfall-home" inert={phase !== 'home'} aria-hidden={phase === 'profile'}>
      <StarAtlas nodes={nodes} active={phase === 'home'} onClickNode={node => {
        if (node.id === 'characters') control.current?.enter()
        else setMessage('本页预览「角色」入口的星环入夜动画')
      }} />
      <AtlasMusicControl showPlayer={false} />
      <button className="page-action page-action--close atlas-refresh-control" aria-label="刷新预览" title="刷新预览" onClick={() => location.reload()}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 7v5h-5M19.4 12a7.5 7.5 0 1 0-1.8 5.4M20 12l-2.7-4.3" /></svg>
      </button>
    </div>
    <div className="nightfall-destination" aria-hidden={phase !== 'profile'} inert={phase !== 'profile'}>
      <iframe title="原版角色档案" allow="autoplay" tabIndex={phase === 'profile' ? 0 : -1} />
    </div>
    <canvas className="nightfall-effects" aria-hidden="true" />
    <div className="nightfall-preview-bar" hidden={phase !== 'home' && phase !== 'preparing'}>
      <span>星环入夜</span><i aria-hidden="true">✦</i>
      <button className="nightfall-replay" onClick={() => control.current?.enter()} disabled={phase === 'preparing'}>点击角色预览</button>
      <button className="nightfall-speed" aria-label={slow ? '切换正常速度' : '切换半速慢放'} aria-pressed={slow} onClick={() => {
        const value = !slow; setSlow(value); control.current?.setSlow(value)
      }}>{slow ? '0.5× 慢放' : '1×'}</button>
    </div>
    <p className="nightfall-status" role="status" aria-live="polite" hidden={phase !== 'home' && phase !== 'preparing'}>{message}</p>
  </main>
}

createRoot(document.getElementById('root')).render(<NightfallStudy />)
