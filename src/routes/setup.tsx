import { createFileRoute, redirect } from '@tanstack/solid-router'
import { z } from 'zod'
import { AuthCard } from '~/components/AuthCard'
import { FormError, TextInput } from '~/components/ui/Field'
import { createFirstAdmin } from '~/functions/users'
import { createForm } from '~/lib/form'
import { title } from '~/lib/title'

export const Route = createFileRoute('/setup')({
  beforeLoad: ({ context }) => {
    if (!context.status.needsSetup) throw redirect({ to: '/' })
  },
  head: ({ match }) => title(match.context, 'Set up'),
  component: SetupPage,
})

function SetupPage() {
  const form = createForm({
    schema: z
      .object({
        name: z.string().trim().min(1, 'Enter your name'),
        email: z.email('Enter an email address'),
        password: z.string().min(8, 'Use at least 8 characters'),
        confirm: z.string(),
      })
      .refine((v) => v.password === v.confirm, {
        path: ['confirm'],
        message: "Passwords don't match",
      }),
    defaultValues: { name: '', email: '', password: '', confirm: '' },
    onSubmit: async ({ name, email, password }) => {
      await createFirstAdmin({ data: { name, email, password } })
      window.location.assign('/dashboard')
    },
  })

  return (
    <AuthCard
      title="Create the admin account"
      subtitle={`Welcome to ${Route.useRouteContext()().status.appName}`}
    >
      <form class="space-y-4" onSubmit={(e) => form.submit(e)} novalidate>
        <p class="text-sm text-muted">
          This first account can invite the rest of the household from Settings.
        </p>
        <TextInput field={form.field('name')} label="Your name" autocomplete="name" autofocus />
        <TextInput field={form.field('email')} label="Email" type="email" autocomplete="email" />
        <TextInput
          field={form.field('password')}
          label="Password"
          type="password"
          autocomplete="new-password"
        />
        <TextInput
          field={form.field('confirm')}
          label="Confirm password"
          type="password"
          autocomplete="new-password"
        />
        <FormError message={form.submitError()} />
        <button type="submit" class="btn btn-primary w-full" disabled={form.isSubmitting()}>
          {form.isSubmitting() ? 'Creating…' : 'Create account'}
        </button>
      </form>
    </AuthCard>
  )
}
