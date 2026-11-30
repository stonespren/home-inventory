import { createFileRoute } from '@tanstack/solid-router'
import { idSchema } from '~/lib/schemas'
import { getSessionUser } from '~/server/auth'
import { photoKeys, storage } from '~/server/storage'

export const Route = createFileRoute('/api/photos/$id')({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const user = await getSessionUser(request.headers)
        if (!user) return new Response('Unauthorized', { status: 401 })
        const id = idSchema.safeParse(params.id)
        if (!id.success) return new Response('Not found', { status: 404 })

        const size = new URL(request.url).searchParams.get('size')
        const keys = photoKeys(id.data)
        const object = await storage().get(size === 'thumb' ? keys.thumb : keys.full)
        if (!object) return new Response('Not found', { status: 404 })
        return new Response(object.body, {
          headers: {
            'content-type': object.contentType,
            // Photo files never change for a given id.
            'cache-control': 'private, max-age=31536000, immutable',
          },
        })
      },
    },
  },
})
