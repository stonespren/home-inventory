import { Combobox } from '@kobalte/core/combobox'
import { Check, ChevronsUpDown } from 'lucide'
import { createMemo, Show } from 'solid-js'
import type { LocationIndex } from '~/lib/queries'
import { Icon } from './Icon'

type Option = { id: string | null; label: string; depth: number }

const NONE: Option = { id: null, label: 'No location', depth: 0 }

/**
 * Searchable picker over every location, labelled with its full path.
 * `exclude` hides a location and everything inside it (used when moving a
 * location, which can't go inside itself).
 */
export function LocationPicker(props: {
  index: LocationIndex
  value: string | null
  onChange: (id: string | null) => void
  label?: string
  exclude?: string
  allowNone?: boolean
}) {
  const options = createMemo(() => {
    const excluded = props.exclude ? props.index.descendantIds(props.exclude) : new Set<string>()
    const out: Option[] = props.allowNone === false ? [] : [NONE]
    const walk = (parent: string | null, depth: number) => {
      for (const loc of props.index.children.get(parent) ?? []) {
        if (excluded.has(loc.id)) continue
        out.push({ id: loc.id, label: props.index.label(loc.id), depth })
        walk(loc.id, depth + 1)
      }
    }
    walk(null, 0)
    return out
  })
  const selected = () =>
    options().find((o) => o.id === props.value) ?? (props.allowNone === false ? undefined : NONE)

  return (
    <Combobox<Option>
      options={options()}
      optionValue={(o) => o.id ?? ''}
      optionTextValue="label"
      optionLabel="label"
      value={selected()}
      onChange={(o) => props.onChange(o?.id ?? null)}
      placeholder="Search locations…"
      triggerMode="focus"
      itemComponent={(p) => (
        <Combobox.Item
          item={p.item}
          class="flex cursor-default items-center justify-between gap-2 rounded-md px-3 py-2 text-sm outline-none data-[highlighted]:bg-surface-2"
        >
          <Combobox.ItemLabel class="min-w-0 truncate">{p.item.rawValue.label}</Combobox.ItemLabel>
          <Combobox.ItemIndicator>
            <Icon icon={Check} class="size-4 text-accent" />
          </Combobox.ItemIndicator>
        </Combobox.Item>
      )}
    >
      <Show when={props.label}>
        <Combobox.Label class="label">{props.label}</Combobox.Label>
      </Show>
      <Combobox.Control class="relative">
        <Combobox.Input class="input pr-10" />
        <Combobox.Trigger
          class="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted"
          aria-label="Show locations"
        >
          <Combobox.Icon>
            <Icon icon={ChevronsUpDown} class="size-4" />
          </Combobox.Icon>
        </Combobox.Trigger>
      </Combobox.Control>
      <Combobox.Portal>
        <Combobox.Content class="card z-[60] max-h-72 overflow-y-auto p-1 shadow-lg">
          <Combobox.Listbox class="outline-none" />
        </Combobox.Content>
      </Combobox.Portal>
    </Combobox>
  )
}
