import { Link } from '@tanstack/solid-router'
import type { JSX } from '@solidjs/web'

export function NotFound(props: { children?: JSX.Element }) {
  return (
    <div class="mx-auto max-w-md space-y-4 px-4 py-16 text-center">
      <h1 class="text-2xl font-semibold">Not found</h1>
      <p class="text-muted">{props.children ?? "That page doesn't exist."}</p>
      <Link to="/" class="btn btn-primary">
        Go home
      </Link>
    </div>
  )
}
