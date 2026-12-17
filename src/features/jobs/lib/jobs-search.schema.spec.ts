import { describe, expect, it } from 'vitest'
import { jobsRouteValidateSearch, jobsSearchSchema } from './jobs-search.schema'

describe('jobsSearchSchema', () => {
  it('applies safe defaults including jobName:asc sort when search params are empty or malformed, and preserves sort=none', () => {
    expect(jobsRouteValidateSearch({})).toEqual({
      page: 1,
      pageSize: 10,
      q: undefined,
      ownerNameContains: undefined,
      scheduleStatus: undefined,
      nextRunAtStart: undefined,
      nextRunAtEnd: undefined,
      sort: 'jobName:asc',
    })

    expect(
      jobsRouteValidateSearch({
        page: '-2',
        pageSize: '999',
        q: '   ',
        ownerNameContains: '  ',
        sort: 'unknownField:desc',
      }),
    ).toEqual({
      page: 1,
      pageSize: 10,
      q: undefined,
      ownerNameContains: undefined,
      scheduleStatus: undefined,
      nextRunAtStart: undefined,
      nextRunAtEnd: undefined,
      sort: 'jobName:asc',
    })

    expect(jobsRouteValidateSearch({ sort: 'none' }).sort).toBe('none')
    expect(jobsRouteValidateSearch({ sort: ' NONE ' }).sort).toBe('none')
  })

  it('trims q and ownerNameContains and accepts allowed page sizes and sort fields', () => {
    expect(
      jobsSearchSchema.parse({
        page: '3',
        pageSize: '25',
        q: '  Daily Usage  ',
        ownerNameContains: '  Mediation Ops ',
        sort: '  nextRunAt:desc  ',
      }),
    ).toMatchObject({
      page: 3,
      pageSize: 25,
      q: 'Daily Usage',
      ownerNameContains: 'Mediation Ops',
      sort: 'nextRunAt:desc',
    })
  })

  it('normalizes scheduleStatus subsets and treats empty, invalid, or all-3 selected as undefined', () => {
    expect(
      jobsRouteValidateSearch({
        scheduleStatus: ['active', 'invalid', 'paused', 'active'],
      }).scheduleStatus,
    ).toEqual(['active', 'paused'])

    expect(
      jobsRouteValidateSearch({
        scheduleStatus: 'stopped,paused',
      }).scheduleStatus,
    ).toEqual(['stopped', 'paused'])

    expect(
      jobsRouteValidateSearch({
        scheduleStatus: ['active', 'paused', 'stopped'],
      }).scheduleStatus,
    ).toBeUndefined()

    expect(
      jobsRouteValidateSearch({
        scheduleStatus: ['invalid'],
      }).scheduleStatus,
    ).toBeUndefined()
  })

  it('parses epoch ms or GMT+7/ISO strings for nextRunAtStart/nextRunAtEnd and clears inverted ranges', () => {
    const startMs = Date.parse('2026-11-27T00:00:00+07:00')
    const endMs = Date.parse('2026-11-27T23:59:59+07:00')

    expect(
      jobsRouteValidateSearch({
        nextRunAtStart: String(startMs),
        nextRunAtEnd: '2026-11-27T23:59:59+07:00',
      }),
    ).toMatchObject({
      nextRunAtStart: startMs,
      nextRunAtEnd: endMs,
    })

    expect(
      jobsRouteValidateSearch({
        nextRunAtStart: endMs,
        nextRunAtEnd: startMs,
      }),
    ).toMatchObject({
      nextRunAtStart: undefined,
      nextRunAtEnd: undefined,
    })

    expect(
      jobsRouteValidateSearch({
        nextRunAtStart: 'not-a-date',
        nextRunAtEnd: -5,
      }),
    ).toMatchObject({
      nextRunAtStart: undefined,
      nextRunAtEnd: undefined,
    })
  })
})
