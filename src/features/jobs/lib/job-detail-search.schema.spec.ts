import { describe, expect, it } from 'vitest'
import {
  isValidJobUuid,
  jobDetailRouteValidateSearch,
  toJobsReturnSearchParams,
} from './job-detail-search.schema'

describe('job-detail-search.schema', () => {
  it('validates canonical UUID job IDs and rejects invalid paths', () => {
    expect(isValidJobUuid('69f0b789-470a-417a-beef-27bf2e93df01')).toBe(true)
    expect(isValidJobUuid('69F0B789-470A-417A-BEEF-27BF2E93DF01')).toBe(true)
    expect(isValidJobUuid('not-a-uuid')).toBe(false)
    expect(isValidJobUuid('69f0b789-470a-417a-beef-27bf2e93df01 ')).toBe(false)
    expect(isValidJobUuid('')).toBe(false)
    expect(isValidJobUuid(undefined)).toBe(false)
  })

  it('keeps direct-link search empty and preserves valid origin Job List params', () => {
    expect(jobDetailRouteValidateSearch({})).toEqual({})
    expect(toJobsReturnSearchParams({})).toBeUndefined()

    const validOrigin = jobDetailRouteValidateSearch({
      page: '3',
      pageSize: 25,
      q: '  daily  ',
      ownerNameContains: '  Ops  ',
      scheduleStatus: ['active', 'paused'],
      nextRunAtStart: 1700000000000,
      nextRunAtEnd: 1700086400000,
      sort: 'nextRunAt:desc',
    })

    expect(validOrigin).toEqual({
      page: 3,
      pageSize: 25,
      q: 'daily',
      ownerNameContains: 'Ops',
      scheduleStatus: ['active', 'paused'],
      nextRunAtStart: 1700000000000,
      nextRunAtEnd: 1700086400000,
      sort: 'nextRunAt:desc',
    })
    expect(toJobsReturnSearchParams(validOrigin)).toEqual(validOrigin)
  })

  it('drops invalid search values and inverted nextRun bounds safely', () => {
    const parsed = jobDetailRouteValidateSearch({
      page: -5,
      pageSize: 999,
      scheduleStatus: ['active', 'paused', 'stopped'],
      nextRunAtStart: 2000,
      nextRunAtEnd: 1000,
      sort: 'invalid:asc',
    })

    expect(parsed).toEqual({})
    expect(toJobsReturnSearchParams(parsed)).toBeUndefined()
  })
})
