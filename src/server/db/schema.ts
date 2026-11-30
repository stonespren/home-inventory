// Inventory tables. Column keys are snake_case on purpose: Electric streams rows
// to the browser using the Postgres column names, so the server (Drizzle) and the
// client (TanStack DB collections) share one vocabulary.
import { sql } from 'drizzle-orm'
import {
  type AnyPgColumn,
  check,
  date,
  doublePrecision,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
} from 'drizzle-orm/pg-core'
import { user } from './auth-schema'

export * from './auth-schema'

const timestamps = {
  created_at: timestamp({ withTimezone: true, mode: 'string' }).notNull().defaultNow(),
  updated_at: timestamp({ withTimezone: true, mode: 'string' }).notNull().defaultNow(),
}

/** A place things live. Locations nest: House › Garage › Shelf 2 › Red bin. */
export const locations = pgTable(
  'locations',
  {
    id: text().primaryKey(),
    name: text().notNull(),
    description: text().notNull().default(''),
    parent_id: text().references((): AnyPgColumn => locations.id, { onDelete: 'no action' }),
    ...timestamps,
  },
  (t) => [
    index('locations_parent_id_idx').on(t.parent_id),
    check('locations_not_own_parent', sql`${t.parent_id} is null or ${t.parent_id} <> ${t.id}`),
  ],
)

export const items = pgTable(
  'items',
  {
    id: text().primaryKey(),
    name: text().notNull(),
    description: text().notNull().default(''),
    location_id: text().references(() => locations.id, { onDelete: 'set null' }),
    quantity: doublePrecision().notNull().default(1),
    unit: text().notNull().default(''),
    /** Show on the dashboard as low stock when quantity <= min_quantity. */
    min_quantity: doublePrecision(),
    expires_on: date({ mode: 'string' }),
    barcode: text(),
    purchase_price_minor: integer(),
    purchased_on: date({ mode: 'string' }),
    purchased_from: text().notNull().default(''),
    warranty_until: date({ mode: 'string' }),
    serial_number: text().notNull().default(''),
    notes: text().notNull().default(''),
    created_by: text().references(() => user.id, { onDelete: 'set null' }),
    ...timestamps,
  },
  (t) => [
    index('items_location_id_idx').on(t.location_id),
    index('items_barcode_idx').on(t.barcode),
    check('items_quantity_non_negative', sql`${t.quantity} >= 0`),
  ],
)

export const tags = pgTable('tags', {
  id: text().primaryKey(),
  name: text().notNull().unique(),
  color: text().notNull().default('slate'),
  ...timestamps,
})

export const item_tags = pgTable(
  'item_tags',
  {
    item_id: text()
      .notNull()
      .references(() => items.id, { onDelete: 'cascade' }),
    tag_id: text()
      .notNull()
      .references(() => tags.id, { onDelete: 'cascade' }),
    created_at: timestamps.created_at,
  },
  (t) => [
    primaryKey({ columns: [t.item_id, t.tag_id] }),
    index('item_tags_tag_id_idx').on(t.tag_id),
  ],
)

/** Photos belong to exactly one item or one location. Files live in photo storage. */
export const photos = pgTable(
  'photos',
  {
    id: text().primaryKey(),
    item_id: text().references(() => items.id, { onDelete: 'cascade' }),
    location_id: text().references(() => locations.id, { onDelete: 'cascade' }),
    storage_key: text().notNull(),
    content_type: text().notNull(),
    width: integer().notNull(),
    height: integer().notNull(),
    byte_size: integer().notNull(),
    sort_order: integer().notNull().default(0),
    ...timestamps,
  },
  (t) => [
    index('photos_item_id_idx').on(t.item_id),
    index('photos_location_id_idx').on(t.location_id),
    check('photos_one_owner', sql`(${t.item_id} is null) <> (${t.location_id} is null)`),
  ],
)
