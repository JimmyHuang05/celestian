import { useEffect, useImperativeHandle, useRef, useState } from 'react'
import { CityCountryFlag, DetailCharacters, HistoryTimeline, OverviewFields } from '../map-ui/DetailSections.jsx'
import { projectInset } from '../map-ui/inset-projection.js'
import { mapData } from './data.js'
import pollution from './pollution.json'
import MapIcon from '../map-ui/MapIcon.jsx'
import { CountryFactionCrest, FlagFrame } from '../map-ui/MapInsignia.jsx'
import { countryFaction } from '../map-country-factions.js'

function Seal() {
  return <svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="#aa4234" strokeWidth="1.8" strokeLinecap="round">
    <path d={pollution.arc} /><path d={pollution.arc} transform="rotate(180 16 16)" />
    <circle cx="16" cy="16" r="4.9" fill="#aa4234" stroke="none" />
  </svg>
}

const insets = import.meta.glob('./insets/*.webp', { eager: true, import: 'default' })
const coreEmblems = import.meta.glob('./core-emblems/*.webp', { eager: true, import: 'default' })
const emblems = import.meta.glob('./factions/*.webp', { eager: true, import: 'default' })

function mapProFaction(entry) {
  const faction = countryFaction({ region_id: entry.id, title: entry.title }, 'mapplus')
  if (!faction) return null
  const emblem = emblems['./factions/' + faction.id + '.webp']
  return emblem ? { ...faction, emblem } : faction
}

function CoreReport({ core }) {
  return <section className="map-core-report" aria-label="恶土源观测记录">
    <div className="map-core-report__map" role="img" aria-label="恶土源周边地形">
      <img decoding="async" src={insets['./insets/' + core.id + '.webp']} alt={core.title} /><span><Seal /></span>
    </div>
    <dl className="map-core-report__record">
      <div><dt>发现时间</dt><dd><strong>{core.date}</strong><span>{core.event}</span></dd></div>
      <div className="map-core-report__severity"><dt>恶土性读数</dt>
        <dd><strong>{core.reading}</strong><span>{core.readingNote}{core.beyondScale && ' · 超出量程'}</span></dd>
      </div>
    </dl>
  </section>
}

function Outline({ country }) {
  const ref = useRef(null)
  useEffect(() => {
    const svg = ref.current
    const path = svg.querySelector('path')
    path.setAttribute('d', country.path)
    projectInset(svg)
  }, [country.path])
  const [x, y, right, bottom] = country.bounds
  return <figure className="map-region-preview">
    <figcaption>领土略图</figcaption>
    <svg ref={ref} data-world-box="0 0 2048 1024" viewBox={[x, y, right - x, bottom - y].join(' ')} aria-label="选中领土轮廓">
      <path data-region-id={country.id} fill="#24438f33" stroke="#24438f" strokeWidth=".85" vectorEffect="non-scaling-stroke" fillRule="evenodd" />
    </svg>
  </figure>
}

function Paragraphs({ text, dropcap }) {
  return <div className={'map-marker-detail__description' + (dropcap ? ' map-marker-detail__description--dropcap' : '')}>
    {(text || '这里的故事，尚待补录。').split(/\n\s*\n/).map((p, i) => <p key={i}>{p}</p>)}
  </div>
}

function Scenes({ scenes, city }) {
  if (!scenes?.length) return null
  return <section>
    <h3 className="map-description-heading">{city ? '风物' : '地域留影'}</h3>
    {scenes.map((scene, i) => <article className="map-city-dossier__entry" key={scene.title + i}>
      {scene.image && <div className="map-scene-image is-loaded">
        <img loading={city && i === 0 ? "eager" : "lazy"} decoding="async" src={scene.image} alt={scene.alt || scene.title} />
      </div>}
      <h4>{scene.title}</h4>
      {scene.foreign_title && <p className="map-city-dossier__translation">{scene.foreign_title}</p>}
      {scene.description && <p className="map-city-dossier__copy">{scene.description}</p>}
    </article>)}
  </section>
}

function CountrySections({ entry, onLocate }) {
  const [report, setReport] = useState({})
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!entry.report) return
    const controller = new AbortController()
    mapData('politics/reports', controller.signal).then(rows => {
      if (!controller.signal.aborted) setReport(rows[entry.id] || {})
    }).catch(() => { if (!controller.signal.aborted) setFailed(true) })
    return () => controller.abort()
  }, [entry.id, entry.report])
  return <>
    <section className="map-country-overview map-country-overview--headed">
      <div className="map-description-heading">国家概况</div>
      <OverviewFields overview={entry.overview} />
    </section>
    <Outline country={entry} />
    {failed && <p role="status">扩展资料加载失败</p>}
    {(report.history || report.timeline?.length > 0) && <section>
      <div className="map-description-heading">历史沿革</div>
      {report.timeline?.length ? <HistoryTimeline events={report.timeline} /> : <Paragraphs text={report.history} />}
    </section>}
    <DetailCharacters characters={report.characters} />
    <Scenes scenes={report.scenes} />
    <div className="map-territory-actions"><button onClick={onLocate}><MapIcon name="center" />定位此地</button></div>
  </>
}

