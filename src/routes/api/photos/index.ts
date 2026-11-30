import { createFileRoute } from '@tanstack/solid-router'
import { eq, sql } from 'drizzle-orm'
import { newId } from '~/lib/ids'
import { idSchema } from '~/lib/schemas'
import { getSessionUser } from '~/server/auth'
import { items, locations, photos } from '~/server/db/schema'
import { withTxId } from '~/server/db/txid'
import { processPhoto } from '~/server/images'
import { photoKeys, storage } from '~/server/storage'

const MAX_UPLOAD_BYTES = 30 * 1024 * 1024

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

export const Route = createFileRoute('/api/photos/')({
  server: {
    handlers: {
      /** multipart/form-data: file, and exactly one of item_id / location_id. */
      POST: async ({ request }) => {
        const user = await getSessionUser(request.headers)
        if (!user) return json({ error: 'Not signed in' }, 401)

        const length = Number(request.headers.get('content-length') ?? 0)
        if (length > MAX_UPLOAD_BYTES) return json({ error: 'Photo is too large (max 30 MB)' }, 413)

        const form = await request.formData()
        const file = form.get('file')
        if (!(file instanceof File) || file.size === 0)
          return json({ error: 'No file uploaded' }, 400)
        if (file.size > MAX_UPLOAD_BYTES)
          return json({ error: 'Photo is too large (max 30 MB)' }, 413)

        const itemId = idSchema.safeParse(form.get('item_id'))
        const locationId = idSchema.safeParse(form.get('location_id'))
        if (itemId.success === locationId.success) {
          return json({ error: 'Provide exactly one of item_id or location_id' }, 400)
        }

        let processed
        try {
          processed = await processPhoto(new Uint8Array(await file.arrayBuffer()))
        } catch {
          return json({ error: 'That file is not an image we can read' }, 415)
        }

        const id = newId()
        const keys = photoKeys(id)
        const s = storage()
        await s.put(keys.full, processed.full.data, 'image/webp')
        await s.put(keys.thumb, processed.thumb.data, 'image/webp')

        try {
          const { txid } = await withTxId(async (tx) => {
            const owner = itemId.success
              ? await tx.select({ id: items.id }).from(items).where(eq(items.id, itemId.data))
              : await tx
                  .select({ id: locations.id })
                  .from(locations)
                  .where(eq(locations.id, locationId.data!))
            if (owner.length === 0) throw new Error('owner-missing')
            const ownerColumn = itemId.success ? photos.item_id : photos.location_id
            const ownerValue = itemId.success ? itemId.data : locationId.data!
            const [{ next } = { next: 0 }] = await tx
              .select({ next: sql<number>`coalesce(max(${photos.sort_order}) + 1, 0)::int` })
              .from(photos)
              .where(eq(ownerColumn, ownerValue))
            await tx.insert(photos).values({
              id,
              item_id: itemId.success ? itemId.data : null,
              location_id: locationId.success ? locationId.data : null,
              storage_key: keys.full,
              content_type: 'image/webp',
              width: processed.full.width,
              height: processed.full.height,
              byte_size: processed.full.data.byteLength,
              sort_order: next,
            })
          })
          return json({ id, txid })
        } catch (error) {
          await Promise.all([s.delete(keys.full), s.delete(keys.thumb)]).catch(() => {})
          if (error instanceof Error && error.message === 'owner-missing') {
            return json({ error: 'That item or location no longer exists' }, 404)
          }
          throw error
        }
      },
    },
  },
})
