import { createFileRoute, redirect } from '@tanstack/solid-router'

export const Route = createFileRoute('/')({
  beforeLoad: ({ context }) => {
    if (context.status.needsSetup) throw redirect({ to: '/setup' })
    if (!context.status.user) throw redirect({ to: '/login' })
    throw redirect({ to: '/dashboard' })
  },
})
