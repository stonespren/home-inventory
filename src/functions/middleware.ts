import { createMiddleware } from '@tanstack/solid-start'
import { getRequest } from '@tanstack/solid-start/server'
import { getSessionUser } from '~/server/auth'

/** Rejects server function calls from signed-out users and adds `user` to context. */
export const authed = createMiddleware({ type: 'function' }).server(async ({ next }) => {
  const user = await getSessionUser(getRequest().headers)
  if (!user) throw new Error('Not signed in')
  return next({ context: { user } })
})

/** Like `authed`, but only for admins. */
export const adminOnly = createMiddleware({ type: 'function' })
  .middleware([authed])
  .server(async ({ next, context }) => {
    if (context.user.role !== 'admin') throw new Error('Admins only')
    return next()
  })
