import { createFileRoute, Link, useNavigate } from '@tanstack/solid-router'
import { Plus, Search, X } from 'lucide'
import { createMemo, For, Show } from 'solid-js'
import { z } from 'zod'
import { Icon } from '~/components/Icon'
import { ItemList } from '~/components/ItemList'
import { EmptyState, Page, PageHeader } from '~/components/PageHeader'
import { TAG_STYLES } from '~/components/Tags'
import { daysUntil, isLowStock, pluralize } from '~/lib/format'
import { useItems, useLocationIndex, usePhotoIndex, useTagIndex } from '~/lib/queries'
import { title } from '~/lib/title'

const FILTERS = ['all', 'low', 'expiring'] as const

export const Route = createFileRoute('/_app/items/')({
  validateSearch: z.object({
    q: z.string().optional().catch(undefined),
    tag: z.string().optional().catch(undefined),
    filter: z.enum(FILTERS).optional().catch(undefined),
  }),
  head: ({ match }) => title(match.context, 'Items'),
  component: ItemsPage,
})

const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')

function ItemsPage() {
  const search = Route.useSearch()
  const navigate = useNavigate({ from: '/items/' })
  const items = useItems()
  const index = useLocationIndex()
  const photos = usePhotoIndex()
  const tags = useTagIndex()

  const results = createMemo(() => {
    const { q = '', tag, filter = 'all' } = search()
    const terms = normalize(q).split(/\s+/).filter(Boolean)
    const tagged = tag ? tags().itemIdsFor(tag) : undefined
    return items().filter((item) => {
      if (tagged && !tagged.has(item.id)) return false
      if (filter === 'low' && !isLowStock(item)) return false
      if (filter === 'expiring' && !(item.expires_on && daysUntil(item.expires_on) <= 30))
        return false
      if (!terms.length) return true
      const haystack = normalize(
        [
          item.name,
          item.description,
          item.notes,
          item.barcode ?? '',
          item.serial_number,
          index().label(item.location_id),
          ...tags()
            .forItem(item.id)
            .map((t) => t.name),
        ].join(' '),
      )
      return terms.every((t) => haystack.includes(t))
    })
  })

  const setSearch = (patch: Partial<ReturnType<typeof search>>) =>
    navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true })

  return (
    <Page>
      <PageHeader
        title="Items"
        actions={
          <Link to="/items/new" class="btn btn-primary">
            <Icon icon={Plus} class="size-4" />
            Add
          </Link>
        }
      />
      <div class="relative mb-3">
        <Icon
          icon={Search}
          class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted"
        />
        <input
          type="search"
          class="input pl-9"
          placeholder="Search names, places, tags, barcodes…"
          aria-label="Search items"
          value={search().q ?? ''}
          onInput={(e) => setSearch({ q: e.currentTarget.value || undefined })}
        />
      </div>
      <div class="-mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4 pb-1">
        <For
          each={
            [
              ['all', 'All'],
              ['low', 'Low stock'],
              ['expiring', 'Expiring'],
            ] as const
          }
        >
          {([value, label]) => (
            <button
              type="button"
              aria-pressed={(search().filter ?? 'all') === value ? 'true' : 'false'}
              class="chip min-h-8 shrink-0 border border-line px-3 text-sm aria-pressed:border-transparent aria-pressed:bg-ink aria-pressed:text-canvas"
              onClick={() => setSearch({ filter: value === 'all' ? undefined : value })}
            >
              {label}
            </button>
          )}
        </For>
        <For each={tags().all}>
          {(tag) => (
            <button
              type="button"
              aria-pressed={search().tag === tag.id ? 'true' : 'false'}
              class={[
                'chip min-h-8 shrink-0 border px-3 text-sm',
                search().tag === tag.id
                  ? ['border-transparent', TAG_STYLES[tag.color]]
                  : 'border-line text-muted',
              ]}
              onClick={() => setSearch({ tag: search().tag === tag.id ? undefined : tag.id })}
            >
              {tag.name}
              <Show when={search().tag === tag.id}>
                <Icon icon={X} class="size-3" />
              </Show>
            </button>
          )}
        </For>
      </div>
      <p class="mb-2 text-sm text-muted">{pluralize(results().length, 'item')}</p>
      <Show
        when={results().length > 0}
        fallback={
          <EmptyState>
            <Show when={items().length === 0} fallback="No items match.">
              <p class="mb-3">No items yet.</p>
              <Link to="/items/new" class="btn btn-primary">
                Add your first item
              </Link>
            </Show>
          </EmptyState>
        }
      >
        <ItemList items={results()} photos={photos()} locations={index()} tags={tags()} />
      </Show>
    </Page>
  )
}
