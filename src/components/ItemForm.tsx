import { Collapsible } from '@kobalte/core/collapsible'
import { ChevronDown } from 'lucide'
import { untrack } from 'solid-js'
import { z } from 'zod'
import { createForm, optionalDate, optionalMoney, optionalNumber, requiredNumber } from '~/lib/form'
import type { LocationIndex } from '~/lib/queries'
import { moneyInput } from '~/lib/format'
import type { ItemRow } from '~/lib/schemas'
import { Icon } from './Icon'
import { LocationPicker } from './LocationPicker'
import { FormError, TextArea, TextInput } from './ui/Field'

const itemFormSchema = (currency: string) =>
  z.object({
    name: z.string().trim().min(1, 'Give it a name').max(200),
    description: z.string().trim().max(5000),
    location_id: z.string().nullable(),
    quantity: requiredNumber({ min: 0 }),
    unit: z.string().trim().max(40),
    min_quantity: optionalNumber({ min: 0 }),
    expires_on: optionalDate(),
    barcode: z
      .string()
      .trim()
      .max(64)
      .transform((v) => v || null),
    purchase_price_minor: optionalMoney(currency),
    purchased_on: optionalDate(),
    purchased_from: z.string().trim().max(200),
    warranty_until: optionalDate(),
    serial_number: z.string().trim().max(200),
    notes: z.string().trim().max(20000),
  })

export type ItemFormValues = z.output<ReturnType<typeof itemFormSchema>>

const str = (v: number | string | null | undefined) =>
  v === null || v === undefined ? '' : String(v)

export function ItemForm(props: {
  /** ISO 4217 code prices are entered in (CURRENCY). */
  currency: string
  index: LocationIndex
  initial?: Partial<ItemRow>
  submitLabel: string
  onSubmit: (values: ItemFormValues) => Promise<void>
  onCancel: () => void
}) {
  // Seed once: an open edit form shouldn't change under the user while they type.
  const i = untrack(() => props.initial) ?? {}
  const currency = untrack(() => props.currency)
  const form = createForm({
    schema: itemFormSchema(currency),
    defaultValues: {
      name: i.name ?? '',
      description: i.description ?? '',
      location_id: i.location_id ?? null,
      quantity: str(i.quantity ?? 1),
      unit: i.unit ?? '',
      min_quantity: str(i.min_quantity),
      expires_on: i.expires_on ?? '',
      barcode: i.barcode ?? '',
      purchase_price_minor: moneyInput(i.purchase_price_minor, currency),
      purchased_on: i.purchased_on ?? '',
      purchased_from: i.purchased_from ?? '',
      warranty_until: i.warranty_until ?? '',
      serial_number: i.serial_number ?? '',
      notes: i.notes ?? '',
    },
    onSubmit: (values) => props.onSubmit(values),
  })
  const location = form.field('location_id')
  const hasPurchaseInfo = Boolean(
    i.purchase_price_minor != null ||
    i.purchased_on ||
    i.purchased_from ||
    i.warranty_until ||
    i.serial_number,
  )

  return (
    <form class="space-y-4" onSubmit={(e) => form.submit(e)} novalidate>
      <TextInput
        field={form.field('name')}
        label="Name"
        placeholder="e.g. AA batteries"
        autofocus={!i.id}
      />
      <LocationPicker
        label="Where is it?"
        index={props.index}
        value={location.value()}
        onChange={(id) => location.setValue(id)}
      />
      <div class="grid grid-cols-2 gap-3">
        <TextInput field={form.field('quantity')} label="Quantity" inputmode="decimal" />
        <TextInput field={form.field('unit')} label="Unit" placeholder="pcs, kg, rolls…" />
      </div>
      <div class="grid grid-cols-2 gap-3">
        <TextInput
          field={form.field('min_quantity')}
          label="Low stock at"
          inputmode="decimal"
          description="Flag when quantity drops to this"
        />
        <TextInput field={form.field('expires_on')} label="Expires" type="date" />
      </div>
      <TextArea field={form.field('description')} label="Description" placeholder="Optional" />
      <TextInput
        field={form.field('barcode')}
        label="Barcode"
        inputmode="numeric"
        placeholder="Scan or type (optional)"
      />

      <Collapsible defaultOpen={hasPurchaseInfo} class="rounded-xl border border-line">
        <Collapsible.Trigger class="group flex w-full items-center justify-between px-4 py-3 text-sm font-medium">
          Purchase &amp; warranty
          <Icon
            icon={ChevronDown}
            class="size-4 transition-transform group-data-[expanded]:rotate-180"
          />
        </Collapsible.Trigger>
        <Collapsible.Content class="space-y-4 px-4 pb-4">
          <div class="grid grid-cols-2 gap-3">
            <TextInput
              field={form.field('purchase_price_minor')}
              label="Price"
              inputmode="decimal"
              placeholder={moneyInput(0, currency)}
              suffix={currency}
            />
            <TextInput field={form.field('purchased_on')} label="Bought on" type="date" />
          </div>
          <TextInput
            field={form.field('purchased_from')}
            label="Bought from"
            placeholder="Store or website"
          />
          <div class="grid grid-cols-2 gap-3">
            <TextInput field={form.field('warranty_until')} label="Warranty until" type="date" />
            <TextInput field={form.field('serial_number')} label="Serial number" />
          </div>
        </Collapsible.Content>
      </Collapsible>

      <TextArea field={form.field('notes')} label="Notes" placeholder="Optional" />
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
