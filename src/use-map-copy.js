import { useEffect, useState } from 'react'
import { copyKeyForRow, sceneCopyKey } from './map-copy-keys.js'
import {culturalCity} from './mapplus-culture.js'

export default function useMapCopy(enabled) {
  const [data, setData] = useState({ entries: {}, aliases: {} })
  const [liveCountries, setLiveCountries] = useState({})
  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    let busy = false, previous = '', previousCountries = ''
    async function refresh() {
      if (busy) return
      busy = true
      try {
        const [copyRes, countriesRes] = await Promise.all([
          fetch(import.meta.env.DEV ? '/__mapplus/copy/values' : '/mapplus/copy-values.json', { cache: 'no-store', signal: controller.signal }),
          fetch('/__mapplus/country-descriptions-live', { cache: 'no-store', signal: controller.signal }).catch(() => null),
        ])
        if (copyRes.ok) {
          const text = await copyRes.text()
          if (text !== previous && !controller.signal.aborted) { setData(JSON.parse(text)); previous = text }
        }
        if (countriesRes?.ok) {
          const text = await countriesRes.text()
          if (text !== previousCountries && !controller.signal.aborted) {
            setLiveCountries(JSON.parse(text).countryDescriptions || {})
            previousCountries = text
          }
        }
      } catch { /* Keep the last saved copy visible when the local server reconnects. */ }
      finally { busy = false }
    }
    refresh()
    const timer = import.meta.env.DEV ? setInterval(refresh, 1000) : null
    window.addEventListener('focus', refresh)
    return () => { clearInterval(timer); controller.abort(); window.removeEventListener('focus', refresh) }
  }, [enabled])
  const apply = (value, key) => {
    if (!enabled) return value
    const entry = data.entries[key] || data.entries[data.aliases[key]]
    const countryKey = value?.isRegion ? (value.group_id || value.title) : ''
    const hasLiveCountry = countryKey && Object.hasOwn(liveCountries, countryKey)
    const next = hasLiveCountry
      ? { ...value, description: liveCountries[countryKey] }
      : entry
        ? { ...value, description: entry.description }
        : value
    return culturalCity(next)
  }
  return { row: value => apply(value, copyKeyForRow(value)), scene: value => apply(value, sceneCopyKey(value)) }
}
