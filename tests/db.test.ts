// Integration tests against a real Postgres. Uses TEST_DATABASE_URL (a database
// these tests may wipe); skipped when it isn't set.
import { sql } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/node-postgres'
import pg from 'pg'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { runMigrations } from '../scripts/migrate.mjs'
import { items, locations } from '~/server/db/schema'
import { assertLocationsDeletable, assertNoCycle } from '~/server/inventory'

const url = process.env.TEST_DATABASE_URL

describe.skipIf(!url)('inventory rules (Postgres)', () => {
  let pool: pg.Pool
  let db: ReturnType<typeof drizzle>

  beforeAll(async () => {
    pool = new pg.Pool({ connectionString: url })
    await pool.query(
      'drop schema if exists public cascade; create schema public; drop schema if exists drizzle cascade',
    )
    await runMigrations(url)
    db = drizzle({ client: pool })
  })
  afterAll(() => pool?.end())

  beforeEach(async () => {
    await db.execute(sql`truncate items, locations, tags, item_tags, photos cascade`)
    // Garage › Shelf › Bin, plus a separate Kitchen
    await db.insert(locations).values([
      { id: 'garage0000', name: 'Garage' },
      { id: 'shelf00000', name: 'Shelf', parent_id: 'garage0000' },
      { id: 'bin0000000', name: 'Bin', parent_id: 'shelf00000' },
      { id: 'kitchen000', name: 'Kitchen' },
    ])
  })

  const inTx = <T>(fn: (tx: any) => Promise<T>) => db.transaction(fn)

  it('allows moving a location somewhere unrelated', async () => {
    await expect(
      inTx((tx) => assertNoCycle(tx, 'shelf00000', 'kitchen000')),
    ).resolves.toBeUndefined()
  })

  it('rejects moving a location into itself or its descendants', async () => {
    await expect(inTx((tx) => assertNoCycle(tx, 'garage0000', 'garage0000'))).rejects.toThrow(
      /inside itself/,
    )
    await expect(inTx((tx) => assertNoCycle(tx, 'garage0000', 'bin0000000'))).rejects.toThrow(
      /own sub-locations/,
    )
  })

  it('blocks deleting a location that still contains places or items', async () => {
    await expect(inTx((tx) => assertLocationsDeletable(tx, ['shelf00000']))).rejects.toThrow(
      /locations inside/,
    )
    await db
      .insert(items)
      .values({ id: 'battery000', name: 'Batteries', location_id: 'bin0000000' })
    await expect(inTx((tx) => assertLocationsDeletable(tx, ['bin0000000']))).rejects.toThrow(
      /items inside/,
    )
  })

  it('allows deleting a whole empty subtree at once', async () => {
    const ids = ['garage0000', 'shelf00000', 'bin0000000']
    await inTx((tx) => assertLocationsDeletable(tx, ids))
    // The parent FK is checked at end of statement, so one delete removes the subtree.
    await db.delete(locations).where(sql`${locations.id} in ${ids}`)
    const left = await db.select().from(locations)
    expect(left.map((l) => l.id)).toEqual(['kitchen000'])
  })

  it('enforces the schema checks', async () => {
    await expect(
      db.insert(items).values({ id: 'neg0000000', name: 'x', quantity: -1 }),
    ).rejects.toThrow()
    await expect(
      db
        .update(locations)
        .set({ parent_id: 'kitchen000' })
        .where(sql`id = 'kitchen000'`),
    ).rejects.toThrow()
  })

  it('reports a transaction id usable by Electric', async () => {
    const txid = await db.transaction(async (tx) => {
      const r = await tx.execute<{ txid: string }>(
        sql`select pg_current_xact_id()::xid::text as txid`,
      )
      return Number(r.rows[0]!.txid)
    })
    expect(Number.isInteger(txid)).toBe(true)
    expect(txid).toBeGreaterThan(0)
  })
})
