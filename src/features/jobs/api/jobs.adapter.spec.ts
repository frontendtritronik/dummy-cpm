import { describe, expect, it } from 'vitest'
import {
  countActiveJobFilters,
  parseNextRunRangeValue,
  serializeNextRunRangeValue,
  toJobsApiQueryParams,
  toJobsFilterFormValues,
  toJobsListModel,
  toJobsPageMetaModel,
  toJobsQueryParams,
  toObservabilityJobModel,
} from './jobs.adapter'

describe('jobs.adapter', () => {
  it('maps DTO fields including null scheduleType/lastModifiedBy/ownerName and enforces Queued/Paused/Stopped timestamp rules', () => {
    const activeJob = toObservabilityJobModel({
      jobId: 'job-1',
      jobName: '  Daily Usage  ',
      ownerName: 'Mediation Ops',
      scheduleStatus: 'active',
      scheduleType: 'Every 30 Minutes',
      lastModifiedBy: 'Demo Operator',
      lastRunStatus: 'queued',
      lastRunStartedAt: '2026-11-26T17:00:00Z',
      nextRunAt: '2026-11-27T02:30:00Z',
      tags: ['usage', '  daily  ', 'usage', ''],
    })

    expect(activeJob).toEqual({
      jobId: 'job-1',
      jobName: 'Daily Usage',
      ownerName: 'Mediation Ops',
      scheduleStatus: 'active',
      scheduleType: 'Every 30 Minutes',
      lastModifiedBy: 'Demo Operator',
      lastRunStatus: 'queued',
      lastRunStartedAt: null,
      nextRunAt: '2026-11-27T02:30:00Z',
      tags: ['usage', 'daily'],
    })

    const pausedJob = toObservabilityJobModel({
      jobId: 'job-2',
      jobName: 'Paused Cleanup',
      ownerName: '   ',
      scheduleStatus: 'paused',
      scheduleType: null,
      lastModifiedBy: null,
      lastRunStatus: 'success',
      lastRunStartedAt: '2026-11-26T17:00:00Z',
      nextRunAt: '2026-11-28T00:00:00Z',
      tags: [],
    })

    expect(pausedJob).toEqual({
      jobId: 'job-2',
      jobName: 'Paused Cleanup',
      ownerName: null,
      scheduleStatus: 'paused',
      scheduleType: null,
      lastModifiedBy: null,
      lastRunStatus: 'success',
      lastRunStartedAt: '2026-11-26T17:00:00Z',
      nextRunAt: null,
      tags: [],
    })
  })

  it('converts 0-based API page to 1-based UI page and handles totalPages === 0 safely', () => {
    expect(
      toJobsPageMetaModel(
        { page: 0, size: 10, totalElements: 0, totalPages: 0 },
        1,
        10,
        0,
      ),
    ).toEqual({
      page: 1,
      pageSize: 10,
      totalElements: 0,
      totalPages: 0,
    })

    const result = toJobsListModel({
      code: 'SUCCESS',
      message: 'Records retrieved successfully',
      data: {
        content: [],
        pageMeta: { page: 2, size: 25, totalElements: 60, totalPages: 3 },
      },
      meta: {
        timestamp: '2026-11-27T01:00:00Z',
        requestId: '91850efb-a495-46fd-a368-fbd93eb8be4a',
      },
    })

    expect(result.pageMeta).toEqual({
      page: 3,
      pageSize: 25,
      totalElements: 60,
      totalPages: 3,
    })
  })

  it('serializes API query params, omits scheduleStatus when all 3 are selected, and counts active Filter (N)', () => {
    const queryParams = toJobsQueryParams({
      page: 2,
      pageSize: 25,
      q: '  usage  ',
      ownerNameContains: '  ops ',
      scheduleStatus: ['active', 'paused'],
      nextRunAtStart: 1795712400000,
      nextRunAtEnd: undefined,
      sort: 'nextRunAt:desc',
    })

    expect(toJobsApiQueryParams(queryParams)).toEqual({
      page: 1,
      size: 25,
      search: 'usage',
      ownerNameContains: 'ops',
      scheduleStatus: ['active', 'paused'],
      nextRunAtStart: 1795712400000,
      sortBy: 'nextRunAt',
      sortDir: 'desc',
    })

    expect(
      toJobsApiQueryParams({
        page: 1,
        pageSize: 10,
        scheduleStatus: ['active', 'paused', 'stopped'],
      }),
    ).toEqual({
      page: 0,
      size: 10,
    })

    expect(
      toJobsQueryParams({
        page: 1,
        pageSize: 10,
        q: undefined,
        ownerNameContains: undefined,
        scheduleStatus: undefined,
        nextRunAtStart: undefined,
        nextRunAtEnd: undefined,
        sort: 'none',
      }),
    ).toEqual({
      page: 1,
      pageSize: 10,
      q: undefined,
      ownerNameContains: undefined,
      scheduleStatus: undefined,
      nextRunAtStart: undefined,
      nextRunAtEnd: undefined,
      sortField: undefined,
      sortDir: undefined,
    })

    expect(
      countActiveJobFilters({
        ownerNameContains: 'ops',
        scheduleStatus: ['active'],
        nextRunAtStart: 1795712400000,
        nextRunAtEnd: 1795798799000,
      }),
    ).toBe(3)

    expect(
      countActiveJobFilters({
        ownerNameContains: undefined,
        scheduleStatus: ['active', 'paused', 'stopped'],
        nextRunAtStart: undefined,
        nextRunAtEnd: undefined,
      }),
    ).toBe(0)

    const serialized = serializeNextRunRangeValue(1795712400000, 1795798799000)
    expect(parseNextRunRangeValue(serialized)).toEqual({
      nextRunAtStart: 1795712400000,
      nextRunAtEnd: 1795798799000,
    })
    expect(
      toJobsFilterFormValues({
        ownerNameContains: undefined,
        scheduleStatus: undefined,
        nextRunAtStart: undefined,
        nextRunAtEnd: undefined,
      }),
    ).toEqual({
      ownerNameContains: undefined,
      scheduleStatus: ['active', 'paused', 'stopped'],
      nextRunRange: undefined,
    })
  })
})
