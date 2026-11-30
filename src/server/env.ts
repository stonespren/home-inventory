import '@tanstack/solid-start/server-only'
import { z } from 'zod'

/** Comma-separated list -> trimmed, non-empty entries. */
const splitList = (v: string) =>
  v
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
const list = z.string().default('').transform(splitList)

/** An http(s) URL reduced to its origin (scheme, host, port), e.g. "https://inventory.example.com". */
const origin = z
  .url({ protocol: /^https?$/, error: 'Must be an http:// or https:// URL' })
  .refine((v) => URL.canParse(v) && ['', '/'].includes(new URL(v).pathname), {
    error: 'Use the bare address without a path (hosting under a sub-path is not supported)',
  })
  .transform((v) => new URL(v).origin)

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    /**
     * The public address of this install, e.g. https://inventory.example.com.
     * Printed QR labels link here, and it's the origin trusted for sign-in.
     */
    APP_URL: origin.default('http://localhost:3000'),
    /** Other addresses the app is also reached on (e.g. a LAN IP), comma-separated. */
    TRUSTED_ORIGINS: list.pipe(z.array(origin)),
    /** Name shown in the UI, page titles and the installed app. */
    APP_NAME: z.string().trim().min(1).max(60).default('Home Inventory'),
    /** ISO 4217 currency for purchase prices, e.g. USD, EUR, GBP, JPY. */
    CURRENCY: z
      .string()
      .trim()
      .toUpperCase()
      .refine((code) => {
        try {
          return Intl.supportedValuesOf('currency').includes(code)
        } catch {
          return /^[A-Z]{3}$/.test(code)
        }
      }, 'Must be an ISO 4217 currency code such as USD, EUR or GBP')
      .default('USD'),
    DATABASE_URL: z.string().min(1),
    ELECTRIC_URL: z.url().default('http://localhost:3001'),
    ELECTRIC_SECRET: z.string().min(1),
    BETTER_AUTH_SECRET: z.string().min(32, 'BETTER_AUTH_SECRET must be at least 32 characters'),
    STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
    STORAGE_PATH: z.string().default('./data/photos'),
    S3_ENDPOINT: z.url().optional(),
    S3_REGION: z.string().default('us-east-1'),
    S3_BUCKET: z.string().optional(),
    S3_ACCESS_KEY_ID: z.string().optional(),
    S3_SECRET_ACCESS_KEY: z.string().optional(),
    S3_FORCE_PATH_STYLE: z.stringbool().default(true),
    /** Headers your reverse proxy sets with the client IP. Used for sign-in rate limits. */
    IP_ADDRESS_HEADERS: z.string().default('x-forwarded-for,x-real-ip').transform(splitList),
    /** Reverse-proxy IPs/CIDRs to skip in a multi-hop X-Forwarded-For chain. */
    TRUSTED_PROXIES: list,
  })
  .superRefine((values, ctx) => {
    if (values.STORAGE_DRIVER !== 's3') return
    for (const key of [
      'S3_ENDPOINT',
      'S3_BUCKET',
      'S3_ACCESS_KEY_ID',
      'S3_SECRET_ACCESS_KEY',
    ] as const) {
      if (!values[key])
        ctx.addIssue({
          code: 'custom',
          path: [key],
          message: `${key} is required when STORAGE_DRIVER=s3`,
        })
    }
  })

export type Env = z.infer<typeof schema>

/** Parse an environment (process.env shape). Empty strings count as unset. */
export function parseEnv(raw: Record<string, string | undefined>) {
  // Compose passes unset optional variables as empty strings.
  const present = Object.fromEntries(
    Object.entries(raw).filter(([, v]) => v !== '' && v !== undefined),
  )
  const parsed = schema.safeParse(present)
  if (!parsed.success) {
    throw new Error(`Invalid environment configuration:\n${z.prettifyError(parsed.error)}`)
  }
  return parsed.data
}

let cached: Env | undefined

/** Validated server environment. Throws a readable error on misconfiguration. */
export function env(): Env {
  cached ??= parseEnv(process.env)
  return cached
}

/** Every origin the app is served from: APP_URL first, then TRUSTED_ORIGINS. */
export function allowedOrigins(e: Env = env()) {
  return [...new Set([e.APP_URL, ...e.TRUSTED_ORIGINS])]
}
