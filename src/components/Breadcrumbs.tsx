import { Link } from '@tanstack/solid-router'
import { ChevronRight, MapPin } from 'lucide'
import { For, Show } from 'solid-js'
import type { LocationRow } from '~/lib/schemas'
import { Icon } from './Icon'

/** Root-first trail of locations, each linking to its page. */
export function Breadcrumbs(props: { path: LocationRow[]; emptyLabel?: string }) {
  return (
    <nav
      aria-label="Location"
      class="flex flex-wrap items-center gap-x-1 gap-y-0.5 text-sm text-muted"
    >
      <Icon icon={MapPin} class="size-4" />
      <Show
        when={props.path.length > 0}
        fallback={<span>{props.emptyLabel ?? 'No location'}</span>}
      >
        <For each={props.path}>
          {(loc, i) => (
            <>
              <Show when={i() > 0}>
                <Icon icon={ChevronRight} class="size-3.5 opacity-60" />
              </Show>
              <Link to="/l/$id" params={{ id: loc.id }} class="hover:text-ink hover:underline">
                {loc.name}
              </Link>
            </>
          )}
        </For>
      </Show>
    </nav>
  )
}
