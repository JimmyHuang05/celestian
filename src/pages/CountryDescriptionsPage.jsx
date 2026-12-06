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
  const [order, setOrder] = useState([])
  const [items, setItems] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [statusText, setStatusText] = useState('已连接前端实时通道')
  const [search, setSearch] = useState('')
  const [filterSlot, setFilterSlot] = useState('all')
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

  function updateField(country, field, value, immediate = false) {
    setItems(prev => {
      const current = prev[country] || { b: '', c: '', custom: '', active: 'c' }
      const nextItem = { ...current, [field]: value }
      if (timersRef.current[country]) clearTimeout(timersRef.current[country])
      if (immediate) {
        void postUpdate({ country, ...nextItem })
      } else {
        setStatusText('正在输入…')
        timersRef.current[country] = setTimeout(() => {
          void postUpdate({ country, ...nextItem })
        }, 350)
      }
      return { ...prev, [country]: nextItem }
    })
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
      return (
        name.toLowerCase().includes(q) ||
        item.b.toLowerCase().includes(q) ||
        item.c.toLowerCase().includes(q) ||
        item.custom.toLowerCase().includes(q)
      )
    })
  }, [order, items, search, filterSlot])

  if (loading) return <div className="cd-page"><div className="cd-toolbar">正在加载国家简介…</div></div>
  if (error) return <div className="cd-page"><div className="cd-toolbar cd-error">加载失败：{error}</div></div>

  return (
    <div className="cd-page">
      <div className="cd-toolbar">
        <input
          className="cd-search"
          type="search"
          placeholder="搜索国家名或简介内容…"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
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
          <button className={`cd-btn ${previewOpen ? 'is-primary' : ''}`} onClick={() => setPreviewOpen(v => !v)}>
            {previewOpen ? '关闭地图预览' : '分屏预览地图'}
          </button>
        </div>
        <span className="cd-status">{statusText}</span>
      </div>

      <div className="cd-workspace">
        <div className="cd-list">
          {filteredCountries.map(name => {
            const item = items[name]
            return (
              <section key={name} className="cd-card">
                <header className="cd-card-header">
                  <span className="cd-country-name">{name}</span>
                  <span className="cd-active-pill">当前前台：{SLOT_LABELS[item.active] || 'C'}</span>
                </header>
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
        </div>

        {previewOpen && (
          <aside className="cd-preview">
            <div className="cd-preview-bar">
              <span>前端地图实时预览（点击国家即可查看当前所选简介，约 1 秒内自动刷新）</span>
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
