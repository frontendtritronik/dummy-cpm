import { describe, expect, it } from 'vitest'

import {
  DEFAULT_INSTANCES_PAGE_SIZE,
  instancesRouteValidateSearch,
} from './instances-search.schema'

describe('instances-search.schema', () => {
  it('provides safe defaults when search params are empty or invalid', () => {
    expect(instancesRouteValidateSearch({})).toEqual({
      page: 1,
      pageSize: DEFAULT_INSTANCES_PAGE_SIZE,
      q: undefined,
      jobNameContains: undefined,
      runStatus: undefined,
      triggeringUserNameContains: undefined,
      startedAtStart: undefined,
      startedAtEnd: undefined,
      sort: undefined,
    })

    expect(
      instancesRouteValidateSearch({
        page: '-2',
        pageSize: '999',
        sort: 'unknownField:asc',
        startedAtStart: '2000',
        startedAtEnd: '1000',
        runStatus: ['queued', 'running', 'failed', 'success'],
      }),
    ).toEqual({
      page: 1,
      pageSize: DEFAULT_INSTANCES_PAGE_SIZE,
      q: undefined,
      jobNameContains: undefined,
      runStatus: undefined,
      triggeringUserNameContains: undefined,
      startedAtStart: undefined,
      startedAtEnd: undefined,
      sort: undefined,
    })
  })

  it('normalizes valid search params including pageSize 25, jobNameContains, subset runStatus, and valid sort', () => {
    expect(
      instancesRouteValidateSearch({
        page: '3',
        pageSize: '25',
        q: '  manual__2026+00:00  ',
        jobNameContains: '  Daily Usage  ',
        runStatus: ['failed', 'queued', 'invalid'],
        sort: 'runStatus:asc',
      }),
    ).toEqual({
      page: 3,
      pageSize: 25,
      q: 'manual__2026+00:00',
      jobNameContains: 'Daily Usage',
      runStatus: ['failed', 'queued'],
      triggeringUserNameContains: undefined,
      startedAtStart: undefined,
      startedAtEnd: undefined,
      sort: 'runStatus:asc',
    })
  })
})
