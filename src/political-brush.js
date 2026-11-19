import { ownershipRenderer } from './political-ownership-renderer.js'

export async function installBrushEditor(map, svg, countries, getSelected, onUpdate = () => {}) {
  let session, strokes = [], redo = [], tool = 'move', active = null, dirty = false
  const box = document.createElement('section')
  box.innerHTML = '<h2>疆域涂色</h2><p>选择国家后拖动画笔。湖泊允许涂色；画笔会替换原有归属。</p><div class="toolbar"><button data-tool="move">移动</button><button data-tool="paint">涂色</button><button data-tool="erase">擦除</button></div><label>笔刷直径 <input aria-label="笔刷直径" type="range" min="1" max="40" value="6"><output>6</output></label><div class="toolbar"><button data-action="undo">撤销</button><button data-action="redo">重做</button><button data-action="save">保存涂色</button><button data-action="export">导出备份</button></div><p role="status"></p>'
  document.querySelector('#countries').before(box)
  const note = document.createElement('p')
  note.textContent = '国界与面积随涂色自动更新。湖泊可以划入疆域；保存后刷新世界地图即可同步。'
  box.append(note)
  const status = box.querySelector('[role=status]'), slider = box.querySelector('input')
  slider.oninput = () => { box.querySelector('output').textContent = slider.value }
  const renderer = ownershipRenderer(svg, countries, data => { onUpdate(data); status.textContent = dirty ? '轮廓与面积已更新 · 尚未保存' : '轮廓与面积已更新' })
  let timer
  const draw = () => { clearTimeout(timer); timer = setTimeout(() => { status.textContent = '正在更新疆域与面积…'; renderer.update(strokes).catch(error => { status.textContent = error.message }) }, 90) }
  const changed = () => { dirty = true; status.textContent = '尚未保存'; draw() }
  try {
    const response = await fetch(import.meta.env.DEV ? '/__political-brush' : '/mapplus/political-study-v2/brush.json', { cache: 'no-store' })
    if (!response.ok) throw Error('无法读取涂色草稿')
    session = await response.json(); strokes = session.strokes || []; draw(); status.textContent = '已载入涂色 · 湖泊可涂'
  } catch (error) { status.textContent = error.message }
  for (const button of box.querySelectorAll('[data-tool]')) button.onclick = () => {
    tool = button.dataset.tool
    box.querySelectorAll('[data-tool]').forEach(b => b.setAttribute('aria-pressed', String(b === button)))
    if (tool === 'move') map.dragging.enable(); else map.dragging.disable()
    map.getContainer().style.cursor = tool === 'move' ? '' : 'crosshair'
  }
  const host = map.getContainer()
  const position = event => { const p = map.mouseEventToLatLng(event); return [Math.max(0, Math.min(2048, +p.lng.toFixed(2))), Math.max(0, Math.min(1024, -p.lat.toFixed(2)))] }
  host.addEventListener('pointerdown', event => {
    if (tool === 'move' || event.button !== 0 || event.target.closest('.leaflet-control')) return
    const country = getSelected()
    if (tool === 'paint' && !country) { status.textContent = '请先在国家列表中选择国家'; return }
    event.preventDefault(); event.stopImmediatePropagation(); host.setPointerCapture(event.pointerId)
    active = { country: tool === 'erase' ? null : country, size: Number(slider.value), points: [position(event)] }
    strokes.push(active); redo = []; changed()
  }, true)
  host.addEventListener('pointermove', event => {
    if (!active) return
    const p = position(event), last = active.points.at(-1)
    if (Math.hypot(p[0]-last[0],p[1]-last[1]) < .3) return
    active.points.push(p); draw()
  })
  const finish = () => { if (active) { active = null; draw() } }
  host.addEventListener('pointerup', finish); host.addEventListener('pointercancel', finish)
  host.addEventListener('click', event => { if (tool !== 'move' && !event.target.closest('.leaflet-control')) { event.preventDefault(); event.stopImmediatePropagation() } }, true)
  box.querySelector('[data-action=undo]').onclick = () => { if (strokes.length) { redo.push(strokes.pop()); changed() } }
  box.querySelector('[data-action=redo]').onclick = () => { if (redo.length) { strokes.push(redo.pop()); changed() } }
  box.querySelector('[data-action=save]').onclick = async () => {
    if (!session?.token) { status.textContent = '此环境不能写入项目，请导出备份'; return }
    const snapshot = JSON.stringify(strokes)
    status.textContent = '正在保存…'
    try {
      const response = await fetch('/__political-brush', { method: 'PUT', headers: { 'Content-Type': 'application/json', 'X-Political-Token': session.token }, body: JSON.stringify({ revision: session.revision, strokes: JSON.parse(snapshot) }) })
      const result = await response.json(); if (!response.ok) throw Error(result.error)
      session = result; dirty = JSON.stringify(strokes) !== snapshot; status.textContent = dirty ? '已保存，仍有新修改' : '已保存到项目'
    } catch (error) { status.textContent = error.message }
  }
  box.querySelector('[data-action=export]').onclick = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify({ version: 1, strokes }, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a'); a.href = url; a.download = '国家疆域涂色.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  window.addEventListener('pagehide', () => renderer.destroy(), { once: true })
  window.addEventListener('beforeunload', event => { if (dirty) { event.preventDefault(); event.returnValue = '' } })
}
