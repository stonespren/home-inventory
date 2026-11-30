// Inventory rules that need the database. Kept apart from the server functions
// so they can be tested directly against Postgres.
import { and, count, inArray, notInArray, sql } from 'drizzle-orm'
import type { Tx } from './db/client'
import { items, locations } from './db/schema'

/** Throws if making `parentId` the parent of `id` would create a loop. */
export async function assertNoCycle(tx: Tx, id: string, parentId: string) {
  if (id === parentId) throw new Error('A location cannot be inside itself')
  const result = await tx.execute<{ id: string }>(sql`
    with recursive ancestors(id, parent_id) as (
      select id, parent_id from ${locations} where id = ${parentId}
      union all
      select l.id, l.parent_id from ${locations} l join ancestors a on l.id = a.parent_id
    )
    select id from ancestors where id = ${id} limit 1
  `)
  if (result.rows.length > 0) {
    throw new Error('A location cannot be moved inside one of its own sub-locations')
  }
}

/** Throws unless every location in `ids` can be deleted without orphaning anything. */
export async function assertLocationsDeletable(tx: Tx, ids: string[]) {
  // Deleting several nested locations at once is fine; only block when
  // something outside the deleted set would be left without a parent.
  const [orphans] = await tx
    .select({ n: count() })
    .from(locations)
    .where(and(inArray(locations.parent_id, ids), notInArray(locations.id, ids)))
  if ((orphans?.n ?? 0) > 0) throw new Error('Move or delete the locations inside it first')
  const [contained] = await tx
    .select({ n: count() })
    .from(items)
    .where(inArray(items.location_id, ids))
  if ((contained?.n ?? 0) > 0) throw new Error('Move or delete the items inside it first')
}
