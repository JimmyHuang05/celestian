import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { createNightfall } from '../../studies/star-ring-nightfall.js'
import './character-nightfall.css'

const CharacterNightfall = forwardRef(function CharacterNightfall({ children, onPhaseChange }, ref) {
  const host = useRef(null), controller = useRef(null)
  const [phase, setPhase] = useState('home')
  const [message, setMessage] = useState('')
  useImperativeHandle(ref, () => ({ enter: id => controller.current?.enter(false, id) }), [])
  useEffect(() => {
    controller.current = createNightfall(host.current, {
      onPhase(value) { setPhase(value); onPhaseChange?.(value) },
      onMessage: setMessage,
    })
    return () => { controller.current?.destroy(); controller.current = null }
  }, [onPhaseChange])

  return <div ref={host} className="character-nightfall" data-phase={phase}>
    <div className="nightfall-home" inert={phase !== 'home'} aria-hidden={phase === 'profile'}>{children}</div>
    <div className="nightfall-destination" inert={phase !== 'profile'} aria-hidden={phase !== 'profile'}>
      <iframe title="角色档案" allow="autoplay" tabIndex={phase === 'profile' ? 0 : -1} />
    </div>
    <canvas className="nightfall-effects" aria-hidden="true" />
    <p className="character-nightfall-status" role="status" aria-live="polite"
      hidden={phase !== 'preparing' && !(phase === 'home' && message.startsWith('档案仍'))}>{message}</p>
  </div>
})

export default CharacterNightfall
