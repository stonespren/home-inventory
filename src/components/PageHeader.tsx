import type { JSX } from '@solidjs/web'
import { useCanGoBack, useRouter } from '@tanstack/solid-router'
import { ArrowLeft } from 'lucide'
import { Show } from 'solid-js'
import { Icon } from './Icon'

export function PageHeader(props: {
  title: JSX.Element
  eyebrow?: JSX.Element
  back?: boolean
  actions?: JSX.Element
}) {
  const router = useRouter()
  const canGoBack = useCanGoBack()
  return (
    <header class="mb-5 flex items-start gap-2">
      <Show when={props.back}>
        <button
          type="button"
          class="btn btn-ghost btn-icon -ml-2 shrink-0"
          aria-label="Back"
          onClick={() =>
            canGoBack() ? router.history.back() : router.navigate({ to: '/dashboard' })
          }
        >
          <Icon icon={ArrowLeft} />
        </button>
      </Show>
      <div class="min-w-0 flex-1 pt-1.5">
        <Show when={props.eyebrow}>
          <div class="mb-1 text-sm text-muted">{props.eyebrow}</div>
        </Show>
        <h1 class="text-2xl leading-tight font-semibold break-words">{props.title}</h1>
      </div>
      <Show when={props.actions}>
        <div class="flex shrink-0 items-center gap-1">{props.actions}</div>
      </Show>
    </header>
  )
}

export function Page(props: { children: JSX.Element; wide?: boolean }) {
  return (
    <div class={['mx-auto px-4 py-5', props.wide ? 'max-w-5xl' : 'max-w-3xl']}>
      {props.children}
    </div>
  )
}

export function Section(props: { title: string; actions?: JSX.Element; children: JSX.Element }) {
  return (
    <section class="mt-6">
      <div class="mb-2 flex items-center justify-between gap-2">
        <h2 class="text-sm font-semibold tracking-wide text-muted uppercase">{props.title}</h2>
        {props.actions}
      </div>
      {props.children}
    </section>
  )
}

export function EmptyState(props: { children: JSX.Element }) {
  return (
    <div class="rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">
      {props.children}
    </div>
  )
}
