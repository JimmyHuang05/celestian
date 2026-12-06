import { useEffect, useState } from 'react'
import { copyKeyForRow, sceneCopyKey } from './map-copy-keys.js'
import {culturalCity} from './mapplus-culture.js'

export default function useMapCopy(enabled) {
  const [data, setData] = useState({ entries: {}, aliases: {} })
  const [liveState, setLiveState] = useState({
    countryDescriptions: {},
    countryTitleOverrides: {},
    markerOverrides: {},
    coreOverrides: {},
  })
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
            const parsed = JSON.parse(text)
            setLiveState({
              countryDescriptions: parsed.countryDescriptions || {},
              countryTitleOverrides: parsed.countryTitleOverrides || {},
              markerOverrides: parsed.markerOverrides || {},
              coreOverrides: parsed.coreOverrides || {},
            })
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
    const hasLiveCountry = countryKey && Object.hasOwn(liveState.countryDescriptions, countryKey)
    let next = hasLiveCountry
      ? { ...value, description: liveState.countryDescriptions[countryKey] }
      : entry
        ? { ...value, description: entry.description }
        : value
    if (value?.isRegion && countryKey && liveState.countryTitleOverrides[countryKey]) {
      const ov = liveState.countryTitleOverrides[countryKey]
      next = {
        ...next,
        ...(ov.title ? { title: ov.title } : {}),
        ...(ov.foreign_title !== undefined ? { foreign_title: ov.foreign_title } : {}),
      }
    }
    next = culturalCity(next)
    if (value && !value.isRegion && !value.isLandmark && !value.image) {
      const entityOv = value.pollutionCore
        ? liveState.coreOverrides[value.id]
        : liveState.markerOverrides[value.id]
      if (entityOv) {
        next = {
          ...next,
          ...(entityOv.title ? { title: entityOv.title } : {}),
          ...(entityOv.foreign_title !== undefined ? { foreign_title: entityOv.foreign_title } : {}),
          ...(entityOv.description !== undefined ? { description: entityOv.description } : {}),
        }
      }
    }
    return next
  }
  return { row: value => apply(value, copyKeyForRow(value)), scene: value => apply(value, sceneCopyKey(value)) }
}
