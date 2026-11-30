import { createServerFn } from '@tanstack/solid-start'
import { getRequest } from '@tanstack/solid-start/server'
import { count } from 'drizzle-orm'
import { getSessionUser, type SessionUser } from '~/server/auth'
import { user as userTable } from '~/server/db/auth-schema'
import { db } from '~/server/db/client'
import { env } from '~/server/env'

export type AppStatus = {
  user: SessionUser | null
  /** True until the first account has been created. */
  needsSetup: boolean
  /** Public base URL that QR labels point at. */
  appUrl: string
}

export const getAppStatus = createServerFn({ method: 'GET' }).handler(
  async (): Promise<AppStatus> => {
    const user = await getSessionUser(getRequest().headers)
    let needsSetup = false
    if (!user) {
      const [row] = await db().select({ n: count() }).from(userTable)
      needsSetup = (row?.n ?? 0) === 0
    }
    return { user, needsSetup, appUrl: env().APP_URL.replace(/\/$/, '') }
  },
)
