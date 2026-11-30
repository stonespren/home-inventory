import { createFileRoute, Link } from '@tanstack/solid-router'
import { CalendarClock, type IconNode, MapPin, Package, Plus, ScanLine, ShieldCheck } from 'lucide'
import type { JSX } from '@solidjs/web'
import { createMemo, For, Show } from 'solid-js'
import { Icon } from '~/components/Icon'
import { Thumb } from '~/components/ItemList'
import { Page, Section } from '~/components/PageHeader'
import { QuantityStepper } from '~/components/QuantityStepper'
import { daysUntil, formatDate, formatQuantity, isLowStock, relativeDays } from '~/lib/format'
import { photoUrl, useItems, useLocationIndex, usePhotoIndex } from '~/lib/queries'
import type { ItemRow } from '~/lib/schemas'
import { title } from '~/lib/title'

export const Route = createFileRoute('/_app/dashboard')({
  head: ({ match }) => title(match.context),
  component: Dashboard,
})

const EXPIRY_WINDOW_DAYS = 30
const WARRANTY_WINDOW_DAYS = 60

function Dashboard() {
  const context = Route.useRouteContext()
  const items = useItems()
  const index = useLocationIndex()
  const photos = usePhotoIndex()

  const lowStock = createMemo(() => items().filter(isLowStock))
  const expiring = createMemo(() =>
    items()
      .filter((i) => i.expires_on && daysUntil(i.expires_on) <= EXPIRY_WINDOW_DAYS)
      .toSorted((a, b) => a.expires_on!.localeCompare(b.expires_on!)),
  )
  const warranties = createMemo(() =>
    items()
      .filter(
        (i) =>
          i.warranty_until &&
          daysUntil(i.warranty_until) >= 0 &&
          daysUntil(i.warranty_until) <= WARRANTY_WINDOW_DAYS,
      )
      .toSorted((a, b) => a.warranty_until!.localeCompare(b.warranty_until!)),
  )
  const recent = createMemo(() =>
    items()
      .toSorted((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 5),
  )
  const thumb = (item: ItemRow) => {
    const p = photos().forItem(item.id)[0]
    return p && photoUrl(p)
  }

  return (
    <Page>
      <h1 class="text-2xl font-semibold">Hi, {context().user.name.split(' ')[0]}</h1>
      <p class="text-muted">Here's what needs attention.</p>

      <div class="mt-4 grid grid-cols-3 gap-2">
        <QuickAction to="/scan" icon={ScanLine} label="Scan" primary />
        <QuickAction to="/items/new" icon={Plus} label="Add item" />
        <QuickAction to="/locations/new" icon={MapPin} label="Add place" />
      </div>

      <div class="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Items" value={items().length} to="/items" />
        <Stat label="Places" value={index().byId.size} to="/locations" />
        <Stat
          label="Low stock"
          value={lowStock().length}
          to="/items"
          search={{ filter: 'low' }}
          tone={lowStock().length ? 'warn' : undefined}
        />
        <Stat
          label="Expiring"
          value={expiring().length}
          to="/items"
          search={{ filter: 'expiring' }}
          tone={expiring().length ? 'warn' : undefined}
        />
      </div>

      <Show when={items().length === 0}>
        <div class="card mt-6 space-y-2 p-4 text-sm">
          <p class="font-medium">Getting started</p>
          <ol class="list-decimal space-y-1 pl-5 text-muted">
            <li>Add your places: rooms, then shelves, cabinets and bins inside them.</li>
            <li>Add items to each place, with a photo if it helps.</li>
            <li>
              Print QR labels and stick them on bins and shelves. Scanning one shows what's inside.
            </li>
          </ol>
        </div>
      </Show>

      <Show when={lowStock().length > 0}>
        <Section title="Running low">
          <ul class="card divide-y divide-line">
            <For each={lowStock()}>
              {(item) => (
                <li class="flex items-center gap-3 px-3 py-2">
                  <Link
                    to="/i/$id"
                    params={{ id: item.id }}
                    class="flex min-w-0 flex-1 items-center gap-3"
                  >
                    <Thumb src={thumb(item)} />
                    <div class="min-w-0">
                      <div class="truncate font-medium">{item.name}</div>
                      <div class="truncate text-xs text-muted">
                        Low at {formatQuantity(item.min_quantity!, item.unit)} ·{' '}
                        {index().label(item.location_id) || 'No location'}
                      </div>
                    </div>
                  </Link>
                  <QuantityStepper item={item} />
                </li>
              )}
            </For>
          </ul>
        </Section>
      </Show>

      <Show when={expiring().length > 0}>
        <Section title="Expiring soon">
          <DateList
            items={expiring()}
            date={(i) => i.expires_on!}
            icon={CalendarClock}
            thumb={thumb}
            describe={(i) =>
              `${daysUntil(i.expires_on!) < 0 ? 'Expired' : 'Expires'} ${relativeDays(i.expires_on!)}`
            }
          />
        </Section>
      </Show>

      <Show when={warranties().length > 0}>
        <Section title="Warranties ending">
          <DateList
            items={warranties()}
            date={(i) => i.warranty_until!}
            icon={ShieldCheck}
            thumb={thumb}
            describe={(i) => `Warranty ends ${relativeDays(i.warranty_until!)}`}
          />
        </Section>
      </Show>

      <Show when={recent().length > 0}>
        <Section title="Recently added">
          <ul class="card divide-y divide-line">
            <For each={recent()}>
              {(item) => (
                <li>
                  <Link
                    to="/i/$id"
                    params={{ id: item.id }}
                    class="flex items-center gap-3 px-3 py-2 hover:bg-surface-2"
                  >
                    <Thumb src={thumb(item)} />
                    <div class="min-w-0 flex-1">
                      <div class="truncate font-medium">{item.name}</div>
                      <div class="truncate text-xs text-muted">
                        {index().label(item.location_id) || 'No location'}
                      </div>
                    </div>
                    <span class="shrink-0 text-sm text-muted tabular-nums">
                      {formatQuantity(item.quantity, item.unit)}
                    </span>
                  </Link>
                </li>
              )}
            </For>
          </ul>
        </Section>
      </Show>
    </Page>
  )
}

function QuickAction(props: { to: string; icon: IconNode; label: string; primary?: boolean }) {
  return (
    <Link
      to={props.to}
      class={['btn h-16 flex-col gap-1 text-xs', { 'btn-primary': props.primary }]}
    >
      <Icon icon={props.icon} />
      {props.label}
    </Link>
  )
}

function Stat(props: {
  label: string
  value: number
  to: string
  search?: Record<string, string>
  tone?: 'warn'
}) {
  return (
    <Link
      to={props.to}
      search={props.search as never}
      class={[
        'card block p-3 hover:bg-surface-2',
        { 'border-warn/40 bg-warn-soft': props.tone === 'warn' },
      ]}
    >
      <div class={['text-2xl font-semibold tabular-nums', { 'text-warn': props.tone === 'warn' }]}>
        {props.value}
      </div>
      <div class="text-xs text-muted">{props.label}</div>
    </Link>
  )
}

function DateList(props: {
  items: ItemRow[]
  date: (item: ItemRow) => string
  describe: (item: ItemRow) => string
  icon: IconNode
  thumb: (item: ItemRow) => string | undefined
}): JSX.Element {
  return (
    <ul class="card divide-y divide-line">
      <For each={props.items}>
        {(item) => (
          <li>
            <Link
              to="/i/$id"
              params={{ id: item.id }}
              class="flex items-center gap-3 px-3 py-2 hover:bg-surface-2"
            >
              <Thumb src={props.thumb(item)} icon={Package} />
              <div class="min-w-0 flex-1">
                <div class="truncate font-medium">{item.name}</div>
                <div
                  class={[
                    'flex items-center gap-1 text-xs',
                    daysUntil(props.date(item)) < 0 ? 'text-danger' : 'text-warn',
                  ]}
                >
                  <Icon icon={props.icon} class="size-3.5" />
                  {props.describe(item)}
                </div>
              </div>
              <span class="shrink-0 text-xs text-muted">{formatDate(props.date(item))}</span>
            </Link>
          </li>
        )}
      </For>
    </ul>
  )
}
