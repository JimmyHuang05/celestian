import { getSoundManager } from '../sound-manager.js'
import { pageUrl } from '../page-registry.js'
import { lazy, Suspense, useState, useEffect, useRef, useCallback } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import supabaseClient from '../lib/supabaseClient'
import StarAtlas from '../components/encyclopedia/StarAtlas.jsx'
import CharacterNightfall from '../components/encyclopedia/CharacterNightfall.jsx'
import AtlasMusicControl from '../components/AtlasMusicControl.jsx'
import StandardDetail from '../components/encyclopedia/StandardDetail.jsx'
import '../page-actions.css'
import './encyclopedia.css'
import VersionBadge from '../components/VersionBadge.jsx'
import { openCharacterProfile } from '../profile-navigation.js'
import useGalaxyArrival from '../components/encyclopedia/useGalaxyArrival.js'
import { openMusicPage } from '../music-navigation.js'
import { warmMapPlus } from '../mapplus-startup.js'

const loadAeonPortal = () => import('../components/encyclopedia/AeonPortal.jsx')
const AeonPortal = lazy(loadAeonPortal)
const AtlasRingPortal = lazy(() => loadAeonPortal().then(module => ({ default: module.AtlasRingPortal })))

const desktopNodes = [
  { id: 'aeons', layer: 0, title: '神', subtitle: '神祇', icon: '/images/icons/aeons.svg', current: 0, total: 14, alien: 'A E O N S', pos: { top: '55%', left: '50%' }, scale: 1.3 },
  { id: 'characters', layer: 1, title: '角色', subtitle: '角色', icon: '/images/icons/characters.svg', current: 0, total: 7, alien: 'C H A R A C T E R', pos: { top: '40%', left: '65%' }, scale: 1.1 },
  { id: 'enemies', layer: 2, title: '敌对物种', subtitle: '敌对物种', icon: '/images/icons/enemies.svg', current: 0, total: 27, alien: 'B E A S T M U T A T I O N', pos: { top: '30%', left: '35%' }, scale: 0.9 },
  { id: 'relics', layer: 3, title: '圣物', subtitle: '圣物', icon: '/images/icons/relics.svg', current: 0, total: 12, alien: 'A R T I F A C T S', pos: { top: '76%', left: '72%' }, scale: 0.85 },
  { id: 'factions', layer: 4, title: '势力', subtitle: '势力', icon: '/images/icons/factions.svg', current: 0, total: 25, alien: 'F A C T I O N S', pos: { top: '65%', left: '30%' }, scale: 0.85 },
  { id: 'gallery', layer: 5, title: '留影', subtitle: '海陆图志', destination: '/mapplus/', icon: '/images/icons/titans.svg', current: 0, total: 11, alien: 'G A L L E R Y', pos: { top: '50%', left: '18%' }, scale: 0.75 },
  { id: 'terms', layer: 6, title: '专有名词', subtitle: '专有名词', icon: '/images/icons/terms.svg', current: 0, total: 129, alien: 'I N D E X T E R M S', pos: { top: '50%', left: '80%' }, scale: 0.75 },
]

const mobileNodes = [
  { id: 'aeons', layer: 0, title: '神', subtitle: '神祇', icon: '/images/icons/aeons.svg', current: 0, total: 14, alien: 'A E O N S', pos: { top: '50%', left: '50%' }, scale: 1.1 },
  { id: 'characters', layer: 1, title: '角色', subtitle: '角色', icon: '/images/icons/characters.svg', current: 0, total: 7, alien: 'C H A R A C T E R', pos: { top: '32%', left: '25%' }, scale: 0.9 },
  { id: 'enemies', layer: 2, title: '敌对物种', subtitle: '敌对物种', icon: '/images/icons/enemies.svg', current: 0, total: 27, alien: 'B E A S T M U T A T I O N', pos: { top: '70%', left: '28%' }, scale: 0.8 },
  { id: 'relics', layer: 3, title: '圣物', subtitle: '圣物', icon: '/images/icons/relics.svg', current: 0, total: 12, alien: 'A R T I F A C T S', pos: { top: '25%', left: '75%' }, scale: 0.75 },
  { id: 'factions', layer: 4, title: '势力', subtitle: '势力', icon: '/images/icons/factions.svg', current: 0, total: 25, alien: 'F A C T I O N S', pos: { top: '65%', left: '75%' }, scale: 0.75 },
  { id: 'gallery', layer: 5, title: '留影', subtitle: '海陆图志', destination: '/mapplus/', icon: '/images/icons/titans.svg', current: 0, total: 11, alien: 'G A L L E R Y', pos: { top: '85%', left: '60%' }, scale: 0.65 },
  { id: 'terms', layer: 6, title: '专有名词', subtitle: '专有名词', icon: '/images/icons/terms.svg', current: 0, total: 129, alien: 'I N D E X T E R M S', pos: { top: '15%', left: '50%' }, scale: 0.65 },
]

const bgColors = {
  gallery: '#050505',
}

