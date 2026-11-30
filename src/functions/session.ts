import { createServerFn } from '@tanstack/solid-start'
import { getRequest } from '@tanstack/solid-start/server'
import { count } from 'drizzle-orm'
import { getSessionUser, type SessionUser } from '~/server/auth'
import { user as userTable } from '~/server/db/auth-schema'
import { db } from '~/server/db/client'
import { allowedOrigins, env } from '~/server/env'

export type AppStatus = {
  user: SessionUser | null
  /** True until the first account has been created. */
  needsSetup: boolean
  /** Public base URL that QR labels point at. */
  appUrl: string
  /** Every origin this install is reached on (for recognising scanned labels). */
  appOrigins: string[]
  appName: string
  /** ISO 4217 code for purchase prices. */
  currency: string
}

export const getAppStatus = createServerFn({ method: 'GET' }).handler(
  async (): Promise<AppStatus> => {
    const user = await getSessionUser(getRequest().headers)
    let needsSetup = false
    if (!user) {
      const [row] = await db().select({ n: count() }).from(userTable)
      needsSetup = (row?.n ?? 0) === 0
    }
    const e = env()
    return {
      user,
      needsSetup,
      appUrl: e.APP_URL,
      appOrigins: allowedOrigins(e),
      appName: e.APP_NAME,
      currency: e.CURRENCY,
    }
  },
)
