// Write path for the Electric-synced tables. Each function validates input,
// writes in one transaction and returns the Postgres txid so the browser
// collection can wait for the change to stream back before dropping its
// optimistic state.
import { createServerFn } from '@tanstack/solid-start'
import { and, eq, inArray, or, sql } from 'drizzle-orm'
import { z } from 'zod'
import {
  idSchema,
  itemInput,
  itemPatch,
  itemTagInput,
  locationInput,
  locationPatch,
  tagInput,
  tagPatch,
} from '~/lib/schemas'
import { item_tags, items, locations, photos, tags } from '~/server/db/schema'
import { withTxId } from '~/server/db/txid'
import { assertLocationsDeletable, assertNoCycle } from '~/server/inventory'
import { deletePhotoFiles } from '~/server/storage'
import { authed } from './middleware'

const ids = z.array(idSchema).min(1).max(500)
const batch = <T extends z.ZodType>(schema: T) => z.array(schema).min(1).max(500)
const now = sql`now()`

// ---------------------------------------------------------------------------
// Locations
// ---------------------------------------------------------------------------

export const insertLocations = createServerFn({ method: 'POST' })
  .middleware([authed])
  .validator(batch(locationInput))
  .handler(async ({ data }) => {
    const { txid } = await withTxId(async (tx) => {
      await tx.insert(locations).values(data)
    })
    return { txid }
  })

export const updateLocations = createServerFn({ method: 'POST' })
  .middleware([authed])
  .validator(batch(locationPatch))
  .handler(async ({ data }) => {
    const { txid } = await withTxId(async (tx) => {
      for (const { id, ...patch } of data) {
        if (patch.parent_id) await assertNoCycle(tx, id, patch.parent_id)
        await tx
          .update(locations)
          .set({ ...patch, updated_at: now })
          .where(eq(locations.id, id))
      }
    })
    return { txid }
  })

export const deleteLocations = createServerFn({ method: 'POST' })
  .middleware([authed])
  .validator(ids)
  .handler(async ({ data }) => {
    const { result: photoIds, txid } = await withTxId(async (tx) => {
      await assertLocationsDeletable(tx, data)
      const removed = await tx
        .select({ id: photos.id })
        .from(photos)
        .where(inArray(photos.location_id, data))
      await tx.delete(locations).where(inArray(locations.id, data))
      return removed.map((p) => p.id)
    })
    await deletePhotoFiles(photoIds)
    return { txid }
  })

// ---------------------------------------------------------------------------
// Items
// ---------------------------------------------------------------------------

export const insertItems = createServerFn({ method: 'POST' })
  .middleware([authed])
  .validator(batch(itemInput))
  .handler(async ({ data, context }) => {
    const { txid } = await withTxId(async (tx) => {
      await tx.insert(items).values(data.map((row) => ({ ...row, created_by: context.user.id })))
    })
    return { txid }
  })

export const updateItems = createServerFn({ method: 'POST' })
  .middleware([authed])
  .validator(batch(itemPatch))
  .handler(async ({ data }) => {
    const { txid } = await withTxId(async (tx) => {
      for (const { id, ...patch } of data) {
        await tx
          .update(items)
          .set({ ...patch, updated_at: now })
          .where(eq(items.id, id))
      }
    })
    return { txid }
  })

export const deleteItems = createServerFn({ method: 'POST' })
  .middleware([authed])
  .validator(ids)
  .handler(async ({ data }) => {
    const { result: photoIds, txid } = await withTxId(async (tx) => {
      const removed = await tx
        .select({ id: photos.id })
        .from(photos)
        .where(inArray(photos.item_id, data))
      await tx.delete(items).where(inArray(items.id, data))
      return removed.map((p) => p.id)
    })
    await deletePhotoFiles(photoIds)
    return { txid }
  })

// ---------------------------------------------------------------------------
// Tags
// ---------------------------------------------------------------------------

export const insertTags = createServerFn({ method: 'POST' })
  .middleware([authed])
  .validator(batch(tagInput))
  .handler(async ({ data }) => {
    const { txid } = await withTxId(async (tx) => {
      await tx.insert(tags).values(data)
    })
    return { txid }
  })

export const updateTags = createServerFn({ method: 'POST' })
  .middleware([authed])
  .validator(batch(tagPatch))
  .handler(async ({ data }) => {
    const { txid } = await withTxId(async (tx) => {
      for (const { id, ...patch } of data) {
        await tx
          .update(tags)
          .set({ ...patch, updated_at: now })
          .where(eq(tags.id, id))
      }
    })
    return { txid }
  })

export const deleteTags = createServerFn({ method: 'POST' })
  .middleware([authed])
  .validator(ids)
  .handler(async ({ data }) => {
    const { txid } = await withTxId(async (tx) => {
      await tx.delete(tags).where(inArray(tags.id, data))
    })
    return { txid }
  })

export const insertItemTags = createServerFn({ method: 'POST' })
  .middleware([authed])
  .validator(batch(itemTagInput))
  .handler(async ({ data }) => {
    const { txid } = await withTxId(async (tx) => {
      await tx.insert(item_tags).values(data).onConflictDoNothing()
    })
    return { txid }
  })

export const deleteItemTags = createServerFn({ method: 'POST' })
  .middleware([authed])
  .validator(batch(itemTagInput))
  .handler(async ({ data }) => {
    const { txid } = await withTxId(async (tx) => {
      await tx
        .delete(item_tags)
        .where(
          or(
            ...data.map((r) =>
              and(eq(item_tags.item_id, r.item_id), eq(item_tags.tag_id, r.tag_id)),
            ),
          ),
        )
    })
    return { txid }
  })

// ---------------------------------------------------------------------------
// Photos (uploads go through /api/photos; this handles removal and ordering)
// ---------------------------------------------------------------------------

export const updatePhotos = createServerFn({ method: 'POST' })
  .middleware([authed])
  .validator(batch(z.object({ id: idSchema, sort_order: z.number().int().min(0).max(10_000) })))
  .handler(async ({ data }) => {
    const { txid } = await withTxId(async (tx) => {
      for (const { id, sort_order } of data) {
        await tx.update(photos).set({ sort_order, updated_at: now }).where(eq(photos.id, id))
      }
    })
    return { txid }
  })

export const deletePhotos = createServerFn({ method: 'POST' })
  .middleware([authed])
  .validator(ids)
  .handler(async ({ data }) => {
    const { txid } = await withTxId(async (tx) => {
      await tx.delete(photos).where(inArray(photos.id, data))
    })
    await deletePhotoFiles(data)
    return { txid }
  })
