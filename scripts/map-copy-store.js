import { existsSync, readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { randomUUID, createHash } from 'node:crypto'

export function createCopyStore(filename) {
  function read() {
    if (!existsSync(filename)) return { version: 1, entries: {} }
    const data = JSON.parse(readFileSync(filename, 'utf8'))
    if (data.version !== 1 || !data.entries || typeof data.entries !== 'object' || Array.isArray(data.entries)) throw Error('文案存档格式无法识别')
    return data
  }
  function save(input, nodes) {
    const node = nodes.find(item => item.id === input.id)
    const fail = (status, message, extra = {}) => { throw Object.assign(Error(message), { status, ...extra }) }
    if (!node) fail(400, '找不到这个条目，请刷新目录')
    if (typeof input.description !== 'string' || input.description.length > 20000) fail(400, '简介须为不超过 20000 字的文本')
    const parent = input.parentId == null ? node.parentId : input.parentId
    if (parent !== node.parentId && (node.kind !== 'city' || !nodes.some(item => item.id === parent && item.kind === 'country'))) fail(400, '城市只能归入现有国家或地区')
    const data = read(), previous = data.entries[node.id]
    if ((input.expectedRevision ?? null) !== (previous?.revision ?? null)) fail(409, '这个条目已在其他页面更新，草稿已保留', { current: previous || null })
    const entry = {
      description: input.description, parentId: parent, revision: randomUUID(), updatedAt: new Date().toISOString(),
      history: [...(previous?.history || []), {
        description: previous?.description ?? node.description,
        parentId: previous?.parentId ?? node.parentId,
        updatedAt: previous?.updatedAt || null,
      }].slice(-20),
    }
    const directory = dirname(filename)
    mkdirSync(directory, { recursive: true })
    if (existsSync(filename)) {
      const original = readFileSync(filename)
      const backups = join(directory, 'backups')
      mkdirSync(backups, { recursive: true })
      writeFileSync(join(backups, createHash('sha256').update(original).digest('hex') + '.json'), original)
    }
    data.entries[node.id] = entry
    const temporary = filename + '.tmp'
    writeFileSync(temporary, JSON.stringify(data, null, 2), 'utf8')
    renameSync(temporary, filename)
    return entry
  }
  return { read, save }
}
