// Writes the package.json for the Docker runtime image. The server bundle
// (dist/server) inlines everything except these packages, so the image skips
// the build toolchain. Versions are the exact ones installed for the build.
import { readFileSync, writeFileSync } from 'node:fs'

const RUNTIME = [
  'sharp', // native image processing (photo uploads)
  'pg', // Postgres driver
  'drizzle-orm', // migrations on start (scripts/migrate.mjs)
  'srvx', // HTTP server (scripts/start.mjs)
]

const root = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const dependencies = Object.fromEntries(
  RUNTIME.map((name) => {
    const pkg = new URL(`../node_modules/${name}/package.json`, import.meta.url)
    return [name, JSON.parse(readFileSync(pkg, 'utf8')).version]
  }),
)
const out = process.argv[2] ?? 'runtime-package.json'
writeFileSync(
  out,
  JSON.stringify(
    { name: root.name, version: root.version, private: true, type: 'module', dependencies },
    null,
    2,
  ),
)
console.log(`Wrote ${out}:`, dependencies)
