const qtyFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 3 })
const money = new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD' })
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' })

export const formatQuantity = (quantity: number, unit = '') =>
  unit ? `${qtyFormat.format(quantity)} ${unit}` : qtyFormat.format(quantity)

export const formatMoney = (cents: number | null) =>
  cents === null ? '' : money.format(cents / 100)

/** Formats a yyyy-mm-dd date without shifting it across time zones. */
export const formatDate = (iso: string | null) =>
  iso ? dateFormat.format(new Date(`${iso}T00:00:00Z`)) : ''

/** Today's date as yyyy-mm-dd in the viewer's time zone. */
export function todayIso(now = new Date()) {
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
  return local.toISOString().slice(0, 10)
}

/** Whole days from today until `iso` (negative when in the past). */
export function daysUntil(iso: string, now = new Date()) {
  const today = Date.parse(`${todayIso(now)}T00:00:00Z`)
  return Math.round((Date.parse(`${iso}T00:00:00Z`) - today) / 86_400_000)
}

export function relativeDays(iso: string, now = new Date()) {
  const d = daysUntil(iso, now)
  if (d === 0) return 'today'
  if (d === 1) return 'tomorrow'
  if (d === -1) return 'yesterday'
  return d > 0 ? `in ${d} days` : `${-d} days ago`
}

export const isLowStock = (item: { quantity: number; min_quantity: number | null }) =>
  item.min_quantity !== null && item.quantity <= item.min_quantity

export const pluralize = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`
