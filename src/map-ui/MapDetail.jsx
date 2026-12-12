import { useEffect, useRef, useState } from 'react'
import MapIcon from './MapIcon.jsx'
import { projectInset } from './inset-projection.js'
import { regionMeta, POLLUTION_STYLES } from './region-presentation.js'
import { cityScenes } from './city-scenes.js'
import { regionScenes } from './region-scenes.js'
import scenePreviews from './scene-previews.json'
import useMapCopy from '../use-map-copy.js'
import { countryCultureProfile } from '../mapplus-culture.js'
import { countryHistories, countryHistoryTimelines } from '../map-country-histories.js'
import { countrySituation1818 } from '../map-country-1818.js'
import { countryFlagUrl } from '../map-country-flags.js'
import { CountryFactionCrest, FlagFrame } from './MapInsignia.jsx'
import { countryFaction } from '../map-country-factions.js'
import { countryCharacters } from '../map-country-characters.js'
import { CityCountryFlag, DetailCharacters, HistoryTimeline, OverviewFields } from './DetailSections.jsx'
import { pollutionArtwork, watchPollution } from '../map-pollution.js'
import { markerIcon } from '../map-markers.js'

const sizes = ['summary', 'half', 'full']
const names = ['摘要', '半屏', '展开']

function SceneImage({ scene }) {
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)
  const [useOriginal, setUseOriginal] = useState(false)
  if (!scene.image) return null
  const preview = scenePreviews[scene.image]
  return <div className={`map-scene-image${loaded ? ' is-loaded' : ''}`}>
    {!loaded && <div className="map-scene-placeholder" role="img" aria-label={`${scene.title}：${failed ? '图片暂时无法加载' : '图片加载中'}`} />}
    <img src={!useOriginal && preview ? preview : scene.image} alt={scene.alt || scene.title} loading="lazy" decoding="async" onLoad={() => setLoaded(true)} onError={() => {
      if (preview && !useOriginal) setUseOriginal(true)
      else setFailed(true)
    }} />
  </div>
}

function LocationPlate({ row, title, country, flag, onCountry }) {
  return <header className="map-city-plate">
    {row.pollutionCore
      ? <div className="map-city-plate__seal" aria-hidden="true" dangerouslySetInnerHTML={{ __html: markerIcon('污染原点') }} />
      : <div className="map-country-faction">
        <div className="map-city-plate__flag-slot">
          <CityCountryFlag src={flag} country={country} />
        </div>
        {onCountry
          ? <button type="button" className="map-country-faction__label map-city-plate__country-link" aria-label={`返回所属国家 ${country}`} onClick={onCountry}>{country}</button>
          : <span className="map-country-faction__label">{country}</span>}
      </div>}
    <h2>{title}</h2>
    {row.foreign_title && <p className="map-marker-detail__foreign" lang={row.pollutionCore ? 'en' : undefined}>{row.foreign_title}</p>}
    {!country && <div className="map-city-plate__affiliation">
      <span className="map-city-plate__country">{row.categoryLabel}</span>
    </div>}
  </header>
}

function CityDossier({ row, title, country, flag, description, scenes, onCountry }) {
  const characters = Object.values(countryCharacters).flat().filter(character => character.cityId === row.id)
  const paragraphs = description.trim().split(/\n\s*\n/).filter(Boolean)

  return <>
    <LocationPlate row={row} title={title} country={country} flag={flag} onCountry={onCountry} />
    <div className="map-marker-detail__body map-city-dossier">
      <section aria-label="简介">
        <h3 className="map-description-heading">简介</h3>
        <div className="map-marker-detail__description">
          {paragraphs.length ? paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>) : <p>这里的故事，尚待补录。</p>}
        </div>
      </section>
      <DetailCharacters characters={characters} heading="人物" />
      {scenes?.length > 0 && <section className="map-city-dossier__scenes" aria-label="风物">
        <h3 className="map-description-heading">风物</h3>
        {scenes.map((scene, index) => <article className="map-city-dossier__entry" key={`${scene.title}-${index}`}>
          {scene.image && <SceneImage key={scene.image} scene={scene} />}
          <h4>{scene.title}</h4>
          {scene.foreign_title && <p className="map-city-dossier__translation">{scene.foreign_title}</p>}
          {scene.description && <p className="map-city-dossier__copy">{scene.description}</p>}
        </article>)}
      </section>}
    </div>
  </>
}

