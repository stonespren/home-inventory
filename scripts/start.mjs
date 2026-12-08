// Production entry: apply migrations, then serve the built app with static assets.
import { fileURLToPath } from 'node:url'
import { serve } from 'srvx'
import { staticMiddleware } from 'srvx/static'
import { runMigrations } from './migrate.mjs'
import { quietClientAborts } from './quiet-aborts.mjs'

quietClientAborts()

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
