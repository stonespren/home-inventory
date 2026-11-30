import { describe, expect, it } from 'vitest'
import {
  currencyDigits,
  daysUntil,
  formatMoney,
  formatQuantity,
  isLowStock,
  moneyInput,
  relativeDays,
} from '~/lib/format'
import { optionalDate, optionalMoney, optionalNumber, requiredNumber } from '~/lib/form'

const noon = (iso: string) => new Date(`${iso}T12:00:00`)

describe('dates', () => {
  it('counts whole days in local time', () => {
    expect(daysUntil('2026-12-01', noon('2026-11-30'))).toBe(1)
    expect(daysUntil('2026-11-30', noon('2026-11-30'))).toBe(0)
    expect(daysUntil('2026-11-20', noon('2026-11-30'))).toBe(-10)
    expect(relativeDays('2026-12-05', noon('2026-11-30'))).toBe('in 5 days')
    expect(relativeDays('2026-11-29', noon('2026-11-30'))).toBe('yesterday')
  })
})

describe('stock', () => {
  it('is low at or below the threshold', () => {
    expect(isLowStock({ quantity: 4, min_quantity: 4 })).toBe(true)
    expect(isLowStock({ quantity: 5, min_quantity: 4 })).toBe(false)
    expect(isLowStock({ quantity: 0, min_quantity: null })).toBe(false)
  })
  it('formats quantities', () => {
    expect(formatQuantity(12, 'pcs')).toBe('12 pcs')
    expect(formatQuantity(1.25)).toBe('1.25')
  })
})

describe('form converters', () => {
  it('parses optional numbers', () => {
    expect(optionalNumber().parse('')).toBeNull()
    expect(optionalNumber().parse(' 2.5 ')).toBe(2.5)
    expect(optionalNumber({ min: 0 }).safeParse('-1').success).toBe(false)
    expect(optionalNumber().safeParse('abc').success).toBe(false)
  })
  it('parses required numbers', () => {
    expect(requiredNumber().parse('3')).toBe(3)
    expect(requiredNumber().safeParse('').success).toBe(false)
  })
  it('parses money into minor units of the currency', () => {
    expect(optionalMoney('USD').parse('12.99')).toBe(1299)
    expect(optionalMoney('USD').parse('$1,200')).toBe(120000)
    expect(optionalMoney('USD').parse('')).toBeNull()
    expect(optionalMoney('USD').safeParse('1.9999').success).toBe(false)
    // A lone separator before exactly three digits is a thousands separator
    expect(optionalMoney('USD').parse('1.999')).toBe(199900)
    // Comma decimals and dot grouping, as typed in much of Europe
    expect(optionalMoney('EUR').parse('12,99 €')).toBe(1299)
    expect(optionalMoney('EUR').parse('1.234,50')).toBe(123450)
    // Currencies without minor units
    expect(optionalMoney('JPY').parse('¥1,500')).toBe(1500)
    expect(optionalMoney('JPY').safeParse('12.5').success).toBe(false)
    // Three-decimal currencies
    expect(optionalMoney('KWD').parse('1.250')).toBe(1250)
  })
  it('accepts either decimal mark in quantities', () => {
    expect(requiredNumber().parse('2,5')).toBe(2.5)
    expect(optionalNumber().parse('0.75')).toBe(0.75)
    expect(requiredNumber().safeParse('1.2.3,4').success).toBe(false)
    expect(requiredNumber().parse('1.234,5')).toBe(1234.5)
    expect(requiredNumber().safeParse('12,34,5').success).toBe(false)
  })
  it('parses dates', () => {
    expect(optionalDate().parse('')).toBeNull()
    expect(optionalDate().parse('2026-01-31')).toBe('2026-01-31')
  })
})

describe('currency', () => {
  it("knows each currency's minor unit", () => {
    expect(currencyDigits('USD')).toBe(2)
    expect(currencyDigits('JPY')).toBe(0)
    expect(currencyDigits('KWD')).toBe(3)
  })
  it('round-trips stored prices through the form', () => {
    expect(moneyInput(1299, 'EUR')).toBe('12.99')
    expect(moneyInput(1500, 'JPY')).toBe('1500')
    expect(formatMoney(1500, 'JPY')).toContain('1,500')
    expect(formatMoney(null, 'USD')).toBe('')
  })
})
