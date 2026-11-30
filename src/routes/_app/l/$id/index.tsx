import { Switch as Toggle } from '@kobalte/core/switch'
import { createFileRoute, Link, useNavigate } from '@tanstack/solid-router'
import {
  ChevronRight,
  FolderInput,
  MapPin,
  Pencil,
  Plus,
  Printer,
  QrCode as QrIcon,
  Trash2,
} from 'lucide'
import { createMemo, createSignal, For, Show } from 'solid-js'
import { Breadcrumbs } from '~/components/Breadcrumbs'
import { Icon } from '~/components/Icon'
import { ItemList, Thumb } from '~/components/ItemList'
import { LocationPicker } from '~/components/LocationPicker'
import { NotFound } from '~/components/NotFound'
import { EmptyState, Page, PageHeader, Section } from '~/components/PageHeader'
import { PhotoGallery } from '~/components/PhotoGallery'
import { QrCode } from '~/components/QrCode'
import { ConfirmDialog, Dialog } from '~/components/ui/Dialog'
import { ActionMenu } from '~/components/ui/Menu'
import { reportFailure, toast } from '~/components/ui/toast'
import { db } from '~/lib/collections'
import { title } from '~/lib/title'
import { pluralize } from '~/lib/format'
import { photoUrl, useItems, useLocationIndex, usePhotoIndex, useTagIndex } from '~/lib/queries'

export const Route = createFileRoute('/_app/l/$id/')({
  // Runs in the browser (the _app layout is ssr: false); the collection is
  // usually synced already, so this resolves immediately.
  loader: async ({ params }) => {
    await db().locations.preload()
    return { name: db().locations.get(params.id)?.name }
  },
  head: ({ match, loaderData }) => title(match.context, loaderData?.name),
  component: LocationPage,
})

