import { type ErrorComponentProps, Link, useRouter } from '@tanstack/solid-router'

export function DefaultCatchBoundary(props: ErrorComponentProps) {
  const router = useRouter()
  return (
    <div class="mx-auto max-w-md space-y-4 px-4 py-16 text-center">
      <h1 class="text-2xl font-semibold">Something went wrong</h1>
      <p class="break-words text-muted">{props.error.message}</p>
      <div class="flex justify-center gap-2">
        <button type="button" class="btn" onClick={() => router.invalidate()}>
          Try again
        </button>
        <Link to="/" class="btn btn-primary">
          Go home
        </Link>
      </div>
    </div>
  )
}
