import { Dialog as K } from '@kobalte/core/dialog'
import type { JSX } from '@solidjs/web'
import { X } from 'lucide'
import { Show } from 'solid-js'
import { Icon } from '../Icon'

export function Dialog(props: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  children: JSX.Element
  size?: 'sm' | 'md' | 'lg'
}) {
  return (
    <K open={props.open} onOpenChange={props.onOpenChange}>
      <K.Portal>
        <K.Overlay class="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px]" />
        <div class="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
          <K.Content
            class={[
              'card max-h-[90dvh] w-full overflow-y-auto rounded-b-none p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-xl sm:rounded-xl sm:pb-5',
              {
                'sm:max-w-sm': props.size === 'sm',
                'sm:max-w-lg': !props.size || props.size === 'md',
                'sm:max-w-3xl': props.size === 'lg',
              },
            ]}
          >
            <div class="mb-4 flex items-start justify-between gap-4">
              <div>
                <K.Title class="text-lg font-semibold">{props.title}</K.Title>
                <Show when={props.description}>
                  <K.Description class="mt-1 text-sm text-muted">{props.description}</K.Description>
                </Show>
              </div>
              <K.CloseButton class="btn btn-ghost btn-icon -m-2" aria-label="Close">
                <Icon icon={X} />
              </K.CloseButton>
            </div>
            {props.children}
          </K.Content>
        </div>
      </K.Portal>
    </K>
  )
}

export function ConfirmDialog(props: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  confirmLabel: string
  danger?: boolean
  onConfirm: () => void
}) {
  return (
    <Dialog
      open={props.open}
      onOpenChange={props.onOpenChange}
      title={props.title}
      description={props.description}
      size="sm"
    >
      <div class="flex justify-end gap-2">
        <button type="button" class="btn" onClick={() => props.onOpenChange(false)}>
          Cancel
        </button>
        <button
          type="button"
          class={['btn', props.danger ? 'btn-danger' : 'btn-primary']}
          onClick={() => {
            props.onOpenChange(false)
            props.onConfirm()
          }}
        >
          {props.confirmLabel}
        </button>
      </div>
    </Dialog>
  )
}
