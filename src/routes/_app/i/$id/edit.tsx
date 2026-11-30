import { createFileRoute, useNavigate } from '@tanstack/solid-router'
import { Show } from 'solid-js'
import { ItemForm } from '~/components/ItemForm'
import { NotFound } from '~/components/NotFound'
import { Page, PageHeader } from '~/components/PageHeader'
import { db } from '~/lib/collections'
import { useItems, useLocationIndex } from '~/lib/queries'
import { title } from '~/lib/title'

export const Route = createFileRoute('/_app/i/$id/edit')({
  head: ({ match }) => title(match.context, 'Edit item'),
  component: EditItemPage,
})

function EditItemPage() {
  const params = Route.useParams()
  const context = Route.useRouteContext()
  const navigate = useNavigate()
  const index = useLocationIndex()
  const items = useItems()
  const item = () => items().find((i) => i.id === params().id)

  return (
    <Show when={item()} fallback={<NotFound>This item doesn't exist anymore.</NotFound>}>
      {(it) => (
        <Page>
          <PageHeader back title={`Edit ${it().name}`} />
          <div class="card p-4">
            <ItemForm
              currency={context().currency}
              index={index()}
              initial={it()}
              submitLabel="Save"
              onCancel={() => history.back()}
              onSubmit={async (values) => {
                const id = it().id
                await db()
                  .items.update(id, (draft) => {
                    Object.assign(draft, values)
                  })
                  .when('settled')
                await navigate({ to: '/i/$id', params: { id }, replace: true })
              }}
            />
          </div>
        </Page>
      )}
    </Show>
  )
}
