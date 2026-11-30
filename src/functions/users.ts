import { createServerFn } from '@tanstack/solid-start'
import { getRequest } from '@tanstack/solid-start/server'
import { count, sql } from 'drizzle-orm'
import { z } from 'zod'
import { auth } from '~/server/auth'
import { user as userTable } from '~/server/db/auth-schema'
import { db } from '~/server/db/client'
import { adminOnly, authed } from './middleware'

const email = z.email().trim().toLowerCase()
const password = z.string().min(8, 'Use at least 8 characters').max(200)
const name = z.string().trim().min(1, 'Name is required').max(100)

/** Creates the first (admin) account. Only works while there are no users. */
export const createFirstAdmin = createServerFn({ method: 'POST' })
  .validator(z.object({ name, email, password }))
  .handler(async ({ data }) => {
    // Serialise concurrent setup attempts.
    await db().execute(sql`select pg_advisory_lock(424242)`)
    try {
      const [row] = await db().select({ n: count() }).from(userTable)
      if ((row?.n ?? 0) > 0) throw new Error('Setup has already been completed')
      await auth().api.createUser({ body: { ...data, role: 'admin' } })
    } finally {
      await db().execute(sql`select pg_advisory_unlock(424242)`)
    }
    // Sets the session cookie through the tanstackStartCookies plugin.
    await auth().api.signInEmail({
      body: { email: data.email, password: data.password },
      headers: getRequest().headers,
    })
    return { ok: true }
  })

export type UserSummary = {
  id: string
  name: string
  email: string
  role: 'admin' | 'member'
  created_at: string
}

export const listUsers = createServerFn({ method: 'GET' })
  .middleware([authed])
  .handler(async (): Promise<UserSummary[]> => {
    const rows = await db()
      .select({
        id: userTable.id,
        name: userTable.name,
        email: userTable.email,
        role: userTable.role,
        created_at: userTable.createdAt,
      })
      .from(userTable)
      .orderBy(userTable.createdAt)
    return rows.map((r) => ({
      ...r,
      role: r.role === 'admin' ? 'admin' : 'member',
      created_at: r.created_at.toISOString(),
    }))
  })

export const inviteUser = createServerFn({ method: 'POST' })
  .middleware([adminOnly])
  .validator(z.object({ name, email, password, role: z.enum(['admin', 'member']) }))
  .handler(async ({ data }) => {
    await auth().api.createUser({
      body: { ...data, role: data.role === 'admin' ? 'admin' : 'user' },
      headers: getRequest().headers,
    })
    return { ok: true }
  })

export const setUserRole = createServerFn({ method: 'POST' })
  .middleware([adminOnly])
  .validator(z.object({ userId: z.string().min(1), role: z.enum(['admin', 'member']) }))
  .handler(async ({ data, context }) => {
    if (data.userId === context.user.id) throw new Error("You can't change your own role")
    await auth().api.setRole({
      body: { userId: data.userId, role: data.role === 'admin' ? 'admin' : 'user' },
      headers: getRequest().headers,
    })
    return { ok: true }
  })

export const resetUserPassword = createServerFn({ method: 'POST' })
  .middleware([adminOnly])
  .validator(z.object({ userId: z.string().min(1), newPassword: password }))
  .handler(async ({ data }) => {
    await auth().api.setUserPassword({ body: data, headers: getRequest().headers })
    return { ok: true }
  })

export const removeUser = createServerFn({ method: 'POST' })
  .middleware([adminOnly])
  .validator(z.object({ userId: z.string().min(1) }))
  .handler(async ({ data, context }) => {
    if (data.userId === context.user.id) throw new Error("You can't remove your own account")
    await auth().api.removeUser({ body: data, headers: getRequest().headers })
    return { ok: true }
  })
