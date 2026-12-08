/// <reference types="vite/client" />
import type { JSX } from '@solidjs/web'
import { createRootRoute, HeadContent, Outlet, Scripts } from '@tanstack/solid-router'
import { Loading } from 'solid-js'
import { getAppStatus } from '~/functions/session'
import { appName } from '~/lib/title'
import appCss from '~/styles/app.css?url'

// Applies the saved theme (or the OS preference) before first paint.
const themeScript = `(() => {
  try {
    const pref = localStorage.getItem('theme') || 'system'
    const dark = pref === 'dark' || (pref === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
    document.documentElement.classList.toggle('dark', dark)
  } catch {}
})()`

export const Route = createRootRoute({
  beforeLoad: async () => ({ status: await getAppStatus() }),
  head: ({ match }) => {
    const name = appName(match.context)
    return {
      meta: [
        { charSet: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        ...(name ? [{ title: name }, { name: 'apple-mobile-web-app-title', content: name }] : []),
        {
          name: 'description',
          content: 'Where everything in the house is, and how much of it there is.',
        },
        { name: 'theme-color', content: '#0f766e' },
        { name: 'mobile-web-app-capable', content: 'yes' },
        // Still needed for standalone mode on iOS before 16.4.
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-status-bar-style', content: 'default' },
      ],
      links: [
        { rel: 'stylesheet', href: appCss },
        { rel: 'manifest', href: '/manifest.webmanifest' },
        { rel: 'icon', href: '/icon.svg', type: 'image/svg+xml' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
      ],
    }
  },
  shellComponent: RootDocument,
  component: () => <Outlet />,
})

function RootDocument(props: { children: JSX.Element }) {
  return (
    <html lang="en">
      <head>
        <script innerHTML={themeScript} />
        <HeadContent />
      </head>
      <body>
        <Loading>{props.children}</Loading>
        <Scripts />
      </body>
    </html>
  )
}
