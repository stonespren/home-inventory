// Electric-synced TanStack DB collections (browser only).
//
// Reads stream from Postgres through Electric (via the authenticated
// /api/electric/:table proxy). Writes apply optimistically in the browser, then
// call a server function and wait for that transaction to stream back.
import { createCollection } from '@tanstack/db'
import { electricCollectionOptions } from '@tanstack/electric-db-collection'
import {
  deleteItems,
  deleteItemTags,
  deleteLocations,
  deletePhotos,
  deleteTags,
  insertItems,
  insertItemTags,
  insertLocations,
  insertTags,
  updateItems,
  updateLocations,
  updatePhotos,
  updateTags,
} from '~/functions/mutations'
import {
  type ItemPatch,
  type ItemRow,
  type ItemTagRow,
  itemTagKey,
  type LocationPatch,
  type LocationRow,
  type PhotoRow,
  type TagRow,
} from './schemas'

const shapeUrl = (table: string) => new URL(`/api/electric/${table}`, window.location.origin).href

function createCollections() {
  const locations = createCollection(
    electricCollectionOptions<LocationRow>({
      id: 'locations',
      shapeOptions: { url: shapeUrl('locations') },
      getKey: (row) => row.id,
      onInsert: async ({ transaction, collection }) => {
        const { txid } = await insertLocations({
          data: transaction.mutations.map((m) => m.modified),
        })
        await collection.utils.awaitTxId(txid)
      },
      onUpdate: async ({ transaction, collection }) => {
        const data = transaction.mutations.map(
          (m) => ({ ...m.changes, id: String(m.key) }) as LocationPatch,
        )
        const { txid } = await updateLocations({ data })
        await collection.utils.awaitTxId(txid)
      },
      onDelete: async ({ transaction, collection }) => {
        const { txid } = await deleteLocations({
          data: transaction.mutations.map((m) => String(m.key)),
        })
        await collection.utils.awaitTxId(txid)
      },
    }),
  )

  const items = createCollection(
    electricCollectionOptions<ItemRow>({
      id: 'items',
      shapeOptions: { url: shapeUrl('items') },
      getKey: (row) => row.id,
      onInsert: async ({ transaction, collection }) => {
        const { txid } = await insertItems({ data: transaction.mutations.map((m) => m.modified) })
        await collection.utils.awaitTxId(txid)
      },
      onUpdate: async ({ transaction, collection }) => {
        const data = transaction.mutations.map(
          (m) => ({ ...m.changes, id: String(m.key) }) as ItemPatch,
        )
        const { txid } = await updateItems({ data })
        await collection.utils.awaitTxId(txid)
      },
      onDelete: async ({ transaction, collection }) => {
        const { txid } = await deleteItems({
          data: transaction.mutations.map((m) => String(m.key)),
        })
        await collection.utils.awaitTxId(txid)
      },
    }),
  )

  const tags = createCollection(
    electricCollectionOptions<TagRow>({
      id: 'tags',
      shapeOptions: { url: shapeUrl('tags') },
      getKey: (row) => row.id,
      onInsert: async ({ transaction, collection }) => {
        const { txid } = await insertTags({ data: transaction.mutations.map((m) => m.modified) })
        await collection.utils.awaitTxId(txid)
      },
      onUpdate: async ({ transaction, collection }) => {
        const data = transaction.mutations.map((m) => ({ ...m.changes, id: String(m.key) }))
        const { txid } = await updateTags({ data })
        await collection.utils.awaitTxId(txid)
      },
      onDelete: async ({ transaction, collection }) => {
        const { txid } = await deleteTags({ data: transaction.mutations.map((m) => String(m.key)) })
        await collection.utils.awaitTxId(txid)
      },
    }),
  )

  const itemTags = createCollection(
    electricCollectionOptions<ItemTagRow>({
      id: 'item_tags',
      shapeOptions: { url: shapeUrl('item_tags') },
      getKey: itemTagKey,
      onInsert: async ({ transaction, collection }) => {
        const data = transaction.mutations.map(({ modified: m }) => ({
          item_id: m.item_id,
          tag_id: m.tag_id,
        }))
        const { txid } = await insertItemTags({ data })
        await collection.utils.awaitTxId(txid)
      },
      onDelete: async ({ transaction, collection }) => {
        const data = transaction.mutations.map(({ original: m }) => ({
          item_id: m.item_id,
          tag_id: m.tag_id,
        }))
        const { txid } = await deleteItemTags({ data })
        await collection.utils.awaitTxId(txid)
      },
    }),
  )

  const photos = createCollection(
    electricCollectionOptions<PhotoRow>({
      id: 'photos',
      shapeOptions: { url: shapeUrl('photos') },
      getKey: (row) => row.id,
      onUpdate: async ({ transaction, collection }) => {
        const data = transaction.mutations.map((m) => ({
          id: String(m.key),
          sort_order: m.modified.sort_order,
        }))
        const { txid } = await updatePhotos({ data })
        await collection.utils.awaitTxId(txid)
      },
      onDelete: async ({ transaction, collection }) => {
        const { txid } = await deletePhotos({
          data: transaction.mutations.map((m) => String(m.key)),
        })
        await collection.utils.awaitTxId(txid)
      },
    }),
  )

  return { locations, items, tags, itemTags, photos }
}

export type Collections = ReturnType<typeof createCollections>

let instance: Collections | undefined

/** The app's synced collections. Created on first use, in the browser only. */
export function db(): Collections {
  if (typeof window === 'undefined') {
    throw new Error('Collections are browser-only; render data routes with ssr: false')
  }
  instance ??= createCollections()
  return instance
}

/**
 * Stop syncing and drop local data (on sign-out). Live queries still on screen
 * are ended first (`dependents: true`); plain `cleanup()` refuses while any read
 * the collection. Never rejects: a collection that fails to clean up must not
 * keep the user signed in.
 */
export async function resetCollections() {
  const current = instance
  instance = undefined
  if (!current) return
  const results = await Promise.allSettled(
    Object.values(current).map((c) => c.cleanup({ dependents: true })),
  )
  for (const result of results) {
    if (result.status === 'rejected') console.warn('Collection cleanup failed', result.reason)
  }
}

/** Wait for a photo uploaded through /api/photos to arrive in the collection. */
export async function awaitPhotoTxId(txid: number) {
  await db().photos.utils.awaitTxId(txid)
}
