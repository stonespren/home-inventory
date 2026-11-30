import { describe, expect, it } from 'vitest'
import { ID_PATTERN, newId } from '~/lib/ids'
import { itemInput, itemPatch, locationPatch, tagPatch } from '~/lib/schemas'

describe('ids', () => {
  it('are short, QR-friendly and unique', () => {
    const ids = new Set(Array.from({ length: 5000 }, newId))
    expect(ids.size).toBe(5000)
    for (const id of ids) expect(id).toMatch(ID_PATTERN)
  })
})

describe('patch schemas', () => {
  // Regression: deriving patches from schemas with .default() made every
  // partial update reset the fields it didn't send (e.g. a quantity bump
  // cleared the item's location).
  it('only contain the fields that were sent', () => {
    expect(itemPatch.parse({ id: 'abcdefghjk', quantity: 3 })).toEqual({
      id: 'abcdefghjk',
      quantity: 3,
    })
    expect(locationPatch.parse({ id: 'abcdefghjk', name: 'Shed' })).toEqual({
      id: 'abcdefghjk',
      name: 'Shed',
    })
    expect(tagPatch.parse({ id: 'abcdefghjk', color: 'red' })).toEqual({
      id: 'abcdefghjk',
      color: 'red',
    })
  })

  it('still validate the fields they contain', () => {
    expect(() => itemPatch.parse({ id: 'abcdefghjk', quantity: -1 })).toThrow()
    expect(() => itemPatch.parse({ id: 'not an id' })).toThrow()
  })
})

describe('item input', () => {
  it('fills defaults for a minimal insert', () => {
    const row = itemInput.parse({ id: 'abcdefghjk', name: '  Tape  ' })
    expect(row).toMatchObject({
      name: 'Tape',
      quantity: 1,
      location_id: null,
      barcode: null,
      notes: '',
    })
  })

  it('normalises an empty barcode to null', () => {
    expect(itemInput.parse({ id: 'abcdefghjk', name: 'x', barcode: '  ' }).barcode).toBeNull()
  })
})
