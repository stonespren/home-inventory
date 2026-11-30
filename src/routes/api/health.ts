import { createFileRoute } from '@tanstack/solid-router'
import { sql } from 'drizzle-orm'
import { db } from '~/server/db/client'

export const Route = createFileRoute('/api/health')({
  server: {
    handlers: {
      GET: async () => {
        try {
          await db().execute(sql`select 1`)
          return Response.json({ ok: true })
        } catch (error) {
          console.error('Health check failed:', error)
          return Response.json({ ok: false }, { status: 503 })
        }
      },
    },
  },
})
