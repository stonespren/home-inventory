# Home Inventory

A self-hosted app that keeps track of where everything in the house is and how much of it you have. It's built for phones: walk around, scan a label, see what's inside.

- **Nested places**: House › Garage › Shelf 2 › Red bin. Every place and item has a breadcrumb trail.
- **QR labels that open the page**: each label encodes the URL of its place or item. Scan the red bin's label to see what's inside it (with a photo of the contents) without taking it off the shelf. Scan Shelf 2's label to see that the red bin is there. Any phone camera works; the in-app scanner works too.
- **Product barcodes**: scan a product to find where you keep it, or add it as a new item with the barcode filled in.
- **Quantities and low stock**: +/- buttons, a "low stock at" threshold, and a dashboard of what's running low.
- **Expiry dates and warranties**: the dashboard lists what's expiring within 30 days and warranties ending within 60.
- **Photos** of items and of what's inside a place, stored on a Docker volume or in any S3-compatible bucket.
- **Tags, purchase price, store, serial numbers** (handy for insurance).
- **Live sync**: changes on one phone show up on every other device immediately.
- **One shared household inventory**: the first account is the admin; admins add the rest of the household. There's no public sign-up.
- Light and dark themes (following the system by default), and it installs as a PWA.

## Deploying with Docker

The stack is three containers: the app, [Electric](https://electric-sql.com) (streams Postgres changes to browsers), and Postgres. Only the app is exposed.

```bash
mkdir home-inventory && cd home-inventory
curl -O https://raw.githubusercontent.com/stonespren/home-inventory/main/docker-compose.yml
curl -o .env https://raw.githubusercontent.com/stonespren/home-inventory/main/.env.example
```

Edit `.env`. Four values are required:

| Variable             |                                                                                                                                                                                         |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `APP_URL`            | The address of your install: your domain, e.g. `https://inventory.example.com` (or `http://192.168.1.20:3000` on a LAN). Every printed QR label links here, so pick one that will last. |
| `BETTER_AUTH_SECRET` | `openssl rand -hex 32`                                                                                                                                                                  |
| `ELECTRIC_SECRET`    | `openssl rand -hex 32`                                                                                                                                                                  |
| `POSTGRES_PASSWORD`  | `openssl rand -hex 32`                                                                                                                                                                  |

Optional settings:

| Variable                                 | Default                                        |                                                                                                                                              |
| ---------------------------------------- | ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `APP_NAME`                               | `Home Inventory`                               | Shown in the app, page titles and on the home-screen icon, e.g. `Smith Family Inventory`.                                                    |
| `CURRENCY`                               | `USD`                                          | ISO 4217 code for purchase prices (`EUR`, `GBP`, `JPY`…). Prices are stored in its smallest unit, so set it before entering prices.          |
| `TRUSTED_ORIGINS`                        | none                                           | Other addresses the app is opened on (comma-separated). Sign-in only works from `APP_URL` and these.                                         |
| `PORT` / `BIND_ADDRESS`                  | `3000` / `0.0.0.0`                             | Where the app container listens on the host. Use `BIND_ADDRESS=127.0.0.1` if your reverse proxy is on the same machine.                      |
| `STORAGE_DRIVER`                         | `local`                                        | `local` keeps photos on a Docker volume; `s3` uses any S3-compatible service (AWS S3, R2, B2, MinIO, Garage, RustFS) configured with `S3_*`. |
| `APP_IMAGE` / `APP_VERSION`              | `ghcr.io/stonespren/home-inventory` / `latest` | Image to run, e.g. your fork's image or a pinned version.                                                                                    |
| `IP_ADDRESS_HEADERS` / `TRUSTED_PROXIES` | `x-forwarded-for,x-real-ip` / none             | How sign-in rate limiting finds the visitor's IP behind your proxy.                                                                          |

Dates and numbers are formatted in each viewer's browser language. Number fields accept either `2.5` or `2,5`.

Then start it, and open `APP_URL` to create the admin account:

```bash
docker compose up -d
```

Migrations run automatically when the app starts. To update:

```bash
docker compose pull && docker compose up -d
```

### Put it behind HTTPS

Point your domain at the server and use your reverse proxy (Caddy, Traefik, nginx…) with a TLS certificate. Two things depend on it:

- **Phone cameras only work on HTTPS pages**, so the in-app scanner needs it. (Scanning labels with the phone's own camera app works either way.)
- **Live sync holds 5 long-lived requests.** Over HTTP/1.1, browsers allow about 6 connections per site, so the app can stall. HTTPS with HTTP/2 avoids that.

Caddy example (with `BIND_ADDRESS=127.0.0.1` and `APP_URL=https://inventory.example.com`):

```
inventory.example.com {
	reverse_proxy 127.0.0.1:3000
}
```

The proxy should set `X-Forwarded-For` (all of the above do). Sign-in rate limiting uses it to tell clients apart. If you chain proxies, set `TRUSTED_PROXIES`.

### Changing the address later

Printed labels contain the full address, so changing `APP_URL` would break the labels already printed. If you must move, keep the old address working (for example a redirect at your proxy that keeps the path, from `old.example.com/*` to `new.example.com/*`) and list the old one in `TRUSTED_ORIGINS`. The in-app scanner also recognises labels from any address in `TRUSTED_ORIGINS`.

### Backups

Everything lives in two places:

- **Postgres**: `docker compose exec postgres pg_dump -U inventory inventory > backup.sql`
- **Photos**: the `photos` volume (or your S3 bucket).

The `electric` volume is only a cache; it rebuilds itself.

## Development

Requirements: Node 26+, pnpm 12, Docker.

```bash
pnpm install
cp .env.example .env    # then use the values below for local development
pnpm services:up        # Postgres on :5432 and Electric on :3001
pnpm db:migrate
pnpm dev                # http://localhost:3000
```

Local `.env`:

```
APP_URL=http://localhost:3000
BETTER_AUTH_SECRET=dev-secret-dev-secret-dev-secret-dev-secret
DATABASE_URL=postgres://inventory:inventory@localhost:5432/inventory
ELECTRIC_URL=http://localhost:3001
ELECTRIC_SECRET=dev-electric-secret
STORAGE_DRIVER=local
STORAGE_PATH=./data/photos
```

| Command                       |                                                                                               |
| ----------------------------- | --------------------------------------------------------------------------------------------- |
| `pnpm check`                  | oxlint + oxfmt check + TypeScript                                                             |
| `pnpm format`                 | Format with oxfmt                                                                             |
| `pnpm test`                   | Vitest. Set `TEST_DATABASE_URL` to a database it may wipe to include the Postgres tests.      |
| `pnpm build && pnpm test:e2e` | Playwright against the production build, with its own throwaway Postgres + Electric in Docker |
| `pnpm db:generate`            | Create a migration after changing `src/server/db/schema.ts`                                   |
| `pnpm db:studio`              | Drizzle Studio                                                                                |

CI (`.github/workflows/ci.yml`) runs all of the above. On pushes to `main` and `v*` tags, it publishes a multi-arch (amd64/arm64) image to `ghcr.io/<owner>/<repo>`, so forks publish their own image without changes. Point `APP_IMAGE` at it.

## How it fits together

| Layer               |                                                                                              |
| ------------------- | -------------------------------------------------------------------------------------------- |
| UI                  | [Solid 2](https://solidjs.com), [Kobalte](https://kobalte.dev), Tailwind CSS 4, Lucide icons |
| App framework       | TanStack Start (SSR, server functions, API routes), TanStack Router                          |
| Data in the browser | TanStack DB collections synced by Electric, with optimistic writes                           |
| Forms               | TanStack Form (`@tanstack/form-core`) + Zod 4                                                |
| Server              | Drizzle ORM (v1 RC) on Postgres 17, Better Auth (email/password + admin plugin)              |
| Photos              | sharp (EXIF-rotate, resize, WebP), local disk or S3 via aws4fetch                            |
| Tooling             | pnpm, oxlint, oxfmt, Vitest, Playwright                                                      |

**Reads** stream from Postgres through Electric into TanStack DB collections in the browser. The browser never talks to Electric directly: `/api/electric/:table` checks the session, pins the table, and adds the Electric secret. Pages query those local collections, so they work instantly once synced.

**Writes** are applied optimistically to the local collection. A server function then validates them with Zod, writes in a transaction, and returns the Postgres transaction id. The collection waits for that id to stream back before dropping the optimistic state.

**Ids** are 10-character base32 strings generated in the browser, which keeps QR codes small: `https://inventory.example.com/l/39q61rze1f`.

### Solid 2 compatibility

Solid 2.0 is new, and two TanStack packages don't support it yet. The app includes small adapters on top of the framework-agnostic cores:

- `src/lib/live-query.ts` replaces `@tanstack/solid-db`, which still targets Solid 1.9 (its Solid 2 port is TanStack/db#1728).
- `src/lib/form.ts` replaces `@tanstack/solid-form`, which has no Solid 2 release.

Both keep a similar API, so they can be swapped for the official packages when those ship.

## Project layout

```
src/
  routes/            pages (file-based) and API routes (api/*)
    _app/            signed-in, client-rendered pages: dashboard, places (/l/:id), items (/i/:id), scan, labels, settings
  components/        UI components (Kobalte-based primitives in components/ui)
  functions/         server functions (mutations, users, session)
  lib/               browser + shared code: collections, adapters, schemas, formatting
  server/            server-only: env, db (Drizzle schema/client), auth, storage, images
drizzle/             SQL migrations
scripts/             production entrypoint, migrations, e2e server
tests/               Vitest (unit + Postgres)
e2e/                 Playwright
```
