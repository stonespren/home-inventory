import { untrack } from 'solid-js'
import { z } from 'zod'
import { createForm } from '~/lib/form'
import type { LocationIndex } from '~/lib/queries'
import type { LocationRow } from '~/lib/schemas'
import { LocationPicker } from './LocationPicker'
import { FormError, TextArea, TextInput } from './ui/Field'

const schema = z.object({
  name: z.string().trim().min(1, 'Give it a name').max(200),
  description: z.string().trim().max(5000),
  parent_id: z.string().nullable(),
})

export type LocationFormValues = z.output<typeof schema>

export function LocationForm(props: {
  index: LocationIndex
  initial?: Partial<LocationRow>
  submitLabel: string
  onSubmit: (values: LocationFormValues) => Promise<void>
  onCancel: () => void
}) {
  // Seed once: an open edit form shouldn't change under the user while they type.
  const initial = untrack(() => props.initial) ?? {}
  const form = createForm({
    schema,
    defaultValues: {
      name: initial.name ?? '',
      description: initial.description ?? '',
      parent_id: initial.parent_id ?? null,
    },
    onSubmit: (values) => props.onSubmit(values),
  })
  const parent = form.field('parent_id')

  return (
    <form class="space-y-4" onSubmit={(e) => form.submit(e)} novalidate>
      <TextInput
        field={form.field('name')}
        label="Name"
        placeholder="e.g. Garage, Shelf 2, Red bin"
        autofocus={!props.initial?.id}
      />
      <LocationPicker
        label="Inside"
        index={props.index}
        value={parent.value()}
        onChange={(id) => parent.setValue(id)}
        exclude={props.initial?.id}
      />
      <TextArea field={form.field('description')} label="Notes" placeholder="Optional" />
      <FormError message={form.submitError()} />
      <div class="flex justify-end gap-2 pt-2">
        <button type="button" class="btn" onClick={() => props.onCancel()}>
          Cancel
        </button>
        <button type="submit" class="btn btn-primary" disabled={form.isSubmitting()}>
          {form.isSubmitting() ? 'Saving…' : props.submitLabel}
        </button>
      </div>
    </form>
  )
}