function EncyclopediaPage({ onArrivalReady, renderMap }) {
  const arrival = useGalaxyArrival(onArrivalReady)
  const navigate = useNavigate()
  const { state: routeState } = useLocation()
  const { nodeId } = useParams()
  const [searchParams] = useSearchParams()
  const entryId = searchParams.get('id')

  const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)
  const allNodes = isMobile ? mobileNodes : desktopNodes

  const nodeFromUrl = nodeId ? allNodes.find(n => n.id === nodeId) || null : null

  const [nodes, setNodes] = useState(allNodes)
  const [activeNode, setActiveNode] = useState(nodeFromUrl)
  const [isTransitioning, setIsTransitioning] = useState(false)
  const [isClosing, setIsClosing] = useState(false)

  const [panelStyle, setPanelStyle] = useState(null)
  const nightfall = useRef(null)
  const atlas = useRef(null)
  const restoreAtlasFocus = useRef(null)
  const [characterPhase, setCharacterPhase] = useState('home')

  const hasEverHadEntryId = useRef(false)

  useEffect(() => {
    if (nodeId || renderMap || arrival.phase || characterPhase !== 'home') return
    if (restoreAtlasFocus.current) {
      atlas.current?.querySelector(`[data-node-id="${restoreAtlasFocus.current}"]`)?.focus({ preventScroll: true })
      restoreAtlasFocus.current = null
    }
    const warmHomeLinks = () => {
      warmMapPlus()
      loadAeonPortal().catch(() => {})
    }
    if (!window.requestIdleCallback) {
      const timer = setTimeout(warmHomeLinks, 1000)
      return () => clearTimeout(timer)
    }
    const idle = window.requestIdleCallback(warmHomeLinks)
    return () => window.cancelIdleCallback(idle)
  }, [nodeId, renderMap, arrival.phase, characterPhase])

  useEffect(() => {
    if (entryId) {
      hasEverHadEntryId.current = true
    }
    if (nodeId && !entryId && hasEverHadEntryId.current) {
      navigate('/encyclopedia', { replace: true })
      hasEverHadEntryId.current = false
    }
    if (!nodeId) {
      hasEverHadEntryId.current = false
      setPanelStyle(null)
      setIsClosing(false)
      setIsTransitioning(false)
    }
  }, [entryId, nodeId, navigate])

  const playHoverSfx = useCallback(() => {
    getSoundManager().play('hover')
  }, [])

  useEffect(() => {
    const fetchNodeCounts = async () => {
      if (!supabaseClient) return
      try {
        const { data, error } = await supabaseClient.from('entries').select('node_id')
        if (error) throw error
        const counts = {}
        data.forEach(row => { counts[row.node_id] = (counts[row.node_id] || 0) + 1 })
        setNodes(prev => prev.map(node => ({ ...node, current: node.id === 'factions' ? node.current : counts[node.id] || 0 })))
      } catch (err) {
        console.error('获取节点进度失败:', err)
      }
    }
    fetchNodeCounts()
    const archiveRequest = new AbortController()
    fetch('/faction-profile/factions.json', { signal: archiveRequest.signal })
      .then(response => { if (!response.ok) throw new Error('Archive unavailable'); return response.json() })
      .then(entries => { if (Array.isArray(entries)) setNodes(prev => prev.map(node => node.id === 'factions' ? { ...node, current: entries.length } : node)) })
      .catch(() => {})
    return () => archiveRequest.abort()
  }, [])

  useEffect(() => {
    if (nodeFromUrl) {
      if (nodeFromUrl.id === 'factions') {
        navigate('/encyclopedia', { replace: true })
        const target = pageUrl('factions') + (entryId ? `?id=${encodeURIComponent(entryId)}` : '')
        setTimeout(() => openMusicPage(target), 0)
        return;
      }
      if (nodeFromUrl.id === 'characters') {
        navigate('/encyclopedia', { replace: true })
        setTimeout(() => nightfall.current?.enter(entryId || undefined), 0)
        return
      }
      setActiveNode(nodeFromUrl)
    } else {
      setActiveNode(null)
    }
  }, [nodeId])

  const openDetail = useCallback((node, event) => {
    if (node.destination) {
      restoreAtlasFocus.current = node.id
      navigate(node.destination, { state: { fromAtlasGallery: true } })
      return
    }
    if (node.id === 'factions') {
      openMusicPage(pageUrl('factions'));
      return;
    }
    if (node.id === 'characters') {
      if (nightfall.current) nightfall.current.enter()
      else openCharacterProfile('/character-profile.html')
      return
    }
    if (isTransitioning) return
    if (node.id === 'aeons') {
      restoreAtlasFocus.current = 'aeons'
      navigate('/encyclopedia/aeons', { state: { fromAtlas: true } })
      return
    }
    setIsTransitioning(true)

    const bgColor = bgColors[node.id] || '#f9fafb'

    let cx = window.innerWidth / 2
    let cy = window.innerHeight / 2
    if (event && event.currentTarget) {
      const rect = event.currentTarget.getBoundingClientRect()
      cx = rect.left + rect.width / 2
      cy = rect.top + rect.height / 2
    }

    let targetW = 1024, targetH = window.innerHeight * 0.75, targetRadius = '1rem'
    if (isMobile || node.id === 'gallery') { targetW = window.innerWidth; targetH = window.innerHeight; targetRadius = '0' }
    else if (window.innerWidth >= 768 && window.innerWidth * 0.8333 < 1024) targetW = window.innerWidth * 0.8333

    setPanelStyle({
      position: 'fixed',
      pointerEvents: 'none',
      zIndex: 200,
      left: cx + 'px',
      top: cy + 'px',
      width: '10px',
      height: '10px',
      borderRadius: '50%',
      opacity: 1,
      transform: 'translate(-50%, -50%)',
      transition: 'none',
      backgroundColor: bgColor,
    })

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setPanelStyle({
          position: 'fixed',
          pointerEvents: 'none',
          zIndex: 200,
          left: '50%',
          top: '50%',
          width: targetW + 'px',
          height: targetH + 'px',
          borderRadius: targetRadius,
          opacity: 1,
          transform: 'translate(-50%, -50%)',
          transition: 'width 0.5s cubic-bezier(0.4, 0, 0.2, 1), height 0.5s cubic-bezier(0.4, 0, 0.2, 1), left 0.5s cubic-bezier(0.4, 0, 0.2, 1), top 0.5s cubic-bezier(0.4, 0, 0.2, 1), border-radius 0.5s cubic-bezier(0.4, 0, 0.2, 1)',
          backgroundColor: bgColor,
        })

        setTimeout(() => {
          setIsTransitioning(false)
          navigate(`/encyclopedia/${node.id}`)
        }, 500)
      })
    })
  }, [isMobile, isTransitioning, navigate])

  const closeDetail = useCallback(() => {
    if (isTransitioning) return
    setIsTransitioning(true)
    setIsClosing(true)
    setPanelStyle(prev => ({
      ...prev,
      transition: 'width 0.35s ease, height 0.35s ease, opacity 0.25s ease',
      width: '0',
      height: '0',
      opacity: 0,
      borderRadius: '50%',
    }))
    setTimeout(() => {
      navigate('/encyclopedia', { replace: true })
      setPanelStyle(null)
      setIsClosing(false)
      setIsTransitioning(false)
    }, 380)
  }, [isTransitioning, navigate])

  const onEntryChange = useCallback((id) => {
    if (nodeId && id) {
      navigate(`/encyclopedia/${nodeId}?id=${id}`, { replace: true })
    }
  }, [nodeId, navigate])

  const closeAtlasPage = useCallback(() => navigate('/encyclopedia', { replace: true }), [navigate])
  const covered = Boolean(nodeId || renderMap)

  return (
    <CharacterNightfall ref={nightfall} onPhaseChange={setCharacterPhase}>
    <div id="encyclopedia-app" data-arrival={arrival.phase || undefined} tabIndex={-1} aria-busy={Boolean(arrival.phase)}>
      <div ref={atlas} inert={covered} aria-hidden={covered} className="encyclopedia-sky relative w-full h-screen overflow-hidden font-serif select-none bg-gray-900"
        onContextMenu={(e) => e.preventDefault()}
      >
        <div inert={Boolean(arrival.phase)} className="encyclopedia-arrival-content absolute inset-0 z-10">
          <StarAtlas nodes={nodes} onHoverNode={playHoverSfx} onClickNode={openDetail} active={!covered && !arrival.phase && characterPhase === 'home'} />
          <AtlasMusicControl showPlayer={false} />
          <button className="page-action page-action--close atlas-refresh-control" type="button" onClick={() => window.location.reload()} aria-label="刷新主页" title="刷新主页"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 7v5h-5M19.4 12a7.5 7.5 0 1 0-1.8 5.4M20 12l-2.7-4.3" /></svg></button>
          <div className="star-atlas-version"><VersionBadge position="bottom-right" /></div>
        </div>

      </div>

      {panelStyle && <div style={panelStyle} />}

      {renderMap && <Suspense fallback={null}>
        <AtlasRingPortal atlas={atlas} animateEntrance nodeId="gallery" onClose={closeAtlasPage}
          renderPage={renderMap} waitForReady />
      </Suspense>}
      {nodeId === 'aeons' ? (
        <Suspense fallback={null}>
          <AeonPortal atlas={atlas} animateEntrance={routeState?.fromAtlas} initialId={entryId} onClose={closeAtlasPage} />
        </Suspense>
      ) : nodeId && activeNode?.id === nodeId && (
        <div className={`fixed inset-0 z-[201] transition-opacity duration-200 ${isClosing ? 'opacity-0' : 'opacity-100'}`} style={{ fontFamily: "var(--font-body)" }}>
          <StandardDetail node={activeNode} isMobile={isMobile} onClose={closeDetail}
            supabaseClient={supabaseClient} entryId={entryId} onEntryChange={onEntryChange} />
        </div>
      )}
    </div>
    </CharacterNightfall>
  )
}

export default EncyclopediaPage
