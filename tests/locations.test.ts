import { describe, expect, it } from 'vitest'
import { buildLocationIndex } from '~/lib/location-index'
import type { LocationRow } from '~/lib/schemas'
import { parseAppLink } from '~/lib/scanner'

const loc = (id: string, name: string, parent_id: string | null = null): LocationRow => ({
  id,
  name,
  parent_id,
  description: '',
  created_at: '',
  updated_at: '',
})

describe('location index', () => {
  const index = buildLocationIndex([
    loc('garage0000', 'Garage'),
    loc('shelf20000', 'Shelf 2', 'garage0000'),
    loc('shelf10000', 'Shelf 10', 'garage0000'),
    loc('redbin0000', 'Red bin', 'shelf20000'),
    loc('kitchen000', 'Kitchen'),
  ])

  it('builds breadcrumb paths', () => {
    expect(index.label('redbin0000')).toBe('Garage › Shelf 2 › Red bin')
    expect(index.path(null)).toEqual([])
  })

  it('sorts children naturally', () => {
    expect(index.children.get('garage0000')!.map((l) => l.name)).toEqual(['Shelf 2', 'Shelf 10'])
  })

  it('finds everything nested inside a location', () => {
    expect([...index.descendantIds('garage0000')].toSorted()).toEqual([
      'garage0000',
      'redbin0000',
      'shelf10000',
      'shelf20000',
    ])
  })

  it('survives a cycle in the data', () => {
    const cyclic = buildLocationIndex([
      loc('a000000000', 'A', 'b000000000'),
      loc('b000000000', 'B', 'a000000000'),
    ])
    expect(cyclic.path('a000000000').length).toBeLessThanOrEqual(2)
  })
})

describe('QR links', () => {
  const origins = ['https://inventory.example.com']
  it('recognises location and item labels', () => {
    expect(parseAppLink('https://inventory.example.com/l/redbin0000', origins)).toEqual({
      kind: 'location',
      id: 'redbin0000',
    })
    expect(parseAppLink('https://inventory.example.com/i/abcdefghjk', origins)).toEqual({
      kind: 'item',
      id: 'abcdefghjk',
    })
  })
  it('ignores other sites and other pages', () => {
    expect(parseAppLink('https://evil.example/l/redbin0000', origins)).toBeNull()
    expect(parseAppLink('https://inventory.example.com/settings', origins)).toBeNull()
    expect(parseAppLink('4006381333931', origins)).toBeNull()
  })
})
