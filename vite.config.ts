import tailwindcss from '@tailwindcss/vite'
import viteSolid from '@solidjs/vite-plugin'
import { tanstackStart } from '@tanstack/solid-start/plugin/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  server: {
    port: 3000,
    host: true,
  },
  resolve: {
    tsconfigPaths: true,
  },
  ssr: {
    // Bundle the server completely so the Docker image needs only the few
    // runtime packages listed in scripts/runtime-deps.mjs (native or
    // Node-only modules that can't be bundled).
    noExternal: true,
    external: ['sharp', 'pg', 'pg-native'],
  },
  plugins: [tailwindcss(), tanstackStart(), viteSolid({ ssr: true })],
})
