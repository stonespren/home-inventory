import { describe, expect, it } from 'vitest'
import { daysUntil, formatQuantity, isLowStock, relativeDays } from '~/lib/format'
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
  it('parses money to cents', () => {
    expect(optionalMoney().parse('12.99')).toBe(1299)
    expect(optionalMoney().parse('$1,200')).toBe(120000)
    expect(optionalMoney().parse('')).toBeNull()
    expect(optionalMoney().safeParse('1.999').success).toBe(false)
  })
  it('parses dates', () => {
    expect(optionalDate().parse('')).toBeNull()
    expect(optionalDate().parse('2026-01-31')).toBe('2026-01-31')
  })
})