function SheetControls({ panel, size, setSize, close, onShare }) {
  const drag = useRef(null)
  const link = useRef(null)
  const [copyLabel, setCopyLabel] = useState('复制链接')
  const names = ['摘要', '半屏', '展开']
  function finish() {
    if (!drag.current) return
    const el = panel.current
    const height = el.getBoundingClientRect().height
    el.style.removeProperty('height')
    drag.current = null
    const ratio = height / window.innerHeight
    setSize(ratio < .32 ? 0 : ratio < .62 ? 1 : 2)
  }
  return <div className="mappro__sheet">
    <button className="mappro__handle" aria-label="拖动调整资料卡高度" onPointerDown={e => {
      drag.current = { y: e.clientY, height: panel.current.getBoundingClientRect().height }
      e.currentTarget.setPointerCapture(e.pointerId)
    }} onPointerMove={e => {
      if (drag.current) panel.current.style.setProperty('height', Math.max(120, Math.min(window.innerHeight - 100, drag.current.height + drag.current.y - e.clientY)) + 'px')
    }} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}
    onKeyDown={e => {
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault()
        setSize(Math.min(2, Math.max(0, size + (e.key === 'ArrowUp' ? 1 : -1))))
      }
    }}><span /></button>
    {names.map((name, i) => <button key={name} aria-pressed={size === i} onClick={() => setSize(i)}>{name}</button>)}
    <section className="mappro__share" id="mappro-share" popover="auto" aria-label="分享资料"
      onKeyDown={event => { if (event.key === 'Escape') event.stopPropagation() }}>
      <input ref={link} readOnly aria-label="视野链接" onFocus={e => e.target.select()} />
      <button onClick={async () => {
        link.current.select()
        try { await navigator.clipboard.writeText(link.current.value); setCopyLabel('已复制') }
        catch { setCopyLabel('请手动复制上方链接') }
      }}>{copyLabel}</button>
    </section>
    <button aria-label="分享此资料" popoverTarget="mappro-share" onClick={() => {
      link.current.value = onShare()
      setCopyLabel('复制链接')
    }}><MapIcon name="share" /></button>
    <button aria-label="关闭资料卡" onClick={close}><MapIcon name="close" /></button>
  </div>
}

export default function MapDetail({ ref, entry, onClose, onShare, countries, onCountry, onLocate }) {
  const panel = useRef(null)
  const [size, setSize] = useState(1)
  const country = entry.kind === 'country'
  const core = entry.kind === 'core'
  function close() {
    const el = panel.current
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !el.animate) return onClose()
    if (el.inert) return
    el.inert = true
    const mobile = matchMedia('(max-width: 736px)').matches
    const to = mobile ? 'translateY(100%)' : 'translateX(' + (entry.panelLeft ? '-' : '') + '115%)'
    const animation = el.animate([{ transform: getComputedStyle(el).transform, opacity: getComputedStyle(el).opacity }, { transform: to, opacity: 0 }],
      { duration: mobile ? 180 : 400, easing: 'cubic-bezier(.4,0,.7,.25)', fill: 'forwards' })
    animation.onfinish = () => { if (el.isConnected) onClose() }
  }
  useImperativeHandle(ref, () => ({ close }))
  const [step, setStep] = useState(0)
  const stage = entry.preparing ? step : 3
  useEffect(() => {
    if (stage >= 3) return
    // A click effect can run before the first paint. Leave a paint boundary
    // between sections so their initial text layout cannot share that frame.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => setStep(stage + 1))
    })
    return () => cancelAnimationFrame(frame)
  }, [stage])
  const owner = entry.kind === 'city' && countries.find(item => item.title === entry.affiliation)
  const titleId = 'mappro-' + entry.kind + '-title'
  return (
    <aside ref={panel} className="mappro__detail" aria-labelledby={titleId} data-size={size}
      inert={entry.preparing} data-preparing={entry.preparing} data-left={entry.panelLeft || undefined}>
      <button className="mappro__detail-close" type="button" onClick={close} aria-label="收起资料栏" title="收起 · Esc">
        <MapIcon name="chevron" />
      </button>
      <SheetControls panel={panel} size={size} setSize={setSize} close={close} onShare={onShare} />
      <div className="mappro__scroll">
        <header className={country ? 'map-country-plate' : 'map-city-plate'}>
          <span className="mappro__index" aria-hidden="true">{country ? 'NATIONS' : core ? 'OBSERVATIONS' : 'CITIES'}</span>
          {country ? <CountryFactionCrest faction={mapProFaction(entry)} /> : core ?
            <div className="map-city-plate__seal">
              <img src={coreEmblems['./core-emblems/' + entry.id + '.webp']} width="53" height="53" alt="" decoding="async" />
            </div> :
            <div className="map-country-faction">
              <div className="map-city-plate__flag-slot"><CityCountryFlag src={owner?.flag} country={entry.affiliation} /></div>
              {owner ? <button className="mappro__owner map-country-faction__label" onClick={() => onCountry(owner)}>{owner.title}</button>
                : <span className="map-country-faction__label">{entry.affiliation || entry.typeLabel}</span>}
            </div>}
          {stage >= 1 && <>
            <h1 id={titleId}>{entry.title}</h1>
            {entry.foreignTitle && <p className="map-marker-detail__foreign" lang="en">{entry.foreignTitle}</p>}
            {core && <div className="map-city-plate__affiliation">恶土源</div>}
            {entry.status && <span className="map-region-status" data-special="true">{entry.status}</span>}
          </>}
          {entry.flag && <FlagFrame><img decoding="async" src={entry.flag} alt={entry.title + '国旗'} /></FlagFrame>}
        </header>
        {stage >= 2 && (core ? <CoreReport core={entry} /> : <div className="map-description-heading">简介</div>)}
        {stage >= 3 && <>
          <Paragraphs text={entry.description} dropcap={country} />
          {country ? <CountrySections entry={entry} onLocate={onLocate} /> : !core && <>
            <DetailCharacters characters={entry.characters} heading="人物" />
            <div className="map-city-dossier"><Scenes scenes={entry.scenes} city /></div>
          </>}
        </>}
        {entry.detailFailed && <p role="status">城市资料加载失败。请重新点选城市。</p>}
      </div>
    </aside>
  )
}
