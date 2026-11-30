import { createFileRoute, Link, useNavigate } from '@tanstack/solid-router'
import { FolderInput, Pencil, Printer, QrCode as QrIcon, Trash2, TriangleAlert } from 'lucide'
import type { JSX } from '@solidjs/web'
import { createSignal, For, Show } from 'solid-js'
import { Breadcrumbs } from '~/components/Breadcrumbs'
import { Icon } from '~/components/Icon'
import { LocationPicker } from '~/components/LocationPicker'
import { NotFound } from '~/components/NotFound'
import { Page, PageHeader, Section } from '~/components/PageHeader'
import { PhotoGallery } from '~/components/PhotoGallery'
import { QrCode } from '~/components/QrCode'
import { QuantityStepper } from '~/components/QuantityStepper'
import { TagPicker } from '~/components/Tags'
import { ConfirmDialog, Dialog } from '~/components/ui/Dialog'
import { ActionMenu } from '~/components/ui/Menu'
import { reportFailure } from '~/components/ui/toast'
import { db } from '~/lib/collections'
import { title } from '~/lib/title'
import {
  daysUntil,
  formatDate,
  formatMoney,
  formatQuantity,
  isLowStock,
  relativeDays,
} from '~/lib/format'
import { useItems, useLocationIndex, usePhotoIndex, useTagIndex } from '~/lib/queries'

export const Route = createFileRoute('/_app/i/$id/')({
  // Runs in the browser (the _app layout is ssr: false); the collection is
  // usually synced already, so this resolves immediately.
  loader: async ({ params }) => {
    await db().items.preload()
    return { name: db().items.get(params.id)?.name }
  },
  head: ({ match, loaderData }) => title(match.context, loaderData?.name),
  component: ItemPage,
})

