import { createFileRoute, redirect } from '@tanstack/solid-router'
import { z } from 'zod'
import { AuthCard } from '~/components/AuthCard'
import { FormError, TextInput } from '~/components/ui/Field'
import { authClient } from '~/lib/auth-client'
import { createForm } from '~/lib/form'
import { safeRedirect } from '~/lib/redirect'
import { title } from '~/lib/title'

const searchSchema = z.object({ redirect: z.string().optional().catch(undefined) })

export const Route = createFileRoute('/login')({
  validateSearch: searchSchema,
  beforeLoad: ({ context, search }) => {
    if (context.status.needsSetup) throw redirect({ to: '/setup' })
    if (context.status.user) throw redirect({ href: safeRedirect(search.redirect) })
  },
  head: ({ match }) => title(match.context, 'Sign in'),
  component: LoginPage,
})

function LoginPage() {
  const search = Route.useSearch()
  const form = createForm({
    schema: z.object({
      email: z.email('Enter your email address'),
      password: z.string().min(1, 'Enter your password'),
    }),
    defaultValues: { email: '', password: '' },
    onSubmit: async (values) => {
      const { error } = await authClient.signIn.email(values)
      if (error) throw new Error(error.message ?? 'Could not sign in')
      // Full navigation so the root re-reads the session.
      window.location.assign(safeRedirect(search().redirect))
    },
  })

  return (
    <AuthCard title="Sign in" subtitle={Route.useRouteContext()().status.appName}>
      <form class="space-y-4" onSubmit={(e) => form.submit(e)} novalidate>
        <TextInput
          field={form.field('email')}
          label="Email"
          type="email"
          autocomplete="email"
          autofocus
        />
        <TextInput
          field={form.field('password')}
          label="Password"
          type="password"
          autocomplete="current-password"
        />
        <FormError message={form.submitError()} />
        <button type="submit" class="btn btn-primary w-full" disabled={form.isSubmitting()}>
          {form.isSubmitting() ? 'Signing in…' : 'Sign in'}
        </button>
        <p class="text-center text-xs text-muted">Ask a household admin for an account.</p>
      </form>
    </AuthCard>
  )
}
