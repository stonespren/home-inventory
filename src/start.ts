import { createCsrfMiddleware, createStart } from '@tanstack/solid-start'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

// Reject cross-site writes (server functions, uploads, auth POSTs). Reads are
// left alone so links opened from a scanned QR code (Sec-Fetch-Site: none) work.
// APP_URL and TRUSTED_ORIGINS are trusted as well as the request's own origin,
// which matters behind a TLS-terminating reverse proxy.
export const startInstance = createStart(() => ({
  requestMiddleware: [
    createCsrfMiddleware({
      filter: ({ request }) => !SAFE_METHODS.has(request.method),
      origin: (value, { request }) => {
        const configured = [process.env.APP_URL, ...(process.env.TRUSTED_ORIGINS ?? '').split(',')]
        const allowed = [new URL(request.url).origin]
        for (const url of configured) {
          try {
            if (url?.trim()) allowed.push(new URL(url.trim()).origin)
          } catch {
            // invalid entries are reported by env validation
          }
        }
        return allowed.includes(value)
      },
    }),
  ],
}))
