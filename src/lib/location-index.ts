// Pure helpers for the location tree (no browser or server dependencies).
import type { LocationRow } from './schemas'

export type LocationIndex = {
  byId: Map<string, LocationRow>
  children: Map<string | null, LocationRow[]>
  /** Root-first ancestors of a location, including itself. */
  path: (id: string | null | undefined) => LocationRow[]
  /** "Garage › Shelf 2 › Red bin" */
  label: (id: string | null | undefined) => string
  /** The location and every location nested inside it. */
  descendantIds: (id: string) => Set<string>
}

export const byName = (a: { name: string }, b: { name: string }) =>
  a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })

export function buildLocationIndex(rows: LocationRow[]): LocationIndex {
  const byId = new Map(rows.map((l) => [l.id, l]))
  const children = new Map<string | null, LocationRow[]>()
  for (const l of rows) {
    const key = l.parent_id && byId.has(l.parent_id) ? l.parent_id : null
    const list = children.get(key)
    if (list) list.push(l)
    else children.set(key, [l])
  }
  for (const list of children.values()) list.sort(byName)

  const path = (id: string | null | undefined) => {
    const out: LocationRow[] = []
    const seen = new Set<string>()
    let current = id ? byId.get(id) : undefined
    while (current && !seen.has(current.id)) {
      seen.add(current.id)
      out.unshift(current)
      current = current.parent_id ? byId.get(current.parent_id) : undefined
    }
    return out
  }
  const descendantIds = (id: string) => {
    const out = new Set<string>([id])
    const stack = [id]
    while (stack.length) {
      for (const child of children.get(stack.pop()!) ?? []) {
        if (!out.has(child.id)) {
          out.add(child.id)
          stack.push(child.id)
        }
      }
    }
    return out
  }
  return {
    byId,
    children,
    path,
    label: (id) =>
      path(id)
        .map((l) => l.name)
        .join(' › '),
    descendantIds,
  }
}
