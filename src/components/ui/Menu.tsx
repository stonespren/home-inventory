import { DropdownMenu } from '@kobalte/core/dropdown-menu'
import { EllipsisVertical, type IconNode } from 'lucide'
import { For } from 'solid-js'
import { Icon } from '../Icon'

export type MenuAction = { label: string; icon: IconNode; onSelect: () => void; danger?: boolean }

/** "⋮" overflow menu for page actions. */
export function ActionMenu(props: { actions: MenuAction[]; label?: string }) {
  return (
    <DropdownMenu placement="bottom-end">
      <DropdownMenu.Trigger
        class="btn btn-ghost btn-icon"
        aria-label={props.label ?? 'More actions'}
      >
        <Icon icon={EllipsisVertical} />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content class="card z-50 min-w-48 p-1 shadow-lg outline-none">
          <For each={props.actions}>
            {(action) => (
              <DropdownMenu.Item
                class={[
                  'flex cursor-default items-center gap-3 rounded-md px-3 py-2.5 text-sm outline-none select-none data-[highlighted]:bg-surface-2',
                  { 'text-danger': action.danger },
                ]}
                onSelect={() => action.onSelect()}
              >
                <Icon icon={action.icon} class="size-4" />
                {action.label}
              </DropdownMenu.Item>
            )}
          </For>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu>
  )
}
