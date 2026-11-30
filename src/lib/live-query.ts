// Minimal Solid 2 binding for TanStack DB live queries.
//
// `@tanstack/solid-db` still targets Solid 1.9 (its Solid 2 port is an open PR,
// TanStack/db#1728). This file uses only TanStack DB's framework-agnostic public
// API plus Solid 2's `from()`, so it can be swapped for the official adapter
// later without touching callers.
//
// Semantics:
// - The query function runs inside a memo, so signals it reads (route params,
//   search text) rebuild the live query when they change.
// - Reading the result before the collection's first ready state is "not ready"
//   in Solid terms, so a surrounding <Loading> shows its fallback.
// - Each change emits a fresh array; unchanged rows keep their identity, so
//   keyed <For> only re-renders what changed.
import {
  type Collection,
  type Context,
  createLiveQueryCollection,
  type InferResultType,
  type InitialQueryBuilder,
  Query,
  type QueryBuilder,
} from '@tanstack/db'
import { type Accessor, createMemo, from, untrack } from 'solid-js'

type Rows<TContext extends Context> = InferResultType<TContext> extends Array<infer R> ? R[] : never

function subscribeRows<T extends object>(collection: Collection<T, any, any>) {
  return from<T[]>((next, error) => {
    let ready = false
    const emit = () => {
      ready = true
      next(collection.toArray as T[])
    }
    const subscription = collection.subscribeChanges(() => {
      if (ready || collection.isReady()) emit()
    })
    const stopReady = collection.onFirstReady(emit)
    if (collection.isReady()) emit()
    collection.preload().catch(error)
    return () => {
      stopReady()
      subscription.unsubscribe()
    }
  })
}

/**
 * Live query returning an array of rows. Return `null`/`undefined` from the
 * query function to disable it (the accessor then yields `[]`).
 */
export function useLiveQuery<TContext extends Context>(
  queryFn: (q: InitialQueryBuilder) => QueryBuilder<TContext> | null | undefined,
): Accessor<Rows<TContext>> {
  const collection = createMemo(() => {
    // Tracked: reads inside the builder callbacks become dependencies.
    const builder = queryFn(new Query() as unknown as InitialQueryBuilder)
    if (!builder) return null
    return untrack(() => createLiveQueryCollection({ query: builder, startSync: true, gcTime: 1 }))
  })

  const rows = createMemo(() => {
    const c = collection()
    if (!c) return [] as unknown as Rows<TContext>
    return subscribeRows(c as unknown as Collection<object>) as unknown as AsyncIterable<
      Rows<TContext>
    >
  })

  return rows as unknown as Accessor<Rows<TContext>>
}

/** Live query for a single row (the first match), or `undefined`. */
export function useLiveQueryOne<TContext extends Context>(
  queryFn: (q: InitialQueryBuilder) => QueryBuilder<TContext> | null | undefined,
): Accessor<Rows<TContext>[number] | undefined> {
  const rows = useLiveQuery(queryFn)
  return () => rows()[0]
}
