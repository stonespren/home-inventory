# Home Inventory: notes for AI assistants

Self-hosted household inventory. See README.md for features, deployment and layout.

## Stack gotchas

- **Solid 2.0, not 1.x.** Read `node_modules/solid-js/CHEATSHEET.md` before writing components. Common mistakes: `createEffect` takes two functions; there's no `batch`, `createResource`, `Suspense` or `classList`; `<Loading>` replaces `Suspense`; `solid-js/web` is now `@solidjs/web`; signal writes inside component bodies or memos throw; props are values (`<X v={count()} />`), never destructured.
- `@tanstack/solid-db` and `@tanstack/solid-form` don't support Solid 2 yet. Use `src/lib/live-query.ts` (`useLiveQuery`) and `src/lib/form.ts` (`createForm`) instead.
- Icons come from `lucide` (framework-agnostic) through `src/components/Icon.tsx`, not `lucide-solid`.
- Better Auth: use `better-auth/client` in the browser (not `better-auth/solid`). The admin plugin's roles are `admin` / `user`; the UI calls `user` "Member".
- TanStack DB transactions: await `tx.when('settled')` (there's no `isPersisted` in this RC).
- Server-function builders use `.validator()`.

## Conventions

- Inventory tables use snake_case column keys in Drizzle too, because Electric streams raw column names to the browser.
- Ids come from `newId()` (`src/lib/ids.ts`), generated client-side for optimistic inserts.
- Write path: collection mutation → server function in `src/functions/mutations.ts` (Zod validation, `withTxId`) → `collection.utils.awaitTxId`.
- Patch schemas are built from default-free shapes (`*Fields.partial()`). Never derive them from schemas that have `.default()`: Zod applies defaults to missing keys, which would overwrite columns.
- Server-only modules import `@tanstack/solid-start/server-only`. Pages under `src/routes/_app` are `ssr: false`, since collections only exist in the browser.
- QR labels encode `${APP_URL}/l/:id` (places) and `${APP_URL}/i/:id` (items). Don't change these paths: printed labels depend on them.
- Nothing is specific to one install. Deployment settings come from env (`src/server/env.ts`: `APP_URL`, `APP_NAME`, `CURRENCY`, `TRUSTED_ORIGINS`, …) and reach the UI through `getAppStatus` → route context. Page titles use `title(match.context, 'Page')` from `src/lib/title.ts`. Never hard-code a domain, name, currency or unit.
- Prices are integers in the currency's minor unit (`purchase_price_minor`); use `formatMoney`/`moneyInput`/`optionalMoney` with the configured currency. Number inputs go through `parseDecimal` (accepts `2.5` and `2,5`).

## Commands

- `pnpm services:up && pnpm db:migrate && pnpm dev`
- `pnpm check` (lint + format check + types), `pnpm format`
- `pnpm test` (add `TEST_DATABASE_URL=…` for the Postgres tests)
- `pnpm build && pnpm test:e2e` (Docker required; uses its own Postgres/Electric)
- After schema changes: `pnpm db:generate`, and commit the new folder in `drizzle/`.
