export const PALETTE = ['#b46d51', '#638da5', '#7e9361', '#a480a2', '#c29d51', '#588c83', '#a65768', '#7776aa', '#9d875e', '#779a99']
const COUNTRY_NAMES = ['奥兰尼亚帝国', '海岸邦联', '伊士达维拉王国', '拿威亚王国', '威玛利自治公社', '圣兰德骑士团国', '维洛戈里亚帝国', '希士伯尼亚', '东方帝国', '霜地']
export function seedCountries(draft) {
  if (draft.countryCatalogVersion === 1) return draft
  // Remove only an unused initial placeholder; existing ownership and IDs stay intact.
  const used = new Set(Object.values(draft.owners))
  const countries = draft.countries.filter(c => !(c.name === '国家 1' && !used.has(c.id))).map(c => ({ ...c }))
  let nextId = Math.max(0, ...draft.countries.map(c => c.id)) + 1
  COUNTRY_NAMES.forEach((name, index) => {
    if (!countries.some(c => c.name === name)) countries.push({ id: nextId++, name, color: PALETTE[index] })
  })
  return { ...draft, countries, countryCatalogVersion: 1 }
}
export const freshDraft = data => ({ version: 1, source: data.archiveSha256, updatedAt: 0,
  countryCatalogVersion: 1, countries: COUNTRY_NAMES.map((name, i) => ({ id: i + 1, name, color: PALETTE[i] })), owners: {} })
export function cleanDraft(input, data) {
  if (!input || input.version !== 1 || (input.source !== data.archiveSha256 && !data.compatibleSources?.includes(input.source))) throw Error('草稿与当前地块存档不匹配')
  if (!Array.isArray(input.countries) || !input.countries.length || input.countries.length > 500) throw Error('国家列表无效')
  const ids = new Set(), cells = new Set(data.cells.map(c => c.id))
  const countries = input.countries.map(c => {
    if (!Number.isSafeInteger(c.id) || c.id < 1 || ids.has(c.id) || typeof c.name !== 'string' || !c.name.trim() || c.name.length > 80 || !/^#[\da-f]{6}$/i.test(c.color)) throw Error('国家名称、编号或颜色无效')
    ids.add(c.id); return { id: c.id, name: c.name.trim(), color: c.color }
  })
  if (!input.owners || typeof input.owners !== 'object' || Array.isArray(input.owners)) throw Error('地块归属无效')
  const owners = {}
  for (const [key, id] of Object.entries(input.owners)) {
    if (!/^\d+$/.test(key) || !cells.has(Number(key)) || !ids.has(id)) throw Error('草稿含不存在的地块或国家')
    owners[key] = id
  }
  return { version: 1, source: data.archiveSha256, updatedAt: Number.isFinite(input.updatedAt) ? input.updatedAt : 0, countryCatalogVersion: input.countryCatalogVersion === 1 ? 1 : 0, countries, owners }
}
export class ParcelModel {
  constructor(data, draft = freshDraft(data)) {
    this.data = data; this.draft = cleanDraft(draft, data); this.undo = []; this.redo = []; this.stroke = null
    this.provinces = new Map()
    for (const c of data.cells) {
      if (c.province < 0) continue
      if (!this.provinces.has(c.province)) this.provinces.set(c.province, [])
      this.provinces.get(c.province).push(c.id)
    }
  }
  begin() { if (!this.stroke) this.stroke = new Map() }
  paint(cell, owner, unit) {
    if (!this.stroke) return
    const ids = unit === 'province' && cell.province >= 0 ? this.provinces.get(cell.province) : [cell.id]
    for (const id of ids) {
      const before = this.draft.owners[id] || 0
      if (before === owner) continue
      if (!this.stroke.has(id)) this.stroke.set(id, before)
      if (owner) this.draft.owners[id] = owner; else delete this.draft.owners[id]
    }
  }
  end() {
    if (!this.stroke) return false
    const changes = [...this.stroke].map(([id, before]) => [id, before, this.draft.owners[id] || 0]).filter(([, a, b]) => a !== b)
    this.stroke = null
    if (!changes.length) return false
    this.undo.push(changes); if (this.undo.length > 150) this.undo.shift()
    this.redo = []; this.draft.updatedAt = Date.now(); return true
  }
  travel(back) {
    const from = back ? this.undo : this.redo, to = back ? this.redo : this.undo, change = from.pop()
    if (!change) return false
    for (const [id, before, after] of change) { const value = back ? before : after; if (value) this.draft.owners[id] = value; else delete this.draft.owners[id] }
    to.push(change); this.draft.updatedAt = Date.now(); return true
  }
}
export function inside(x, y, polygon) {
  let hit = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [a, b] = polygon[i], [c, d] = polygon[j]
    if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) hit = !hit
  }
  return hit
}
export function segmentDistance(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], den = dx * dx + dy * dy
  const t = den ? Math.max(0, Math.min(1, ((p[0]-a[0])*dx+(p[1]-a[1])*dy)/den)) : 0
  return Math.hypot(p[0]-a[0]-t*dx, p[1]-a[1]-t*dy)
}
