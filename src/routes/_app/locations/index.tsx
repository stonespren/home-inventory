import { createFileRoute, Link } from '@tanstack/solid-router'
import { ChevronRight, MapPin, Plus, Printer } from 'lucide'
import { createMemo, For, Show } from 'solid-js'
import { Icon } from '~/components/Icon'
import { Thumb } from '~/components/ItemList'
import { EmptyState, Page, PageHeader } from '~/components/PageHeader'
import { pluralize } from '~/lib/format'
import { photoUrl, useItems, useLocationIndex, usePhotoIndex } from '~/lib/queries'
import { title } from '~/lib/title'

export const Route = createFileRoute('/_app/locations/')({
  head: ({ match }) => title(match.context, 'Places'),
  component: LocationsPage,
})

function LocationsPage() {
  const index = useLocationIndex()
  const items = useItems()
  const photos = usePhotoIndex()

  const itemCounts = createMemo(() => {
    const direct = new Map<string, number>()
    for (const item of items()) {
      if (item.location_id) direct.set(item.location_id, (direct.get(item.location_id) ?? 0) + 1)
    }
    return direct
  })
  const totalInside = (id: string) => {
    let n = 0
    for (const loc of index().descendantIds(id)) n += itemCounts().get(loc) ?? 0
    return n
  }

  const roots = () => index().children.get(null) ?? []

  return (
    <Page>
      <PageHeader
        title="Places"
        actions={
          <>
            <Link
              to="/labels"
              search={{
                l: roots()
                  .map((l) => l.id)
                  .join(','),
              }}
              class="btn btn-ghost btn-icon"
              aria-label="Print labels"
            >
              <Icon icon={Printer} />
            </Link>
            <Link to="/locations/new" class="btn btn-primary">
              <Icon icon={Plus} class="size-4" />
              Add
            </Link>
          </>
        }
      />
      <Show
        when={roots().length > 0}
        fallback={
          <EmptyState>
            <p class="mb-3">Start with the big places: rooms, the garage, the shed.</p>
            <Link to="/locations/new" class="btn btn-primary">
              Add your first place
            </Link>
          </EmptyState>
        }
      >
        <ul class="card divide-y divide-line overflow-hidden">
          <For each={roots()}>
            {(loc) => {
              const children = () => index().children.get(loc.id) ?? []
              return (
                <li>
                  <Link
                    to="/l/$id"
                    params={{ id: loc.id }}
                    class="flex items-center gap-3 px-3 py-3 hover:bg-surface-2"
                  >
                    <Thumb
                      icon={MapPin}
                      src={
                        photos().forLocation(loc.id)[0] &&
                        photoUrl(photos().forLocation(loc.id)[0]!)
                      }
                    />
                    <div class="min-w-0 flex-1">
                      <div class="truncate font-medium">{loc.name}</div>
                      <div class="truncate text-xs text-muted">
                        {[
                          children().length ? pluralize(children().length, 'place') : '',
                          pluralize(totalInside(loc.id), 'item'),
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    </div>
                    <Icon icon={ChevronRight} class="size-4 text-muted" />
                  </Link>
                </li>
              )
            }}
          </For>
        </ul>
      </Show>
    </Page>
  )
}
