import '@tanstack/solid-start/server-only'
import { drizzle } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import { env } from '../env'

function create() {
  const pool = new Pool({ connectionString: env().DATABASE_URL, max: 10 })
  return drizzle({ client: pool })
}

type Db = ReturnType<typeof create>

const globalForDb = globalThis as unknown as { __inventoryDb?: Db }

/** Shared Drizzle instance (survives Vite HMR in development). */
export function db(): Db {
  globalForDb.__inventoryDb ??= create()
  return globalForDb.__inventoryDb
}

export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]
