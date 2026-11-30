import { createFileRoute } from '@tanstack/solid-router'
import { MapPin, Package, Printer } from 'lucide'
import { createMemo, createSignal, For, Show } from 'solid-js'
import { z } from 'zod'
import { Icon } from '~/components/Icon'
import { EmptyState, Page, PageHeader } from '~/components/PageHeader'
import { QrCode } from '~/components/QrCode'
import { useItems, useLocationIndex } from '~/lib/queries'
import { title } from '~/lib/title'

const idList = z.string().optional().catch(undefined)
const split = (v: string | undefined) => (v ? v.split(',').filter(Boolean) : [])

export const Route = createFileRoute('/_app/labels')({
  validateSearch: z.object({ l: idList, i: idList }),
  head: ({ match }) => title(match.context, 'Labels'),
  component: LabelsPage,
})

type Label = { kind: 'location' | 'item'; id: string; name: string; context: string; url: string }

const SIZES = {
  small: {
    label: 'Small',
    grid: 'grid-cols-2 sm:grid-cols-3 print:grid-cols-4',
    qr: 'w-16',
    text: 'text-xs',
  },
  large: {
    label: 'Large',
    grid: 'grid-cols-1 sm:grid-cols-2 print:grid-cols-2',
    qr: 'w-28',
    text: 'text-base',
  },
} as const

function LabelsPage() {
  const search = Route.useSearch()
  const context = Route.useRouteContext()
  const index = useLocationIndex()
  const items = useItems()
  const [size, setSize] = createSignal<keyof typeof SIZES>('small')

  const labels = createMemo<Label[]>(() => {
    const base = context().appUrl
    const out: Label[] = []
    for (const id of split(search().l)) {
      const loc = index().byId.get(id)
      if (loc)
        out.push({
          kind: 'location',
          id,
          name: loc.name,
          context: index().label(loc.parent_id),
          url: `${base}/l/${id}`,
        })
    }
    const byId = new Map(items().map((i) => [i.id, i]))
    for (const id of split(search().i)) {
      const item = byId.get(id)
      if (item)
        out.push({
          kind: 'item',
          id,
          name: item.name,
          context: index().label(item.location_id),
          url: `${base}/i/${id}`,
        })
    }
    return out
  })

  return (
    <Page wide>
      <div class="no-print">
        <PageHeader
          back
          title="Print labels"
          actions={
            <button
              type="button"
              class="btn btn-primary"
              onClick={() => window.print()}
              disabled={labels().length === 0}
            >
              <Icon icon={Printer} class="size-4" />
              Print
            </button>
          }
        />
        <div class="mb-4 flex flex-wrap items-center gap-2 text-sm">
          <span class="text-muted">Size</span>
          <For
            each={
              Object.entries(SIZES) as [keyof typeof SIZES, (typeof SIZES)[keyof typeof SIZES]][]
            }
          >
            {([key, s]) => (
              <button
                type="button"
                aria-pressed={size() === key ? 'true' : 'false'}
                class="chip min-h-8 border border-line px-3 text-sm aria-pressed:border-transparent aria-pressed:bg-ink aria-pressed:text-canvas"
                onClick={() => setSize(key)}
              >
                {s.label}
              </button>
            )}
          </For>
          <span class="text-muted">· Scanning a label opens its page.</span>
        </div>
      </div>
      <Show
        when={labels().length > 0}
        fallback={
          <EmptyState>
            Nothing selected to print. Open a place or item and choose “Print label”.
          </EmptyState>
        }
      >
        <div class={['grid gap-3 print:gap-2', SIZES[size()].grid]}>
          <For each={labels()}>
            {(label) => (
              <div class="flex break-inside-avoid items-center gap-3 rounded-lg border border-line bg-white p-2.5 text-black print:border-black/30">
                <QrCode
                  value={label.url}
                  class={`shrink-0 ${SIZES[size()].qr}`}
                  label={`QR code for ${label.name}`}
                />
                <div class="min-w-0">
                  <div
                    class={[
                      'flex items-center gap-1 font-semibold leading-tight',
                      SIZES[size()].text,
                    ]}
                  >
                    <Icon
                      icon={label.kind === 'location' ? MapPin : Package}
                      class="size-3.5 shrink-0"
                    />
                    <span class="line-clamp-2 break-words">{label.name}</span>
                  </div>
                  <Show when={label.context}>
                    <div class="mt-0.5 line-clamp-2 text-[10px] leading-tight text-black/60">
                      {label.context}
                    </div>
                  </Show>
                  <div class="mt-1 font-mono text-[9px] text-black/50">{label.id}</div>
                </div>
              </div>
            )}
          </For>
        </div>
      </Show>
    </Page>
  )
}