function CountryFlag({ src, preview, alt, framed = false }) {
  const [ready, setReady] = useState(null)
  useEffect(() => {
    if (!preview) return
    let active = true
    const image = new Image()
    image.fetchPriority = 'low'
    image.src = src
    image.decode().then(() => { if (active) setReady(src) }).catch(() => {})
    return () => { active = false }
  }, [src, preview])
  const resolved = !preview || ready === src ? src : preview
  if (!framed) {
    return <figure className="map-detail-country-flag">
      <img src={resolved} decoding="async" alt={alt} />
    </figure>
  }
  return <FlagFrame><img src={resolved} decoding="async" alt={alt} /></FlagFrame>
}

function TerritoryOutline({ preview }) {
  const host = useRef(null)
  const legend = useRef(null)

  useEffect(() => {
    const container = host.current
    // Keep the outline and its overlay under the same DOM owner.
    container.innerHTML = preview
    const outline = container.firstElementChild
    const source = outline.cloneNode(true)
    const projectPath = projectInset(outline)
    const overlay = document.createElementNS(outline.namespaceURI, 'g')
    const refresh = () => {
      const artwork = pollutionArtwork(source, undefined, { inset: true })
      if (projectPath) for (const path of artwork.querySelectorAll('path')) {
        path.setAttribute('d', projectPath(path.getAttribute('d')))
      }
      overlay.replaceChildren(...artwork.children)
      legend.current.hidden = !overlay.querySelector('[data-pollution-wash]')
    }
    outline.append(overlay)
    refresh()
    const controller = new AbortController()
    watchPollution(refresh, controller.signal)
    return () => { controller.abort(); container.replaceChildren() }
  }, [preview])

  return <>
    <div ref={host} aria-label="选中领土轮廓" />
    <div ref={legend} className="map-region-preview__legend" hidden>
      <span><i aria-hidden="true" style={{ background: '#e1847757', borderColor: '#e18477' }} />污染区</span>
    </div>
  </>
}

function PollutionCoreReport({ core, description }) {
  const crop = { '--core-map-x': `${-core.x / 2048 * 100}%`, '--core-map-y': `${-core.y / 1024 * 100}%` }
  return <section className="map-core-report" aria-label="恶土源观测记录">
    <div className="map-core-report__map" style={crop} role="img" aria-label="恶土源周边地形，断环中心标记爆发位置">
      <img src="/mapplus/natural-ridge-v2/terrain-parchment.webp" alt="" draggable="false" />
      <span aria-hidden="true" dangerouslySetInnerHTML={{ __html: markerIcon('污染原点') }} />
    </div>
    <dl className="map-core-report__record">
      <div><dt>发现时间</dt><dd>{core.date ? <strong>{core.date}</strong> : core.year ? <time dateTime={String(core.year)}>{core.year} 年</time> : <strong>时间待考</strong>}<span>{core.event}</span></dd></div>
      <div className="map-core-report__severity">
        <dt>恶土性读数</dt>
        <dd><strong>{core.reading || '待测'}</strong><span>{core.readingNote || '恶土性活度'}</span></dd>
      </div>
    </dl>
    {description && <div className="map-marker-detail__description">{description.split(/\n\s*\n/).map((paragraph, index) => <p key={index}>{paragraph}</p>)}</div>}
    {core.hazard && <section aria-label="已知危害">
      <div className="map-description-heading">已知危害</div>
      <div className="map-country-overview map-core-report__hazards"><dl>
        <div><dt>恶土化面积</dt><dd>{core.hazard.land}</dd></div>
        <div><dt>累计死伤</dt><dd>{core.hazard.casualties}</dd></div>
      </dl></div>
    </section>}
    {core.timeline?.length > 0 && <section className="map-country-history" aria-label="已知情报">
      <div className="map-description-heading">已知情报</div>
      <HistoryTimeline events={core.timeline} />
    </section>}
  </section>
}

