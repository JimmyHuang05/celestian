import { useEffect, useMemo, useRef, useState } from 'react'
import './country-descriptions.css'

const SLOT_LABELS = { b: 'B', c: 'C', custom: '自定义' }

function parseImportText(raw) {
  const trimmed = raw.trim()
  if (!trimmed) throw new Error('请输入要导入的 JSON 或 JS 对象')
  // Support pasting either pure JSON or `export const countryDescriptions = { ... }`.
  const normalized = trimmed
    .replace(/^export\s+const\s+\w+\s*=\s*/, '')
    .replace(/;\s*$/, '')
  try {
    const parsed = JSON.parse(normalized)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed
  } catch {
    // Fall back to evaluating an object literal when keys/quotes are JS-style.
    const start = normalized.indexOf('{')
    const end = normalized.lastIndexOf('}')
    if (start !== -1 && end > start) {
      const obj = Function(`"use strict"; return (${normalized.slice(start, end + 1)})`)()
      if (obj && typeof obj === 'object' && !Array.isArray(obj)) return obj
    }
  }
  throw new Error('无法解析格式，请粘贴 { "国家名": "简介文本" } 格式的 JSON 或 JS 对象')
}

export default function CountryDescriptionsPage() {
  const [tab, setTab] = useState('countries')
  const [order, setOrder] = useState([])
  const [items, setItems] = useState({})
  const [countryMeta, setCountryMeta] = useState({})
  const [cities, setCities] = useState([])
  const [cores, setCores] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [statusText, setStatusText] = useState('已连接前端实时通道')
  const [search, setSearch] = useState('')
  const [filterSlot, setFilterSlot] = useState('all')
  const [cityCountryFilter, setCityCountryFilter] = useState('all')
  const [previewOpen, setPreviewOpen] = useState(false)
  const [importTarget, setImportTarget] = useState(null)
  const [importText, setImportText] = useState('')
  const [importError, setImportError] = useState('')
  const timersRef = useRef({})

  useEffect(() => {
    const controller = new AbortController()
    fetch('/__mapplus/country-descriptions-compare', { cache: 'no-store', signal: controller.signal })
      .then(async res => {
        const data = await res.json()
        if (!res.ok) throw new Error(data.error || '加载失败')
        setOrder(data.order || [])
        setItems(data.items || {})
        setCountryMeta(data.countryMeta || {})
        setCities(data.cities || [])
        setCores(data.cores || [])
      })
      .catch(err => {
        if (!controller.signal.aborted) setError(err.message || '加载失败')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [])

  async function postUpdate(payload) {
    setStatusText('正在同步到前端地图…')
    try {
      const res = await fetch('/__mapplus/country-descriptions-compare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || '保存失败')
      setStatusText(`已同步（${new Date().toLocaleTimeString()}）`)
      return data
    } catch (err) {
      setStatusText(`同步失败：${err.message}`)
      return null
    }
  }

  function schedulePost(timerKey, payload, immediate = false) {
    if (timersRef.current[timerKey]) clearTimeout(timersRef.current[timerKey])
    if (immediate) {
      return postUpdate(payload)
    }
    setStatusText('正在输入…')
    timersRef.current[timerKey] = setTimeout(() => {
      void postUpdate(payload)
    }, 350)
    return null
  }

  function updateField(country, field, value, immediate = false) {
    setItems(prev => {
      const current = prev[country] || { b: '', c: '', custom: '', active: 'c' }
      const nextItem = { ...current, [field]: value }
      schedulePost(`country-desc:${country}`, { country, ...nextItem }, immediate)
      return { ...prev, [country]: nextItem }
    })
  }

  function updateCountryTitle(country, field, value) {
    setCountryMeta(prev => {
      const current = prev[country] || { title: country, foreign_title: '' }
      const nextMeta = { ...current, [field]: value }
      schedulePost(`country-title:${country}`, {
        action: 'updateCountryTitle',
        country,
        title: nextMeta.title,
        foreign_title: nextMeta.foreign_title,
      })
      return { ...prev, [country]: nextMeta }
    })
  }

  async function resetCountryTitle(country) {
    const data = await postUpdate({ action: 'resetCountryTitle', country })
    if (data?.countryMeta) setCountryMeta(data.countryMeta)
  }

  function updateEntity(kind, id, field, value) {
    const setter = kind === 'city' ? setCities : setCores
    const action = kind === 'city' ? 'updateCity' : 'updateCore'
    setter(prev => prev.map(row => {
      if (row.id !== id) return row
      const nextRow = { ...row, [field]: value, isEdited: true }
      schedulePost(`${kind}:${id}`, {
        action,
        id,
        title: nextRow.title,
        foreign_title: nextRow.foreign_title,
        description: nextRow.description,
      })
      return nextRow
    }))
  }

  async function resetEntity(kind, id) {
    const data = await postUpdate({ action: kind === 'city' ? 'resetCity' : 'resetCore', id })
    if (!data) return
    if (kind === 'city' && data.cities) setCities(data.cities)
    if (kind === 'core' && data.cores) setCores(data.cores)
  }

  async function selectAll(active) {
    const data = await postUpdate({ action: 'selectAll', active, onlyNonEmpty: true })
    if (data) {
      setOrder(data.order || [])
      setItems(data.items || {})
    }
  }

  async function handleImport() {
    setImportError('')
    try {
      const entries = parseImportText(importText)
      const data = await postUpdate({ action: 'import', target: importTarget, entries })
      if (data) {
        setOrder(data.order || [])
        setItems(data.items || {})
        setImportTarget(null)
        setImportText('')
      }
    } catch (err) {
      setImportError(err.message || '导入失败')
    }
  }

  const counts = useMemo(() => {
    const tally = { all: order.length, b: 0, c: 0, custom: 0 }
    for (const name of order) {
      const slot = items[name]?.active || 'c'
      if (tally[slot] !== undefined) tally[slot] += 1
    }
    return tally
  }, [order, items])

  const filteredCountries = useMemo(() => {
    const q = search.trim().toLowerCase()
    return order.filter(name => {
      const item = items[name]
      if (!item) return false
      if (filterSlot !== 'all' && item.active !== filterSlot) return false
      if (!q) return true
      const meta = countryMeta[name]
      return (
        name.toLowerCase().includes(q) ||
        (meta?.title || '').toLowerCase().includes(q) ||
        (meta?.foreign_title || '').toLowerCase().includes(q) ||
        item.b.toLowerCase().includes(q) ||
        item.c.toLowerCase().includes(q) ||
        item.custom.toLowerCase().includes(q)
      )
    })
  }, [order, items, countryMeta, search, filterSlot])

  const cityCountries = useMemo(() => {
    const set = new Set(cities.map(c => c.country).filter(Boolean))
    return ['all', ...Array.from(set).sort((a, b) => a.localeCompare(b, 'zh-CN'))]
  }, [cities])

  const filteredCities = useMemo(() => {
    const q = search.trim().toLowerCase()
    return cities.filter(c => {
      if (cityCountryFilter !== 'all' && c.country !== cityCountryFilter) return false
      if (!q) return true
      return (
        c.title.toLowerCase().includes(q) ||
        c.foreign_title.toLowerCase().includes(q) ||
        c.country.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q)
      )
    })
  }, [cities, cityCountryFilter, search])

  const filteredCores = useMemo(() => {
    const q = search.trim().toLowerCase()
    return cores.filter(c => {
      if (!q) return true
      return (
        c.title.toLowerCase().includes(q) ||
        c.foreign_title.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q)
      )
    })
  }, [cores, search])

  if (loading) return <div className="cd-page"><div className="cd-toolbar">正在加载图志数据…</div></div>
  if (error) return <div className="cd-page"><div className="cd-toolbar cd-error">加载失败：{error}</div></div>

  return (
    <div className="cd-page">
      <div className="cd-toolbar">
        <div className="cd-tabs">
          <button className={`cd-btn ${tab === 'countries' ? 'is-active' : ''}`} onClick={() => setTab('countries')}>
            国家 ({counts.all})
          </button>
          <button className={`cd-btn ${tab === 'cities' ? 'is-active' : ''}`} onClick={() => setTab('cities')}>
            城市 ({cities.length})
          </button>
          <button className={`cd-btn ${tab === 'cores' ? 'is-active' : ''}`} onClick={() => setTab('cores')}>
            恶土源 ({cores.length})
          </button>
        </div>

        <input
          className="cd-search"
          type="search"
          placeholder={tab === 'countries' ? '搜索国家名或简介内容…' : tab === 'cities' ? '搜索城市名、所属国家或简介…' : '搜索恶土源名称或档案…'}
          value={search}
          onChange={e => setSearch(e.target.value)}
        />

        {tab === 'countries' && (
          <>
            <div className="cd-filters">
              <button className={`cd-btn ${filterSlot === 'all' ? 'is-active' : ''}`} onClick={() => setFilterSlot('all')}>
                全部 ({counts.all})
              </button>
              <button className={`cd-btn ${filterSlot === 'b' ? 'is-active' : ''}`} onClick={() => setFilterSlot('b')}>
                已选 B ({counts.b})
              </button>
              <button className={`cd-btn ${filterSlot === 'c' ? 'is-active' : ''}`} onClick={() => setFilterSlot('c')}>
                已选 C ({counts.c})
              </button>
              <button className={`cd-btn ${filterSlot === 'custom' ? 'is-active' : ''}`} onClick={() => setFilterSlot('custom')}>
                已选自定义 ({counts.custom})
              </button>
            </div>
            <div className="cd-actions">
              <button className="cd-btn" onClick={() => setImportTarget('b')}>导入 B</button>
              <button className="cd-btn" onClick={() => setImportTarget('c')}>导入 C</button>
              <button className="cd-btn" onClick={() => selectAll('b')}>非空切到 B</button>
              <button className="cd-btn" onClick={() => selectAll('c')}>非空切到 C</button>
              <button className="cd-btn" onClick={() => selectAll('custom')}>非空切到自定义</button>
            </div>
          </>
        )}

        {tab === 'cities' && (
          <select
            className="cd-select"
            value={cityCountryFilter}
            onChange={e => setCityCountryFilter(e.target.value)}
          >
            {cityCountries.map(cn => (
              <option key={cn} value={cn}>{cn === 'all' ? '全部国家' : cn}</option>
            ))}
          </select>
        )}

        <button className={`cd-btn ${previewOpen ? 'is-primary' : ''}`} onClick={() => setPreviewOpen(v => !v)}>
          {previewOpen ? '关闭地图预览' : '分屏预览地图'}
        </button>

        <span className="cd-status">{statusText}</span>
      </div>

      <div className="cd-workspace">
        <div className="cd-list">
          {tab === 'countries' && filteredCountries.map(name => {
            const item = items[name]
            const meta = countryMeta[name] || { defaultTitle: name, defaultForeign: '', title: name, foreign_title: '' }
            const titleChanged = meta.title !== meta.defaultTitle || meta.foreign_title !== meta.defaultForeign
            return (
              <section key={name} className="cd-card">
                <header className="cd-card-header">
                  <span className="cd-country-name">{name}</span>
                  <span className="cd-active-pill">当前前台：{SLOT_LABELS[item.active] || 'C'}</span>
                </header>
                <div className="cd-title-row">
                  <div className="cd-input-group">
                    <label>国家标题</label>
                    <input
                      className="cd-input"
                      value={meta.title}
                      onChange={e => updateCountryTitle(name, 'title', e.target.value)}
                    />
                  </div>
                  <div className="cd-input-group">
                    <label>外文名</label>
                    <input
                      className="cd-input"
                      value={meta.foreign_title}
                      onChange={e => updateCountryTitle(name, 'foreign_title', e.target.value)}
                    />
                  </div>
                  {titleChanged && (
                    <button type="button" className="cd-mini-btn" onClick={() => resetCountryTitle(name)}>
                      重置名称
                    </button>
                  )}
                </div>
                <div className="cd-cols">
                  {(['b', 'c', 'custom']).map(slot => {
                    const selected = item.active === slot
                    const text = item[slot] || ''
                    return (
                      <div key={slot} className={`cd-col ${selected ? 'is-selected' : ''}`}>
                        <div className="cd-col-head">
                          <span className="cd-col-title">
                            {slot === 'custom' ? '自定义' : `方案 ${SLOT_LABELS[slot]}`}
                          </span>
                          <div className="cd-col-tools">
                            {slot === 'custom' && (
                              <>
                                <button
                                  type="button"
                                  className="cd-mini-btn"
                                  onClick={() => updateField(name, 'custom', item.b || '', true)}
                                  title="复制 B 到自定义"
                                >
                                  复制 B
                                </button>
                                <button
                                  type="button"
                                  className="cd-mini-btn"
                                  onClick={() => updateField(name, 'custom', item.c || '', true)}
                                  title="复制 C 到自定义"
                                >
                                  复制 C
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              className={`cd-select-btn ${selected ? 'is-selected' : ''}`}
                              onClick={() => updateField(name, 'active', slot, true)}
                            >
                              {selected ? '正在前台显示' : '设为前台显示'}
                            </button>
                          </div>
                        </div>
                        <textarea
                          className="cd-textarea"
                          value={text}
                          placeholder={slot === 'custom' ? '在这里编写自定义简介，或点右上角复制 B / C 修改…' : `输入或导入方案 ${SLOT_LABELS[slot]} 简介…`}
                          onChange={e => updateField(name, slot, e.target.value)}
                        />
                        <div className="cd-col-foot">
                          <span>{text.length} 字</span>
                          {selected && <span>实时生效中</span>}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </section>
            )
          })}

          {tab === 'cities' && filteredCities.map(city => (
            <section key={city.id} className="cd-card">
              <header className="cd-card-header">
                <div className="cd-entity-meta">
                  <span className="cd-country-name">{city.title || city.defaultTitle}</span>
                  <span className="cd-badge">{city.country}</span>
                  <span className="cd-badge">{city.type}</span>
                  {city.isEdited && <span className="cd-badge is-edited">已自定义</span>}
                </div>
                {city.isEdited && (
                  <button type="button" className="cd-mini-btn" onClick={() => resetEntity('city', city.id)}>
                    重置为默认
                  </button>
                )}
              </header>
              <div className="cd-title-row">
                <div className="cd-input-group">
                  <label>城市名</label>
                  <input
                    className="cd-input"
                    value={city.title}
                    onChange={e => updateEntity('city', city.id, 'title', e.target.value)}
                  />
                </div>
                <div className="cd-input-group">
                  <label>外文名</label>
                  <input
                    className="cd-input"
                    value={city.foreign_title}
                    onChange={e => updateEntity('city', city.id, 'foreign_title', e.target.value)}
                  />
                </div>
              </div>
              <textarea
                className="cd-textarea cd-textarea--entity"
                value={city.description}
                onChange={e => updateEntity('city', city.id, 'description', e.target.value)}
              />
              <div className="cd-col-foot">
                <span>{city.description.length} 字</span>
                <span>ID: {city.id}</span>
              </div>
            </section>
          ))}

          {tab === 'cores' && filteredCores.map(core => (
            <section key={core.id} className="cd-card">
              <header className="cd-card-header">
                <div className="cd-entity-meta">
                  <span className="cd-country-name">{core.title || core.defaultTitle}</span>
                  <span className="cd-badge">{core.date}</span>
                  <span className="cd-badge">{core.reading}</span>
                  {core.isEdited && <span className="cd-badge is-edited">已自定义</span>}
                </div>
                {core.isEdited && (
                  <button type="button" className="cd-mini-btn" onClick={() => resetEntity('core', core.id)}>
                    重置为默认
                  </button>
                )}
              </header>
              <div className="cd-title-row">
                <div className="cd-input-group">
                  <label>恶土源名称</label>
                  <input
                    className="cd-input"
                    value={core.title}
                    onChange={e => updateEntity('core', core.id, 'title', e.target.value)}
                  />
                </div>
                <div className="cd-input-group">
                  <label>外文名</label>
                  <input
                    className="cd-input"
                    value={core.foreign_title}
                    onChange={e => updateEntity('core', core.id, 'foreign_title', e.target.value)}
                  />
                </div>
              </div>
              <textarea
                className="cd-textarea cd-textarea--entity"
                value={core.description}
                onChange={e => updateEntity('core', core.id, 'description', e.target.value)}
              />
              <div className="cd-col-foot">
                <span>{core.description.length} 字</span>
                <span>ID: {core.id}</span>
              </div>
            </section>
          ))}
        </div>

        {previewOpen && (
          <aside className="cd-preview">
            <div className="cd-preview-bar">
              <span>前端地图实时预览（点击国家、城市或恶土源即可查看修改结果，约 1 秒内自动刷新）</span>
              <a href="/mapplus" target="_blank" rel="noreferrer">新标签页打开 ↗</a>
            </div>
            <iframe title="MapPlus 实时预览" src="/mapplus" />
          </aside>
        )}
      </div>

      {importTarget && (
        <div className="cd-modal-backdrop" onClick={() => setImportTarget(null)}>
          <div className="cd-modal" onClick={e => e.stopPropagation()}>
            <h3>导入到方案 {SLOT_LABELS[importTarget]}</h3>
            <textarea
              value={importText}
              onChange={e => setImportText(e.target.value)}
              placeholder={'粘贴 JSON 或 JS 对象，例如：\n{\n  "奥兰尼亚帝国": "……",\n  "霍亨泰因帝国": "……"\n}'}
            />
            {importError && <div className="cd-error">{importError}</div>}
            <div className="cd-modal-actions">
              <button type="button" className="cd-btn" onClick={() => setImportTarget(null)}>取消</button>
              <button type="button" className="cd-btn is-primary" onClick={handleImport}>确认导入</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
