// Authenticated proxy in front of Electric. The browser never talks to Electric
// directly: this route checks the session, pins the table name, and adds the
// Electric secret, forwarding only Electric's protocol query parameters.
import { ELECTRIC_PROTOCOL_QUERY_PARAMS } from '@electric-sql/client'
import { createFileRoute } from '@tanstack/solid-router'
import { getSessionUser } from '~/server/auth'
import { env } from '~/server/env'

/** Pass a stream through, ending it (instead of erroring) if the upstream read is cut off. */
function endQuietlyOnAbort(body: ReadableStream<Uint8Array>) {
  const reader = body.getReader()
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { done, value } = await reader.read()
        if (done) controller.close()
        else controller.enqueue(value)
      } catch {
        controller.close()
      }
    },
    cancel(reason) {
      return reader.cancel(reason).catch(() => {})
    },
  })
}

const SYNCED_TABLES = ['locations', 'items', 'tags', 'item_tags', 'photos'] as const

export const Route = createFileRoute('/api/electric/$table')({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        if (!(SYNCED_TABLES as readonly string[]).includes(params.table)) {
          return new Response('Not found', { status: 404 })
        }
        const user = await getSessionUser(request.headers)
        if (!user) return new Response('Unauthorized', { status: 401 })

        const e = env()
        const incoming = new URL(request.url)
        const upstream = new URL('/v1/shape', e.ELECTRIC_URL)
        for (const [key, value] of incoming.searchParams) {
          if (ELECTRIC_PROTOCOL_QUERY_PARAMS.includes(key)) upstream.searchParams.set(key, value)
        }
        upstream.searchParams.set('table', params.table)
        upstream.searchParams.set('secret', e.ELECTRIC_SECRET)

        // Our own controller, so the upstream fetch never rejects with (and
        // re-surfaces) the request's abort reason.
        const upstreamAbort = new AbortController()
        request.signal.addEventListener('abort', () => upstreamAbort.abort(), { once: true })
        let response: Response
        try {
          response = await fetch(upstream, { signal: upstreamAbort.signal })
        } catch (error) {
          // The browser closed a long-poll (tab closed, navigated away): not an error.
          const code = (error as { code?: string; name?: string })?.code ?? (error as Error)?.name
          if (request.signal.aborted || code === 'ECONNRESET' || code === 'AbortError') {
            return new Response(null, { status: 499 })
          }
          console.error('Electric is unreachable:', error)
          return new Response('Sync service unavailable', { status: 502 })
        }
        const headers = new Headers(response.headers)
        // fetch() already decoded the body.
        headers.delete('content-encoding')
        headers.delete('content-length')
        headers.set('vary', 'cookie')
        return new Response(response.body && endQuietlyOnAbort(response.body), {
          status: response.status,
          statusText: response.statusText,
          headers,
        })
      },
    },
  },
})
