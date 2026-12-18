import { isVideoId } from './videoApi.ts'

export type Production = { id: string; title: string }
const key = 'dark-studio.history.v1'

export function readHistory(storage: Pick<Storage, 'getItem'>): Production[] {
  const data: unknown = JSON.parse(storage.getItem(key) ?? '[]')
  if (!Array.isArray(data)) return []
  const entries = new Map<string, Production>()
  for (const item of data) {
    if (!isVideoId(item?.id) || typeof item.title !== 'string' || !item.title.trim() || item.title.length > 200) continue
    const id = item.id.toLowerCase()
    if (!entries.has(id)) entries.set(id, { id, title: item.title })
  }
  return [...entries.values()]
}

export function saveHistory(storage: Pick<Storage, 'setItem'>, entries: Production[]) {
  storage.setItem(key, JSON.stringify(entries.map(({ id, title }) => ({ id, title }))))
}

export function createHistory(notify: (message: string) => void, storage = () => localStorage) {
  let items: Production[] = []
  let memoryOnly = false

  function fallback() {
    memoryOnly = true
    notify('Histórico indisponível. As alterações ficarão apenas nesta aba.')
  }

  function list() {
    if (!memoryOnly) {
      try { items = readHistory(storage()) }
      catch { fallback() }
    }
    return items
  }

  function save(next: Production[]) {
    items = next
    if (!memoryOnly) {
      try { saveHistory(storage(), items) }
      catch { fallback() }
    }
    return items
  }

  return {
    list,
    remember(item: Production) {
      if (!list().some(entry => entry.id === item.id)) save([item, ...items])
    },
    remove: (id: string) => save(list().filter(entry => entry.id !== id)),
  }
}
