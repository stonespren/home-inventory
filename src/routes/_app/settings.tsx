import { createFileRoute } from '@tanstack/solid-router'
import { KeyRound, LogOut, Shield, Trash2, UserPlus } from 'lucide'
import { createMemo, createSignal, For, Loading, onSettled, refresh, Show } from 'solid-js'
import { z } from 'zod'
import { Icon } from '~/components/Icon'
import { Page, PageHeader, Section } from '~/components/PageHeader'
import { TAG_SWATCHES } from '~/components/Tags'
import { ConfirmDialog, Dialog } from '~/components/ui/Dialog'
import { FormError, TextInput } from '~/components/ui/Field'
import { ActionMenu } from '~/components/ui/Menu'
import { reportFailure, toast } from '~/components/ui/toast'
import {
  inviteUser,
  listUsers,
  removeUser,
  resetUserPassword,
  setUserRole,
  type UserSummary,
} from '~/functions/users'
import { authClient } from '~/lib/auth-client'
import { db, resetCollections } from '~/lib/collections'
import { createForm } from '~/lib/form'
import { useTagIndex } from '~/lib/queries'
import { TAG_COLORS, type TagRow } from '~/lib/schemas'
import { applyTheme, getThemePreference, type ThemePreference, watchSystemTheme } from '~/lib/theme'
import { title } from '~/lib/title'

export const Route = createFileRoute('/_app/settings')({
  head: ({ match }) => title(match.context, 'Settings'),
  component: SettingsPage,
})

function SettingsPage() {
  const context = Route.useRouteContext()
  const [theme, setTheme] = createSignal<ThemePreference>(getThemePreference())
  onSettled(() => watchSystemTheme())

  const signOut = async () => {
    // Stop syncing while the session is still valid, so no sync request runs
    // (and fails with 401) after it ends.
    await resetCollections()
    try {
      const { error } = await authClient.signOut()
      if (error) throw new Error(error.message ?? 'Could not sign out')
    } catch (error) {
      reportFailure('sign out')(error)
      return
    }
    window.location.assign('/login')
  }

  return (
    <Page>
      <PageHeader title="Settings" />

      <Section title="Appearance">
        <div
          role="group"
          aria-label="Theme"
          class="inline-flex rounded-lg border border-line bg-surface p-1"
        >
          <For
            each={
              [
                ['system', 'System'],
                ['light', 'Light'],
                ['dark', 'Dark'],
              ] as const
            }
          >
            {([value, label]) => (
              <button
                type="button"
                aria-pressed={theme() === value ? 'true' : 'false'}
                class="rounded-md px-4 py-1.5 text-sm text-muted aria-pressed:bg-accent aria-pressed:text-accent-ink"
                onClick={() => {
                  setTheme(value)
                  applyTheme(value)
                }}
              >
                {label}
              </button>
            )}
          </For>
        </div>
      </Section>

      <Section title="Your account">
        <div class="card flex flex-wrap items-center justify-between gap-3 p-4">
          <div class="min-w-0">
            <div class="font-medium">{context().user.name}</div>
            <div class="truncate text-sm text-muted">
              {context().user.email} · {context().user.role === 'admin' ? 'Admin' : 'Member'}
            </div>
          </div>
          <div class="flex gap-2">
            <ChangePassword />
            <button type="button" class="btn" onClick={signOut}>
              <Icon icon={LogOut} class="size-4" />
              Sign out
            </button>
          </div>
        </div>
      </Section>

      <Loading fallback={<div class="mt-6 h-32 animate-pulse rounded-xl bg-surface-2" />}>
        <People currentUserId={context().user.id} isAdmin={context().user.role === 'admin'} />
      </Loading>

      <Tags />

      <Section title="About">
        <div class="card space-y-1 p-4 text-sm text-muted">
          <p>
            QR labels link to <span class="font-mono text-ink">{context().appUrl}</span>. Change it
            with the <code class="font-mono">APP_URL</code> setting if phones can't open that
            address.
          </p>
        </div>
      </Section>
    </Page>
  )
}

