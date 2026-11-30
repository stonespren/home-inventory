import '@tanstack/solid-start/server-only'
import { z } from 'zod'

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    APP_URL: z.url().default('http://localhost:3000'),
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
    /** Headers (comma-separated) your reverse proxy sets with the client IP. Used for sign-in rate limits. */
    IP_ADDRESS_HEADERS: z.string().default('x-forwarded-for,x-real-ip'),
    /** Reverse-proxy IPs/CIDRs (comma-separated) to skip in a multi-hop X-Forwarded-For chain. */
    TRUSTED_PROXIES: z.string().optional(),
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

let cached: Env | undefined

/** Validated server environment. Throws a readable error on misconfiguration. */
export function env(): Env {
  if (cached) return cached
  // Compose passes unset optional variables as empty strings; treat those as unset.
  const raw = Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== ''))
  const parsed = schema.safeParse(raw)
  if (!parsed.success) {
    throw new Error(`Invalid environment configuration:\n${z.prettifyError(parsed.error)}`)
  }
  cached = parsed.data
  return cached
}
