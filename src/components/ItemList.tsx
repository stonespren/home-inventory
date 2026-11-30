import { Link } from '@tanstack/solid-router'
import { Package } from 'lucide'
import { For, Show } from 'solid-js'
import { formatQuantity, isLowStock } from '~/lib/format'
import { type LocationIndex, type PhotoIndex, photoUrl, type TagIndex } from '~/lib/queries'
import type { ItemRow } from '~/lib/schemas'
import { Icon } from './Icon'
import { TagList } from './Tags'

export function Thumb(props: { src?: string; icon?: typeof Package }) {
  return (
    <div class="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface-2 text-muted">
      <Show when={props.src} fallback={<Icon icon={props.icon ?? Package} />}>
        <img src={props.src} alt="" loading="lazy" class="size-full object-cover" />
      </Show>
    </div>
  )
}

/** List of items with thumbnail, quantity and (optionally) where they are. */
export function ItemList(props: {
  items: ItemRow[]
  photos: PhotoIndex
  locations?: LocationIndex
  tags?: TagIndex
  /** Hide the location path (e.g. on that location's own page). */
  hideLocation?: boolean
}) {
  return (
    <ul class="card divide-y divide-line overflow-hidden">
      <For each={props.items}>
        {(item) => (
          <li>
            <Link
              to="/i/$id"
              params={{ id: item.id }}
              class="flex items-center gap-3 px-3 py-2.5 hover:bg-surface-2"
            >
              <Thumb
                src={
                  props.photos.forItem(item.id)[0] && photoUrl(props.photos.forItem(item.id)[0]!)
                }
              />
              <div class="min-w-0 flex-1">
                <div class="truncate font-medium">{item.name}</div>
                <Show when={!props.hideLocation && props.locations}>
                  <div class="truncate text-xs text-muted">
                    {props.locations!.label(item.location_id) || 'No location'}
                  </div>
                </Show>
                <Show when={props.tags && props.tags.forItem(item.id).length}>
                  <div class="mt-1">
                    <TagList tags={props.tags!.forItem(item.id)} />
                  </div>
                </Show>
              </div>
              <span
                class={[
                  'shrink-0 text-sm tabular-nums',
                  isLowStock(item) ? 'chip bg-warn-soft text-warn' : 'text-muted',
                ]}
              >
                {formatQuantity(item.quantity, item.unit)}
              </span>
            </Link>
          </li>
        )}
      </For>
    </ul>
  )
}
