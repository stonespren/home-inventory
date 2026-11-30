const qtyFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 3 })
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' })

export const formatQuantity = (quantity: number, unit = '') =>
  unit ? `${qtyFormat.format(quantity)} ${unit}` : qtyFormat.format(quantity)

/** Decimal places a currency uses: 2 for USD/EUR, 0 for JPY, 3 for KWD. */
export const currencyDigits = (currency: string) =>
  new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions()
    .maximumFractionDigits ?? 2

/** Prices are stored as integers in the currency's minor unit (cents, pence, yen). */
export const formatMoney = (minor: number | null, currency: string) =>
  minor === null
    ? ''
    : new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(
        minor / 10 ** currencyDigits(currency),
      )

/** A stored minor-unit price as editable text, e.g. 1299 -> "12.99". */
export const moneyInput = (minor: number | null | undefined, currency: string) => {
  if (minor === null || minor === undefined) return ''
  const digits = currencyDigits(currency)
  return (minor / 10 ** digits).toFixed(digits)
}

/**
 * Parse a number typed with either decimal convention ("2.5", "2,5",
 * "1,234.50", "1.234,50"). With `maxDecimals`, a lone separator followed by
 * exactly three digits is read as a thousands separator ("1,200" = 1200).
 * Returns NaN for anything else.
 */
export function parseDecimal(raw: string, maxDecimals?: number): number {
  const s = raw.replace(/[\s\u00a0'’]/g, '').replace(/[^\d.,-]/g, '')
  if (!/^-?[\d.,]*\d[\d.,]*$/.test(s)) return Number.NaN
  const lastComma = s.lastIndexOf(',')
  const lastDot = s.lastIndexOf('.')
  // Grouped digits must come in threes after the first group: 1,234,567
  const grouped = (intPart: string, group: string) =>
    new RegExp(`^-?\\d{1,3}(\\${group}\\d{3})+$`).test(intPart)
  let normalized: string
  if (lastComma >= 0 && lastDot >= 0) {
    const decimal = lastComma > lastDot ? ',' : '.'
    const group = decimal === ',' ? '.' : ','
    const [intPart, ...rest] = s.split(decimal)
    if (rest.length !== 1 || !grouped(intPart!, group)) return Number.NaN
    normalized = `${intPart!.split(group).join('')}.${rest[0]}`
  } else if (lastComma >= 0 || lastDot >= 0) {
    const sep = lastComma >= 0 ? ',' : '.'
    const parts = s.split(sep)
    const tail = parts.at(-1)!
    const grouping =
      parts.length > 2 ||
      (maxDecimals !== undefined && tail.length === 3 && tail.length > maxDecimals)
    if (grouping && !grouped(s, sep)) return Number.NaN
    normalized = grouping ? parts.join('') : `${parts[0]}.${tail}`
  } else {
    normalized = s
  }
  if (!/^-?\d+(\.\d+)?$/.test(normalized)) return Number.NaN
  if (maxDecimals !== undefined && (normalized.split('.')[1]?.length ?? 0) > maxDecimals)
    return Number.NaN
  return Number(normalized)
}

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
