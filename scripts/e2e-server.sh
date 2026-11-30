#!/usr/bin/env sh
# Used by Playwright: recreate throwaway Postgres + Electric, then serve the
# production build against them. Electric caches shapes, so both are recreated
# together rather than resetting the database underneath it.
set -eu
export PG_PORT="${E2E_PG_PORT:-5433}" ELECTRIC_PORT="${E2E_ELECTRIC_PORT:-3012}"
compose="docker compose -p home-inventory-e2e -f docker-compose.dev.yml"
$compose down -v --remove-orphans >/dev/null 2>&1 || true
$compose up -d --wait
rm -rf test-results/photos
exec node scripts/start.mjs
