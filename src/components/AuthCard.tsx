import type { JSX } from '@solidjs/web'

export function AuthCard(props: { title: string; subtitle: string; children: JSX.Element }) {
  return (
    <main class="flex min-h-dvh items-center justify-center px-4 py-10">
      <div class="w-full max-w-sm">
        <div class="mb-6 flex items-center gap-3">
          <img src="/icon.svg" alt="" class="size-10" />
          <div>
            <p class="text-sm text-muted">{props.subtitle}</p>
            <h1 class="text-xl font-semibold">{props.title}</h1>
          </div>
        </div>
        <div class="card p-5">{props.children}</div>
      </div>
    </main>
  )
}
