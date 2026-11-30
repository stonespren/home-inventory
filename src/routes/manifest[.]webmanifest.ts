import { createFileRoute } from '@tanstack/solid-router'
import { env } from '~/server/env'

// Generated so the installed app carries this install's APP_NAME.
export const Route = createFileRoute('/manifest.webmanifest')({
  server: {
    handlers: {
      GET: () => {
        const name = env().APP_NAME
        const manifest = {
          name,
          short_name: name.length > 12 ? 'Inventory' : name,
          description: 'Where everything is, and how much of it there is.',
          start_url: '/dashboard',
          scope: '/',
          display: 'standalone',
          background_color: '#f6f5f2',
          theme_color: '#0f766e',
          icons: [
            { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' },
            { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
            {
              src: '/icon-maskable-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
          shortcuts: [
            { name: 'Scan', url: '/scan' },
            { name: 'Add item', url: '/items/new' },
          ],
        }
        return new Response(JSON.stringify(manifest), {
          headers: { 'content-type': 'application/manifest+json', 'cache-control': 'no-cache' },
        })
      },
    },
  },
})