function LocationPage() {
  const params = Route.useParams()
  const context = Route.useRouteContext()
  const navigate = useNavigate()
  const index = useLocationIndex()
  const items = useItems()
  const photos = usePhotoIndex()
  const tags = useTagIndex()

  const [nested, setNested] = createSignal(false)
  const [moving, setMoving] = createSignal(false)
  const [showQr, setShowQr] = createSignal(false)
  const [confirmDelete, setConfirmDelete] = createSignal(false)

  const id = () => params().id

  const location = () => index().byId.get(id())
  const children = () => index().children.get(id()) ?? []
  const inside = createMemo(() => index().descendantIds(id()))
  const directItems = () => items().filter((i) => i.location_id === id())
  const shownItems = () =>
    nested() ? items().filter((i) => i.location_id && inside().has(i.location_id)) : directItems()
  const countInside = (locId: string) => {
    const set = index().descendantIds(locId)
    return items().filter((i) => i.location_id && set.has(i.location_id)).length
  }
  const url = () => `${context().appUrl}/l/${id()}`

  const remove = () => {
    if (children().length || directItems().length) {
      toast.error("Can't delete yet", 'Move or delete what is inside it first.')
      return
    }
    const parent = location()?.parent_id
    db().locations.delete(id()).when('settled').catch(reportFailure('delete the place'))
    void navigate(parent ? { to: '/l/$id', params: { id: parent } } : { to: '/locations' })
  }

  const move = (parentId: string | null) => {
    setMoving(false)
    db()
      .locations.update(id(), (draft) => {
        draft.parent_id = parentId
      })
      .when('settled')
      .catch(reportFailure('move the place'))
  }

  return (
    <Show
      when={location()}
      fallback={<NotFound>This place doesn't exist, or it was deleted.</NotFound>}
    >
      {(loc) => (
        <Page>
          <PageHeader
            back
            eyebrow={<Breadcrumbs path={index().path(loc().parent_id)} emptyLabel="Top level" />}
            title={loc().name}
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
                      onSelect: () => navigate({ to: '/l/$id/edit', params: { id: id() } }),
                    },
                    { label: 'Move', icon: FolderInput, onSelect: () => setMoving(true) },
                    {
                      label: 'Print label',
                      icon: Printer,
                      onSelect: () => navigate({ to: '/labels', search: { l: id() } }),
                    },
                    {
                      label: 'Print labels for everything inside',
                      icon: Printer,
                      onSelect: () =>
                        navigate({
                          to: '/labels',
                          search: {
                            l: [...inside()].join(','),
                            i: items()
                              .filter((i) => i.location_id && inside().has(i.location_id))
                              .map((i) => i.id)
                              .join(','),
                          },
                        }),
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

          <Show when={loc().description}>
            <p class="mb-4 whitespace-pre-wrap text-muted">{loc().description}</p>
          </Show>

          <PhotoGallery
            photos={photos().forLocation(id())}
            owner={{ location_id: id() }}
            hint="Photo of what's inside"
          />

          <div class="mt-4 grid grid-cols-2 gap-2">
            <Link to="/items/new" search={{ location: id() }} class="btn btn-primary">
              <Icon icon={Plus} class="size-4" />
              Add item
            </Link>
            <Link to="/locations/new" search={{ parent: id() }} class="btn">
              <Icon icon={Plus} class="size-4" />
              Add place inside
            </Link>
          </div>

          <Show when={children().length > 0}>
            <Section title={`Places inside (${children().length})`}>
              <ul class="card divide-y divide-line overflow-hidden">
                <For each={children()}>
                  {(child) => (
                    <li>
                      <Link
                        to="/l/$id"
                        params={{ id: child.id }}
                        class="flex items-center gap-3 px-3 py-2.5 hover:bg-surface-2"
                      >
                        <Thumb
                          icon={MapPin}
                          src={
                            photos().forLocation(child.id)[0] &&
                            photoUrl(photos().forLocation(child.id)[0]!)
                          }
                        />
                        <div class="min-w-0 flex-1">
                          <div class="truncate font-medium">{child.name}</div>
                          <div class="text-xs text-muted">
                            {pluralize(countInside(child.id), 'item')}
                          </div>
                        </div>
                        <Icon icon={ChevronRight} class="size-4 text-muted" />
                      </Link>
                    </li>
                  )}
                </For>
              </ul>
            </Section>
          </Show>

          <Section
            title={`Items (${shownItems().length})`}
            actions={
              <Show when={children().length > 0}>
                <Toggle
                  checked={nested()}
                  onChange={setNested}
                  class="flex items-center gap-2 text-sm text-muted"
                >
                  <Toggle.Input class="peer" />
                  <Toggle.Label>Include places inside</Toggle.Label>
                  <Toggle.Control class="inline-flex h-6 w-10 items-center rounded-full bg-surface-2 px-0.5 transition-colors data-[checked]:bg-accent peer-focus-visible:outline-2 peer-focus-visible:outline-accent">
                    <Toggle.Thumb class="size-5 rounded-full bg-white shadow transition-transform data-[checked]:translate-x-4" />
                  </Toggle.Control>
                </Toggle>
              </Show>
            }
          >
            <Show
              when={shownItems().length > 0}
              fallback={<EmptyState>Nothing here yet.</EmptyState>}
            >
              <ItemList
                items={shownItems()}
                photos={photos()}
                tags={tags()}
                locations={index()}
                hideLocation={!nested()}
              />
            </Show>
          </Section>

          <Dialog
            open={moving()}
            onOpenChange={setMoving}
            title={`Move ${loc().name}`}
            description="Choose where it is now."
          >
            <LocationPicker
              index={index()}
              value={loc().parent_id}
              onChange={move}
              exclude={id()}
            />
          </Dialog>

          <Dialog
            open={showQr()}
            onOpenChange={setShowQr}
            title={loc().name}
            description="Scan with any phone camera to open this page."
            size="sm"
          >
            <QrCode value={url()} class="mx-auto w-64 rounded-lg bg-white p-2" />
            <p class="mt-3 text-center font-mono text-xs break-all text-muted">{url()}</p>
            <Link to="/labels" search={{ l: id() }} class="btn mt-4 w-full">
              <Icon icon={Printer} class="size-4" />
              Print label
            </Link>
          </Dialog>

          <ConfirmDialog
            open={confirmDelete()}
            onOpenChange={setConfirmDelete}
            title={`Delete ${loc().name}?`}
            description="Its photos are deleted too. Places that still contain items or other places can't be deleted."
            confirmLabel="Delete"
            danger
            onConfirm={remove}
          />
        </Page>
      )}
    </Show>
  )
}