function ChangePassword() {
  const [open, setOpen] = createSignal(false)
  const form = createForm({
    schema: z.object({
      current: z.string().min(1, 'Enter your current password'),
      next: z.string().min(8, 'Use at least 8 characters'),
    }),
    defaultValues: { current: '', next: '' },
    onSubmit: async ({ current, next }) => {
      const { error } = await authClient.changePassword({
        currentPassword: current,
        newPassword: next,
        revokeOtherSessions: true,
      })
      if (error) throw new Error(error.message ?? 'Could not change password')
      setOpen(false)
      form.reset()
      toast.success('Password changed', 'Other devices were signed out.')
    },
  })
  return (
    <>
      <button type="button" class="btn" onClick={() => setOpen(true)}>
        <Icon icon={KeyRound} class="size-4" />
        Password
      </button>
      <Dialog open={open()} onOpenChange={setOpen} title="Change password" size="sm">
        <form class="space-y-4" onSubmit={(e) => form.submit(e)} novalidate>
          <TextInput
            field={form.field('current')}
            label="Current password"
            type="password"
            autocomplete="current-password"
          />
          <TextInput
            field={form.field('next')}
            label="New password"
            type="password"
            autocomplete="new-password"
          />
          <FormError message={form.submitError()} />
          <button type="submit" class="btn btn-primary w-full" disabled={form.isSubmitting()}>
            Change password
          </button>
        </form>
      </Dialog>
    </>
  )
}

function People(props: { currentUserId: string; isAdmin: boolean }) {
  const users = createMemo(() => listUsers())
  const [inviting, setInviting] = createSignal(false)
  const [resetting, setResetting] = createSignal<UserSummary | null>(null)
  const [removing, setRemoving] = createSignal<UserSummary | null>(null)

  const act = async (fn: () => Promise<unknown>, done: string) => {
    try {
      await fn()
      refresh(users)
      toast.success(done)
    } catch (error) {
      toast.error('That didn’t work', error instanceof Error ? error.message : String(error))
    }
  }

  return (
    <Section
      title="Household"
      actions={
        <Show when={props.isAdmin}>
          <button type="button" class="btn" onClick={() => setInviting(true)}>
            <Icon icon={UserPlus} class="size-4" />
            Add person
          </button>
        </Show>
      }
    >
      <ul class="card divide-y divide-line">
        <For each={users()}>
          {(user) => (
            <li class="flex items-center gap-3 px-3 py-2.5">
              <div class="min-w-0 flex-1">
                <div class="truncate font-medium">
                  {user.name}
                  <Show when={user.id === props.currentUserId}>
                    <span class="text-muted"> (you)</span>
                  </Show>
                </div>
                <div class="truncate text-xs text-muted">{user.email}</div>
              </div>
              <span
                class={[
                  'chip',
                  user.role === 'admin' ? 'bg-accent-soft text-accent' : 'bg-surface-2 text-muted',
                ]}
              >
                {user.role === 'admin' ? 'Admin' : 'Member'}
              </span>
              <Show when={props.isAdmin && user.id !== props.currentUserId}>
                <ActionMenu
                  label={`Manage ${user.name}`}
                  actions={[
                    {
                      label: user.role === 'admin' ? 'Make member' : 'Make admin',
                      icon: Shield,
                      onSelect: () =>
                        act(
                          () =>
                            setUserRole({
                              data: {
                                userId: user.id,
                                role: user.role === 'admin' ? 'member' : 'admin',
                              },
                            }),
                          'Role updated',
                        ),
                    },
                    {
                      label: 'Set new password',
                      icon: KeyRound,
                      onSelect: () => setResetting(user),
                    },
                    {
                      label: 'Remove',
                      icon: Trash2,
                      danger: true,
                      onSelect: () => setRemoving(user),
                    },
                  ]}
                />
              </Show>
            </li>
          )}
        </For>
      </ul>

      <InviteDialog open={inviting()} onOpenChange={setInviting} onDone={() => refresh(users)} />

      <Dialog
        open={resetting() !== null}
        onOpenChange={(open) => !open && setResetting(null)}
        title={`New password for ${resetting()?.name ?? ''}`}
        description="Share it with them; they can change it in Settings."
        size="sm"
      >
        <ResetPasswordForm
          onSubmit={async (password) => {
            const user = resetting()!
            await resetUserPassword({ data: { userId: user.id, newPassword: password } })
            setResetting(null)
            toast.success('Password updated')
          }}
        />
      </Dialog>

      <ConfirmDialog
        open={removing() !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={`Remove ${removing()?.name ?? ''}?`}
        description="They will be signed out and can no longer open the inventory. Items they added stay."
        confirmLabel="Remove"
        danger
        onConfirm={() => {
          const user = removing()!
          setRemoving(null)
          void act(() => removeUser({ data: { userId: user.id } }), `${user.name} removed`)
        }}
      />
    </Section>
  )
}

function InviteDialog(props: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onDone: () => void
}) {
  const form = createForm({
    schema: z.object({
      name: z.string().trim().min(1, 'Enter their name'),
      email: z.email('Enter an email address'),
      password: z.string().min(8, 'Use at least 8 characters'),
      admin: z.boolean(),
    }),
    defaultValues: { name: '', email: '', password: '', admin: false },
    onSubmit: async ({ admin, ...rest }) => {
      await inviteUser({ data: { ...rest, role: admin ? 'admin' : 'member' } })
      props.onOpenChange(false)
      form.reset()
      props.onDone()
      toast.success(`${rest.name} can now sign in`)
    },
  })
  const admin = form.field('admin')
  return (
    <Dialog
      open={props.open}
      onOpenChange={props.onOpenChange}
      title="Add a person"
      description="Choose a starting password and share it with them."
      size="sm"
    >
      <form class="space-y-4" onSubmit={(e) => form.submit(e)} novalidate>
        <TextInput field={form.field('name')} label="Name" autocomplete="off" />
        <TextInput field={form.field('email')} label="Email" type="email" autocomplete="off" />
        <TextInput
          field={form.field('password')}
          label="Starting password"
          type="text"
          autocomplete="off"
        />
        <label class="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            class="size-4 accent-accent"
            checked={admin.value()}
            onChange={(e) => admin.setValue(e.currentTarget.checked)}
          />
          Admin (can add and remove people)
        </label>
        <FormError message={form.submitError()} />
        <button type="submit" class="btn btn-primary w-full" disabled={form.isSubmitting()}>
          Add person
        </button>
      </form>
    </Dialog>
  )
}