function ItemPage() {
  const params = Route.useParams()
  const context = Route.useRouteContext()
  const navigate = useNavigate()
  const index = useLocationIndex()
  const items = useItems()
  const photos = usePhotoIndex()
  const tags = useTagIndex()

  const [moving, setMoving] = createSignal(false)
  const [showQr, setShowQr] = createSignal(false)
  const [confirmDelete, setConfirmDelete] = createSignal(false)

  const id = () => params().id

  const item = () => items().find((i) => i.id === id())
  const url = () => `${context().appUrl}/i/${id()}`

  const move = (locationId: string | null) => {
    setMoving(false)
    db()
      .items.update(id(), (draft) => {
        draft.location_id = locationId
      })
      .when('settled')
      .catch(reportFailure('move the item'))
  }

  const remove = () => {
    const locationId = item()?.location_id
    db().items.delete(id()).when('settled').catch(reportFailure('delete the item'))
    void navigate(locationId ? { to: '/l/$id', params: { id: locationId } } : { to: '/items' })
  }

  return (
    <Show when={item()} fallback={<NotFound>This item doesn't exist, or it was deleted.</NotFound>}>
      {(it) => {
        const expiry = () => it().expires_on
        const warranty = () => it().warranty_until
        return (
          <Page>
            <PageHeader
              back
              eyebrow={<Breadcrumbs path={index().path(it().location_id)} />}
              title={it().name}
              actions={
                <>
                  <button
                    type="button"
                    class="btn btn-ghost btn-icon"
                    aria-label="Show QR code"
                    onClick={() => setShowQr(true)}
                  >
                    <Icon icon={QrIcon} />
                  </button>
                  <ActionMenu
                    actions={[
                      {
                        label: 'Edit',
                        icon: Pencil,
                        onSelect: () => navigate({ to: '/i/$id/edit', params: { id: id() } }),
                      },
                      { label: 'Move', icon: FolderInput, onSelect: () => setMoving(true) },
                      {
                        label: 'Print label',
                        icon: Printer,
                        onSelect: () => navigate({ to: '/labels', search: { i: id() } }),
                      },
                      {
                        label: 'Delete',
                        icon: Trash2,
                        danger: true,
                        onSelect: () => setConfirmDelete(true),
                      },
                    ]}
                  />
                </>
              }
            />

            <div class="mb-4 flex flex-wrap items-center gap-3">
              <QuantityStepper item={it()} size="lg" />
              <Show when={isLowStock(it())}>
                <span class="chip bg-warn-soft py-1 text-sm text-warn">
                  <Icon icon={TriangleAlert} class="size-4" />
                  Low stock (at or below {formatQuantity(it().min_quantity!, it().unit)})
                </span>
              </Show>
              <Show when={expiry() && daysUntil(expiry()!) <= 30}>
                <span
                  class={[
                    'chip py-1 text-sm',
                    daysUntil(expiry()!) < 0
                      ? 'bg-danger-soft text-danger'
                      : 'bg-warn-soft text-warn',
                  ]}
                >
                  {daysUntil(expiry()!) < 0 ? 'Expired' : 'Expires'} {relativeDays(expiry()!)}
                </span>
              </Show>
            </div>

            <Show when={it().description}>
              <p class="mb-4 whitespace-pre-wrap">{it().description}</p>
            </Show>

            <PhotoGallery photos={photos().forItem(id())} owner={{ item_id: id() }} />

            <Section title="Tags">
              <TagPicker itemId={id()} index={tags()} />
            </Section>

            <Section title="Details">
              <dl class="card divide-y divide-line text-sm">
                <Detail label="Location">
                  <button
                    type="button"
                    class="text-left text-accent hover:underline"
                    onClick={() => setMoving(true)}
                  >
                    {index().label(it().location_id) || 'No location: set one'}
                  </button>
                </Detail>
                <Detail
                  label="Expires"
                  value={expiry() ? `${formatDate(expiry())} (${relativeDays(expiry()!)})` : ''}
                />
                <Detail label="Barcode" value={it().barcode ?? ''} mono />
                <Detail
                  label="Price"
                  value={formatMoney(it().purchase_price_minor, context().currency)}
                />
                <Detail
                  label="Bought"
                  value={[formatDate(it().purchased_on), it().purchased_from]
                    .filter(Boolean)
                    .join(' · ')}
                />
                <Detail
                  label="Warranty"
                  value={
                    warranty()
                      ? `Until ${formatDate(warranty())} (${relativeDays(warranty()!)})`
                      : ''
                  }
                />
                <Detail label="Serial number" value={it().serial_number} mono />
                <Detail label="Added" value={new Date(it().created_at).toLocaleDateString()} />
              </dl>
            </Section>

            <Show when={it().notes}>
              <Section title="Notes">
                <p class="card p-3 text-sm whitespace-pre-wrap">{it().notes}</p>
              </Section>
            </Show>

            <Section title="Elsewhere">
              <SameName name={it().name} id={id()} items={items()} label={index().label} />
            </Section>

            <Dialog
              open={moving()}
              onOpenChange={setMoving}
              title={`Move ${it().name}`}
              description="Choose where it is now."
            >
              <LocationPicker index={index()} value={it().location_id} onChange={move} />
            </Dialog>

            <Dialog
              open={showQr()}
              onOpenChange={setShowQr}
              title={it().name}
              description="Scan with any phone camera to open this page."
              size="sm"
            >
              <QrCode value={url()} class="mx-auto w-64 rounded-lg bg-white p-2" />
              <p class="mt-3 text-center font-mono text-xs break-all text-muted">{url()}</p>
              <Link to="/labels" search={{ i: id() }} class="btn mt-4 w-full">
                <Icon icon={Printer} class="size-4" />
                Print label
              </Link>
            </Dialog>

            <ConfirmDialog
              open={confirmDelete()}
              onOpenChange={setConfirmDelete}
              title={`Delete ${it().name}?`}
              description="This also deletes its photos. It can't be undone."
              confirmLabel="Delete"
              danger
              onConfirm={remove}
            />
          </Page>
        )
      }}
    </Show>
  )
}

function Detail(props: { label: string; value?: string; mono?: boolean; children?: JSX.Element }) {
  return (
    <Show when={props.children || props.value}>
      <div class="grid grid-cols-[7.5rem_1fr] gap-3 px-3 py-2.5">
        <dt class="text-muted">{props.label}</dt>
        <dd class={['min-w-0 break-words', { 'font-mono text-xs leading-5': props.mono }]}>
          {props.children ?? props.value}
        </dd>
      </div>
    </Show>
  )
}

/** Other items with the same name (e.g. batteries kept in several places). */
function SameName(props: {
  name: string
  id: string
  items: { id: string; name: string; location_id: string | null; quantity: number; unit: string }[]
  label: (id: string | null) => string
}) {
  const others = () =>
    props.items.filter(
      (i) => i.id !== props.id && i.name.trim().toLowerCase() === props.name.trim().toLowerCase(),
    )
  return (
    <Show
      when={others().length > 0}
      fallback={<p class="text-sm text-muted">No other items with this name.</p>}
    >
      <ul class="card divide-y divide-line text-sm">
        <For each={others()}>
          {(other) => (
            <li>
              <Link
                to="/i/$id"
                params={{ id: other.id }}
                class="flex justify-between gap-3 px-3 py-2.5 hover:bg-surface-2"
              >
                <span class="truncate">{props.label(other.location_id) || 'No location'}</span>
                <span class="shrink-0 text-muted tabular-nums">
                  {formatQuantity(other.quantity, other.unit)}
                </span>
              </Link>
            </li>
          )}
        </For>
      </ul>
    </Show>
  )
}
