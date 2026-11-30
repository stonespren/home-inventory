import { describe, expect, it } from 'vitest'
import { allowedOrigins, parseEnv } from '~/server/env'

const base = {
  DATABASE_URL: 'postgres://x@localhost/x',
  ELECTRIC_SECRET: 's',
  BETTER_AUTH_SECRET: 'x'.repeat(32),
}

describe('environment', () => {
  it('has sensible defaults', () => {
    const e = parseEnv(base)
    expect(e.APP_URL).toBe('http://localhost:3000')
    expect(e.APP_NAME).toBe('Home Inventory')
    expect(e.CURRENCY).toBe('USD')
    expect(e.TRUSTED_ORIGINS).toEqual([])
  })

  it('reduces APP_URL to an origin and rejects paths', () => {
    expect(parseEnv({ ...base, APP_URL: 'https://inventory.example.com/' }).APP_URL).toBe(
      'https://inventory.example.com',
    )
    expect(() => parseEnv({ ...base, APP_URL: 'https://example.com/inventory' })).toThrow(
      /sub-path/,
    )
    expect(() => parseEnv({ ...base, APP_URL: 'inventory.example.com' })).toThrow(/APP_URL/)
  })

  it('collects every origin the app is reached on', () => {
    const e = parseEnv({
      ...base,
      APP_URL: 'https://inventory.example.com',
      TRUSTED_ORIGINS: 'http://192.168.1.20:3000, https://inventory.example.com',
    })
    expect(allowedOrigins(e)).toEqual(['https://inventory.example.com', 'http://192.168.1.20:3000'])
  })

  it('validates and normalises the currency', () => {
    expect(parseEnv({ ...base, CURRENCY: 'eur' }).CURRENCY).toBe('EUR')
    expect(() => parseEnv({ ...base, CURRENCY: 'EURO' })).toThrow(/CURRENCY/)
  })

  it('treats empty strings as unset and requires S3 settings for s3', () => {
    expect(parseEnv({ ...base, S3_ENDPOINT: '', APP_NAME: '' }).APP_NAME).toBe('Home Inventory')
    expect(() => parseEnv({ ...base, STORAGE_DRIVER: 's3' })).toThrow(/S3_BUCKET/)
  })
})
