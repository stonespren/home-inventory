// Apply pending Drizzle migrations. Used by `pnpm db:migrate` and on container start.
import { fileURLToPath } from 'node:url'
import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import pg from 'pg'

export async function runMigrations(databaseUrl = process.env.DATABASE_URL) {
  if (!databaseUrl) throw new Error('DATABASE_URL is not set')
  const pool = new pg.Pool({ connectionString: databaseUrl, max: 1 })
  try {
    const db = drizzle({ client: pool })
    const migrationsFolder = fileURLToPath(new URL('../drizzle', import.meta.url))
    await migrate(db, { migrationsFolder })
  } finally {
    await pool.end()
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    process.loadEnvFile?.('.env')
  } catch {
    // no .env file; rely on the real environment
  }
  await runMigrations()
  console.log('Migrations applied')
}
