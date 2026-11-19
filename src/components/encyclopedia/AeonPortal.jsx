import { useLayoutEffect, useRef, useState } from 'react'
import { createStarRingMotion } from '../../studies/star-ring-motion.js'
import AeonPaperStudy from './AeonPaperStudy.jsx'
import { measureAtlasEyeball } from './star-atlas.js'

export default function AeonPortal({ atlas, animateEntrance, initialId, onClose }) {
  return <AtlasRingPortal atlas={atlas} animateEntrance={animateEntrance} nodeId="aeons" onClose={onClose}
    renderPage={close => <AeonPaperStudy initialId={initialId} onClose={close} />} />
}

export function AtlasRingPortal({ atlas, animateEntrance, nodeId, onClose, renderPage, waitForReady = false }) {
  const panel = useRef(null)
  const canvas = useRef(null)
  const motion = useRef(null)
  const entrance = useRef(null)
  const closing = useRef(false)
  const enterFromAtlas = useRef(animateEntrance)
  const [ready, setReady] = useState(!waitForReady)

  useLayoutEffect(() => {
    const element = panel.current
    const home = atlas.current
    const controller = createStarRingMotion({
      destination: element,
      canvas: canvas.current,
      home,
      button: () => home.querySelector(`[data-node-id="${nodeId}"]`),
      measureCircle: nodeId === 'aeons' ? () => measureAtlasEyeball(home.querySelector('.ca-canvas')) : undefined,
    })
    motion.current = controller
    return () => {
      motion.current = null
      controller.destroy()
    }
  }, [atlas, nodeId])

  useLayoutEffect(() => {
    if (!ready) return
    const element = panel.current
    const controller = motion.current
    entrance.current = enterFromAtlas.current ? controller.enter(2) : Promise.resolve()
    entrance.current.then(() => {
      if (motion.current === controller && !closing.current && !element.contains(document.activeElement)) {
        element.querySelector('[aria-label="关闭并返回百科"]')?.focus({ preventScroll: true })
      }
    })
  }, [ready])

  async function close() {
    if (closing.current) return
    closing.current = true
    panel.current.inert = true
    const controller = motion.current
    await entrance.current
    if (motion.current !== controller) return
    await controller.leave(2)
    if (motion.current === controller) onClose()
  }

  return <div className="fixed inset-0 z-[201]">
    {!ready && <p className="character-nightfall-status" role="status">正在展开海陆图志…</p>}
    <div ref={panel} className="absolute inset-0" inert={!ready}
      style={!ready ? { opacity: 0 } : undefined}>
      {renderPage(close, setReady)}
    </div>
    <canvas ref={canvas} className="nightfall-effects" aria-hidden="true" />
  </div>
}