export default function MapDetail({ row: sourceRow, localCopy = false, regions = [], closing, size, onSize, onClose, onTerritoryView, onCountryPreview, onShare }) {
  const copy = useMapCopy(localCopy)
  const row = copy.row(localCopy && sourceRow.isRegion ? countryCultureProfile(sourceRow) : sourceRow)
  const country = row.group_id || row.title
  const history = row.isRegion && countryHistories[country]
  const historyTimeline = row.isRegion && countryHistoryTimelines[country]
  const relatedCharacters = localCopy && row.isRegion && (countryCharacters[row.title] || countryCharacters[country])
  const situation = localCopy && row.isRegion && countrySituation1818[country]?.[0]
  const description = [row.description, situation].filter(Boolean).join('\n\n')
  const overview = row.countryOverview
  const flag = row.isRegion && countryFlagUrl(row)
  const displayTitle = row.title || row.sub_group_id || row.group_id || '未命名地点'
  const isCountryPlate = Boolean(row.isRegion && !row.pollutionCore && (flag || overview || row.is_primary))
  const isCity = localCopy && !row.isRegion && !row.isLandmark &&
    ['首都', '主要城市', '城市', '城市/城镇', '港口'].includes(row.type)
  const cityCountry = isCity && (row.countryId
    ? regions.find(region => region.region_id === row.countryId)
    : regions.find(region => region.is_primary && region.group_id === (row.country || row.group_id)))
  const cityCountryName = cityCountry?.title || row.country || row.group_id || '归属待确认'
  const cityCountryFlag = isCity && countryFlagUrl({ region_id: row.countryId || cityCountry?.region_id })
  const faction = isCountryPlate ? countryFaction(row, localCopy ? 'mapplus' : 'map') : null
  const panel = useRef(null)
  const drag = useRef(null)
  const scroll = useRef(null)
  const identity = row.isRegion ? row.sourceRegionId : row.id
  const scenes = (row.isLandmark ? row.sceneRegionIds.flatMap(id => regionScenes[id] || [])
    : row.isRegion ? regionScenes[row.legacyRegionId || identity] : cityScenes[row.id])?.map(copy.scene)
  const meta = regionMeta(localCopy ? {...row,status:null} : row)
  const affiliation = localCopy || row.mergedEmpire ? '' : meta.affiliation

  useEffect(() => { scroll.current?.scrollTo(0, 0) }, [identity])
  useEffect(() => {
    const host = panel.current?.closest('.tiled-map')
    return () => { host?.style.removeProperty('--sheet-drag-height'); host?.removeAttribute('data-sheet-dragging') }
  }, [])

  function start(event) {
    if (event.button !== 0 || !matchMedia('(max-width: 640px)').matches) return
    const host = panel.current.closest('.tiled-map')
    drag.current = { y: event.clientY, height: panel.current.getBoundingClientRect().height, host, id: event.pointerId }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  function move(event) {
    const state = drag.current
    if (!state || event.pointerId !== state.id) return
    const max = Math.max(120, state.host.clientHeight - 180)
    const height = Math.max(90, Math.min(max, state.height + state.y - event.clientY))
    state.heightNow = height
    state.host.dataset.sheetDragging = 'true'
    state.host.style.setProperty('--sheet-drag-height', `${height}px`)
  }
  function finish(event, cancelled = false) {
    const state = drag.current
    if (!state) return
    drag.current = null
    state.host.style.removeProperty('--sheet-drag-height')
    state.host.removeAttribute('data-sheet-dragging')
    if (event.currentTarget.hasPointerCapture(state.id)) event.currentTarget.releasePointerCapture(state.id)
    if (cancelled || state.heightNow === undefined) return
    const h = state.host.clientHeight, max = Math.max(120, h - 180)
    const heights = [Math.min(154, max), Math.min(h * .46, 420, max), max]
    const nearest = heights.reduce((best, value, i) => Math.abs(value - state.heightNow) < Math.abs(heights[best] - state.heightNow) ? i : best, 0)
    onSize(sizes[nearest])
  }
  return <aside ref={panel} className={`map-marker-detail${row.pollutionCore ? ' map-marker-detail--pollution-core' : ''}${isCountryPlate ? ' map-marker-detail--country-plate' : ''}${closing ? ' is-closing' : ''}`} aria-label={row.pollutionCore ? '恶土源资料' : row.isRegion ? '区域资料' : '地点资料'}>
    <button type="button" className="map-drawer-collapse" onClick={() => onClose(true)} aria-label="收起资料栏" title="收起 · Esc">
      <MapIcon name="chevron" />
    </button>
    <svg className="map-drawer-edge" width={localCopy ? 38 : 30} height="100%" aria-hidden="true">
      {localCopy && <path d="M0.5 28 L36.5 64 L0.5 100" fill="none" stroke="#18252d" strokeWidth="5" />}
      <path d={localCopy ? 'M0.5 0 V28 L36.5 64 L0.5 100' : 'M0.5 0 V22 L28.5 50 L0.5 78'} fill="none" stroke="rgba(201,172,123,0.4)" strokeWidth="1" />
      <line x1="0.5" y1={localCopy ? 100 : 78} x2="0.5" y2="100%" stroke="rgba(201,172,123,0.4)" strokeWidth="1" />
    </svg>
    <button className="map-sheet-handle" aria-label="拖动调整资料卡高度" onPointerDown={start} onPointerMove={move} onPointerUp={finish} onPointerCancel={event => finish(event, true)} onLostPointerCapture={event => finish(event, true)} onKeyDown={event => {
      if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return
      event.preventDefault()
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? 2 : Math.max(0, Math.min(2, sizes.indexOf(size) + (event.key === 'ArrowUp' ? 1 : -1)))
      onSize(sizes[next])
    }}><span /></button>
    <div className="map-marker-detail__top">
      <div className="map-sheet-sizes" aria-label="资料卡大小">{sizes.map((value, i) => <button key={value} aria-pressed={size === value} onClick={() => onSize(value)}>{names[i]}</button>)}</div>
      <button className="map-icon-button map-detail-share" onClick={onShare} aria-label={row.isRegion ? '分享此区域' : '分享此地点'} title="分享"><MapIcon name="share" /></button>
      <button className="map-icon-button map-marker-detail__close" onClick={() => onClose(true)} aria-label="关闭资料卡" title="关闭 · Esc"><MapIcon name="close" /></button>
    </div>
    <div ref={scroll} className="map-marker-detail__scroll">
      <div key={identity} className="map-marker-detail__content">
        {isCity ? <CityDossier row={row} title={displayTitle} country={cityCountryName} flag={cityCountryFlag} description={description} scenes={scenes}
          onCountry={cityCountry && onCountryPreview ? () => onCountryPreview(cityCountry.region_id) : undefined} /> : <>
        {isCountryPlate ? (
          <header className="map-country-plate">
            <CountryFactionCrest faction={faction} />
            <h2 className="map-country-title">{displayTitle}</h2>
            {row.foreign_title && <p className="map-marker-detail__foreign">{row.foreign_title}</p>}
            {(affiliation || meta.status) && <div className="map-marker-detail__meta">
              {affiliation && <p>{affiliation}</p>}
              {meta.status && <span className="map-region-status" data-status={meta.status} data-special="true">{meta.status}</span>}
            </div>}
            {flag && <CountryFlag src={flag} preview={row.flagPreview} alt={`${row.group_id || row.title}国旗`} framed />}
          </header>
        ) : row.pollutionCore ? (
          <LocationPlate row={row} title={displayTitle} />
        ) : (
          <>
            <h2 className={row.isRegion && (row.is_primary || row.countryOverview) ? 'map-country-title' : undefined}>{displayTitle}</h2>
            {row.foreign_title && <p className="map-marker-detail__foreign" lang={row.pollutionCore ? 'en' : undefined}>{row.foreign_title}</p>}
            {(affiliation || meta.status) && <div className="map-marker-detail__meta">
              {affiliation && <p>{affiliation}</p>}
              {meta.status && <span className="map-region-status" data-status={meta.status} data-special="true">{meta.status}</span>}
            </div>}
          </>
        )}
        <div className="map-marker-detail__body">
          {localCopy && !row.pollutionCore && <div className="map-description-heading">简介</div>}
          {!isCountryPlate && flag && <CountryFlag src={flag} preview={row.flagPreview} alt={`${row.group_id || row.title}国旗`} />}
          {row.pollutionCore ? <PollutionCoreReport core={row.pollutionCore} description={description} /> : <div className={`map-marker-detail__description${isCountryPlate && description ? ' map-marker-detail__description--dropcap' : ''}`}>{(description || '这里的故事，尚待补录。').split(/\n\s*\n/).map((paragraph, index) => <p key={index}>{paragraph}</p>)}</div>}
          {(row.countryOverview || (row.isRegion && row.is_primary)) && <section className={`map-country-overview${isCountryPlate ? ' map-country-overview--headed' : ''}`} aria-label="国家概况">
            {isCountryPlate && <div className="map-description-heading">国家概况</div>}
            <OverviewFields overview={overview} />
          </section>}
          {row.preview && <figure className="map-region-preview"><figcaption>领土略图</figcaption><TerritoryOutline preview={row.preview} />
            {row.previewStatuses?.length > 0 && <div className="map-region-preview__legend" aria-label="略图状态图例">{row.previewStatuses.map(status => <span key={status} data-status={status}><i aria-hidden="true" style={Object.values(POLLUTION_STYLES).find(item => item.label === status) ? { background: Object.values(POLLUTION_STYLES).find(item => item.label === status).ink + '70', borderColor: Object.values(POLLUTION_STYLES).find(item => item.label === status).ink } : undefined} />{status}</span>)}</div>}
          </figure>}
          {history && <section className="map-country-history" aria-label="历史沿革">
            <div className="map-description-heading">历史沿革</div>
            {historyTimeline ? <HistoryTimeline events={historyTimeline} /> : <div className="map-marker-detail__description">{history.split(/\n\s*\n/).map((paragraph, index) => <p key={index}>{paragraph}</p>)}</div>}
          </section>}
          <DetailCharacters characters={relatedCharacters} />
          {row.isRegion && scenes?.length > 0 && <div className="map-region-scenes-heading">地域留影</div>}
          {!row.isRegion && scenes?.length > 0 && <div className="map-city-scenes-heading">风物</div>}
          {scenes?.map((scene, index) => <figure className={`map-city-scene${(row.isRegion || !row.isRegion) && index === 0 ? ' map-city-scene--first' : ''}`} key={`${identity}-${scene.title}-${index}`}>
            <SceneImage key={scene.image || 'placeholder'} scene={scene} />
            <figcaption><h3>{scene.title}</h3>{scene.foreign_title && <p className="map-city-scene__foreign">{scene.foreign_title}</p>}<p>{scene.description}</p></figcaption>
          </figure>)}
          {row.isRegion && <div className="map-territory-actions">
            <button aria-label={`查看${row.focusLabel || '此区域'}`} onClick={() => onTerritoryView(false)}><MapIcon name="center" />定位此地</button>
            {row.hasWholeTerritory && <button onClick={() => onTerritoryView(true)}><MapIcon name="globe" />全部领土</button>}
          </div>}
        </div>
        </>}
      </div>
    </div>
  </aside>
}
