// Shared row types (as streamed by Electric) and input validators (used by forms
// in the browser and re-checked by server functions).
import { z } from 'zod'
import { ID_PATTERN } from './ids'

export const idSchema = z.string().regex(ID_PATTERN, 'Invalid id')

const isoDate = z.iso.date()
const optionalDate = isoDate.nullable()
const trimmed = (max: number) => z.string().trim().max(max)

// ---------------------------------------------------------------------------
// Rows
// ---------------------------------------------------------------------------

export type LocationRow = {
  id: string
  name: string
  description: string
  parent_id: string | null
  created_at: string
  updated_at: string
}

export type ItemRow = {
  id: string
  name: string
  description: string
  location_id: string | null
  quantity: number
  unit: string
  min_quantity: number | null
  expires_on: string | null
  barcode: string | null
  purchase_price_cents: number | null
  purchased_on: string | null
  purchased_from: string
  warranty_until: string | null
  serial_number: string
  notes: string
  created_by: string | null
  created_at: string
  updated_at: string
}

export type TagRow = {
  id: string
  name: string
  color: TagColor
  created_at: string
  updated_at: string
}

export type ItemTagRow = { item_id: string; tag_id: string; created_at: string }

export type PhotoRow = {
  id: string
  item_id: string | null
  location_id: string | null
  storage_key: string
  content_type: string
  width: number
  height: number
  byte_size: number
  sort_order: number
  created_at: string
  updated_at: string
}

// ---------------------------------------------------------------------------
// Inputs
// ---------------------------------------------------------------------------

export const TAG_COLORS = [
  'slate',
  'red',
  'orange',
  'amber',
  'green',
  'teal',
  'blue',
  'violet',
  'pink',
] as const
export type TagColor = (typeof TAG_COLORS)[number]

// Each table has a strict "fields" shape (no defaults). Inserts add defaults on
// top; patches use the plain shape made partial. (Zod applies `.default()` even
// to keys a `.partial()` schema leaves out, so patches must not inherit them.)

const locationFields = z.object({
  id: idSchema,
  name: trimmed(200).min(1, 'Name is required'),
  description: trimmed(5000),
  parent_id: idSchema.nullable(),
})

export const locationInput = locationFields.extend({
  description: locationFields.shape.description.default(''),
  parent_id: locationFields.shape.parent_id.default(null),
})
export type LocationInput = z.infer<typeof locationInput>

export const locationPatch = locationFields.partial().required({ id: true })
export type LocationPatch = z.infer<typeof locationPatch>

const itemFields = z.object({
  id: idSchema,
  name: trimmed(200).min(1, 'Name is required'),
  description: trimmed(5000),
  location_id: idSchema.nullable(),
  quantity: z.number().min(0, 'Quantity cannot be negative').max(1e9),
  unit: trimmed(40),
  min_quantity: z.number().min(0).max(1e9).nullable(),
  expires_on: optionalDate,
  barcode: trimmed(64)
    .transform((v) => v || null)
    .nullable(),
  purchase_price_cents: z.number().int().min(0).max(2_000_000_000).nullable(),
  purchased_on: optionalDate,
  purchased_from: trimmed(200),
  warranty_until: optionalDate,
  serial_number: trimmed(200),
  notes: trimmed(20000),
})

export const itemInput = itemFields.extend({
  description: itemFields.shape.description.default(''),
  location_id: itemFields.shape.location_id.default(null),
  quantity: itemFields.shape.quantity.default(1),
  unit: itemFields.shape.unit.default(''),
  min_quantity: itemFields.shape.min_quantity.default(null),
  expires_on: optionalDate.default(null),
  barcode: itemFields.shape.barcode.default(null),
  purchase_price_cents: itemFields.shape.purchase_price_cents.default(null),
  purchased_on: optionalDate.default(null),
  purchased_from: itemFields.shape.purchased_from.default(''),
  warranty_until: optionalDate.default(null),
  serial_number: itemFields.shape.serial_number.default(''),
  notes: itemFields.shape.notes.default(''),
})
export type ItemInput = z.infer<typeof itemInput>

export const itemPatch = itemFields.partial().required({ id: true })
export type ItemPatch = z.infer<typeof itemPatch>

const tagFields = z.object({
  id: idSchema,
  name: trimmed(60).min(1, 'Name is required'),
  color: z.enum(TAG_COLORS),
})

export const tagInput = tagFields.extend({ color: tagFields.shape.color.default('slate') })
export type TagInput = z.infer<typeof tagInput>

export const tagPatch = tagFields.partial().required({ id: true })

export const itemTagInput = z.object({ item_id: idSchema, tag_id: idSchema })
export type ItemTagInput = z.infer<typeof itemTagInput>

export const itemTagKey = (row: { item_id: string; tag_id: string }) =>
  `${row.item_id}:${row.tag_id}`
