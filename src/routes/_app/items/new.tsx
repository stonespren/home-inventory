import { createFileRoute, useNavigate } from '@tanstack/solid-router'
import { z } from 'zod'
import { ItemForm } from '~/components/ItemForm'
import { Page, PageHeader } from '~/components/PageHeader'
import { db } from '~/lib/collections'
import { newId } from '~/lib/ids'
import { useLocationIndex } from '~/lib/queries'

export const Route = createFileRoute('/_app/items/new')({
  validateSearch: z.object({
    location: z.string().optional().catch(undefined),
    barcode: z.string().optional().catch(undefined),
    name: z.string().optional().catch(undefined),
  }),
  head: () => ({ meta: [{ title: 'New item · Home Inventory' }] }),
  component: NewItemPage,
})

function NewItemPage() {
  const search = Route.useSearch()
  const context = Route.useRouteContext()
  const navigate = useNavigate()
  const index = useLocationIndex()

  return (
    <Page>
      <PageHeader back title="New item" />
      <div class="card p-4">
        <ItemForm
          index={index()}
          initial={{
            location_id: search().location ?? null,
            barcode: search().barcode ?? null,
            name: search().name ?? '',
          }}
          submitLabel="Add item"
          onCancel={() => history.back()}
          onSubmit={async (values) => {
            const id = newId()
            const now = new Date().toISOString()
            await db()
              .items.insert({
                id,
                ...values,
                created_by: context().user.id,
                created_at: now,
                updated_at: now,
              })
              .when('settled')
            await navigate({ to: '/i/$id', params: { id }, replace: true })
          }}
        />
      </div>
    </Page>
  )
}
