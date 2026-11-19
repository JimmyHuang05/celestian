import { useEffect, useLayoutEffect, useRef } from 'react'
import { mountStarAtlas } from './star-atlas.js'
import { mountEmblemMotion } from './node-emblem-motion.js'
import { pageIsActive, subscribePageActivity } from '../../page-lifecycle.js'
import gallerySvg from '../../assets/encyclopedia-icons/node-emblem-gallery.svg?raw'
import enemiesSvg from '../../assets/encyclopedia-icons/node-emblem-enemies.svg?raw'
import factionsSvg from '../../assets/encyclopedia-icons/node-emblem-factions.svg?raw'
import charactersSvg from '../../assets/encyclopedia-icons/node-emblem-characters.svg?raw'
import termsSvg from '../../assets/encyclopedia-icons/node-emblem-terms.svg?raw'
import relicsSvg from '../../assets/encyclopedia-icons/node-emblem-relics.svg?raw'
import '../../fonts/yishan.css'
import './node-emblems.css'
import './star-atlas.css'

const seals = [
  { id: 'gallery', key: 'gallery', title: '留影', subtitle: '海陆图志', latin: 'GALLERY', svg: gallerySvg },
  { id: 'enemies', key: 'beasts', title: '敌对物种', subtitle: '畸变与异类', latin: 'BESTIARY', svg: enemiesSvg },
  { id: 'factions', key: 'factions', title: '势力', subtitle: '秩序与立场', latin: 'FACTIONS', svg: factionsSvg },
  { id: 'aeons', key: 'aeons', title: '神', subtitle: '神名与权柄', latin: 'AEONS' },
  { id: 'characters', key: 'characters', title: '角色', subtitle: '行于世间者', latin: 'CHARACTERS', svg: charactersSvg },
  { id: 'terms', key: 'terms', title: '专有名词', subtitle: '世界的词源', latin: 'LEXICON', svg: termsSvg },
  { id: 'relics', key: 'artifacts', title: '圣物', subtitle: '遗留的回响', latin: 'ARTIFACTS', svg: relicsSvg },
].map(seal => {
  let svg = seal.svg?.replace(/#d4b58e/gi, '#b18b50')
  if (svg && !svg.includes('viewBox=')) svg = svg.replace('<svg ', '<svg viewBox="0 0 4096 4096" ')
  return { ...seal, svg }
})

export default function StarAtlas({ nodes, onClickNode, onHoverNode, active = true }) {
  const host = useRef(null)
  const drawing = useRef(null)
  const handlers = useRef({ nodes, onClickNode, onHoverNode, active })
  useLayoutEffect(() => { handlers.current = { nodes, onClickNode, onHoverNode, active } }, [nodes, onClickNode, onHoverNode, active])

  useEffect(() => {
    const root = host.current
    const canvas = mountStarAtlas(root, {
      onSelect(key, event) {
        const id = seals.find(seal => seal.key === key)?.id
        const node = handlers.current.nodes.find(item => item.id === id)
        if (node) handlers.current.onClickNode(node, event)
      },
      onHover: () => handlers.current.onHoverNode?.(),
    })
    drawing.current = canvas
    const unsubscribe = subscribePageActivity(visible => canvas.setActive(visible && handlers.current.active))
    const motions = [...root.querySelectorAll('.ca-node')]
      .filter(node => node.querySelector('svg[data-kind]'))
      .map(node => mountEmblemMotion(node))
    return () => {
      canvas.destroy()
      unsubscribe()
      motions.forEach(cleanup => cleanup?.())
      drawing.current = null
    }
  }, [])
  useEffect(() => { drawing.current?.setActive(active && pageIsActive()) }, [active])

  return <div ref={host} id="celestian-star-atlas" aria-label="星辰档案">
    <div className="ca-scene" data-theme="day">
      <canvas className="ca-canvas" aria-hidden="true" />
      <header className="ca-header"><div className="ca-wordmark">CELESTIAN<span>无光的伊甸园</span></div></header>
      <nav className="ca-navigation" aria-label="万象档案分类">
        {seals.map(seal => {
          const node = nodes.find(item => item.id === seal.id)
          return <button key={seal.id} type="button" className={`ca-node${seal.id === 'aeons' ? ' ca-primary' : ''}`}
            data-id={seal.key} data-node-id={seal.id} aria-label={`${seal.title} · ${seal.subtitle}`}>
            <span className="ca-symbol" aria-hidden="true">
              {seal.svg && <>
                <span className="orbit-frame"><i /><b /><em /><small /></span>
                <span className="animated-emblem" dangerouslySetInnerHTML={{ __html: seal.svg }} />
              </>}
            </span>
            <span className="ca-name">{seal.title}</span>
            <span className="ca-sub">{seal.subtitle}</span>
            <span className="ca-count">{seal.id === 'characters' ? 6 : (node?.current ?? 0)} <em>/</em> {node?.total ?? 0}</span>
            <span className="ca-latin">{seal.latin}</span>
          </button>
        })}
      </nav>
      <div className="ca-note"><span className="ca-rule" /><i className="ca-note-en">The eye remembers every star.</i><span className="ca-note-zh">神名与权柄，在星图中留下坐标。</span><span className="ca-note-id">PL. 04 / AEONS</span></div>
      <div className="ca-phase"><label htmlFor="ca-lunar">LUNA <span className="ca-phase-value">12 / 30</span></label><input id="ca-lunar" type="range" min="0" max="29" step="0.01" defaultValue="12" aria-label="调节月相" /></div>
      <button type="button" className="ca-motion" aria-pressed="false">静止星轨</button>
      <AtlasEdgeNote className="ca-edge-note" />
      <span className="ca-live" aria-live="polite" />
    </div>
  </div>
}
import AtlasEdgeNote from './AtlasEdgeNote.jsx'
