// Shared live views over the synced collections. Everything is local after the
// initial sync, so these build in-memory indexes rather than many small queries.
import { type Accessor, createMemo } from 'solid-js'
import { db } from './collections'
import { useLiveQuery } from './live-query'
import { buildLocationIndex, type LocationIndex } from './location-index'
import type { ItemRow, PhotoRow, TagRow } from './schemas'

export { buildLocationIndex, type LocationIndex }

const byName = (a: { name: string }, b: { name: string }) =>
  a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })

export function useLocationIndex(): Accessor<LocationIndex> {
  const rows = useLiveQuery((q) => q.from({ l: db().locations }))
  return createMemo(() => buildLocationIndex(rows()))
}

export function useItems(): Accessor<ItemRow[]> {
  return useLiveQuery((q) => q.from({ i: db().items }).orderBy(({ i }) => i.name, 'asc'))
}

export type PhotoIndex = {
  forItem: (id: string) => PhotoRow[]
  forLocation: (id: string) => PhotoRow[]
}

export function usePhotoIndex(): Accessor<PhotoIndex> {
  const rows = useLiveQuery((q) =>
    q.from({ p: db().photos }).orderBy(({ p }) => p.sort_order, 'asc'),
  )
  return createMemo(() => {
    const items = new Map<string, PhotoRow[]>()
    const locations = new Map<string, PhotoRow[]>()
    for (const p of rows()) {
      const [map, key] = p.item_id ? [items, p.item_id] : [locations, p.location_id!]
      const list = map.get(key)
      if (list) list.push(p)
      else map.set(key, [p])
    }
    return {
      forItem: (id) => items.get(id) ?? [],
      forLocation: (id) => locations.get(id) ?? [],
    }
  })
}

export type TagIndex = {
  all: TagRow[]
  byId: Map<string, TagRow>
  forItem: (itemId: string) => TagRow[]
  itemIdsFor: (tagId: string) => Set<string>
}

export function useTagIndex(): Accessor<TagIndex> {
  const tags = useLiveQuery((q) => q.from({ t: db().tags }).orderBy(({ t }) => t.name, 'asc'))
  const links = useLiveQuery((q) => q.from({ it: db().itemTags }))
  return createMemo(() => {
    const all = tags()
    const byId = new Map(all.map((t) => [t.id, t]))
    const byItem = new Map<string, TagRow[]>()
    const byTag = new Map<string, Set<string>>()
    for (const link of links()) {
      const tag = byId.get(link.tag_id)
      if (!tag) continue
      const list = byItem.get(link.item_id)
      if (list) list.push(tag)
      else byItem.set(link.item_id, [tag])
      const set = byTag.get(link.tag_id)
      if (set) set.add(link.item_id)
      else byTag.set(link.tag_id, new Set([link.item_id]))
    }
    for (const list of byItem.values()) list.sort(byName)
    return {
      all,
      byId,
      forItem: (id) => byItem.get(id) ?? [],
      itemIdsFor: (id) => byTag.get(id) ?? new Set(),
    }
  })
}

export const photoUrl = (photo: { id: string }, size: 'thumb' | 'full' = 'thumb') =>
  `/api/photos/${photo.id}${size === 'thumb' ? '?size=thumb' : ''}`
