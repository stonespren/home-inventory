import { createCsrfMiddleware, createStart } from '@tanstack/solid-start'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

// Reject cross-site writes (server functions, uploads, auth POSTs). Reads are
// left alone so links opened from a scanned QR code (Sec-Fetch-Site: none) work.
// The configured APP_URL is trusted as well as the request's own origin, which
// matters behind a TLS-terminating reverse proxy.
export const startInstance = createStart(() => ({
  requestMiddleware: [
    createCsrfMiddleware({
      filter: ({ request }) => !SAFE_METHODS.has(request.method),
      origin: (value, { request }) => {
        const allowed = [new URL(request.url).origin]
        if (process.env.APP_URL) allowed.push(new URL(process.env.APP_URL).origin)
        return allowed.includes(value)
      },
    }),
  ],
}))
