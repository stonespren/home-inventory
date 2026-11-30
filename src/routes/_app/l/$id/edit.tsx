import { createFileRoute, useNavigate } from '@tanstack/solid-router'
import { Show } from 'solid-js'
import { LocationForm } from '~/components/LocationForm'
import { NotFound } from '~/components/NotFound'
import { Page, PageHeader } from '~/components/PageHeader'
import { db } from '~/lib/collections'
import { useLocationIndex } from '~/lib/queries'
import { title } from '~/lib/title'

export const Route = createFileRoute('/_app/l/$id/edit')({
  head: ({ match }) => title(match.context, 'Edit place'),
  component: EditLocationPage,
})

function EditLocationPage() {
  const params = Route.useParams()
  const navigate = useNavigate()
  const index = useLocationIndex()
  const location = () => index().byId.get(params().id)

  return (
    <Show when={location()} fallback={<NotFound>This place doesn't exist anymore.</NotFound>}>
      {(loc) => (
        <Page>
          <PageHeader back title={`Edit ${loc().name}`} />
          <div class="card p-4">
            <LocationForm
              index={index()}
              initial={loc()}
              submitLabel="Save"
              onCancel={() => history.back()}
              onSubmit={async (values) => {
                await db()
                  .locations.update(loc().id, (draft) => {
                    draft.name = values.name
                    draft.description = values.description
                    draft.parent_id = values.parent_id
                  })
                  .when('settled')
                await navigate({ to: '/l/$id', params: { id: loc().id }, replace: true })
              }}
            />
          </div>
        </Page>
      )}
    </Show>
  )
}
