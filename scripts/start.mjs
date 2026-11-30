// Production entry: apply migrations, then serve the built app with static assets.
import { fileURLToPath } from 'node:url'
import { serve } from 'srvx'
import { staticMiddleware } from 'srvx/static'
import { runMigrations } from './migrate.mjs'

// TanStack Start logs the error Node raises when a client disconnects mid-request
// ("aborted", ECONNRESET). Phones drop sync long-polls all the time (screen off,
// tab switch), so those would flood the logs; everything else is still logged.
const logError = console.error
console.error = (...args) => {
  const [error] = args
  if (
    args.length === 1 &&
    error instanceof Error &&
    error.message === 'aborted' &&
    error.code === 'ECONNRESET'
  )
    return
  logError(...args)
}

try {
  process.loadEnvFile?.('.env')
} catch {
  // no .env file; rely on the real environment
}

if (process.env.SKIP_MIGRATIONS !== 'true') {
  await runMigrations()
  console.log('Database migrations are up to date')
}

const { default: app } = await import('../dist/server/server.js')
const clientDir = fileURLToPath(new URL('../dist/client', import.meta.url))

const server = serve({
  port: Number(process.env.PORT ?? 3000),
  hostname: process.env.HOST ?? '0.0.0.0',
  middleware: [staticMiddleware({ dir: clientDir })],
  fetch: app.fetch,
  gracefulShutdown: true,
})

await server.ready()
console.log(`${process.env.APP_NAME || 'Home Inventory'} listening on ${server.url}`)
