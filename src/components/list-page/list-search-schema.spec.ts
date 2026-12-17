import { describe, expect, it } from 'vitest'
import { z } from 'zod'

import {
  createListSearchSchema,
  createMultiEnumSearchSchema,
  dateRangeValueSchema,
  formatDateToIsoDate,
  formatSortParamValue,
  isoDateStringSchema,
  optionalBooleanFlagSearchSchema,
  parseIsoDateToDate,
  parseSortParamValue,
} from './list-search-schema'

describe('list-search-schema', () => {
  it('validates strict calendar ISO dates and rejects impossible dates', () => {
    expect(isoDateStringSchema.safeParse('2026-11-16').success).toBe(true)
    expect(isoDateStringSchema.safeParse('2026-02-30').success).toBe(false)
    expect(isoDateStringSchema.safeParse('16-11-2026').success).toBe(false)
  })

  it('rejects inverted date ranges where dateFrom is after dateTo', () => {
    expect(
      dateRangeValueSchema.safeParse({
        dateFrom: '2026-11-10',
        dateTo: '2026-11-16',
      }).success,
    ).toBe(true)

    const inverted = dateRangeValueSchema.safeParse({
      dateFrom: '2026-11-18',
      dateTo: '2026-11-10',
    })
    expect(inverted.success).toBe(false)
  })

  it('recovers safely in createListSearchSchema on invalid URL params and inverted ranges', () => {
    const schema = createListSearchSchema({
      pageSizeOptions: [10, 25],
      defaultPageSize: 10,
      sortableFields: ['fullName', 'lastLoginAt'],
      filtersSchema: {
        role: z.enum(['Administrator', 'Analyst']).optional().catch(undefined),
      },
    })

    const valid = schema.parse({
      page: '2',
      pageSize: '25',
      q: '  budi  ',
      sort: 'fullName:desc',
      role: 'Analyst',
      dateFrom: '2026-11-01',
      dateTo: '2026-11-16',
    })

    expect(valid).toEqual({
      page: 2,
      pageSize: 25,
      q: 'budi',
      sort: 'fullName:desc',
      role: 'Analyst',
      date: undefined,
      dateFrom: '2026-11-01',
      dateTo: '2026-11-16',
    })

    const recovered = schema.parse({
      page: -3,
      pageSize: 999,
      q: '   ',
      sort: 'unknownField:asc',
      role: 'InvalidRole',
      date: '2026-02-30',
      dateFrom: '2026-11-20',
      dateTo: '2026-11-05',
    })

    expect(recovered).toEqual({
      page: 1,
      pageSize: 10,
      q: undefined,
      sort: undefined,
      role: undefined,
      date: undefined,
      dateFrom: undefined,
      dateTo: undefined,
    })
  })

  it('converts Date <-> YYYY-MM-DD and sort models consistently', () => {
    const parsedDate = parseIsoDateToDate('2026-11-16')
    expect(parsedDate).toBeInstanceOf(Date)
    expect(formatDateToIsoDate(parsedDate)).toBe('2026-11-16')
    expect(parseIsoDateToDate('2026-02-30')).toBeUndefined()

    const sortModel = parseSortParamValue('lastLoginAt:asc', ['lastLoginAt'])
    expect(sortModel).toEqual({ field: 'lastLoginAt', direction: 'asc' })
    expect(formatSortParamValue(sortModel)).toBe('lastLoginAt:asc')
    expect(parseSortParamValue('evil:asc', ['lastLoginAt'])).toBeNull()
  })

  it('parses multi-enum arrays, comma-separated values, and boolean flags safely', () => {
    const schema = createListSearchSchema({
      filtersSchema: {
        roles: createMultiEnumSearchSchema([
          'Administrator',
          'Analyst',
          'Viewer',
        ]),
        activeOnly: optionalBooleanFlagSearchSchema,
      },
    })

    expect(
      schema.parse({
        roles: ['Administrator', 'Unknown', 'Analyst', 'Administrator'],
        activeOnly: 'true',
      }),
    ).toMatchObject({
      roles: ['Administrator', 'Analyst'],
      activeOnly: true,
    })

    expect(
      schema.parse({
        roles: 'Analyst,Viewer,Bogus',
        activeOnly: 'false',
      }),
    ).toMatchObject({
      roles: ['Analyst', 'Viewer'],
      activeOnly: undefined,
    })

    expect(
      schema.parse({
        roles: 'InvalidOnly',
        activeOnly: 'anything',
      }),
    ).toMatchObject({
      roles: undefined,
      activeOnly: undefined,
    })
  })
})
