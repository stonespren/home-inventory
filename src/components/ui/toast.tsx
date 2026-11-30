import { Toast, toaster } from '@kobalte/core/toast'
import { CircleAlert, CircleCheck, X } from 'lucide'
import { Icon } from '../Icon'

function show(kind: 'success' | 'error', title: string, description?: string) {
  return toaster.show((props) => (
    <Toast
      toastId={props.toastId}
      class={[
        'card flex items-start gap-3 p-3 shadow-lg data-[closed]:animate-out data-[opened]:animate-in',
        kind === 'error' ? 'border-danger/40' : 'border-line',
      ]}
    >
      <Icon
        icon={kind === 'error' ? CircleAlert : CircleCheck}
        class={kind === 'error' ? 'text-danger' : 'text-accent'}
      />
      <div class="min-w-0 flex-1">
        <Toast.Title class="text-sm font-medium">{title}</Toast.Title>
        {description ? (
          <Toast.Description class="text-sm text-muted">{description}</Toast.Description>
        ) : null}
      </div>
      <Toast.CloseButton class="btn btn-ghost -m-1 size-8 px-0" aria-label="Dismiss">
        <Icon icon={X} class="size-4" />
      </Toast.CloseButton>
    </Toast>
  ))
}

export const toast = {
  success: (title: string, description?: string) => show('success', title, description),
  error: (title: string, description?: string) => show('error', title, description),
}

/** Show a toast for a failed optimistic mutation (TanStack DB transaction). */
export function reportFailure(action: string) {
  return (error: unknown) =>
    toast.error(`Couldn't ${action}`, error instanceof Error ? error.message : String(error))
}

export function ToastRegion() {
  return (
    <Toast.Region duration={4000} swipeDirection="right">
      <Toast.List class="fixed right-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-50 flex w-full max-w-sm flex-col gap-2 p-4 outline-none md:bottom-0" />
    </Toast.Region>
  )
}