function ResetPasswordForm(props: { onSubmit: (password: string) => Promise<void> }) {
  const form = createForm({
    schema: z.object({ password: z.string().min(8, 'Use at least 8 characters') }),
    defaultValues: { password: '' },
    onSubmit: ({ password }) => props.onSubmit(password),
  })
  return (
    <form class="space-y-4" onSubmit={(e) => form.submit(e)} novalidate>
      <TextInput
        field={form.field('password')}
        label="New password"
        type="text"
        autocomplete="off"
      />
      <FormError message={form.submitError()} />
      <button type="submit" class="btn btn-primary w-full" disabled={form.isSubmitting()}>
        Set password
      </button>
    </form>
  )
}

function Tags() {
  const tags = useTagIndex()
  const [deleting, setDeleting] = createSignal<TagRow | null>(null)

  const rename = (tag: TagRow, name: string) => {
    const trimmed = name.trim()
    if (!trimmed || trimmed === tag.name) return
    db()
      .tags.update(tag.id, (d) => {
        d.name = trimmed
      })
      .when('settled')
      .catch(reportFailure('rename the tag'))
  }
  const recolor = (tag: TagRow) => {
    const next = TAG_COLORS[(TAG_COLORS.indexOf(tag.color) + 1) % TAG_COLORS.length]!
    db()
      .tags.update(tag.id, (d) => {
        d.color = next
      })
      .when('settled')
      .catch(reportFailure('change the colour'))
  }

  return (
    <Section title="Tags">
      <Show
        when={tags().all.length > 0}
        fallback={<p class="text-sm text-muted">Add tags from any item's page.</p>}
      >
        <ul class="card divide-y divide-line">
          <For each={tags().all}>
            {(tag) => (
              <li class="flex items-center gap-2 px-3 py-2">
                <button
                  type="button"
                  class={[
                    'size-5 shrink-0 rounded-full ring-2 ring-surface ring-offset-2 ring-offset-line',
                    TAG_SWATCHES[tag.color],
                  ]}
                  aria-label={`Change colour of ${tag.name}`}
                  onClick={() => recolor(tag)}
                />
                <input
                  class="input min-h-9 border-transparent bg-transparent shadow-none hover:border-line"
                  aria-label="Tag name"
                  value={tag.name}
                  maxlength={60}
                  onChange={(e) => rename(tag, e.currentTarget.value)}
                />
                <span class="shrink-0 text-xs text-muted">{tags().itemIdsFor(tag.id).size}</span>
                <button
                  type="button"
                  class="btn btn-ghost btn-icon shrink-0"
                  aria-label={`Delete ${tag.name}`}
                  onClick={() => setDeleting(tag)}
                >
                  <Icon icon={Trash2} class="size-4" />
                </button>
              </li>
            )}
          </For>
        </ul>
      </Show>
      <ConfirmDialog
        open={deleting() !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Delete tag “${deleting()?.name ?? ''}”?`}
        description="It's removed from every item. The items themselves stay."
        confirmLabel="Delete tag"
        danger
        onConfirm={() => {
          const tag = deleting()!
          setDeleting(null)
          db().tags.delete(tag.id).when('settled').catch(reportFailure('delete the tag'))
        }}
      />
    </Section>
  )
}
