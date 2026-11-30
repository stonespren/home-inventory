import { sql } from 'drizzle-orm'
import { db, type Tx } from './client'

/**
 * Postgres transaction id of the current transaction. Returned to the browser so
 * the Electric collection can wait until this write has streamed back
 * (`collection.utils.awaitTxId`). Must run inside the same transaction as the write.
 */
export async function currentTxId(tx: Tx): Promise<number> {
  const result = await tx.execute<{ txid: string }>(
    sql`select pg_current_xact_id()::xid::text as txid`,
  )
  const txid = result.rows[0]?.txid
  if (!txid) throw new Error('Could not read transaction id')
  return Number.parseInt(txid, 10)
}

/** Run `fn` in a transaction and return its result together with the txid. */
export async function withTxId<T>(
  fn: (tx: Tx) => Promise<T>,
): Promise<{ result: T; txid: number }> {
  return db().transaction(async (tx) => {
    const txid = await currentTxId(tx)
    const result = await fn(tx)
    return { result, txid }
  })
}
