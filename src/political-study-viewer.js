import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { installVectorEditor } from './political-vector-editor.js'

const root = '/mapplus/political-study-v2'
const map = L.map('map', { crs: L.CRS.Simple, minZoom: -2, maxZoom: 5, zoomSnap: .25, attributionControl: false })
const bounds = [[-1024, 0], [0, 2048]]
const heartlands = () => map.fitBounds([[-640, 65], [-60, 1060]], { padding: [25, 25] })
heartlands()
const base = L.imageOverlay('/mapplus/natural-ridge-v2/style-blank.webp', bounds).addTo(map)
document.querySelector('#base').onchange = event => base.setUrl(`/mapplus/natural-ridge-v2/${event.target.value}`)
document.querySelector('#heartlands').onclick = heartlands
document.querySelector('#world').onclick = () => map.fitBounds(bounds)
const text = (tag, content, className) => { const node = document.createElement(tag); node.textContent = content; if (className) node.className = className; return node }
async function read(file) { const response = await fetch(`${root}/${file}`); if (!response.ok) throw Error(`无法读取 ${file}`); return file.endsWith('.svg') ? response.text() : response.json() }

try {
  const [payload, audit, constraints] = await Promise.all([read('countries.json'), read('audit.json'), read('constraints.json')])
  const source = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2048 1024"></svg>'
  const svg = new DOMParser().parseFromString(source, 'image/svg+xml').documentElement
  svg.style.pointerEvents = 'none'
  L.svgOverlay(svg, bounds, { interactive: true }).addTo(map)
  const countryByID = new Map(payload.data.map(row => [row.region_id, row]))
  let selected = null
  function paint() {
    const fill = document.querySelector('#fill').checked
    for (const path of svg.querySelectorAll('[data-region-id]')) {
      const row = countryByID.get(path.dataset.regionId)||payload.data.find(c=>c.region_id===path.dataset.regionId), active = selected === row.region_id
      path.style.fill = row.politicalColor
      path.style.fillOpacity = fill ? active ? '.55' : selected ? '.12' : '.28' : '0'
      path.style.stroke = svg.dataset.liveGeometry ? 'none' : row.politicalColor
      path.style.strokeWidth = active ? '1.2' : '.55'
      path.style.strokeDasharray = row.provisional ? '2 1.4' : ''
      path.style.strokeLinejoin = 'round'
      path.style.pointerEvents = 'none'
    }
    document.querySelectorAll('.countries button').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.id === selected)))
  }
  function select(id) {
    selected = id
    const detail = document.querySelector('#detail'), row = countryByID.get(id)
    detail.replaceChildren(text('h2', row?.title || '划界与证据'), text('p', row?.description || '点选国家查看地理依据和保留的文化设定。'))

    if (row?.liveArea !== undefined) detail.append(text('p', `当前面积 ${row.liveArea.toFixed(2)} 地图面积单位（纬度校正，含纳入疆域的湖泊）`, 'live-area'))
    paint()
  }
  const sections = new Map()
  for (const [key, name] of [['established', '国家与独立维斯廷'], ['highlands', '蓝框 · 小邦与领主'], ['peninsula', '半岛 · 城邦与据点']]) {
    const section = document.createElement('div')
    section.append(text('h2', name))
    const list = text('div', '', 'countries'); section.append(list)
    sections.set(key, list);document.querySelector('#countries').append(section)
  }
  const labels = L.layerGroup().addTo(map)
  const labelMarkers = []
  for (const row of payload.data) {
    const button = text('button', '')
    button.dataset.id = row.region_id
    const swatch = text('i', '', 'swatch'); swatch.style.background = row.politicalColor
    button.append(swatch, text('span', row.title))
    if (row.provisional) button.append(text('span', '暂定', 'proposal-tag'))
    else if (row.draftName) button.append(text('span', row.kind === 'enclave' ? '据点' : '暂名', 'proposal-tag'))
    button.onclick = () => select(row.region_id)
    sections.get(row.scope === 'vestin' ? 'established' : row.scope).append(button)
    if (false && row.labelPosition) {
      const label = text('span', row.title, 'state-label')
      const marker = L.marker([-row.labelPosition[1], row.labelPosition[0]], { interactive: false, icon: L.divIcon({ className: '', html: label, iconSize: [130, 20], iconAnchor: [45, 10] }) })
      labelMarkers.push({ marker, minZoom: row.scope === 'peninsula' ? 1 : row.draftName || row.region_id === 'political-6' ? 1.8 : -2 })
    }
  }
  function showLabels() { for (const { marker, minZoom } of labelMarkers) { if (map.getZoom() >= minZoom) labels.addLayer(marker); else labels.removeLayer(marker) } }
  map.on('zoomend', showLabels);showLabels()
  document.querySelector('#clear').onclick = () => select(null)
  document.querySelector('#fill').onchange = paint
  const cities = L.layerGroup().addTo(map)
  for (const anchor of audit.anchors) {
    if (anchor.designAnchor) continue
    const changed = audit.cityBoundaryChanges?.find(change => change.id === anchor.id)
    const row = changed ? payload.data.find(country => country.title === changed.to) : payload.data[anchor.country - 1]
    L.circleMarker([-anchor.y, anchor.x], { radius: anchor.id === 'herdor-proposal' ? 5 : 2.5, weight: 1, color: '#faf5df', fillColor: row.politicalColor, fillOpacity: 1 })
      .bindTooltip(text('span', `${anchor.title} · ${row.title}${anchor.id === 'herdor-proposal' ? '（位置暂定）' : ''}`)).addTo(cities)
  }
  const proposedAffiliations = { '罗塞塔': '罗塞塔城邦（拟定）', '蓝铜矿城': '蓝铜矿城邦（拟定）', '阿克罗克雷姆': '大陆同盟据点' }
  for (const item of audit.unassignedSettlements) L.circleMarker(item.position, { radius: 4, weight: 1.5, color: '#534d41', fillColor: '#f4eddc', fillOpacity: 1, dashArray: '2 2' }).bindTooltip(text('span', `${item.title} · ${proposedAffiliations[item.title] || '国家归属待定'}`)).addTo(cities)
  document.querySelector('#cities').onchange = event => event.target.checked ? cities.addTo(map) : cities.remove()
  document.querySelector('#pending').textContent = '原有疆域已作废。国家与城市资料保留，红线与蓝框仅作为绘制参考。'
  const markup = L.layerGroup()
  for (const name of ['empireEastSouth', 'westernSpur', 'easternNorth']) L.polyline(constraints[name].map(([x,y])=>[-y,x]), {color:'#c4473d',weight:2,dashArray:'6 5',interactive:false}).addTo(markup)
  L.polygon(constraints.fragmentedHighlands.map(([x,y])=>[-y,x]), {color:'#299dc3',weight:2,fill:false,interactive:false}).addTo(markup)
  document.querySelector('#markup').onchange = event => event.target.checked ? markup.addTo(map) : markup.remove()
  document.querySelector('#highlands').onclick = () => map.fitBounds([[-380,305],[-185,455]], {padding:[45,35]})
  document.querySelector('#peninsula').onclick = () => map.fitBounds([[-520,440],[-330,745]], {padding:[45,35]})
  const caption = L.control({ position: 'bottomleft' })
  caption.onAdd = () => text('div', 'SVG 疆域编辑 · 白色地理图 · 共用节点联动', 'map-caption')
  caption.addTo(map)
  paint()
  window.politicalStudy = { map, svg, audit, countries: payload.data }
  const editor = await installVectorEditor(map, svg, payload.data, () => selected, () => select(selected))
  window.politicalStudy.editor = editor
} catch (error) { document.querySelector('#error').textContent = error.message }
