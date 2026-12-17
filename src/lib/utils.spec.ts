import { describe, expect, it } from 'vitest'

import { nonEmptyString, trimToUndefined } from './utils'

describe('nonEmptyString', () => {
  it('returns undefined for nullish or empty strings', () => {
    expect(nonEmptyString(undefined)).toBeUndefined()
    expect(nonEmptyString(null)).toBeUndefined()
    expect(nonEmptyString('')).toBeUndefined()
  })

  it('preserves non-empty strings including whitespace without trimming', () => {
    expect(nonEmptyString('   ')).toBe('   ')
    expect(nonEmptyString(' hello ')).toBe(' hello ')
  })
})

describe('trimToUndefined', () => {
  it('returns undefined for nullish, empty, or whitespace-only strings', () => {
    expect(trimToUndefined(undefined)).toBeUndefined()
    expect(trimToUndefined(null)).toBeUndefined()
    expect(trimToUndefined('')).toBeUndefined()
    expect(trimToUndefined('   \t\n  ')).toBeUndefined()
  })

  it('returns the trimmed string when non-blank', () => {
    expect(trimToUndefined('  admin  ')).toBe('admin')
    expect(trimToUndefined('value')).toBe('value')
  })
})
