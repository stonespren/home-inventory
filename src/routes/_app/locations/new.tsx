import { createFileRoute, useNavigate } from '@tanstack/solid-router'
import { z } from 'zod'
import { LocationForm } from '~/components/LocationForm'
import { Page, PageHeader } from '~/components/PageHeader'
import { db } from '~/lib/collections'
import { newId } from '~/lib/ids'
import { useLocationIndex } from '~/lib/queries'
import { title } from '~/lib/title'

export const Route = createFileRoute('/_app/locations/new')({
  validateSearch: z.object({ parent: z.string().optional().catch(undefined) }),
  head: ({ match }) => title(match.context, 'New place'),
  component: NewLocationPage,
})

function NewLocationPage() {
  const search = Route.useSearch()
  const navigate = useNavigate()
  const index = useLocationIndex()

  return (
    <Page>
      <PageHeader back title="New place" />
      <div class="card p-4">
        <LocationForm
          index={index()}
          initial={{ parent_id: search().parent ?? null }}
          submitLabel="Create"
          onCancel={() => history.back()}
          onSubmit={async (values) => {
            const id = newId()
            const now = new Date().toISOString()
            await db()
              .locations.insert({ id, ...values, created_at: now, updated_at: now })
              .when('settled')
            await navigate({ to: '/l/$id', params: { id }, replace: true })
          }}
        />
      </div>
    </Page>
  )
}
