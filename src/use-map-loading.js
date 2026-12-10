import { useEffect, useRef, useState } from 'react'

export function useMapLoading(enabled, ready, actual, attempt) {
  const input = useRef({ ready, actual })
  input.current = { ready, actual }
  const [display, setDisplay] = useState({ progress: 0, phase: 'loading' })
  useEffect(() => {
    if (!enabled) return
    let frame, previous, start = null, value = 0, heldAt = null, completedAt = null
    setDisplay({ progress: 0, phase: 'loading' })
    function tick(now) {
      start ??= now
      const delta = Math.min(50, now - (previous ?? now))
      previous = now
      const { ready, actual } = input.current
      const floor = Math.min(14, (now - start) / 110)
      const target = ready ? 95 : Math.max(floor, Math.min(95, actual * 95))
      if (value < target && value < 95) {
        value = Math.min(target, value + Math.max(8, (target - value) * 4) * delta / 1000)
      }
      if (value >= 95 && ready) {
        heldAt ??= now
        if (now - heldAt >= 300) value = Math.min(100, 95 + (now - heldAt - 300) / 50)
      }
      if (value === 100) completedAt ??= now
      const phase = completedAt !== null && now - completedAt >= 250 ? 'fading' : 'loading'
      if (completedAt !== null && now - completedAt >= 500) {
        setDisplay({ progress: 100, phase: 'done' })
        return
      }
      setDisplay(current => {
        const progress = Math.floor(value)
        return current.progress === progress && current.phase === phase ? current : { progress, phase }
      })
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [enabled, attempt])
  return display
}
