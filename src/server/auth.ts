import '@tanstack/solid-start/server-only'
import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { admin } from 'better-auth/plugins'
import { tanstackStartCookies } from 'better-auth/tanstack-start/solid'
import { db } from './db/client'
import { account, session, user, verification } from './db/auth-schema'
import { env } from './env'

const list = (value: string) =>
  value
    .split(',')
    .map((v) => v.trim().toLowerCase())
    .filter(Boolean)

function create() {
  const e = env()
  return betterAuth({
    baseURL: e.APP_URL,
    secret: e.BETTER_AUTH_SECRET,
    trustedOrigins: [e.APP_URL],
    database: drizzleAdapter(db(), {
      provider: 'pg',
      schema: { user, session, account, verification },
    }),
    emailAndPassword: {
      enabled: true,
      // Invite-only: admins create accounts from Settings. The very first account
      // is created through the /setup page (see src/functions/setup.ts).
      disableSignUp: true,
      minPasswordLength: 8,
    },
    session: {
      expiresIn: 60 * 60 * 24 * 90, // 90 days: this is a household app used from phones
      updateAge: 60 * 60 * 24,
    },
    advanced: {
      // Ids for auth tables; inventory tables use their own short ids.
      database: { generateId: () => crypto.randomUUID() },
      // Client IPs (for sign-in rate limiting) come from the reverse proxy.
      ipAddress: {
        ipAddressHeaders: list(e.IP_ADDRESS_HEADERS),
        trustedProxies: e.TRUSTED_PROXIES ? list(e.TRUSTED_PROXIES) : undefined,
      },
    },
    // tanstackStartCookies must be last so it can forward Set-Cookie headers from
    // auth.api calls made inside server functions.
    plugins: [admin({ defaultRole: 'user', adminRoles: ['admin'] }), tanstackStartCookies()],
  })
}

export type Auth = ReturnType<typeof create>

const g = globalThis as unknown as { __inventoryAuth?: Auth }

export function auth(): Auth {
  g.__inventoryAuth ??= create()
  return g.__inventoryAuth
}

export type SessionUser = {
  id: string
  name: string
  email: string
  role: 'admin' | 'member'
}

/** Resolve the signed-in user for a request, or null. */
export async function getSessionUser(headers: Headers): Promise<SessionUser | null> {
  const result = await auth().api.getSession({ headers })
  if (!result) return null
  const u = result.user as typeof result.user & { role?: string | null; banned?: boolean | null }
  if (u.banned) return null
  return { id: u.id, name: u.name, email: u.email, role: u.role === 'admin' ? 'admin' : 'member' }
}
