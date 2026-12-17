import { describe, expect, it } from 'vitest'

import { instancesRouteValidateSearch } from '../lib/instances-search.schema'
import {
  buildJobInstanceRowId,
  countActiveInstanceFilters,
  formatDurationSeconds,
  sortJobDetailInstances,
  toInstancesApiQueryParams,
  toInstancesListModel,
  toInstancesQueryParams,
} from './instances.adapter'
import { serializeInstancesQueryParams } from './instances.api'

describe('instances.adapter & serializer', () => {
  it('formats durations including 0, 125s, and null', () => {
    expect(formatDurationSeconds(0)).toBe('00:00:00')
    expect(formatDurationSeconds(125)).toBe('00:02:05')
    expect(formatDurationSeconds(null)).toBe('—')
  })

  it('maps queued, scheduled, manual null, and jobVersion null cleanly', () => {
    const model = toInstancesListModel({
      code: 'SUCCESS',
      message: 'Records retrieved successfully',
      meta: { timestamp: '2026-11-27T01:00:00Z', requestId: 'req-1' },
      data: {
        content: [
          {
            jobId: 'job-1',
            jobName: 'Daily Usage',
            jobVersion: 3,
            airflowRunId: 'scheduled__2026-11-26T17:00:00+00:00',
            runStatus: 'success',
            startedAt: '2026-11-26T17:00:00Z',
            durationSeconds: 125,
            triggerType: 'scheduled',
            triggeringUserName: null,
          },
          {
            jobId: 'job-2',
            jobName: 'Manual Job',
            jobVersion: null,
            airflowRunId: 'manual__2026-11-27T01:00:00+00:00',
            runStatus: 'queued',
            startedAt: '2026-11-27T01:00:00Z',
            durationSeconds: 15,
            triggerType: 'manual',
            triggeringUserName: null,
          },
        ],
        pageMeta: { page: 0, size: 10, totalElements: 2, totalPages: 1 },
      },
    })

    expect(model.pageMeta.page).toBe(1)
    expect(model.items[0]).toMatchObject({
      id: buildJobInstanceRowId(
        'job-1',
        'scheduled__2026-11-26T17:00:00+00:00',
      ),
      airflowRunId: 'scheduled__2026-11-26T17:00:00+00:00',
      jobVersionDisplay: '3',
      durationDisplay: '00:02:05',
      runningTypeDisplay: 'Scheduled',
      triggeringUserDisplay: '-',
    })
    expect(model.items[1]).toMatchObject({
      jobVersionDisplay: '—',
      startedAt: null,
      durationSeconds: null,
      durationDisplay: '—',
      runningTypeDisplay: 'Manual',
      triggeringUserDisplay: '—',
    })
  })

  it('serializes %2B for plus sign, repeated runStatus, and omits time bounds when empty', () => {
    const queryParams = toInstancesQueryParams(
      instancesRouteValidateSearch({
        page: 1,
        pageSize: 10,
        q: '2026-11-26T17:00:00+00:00',
        jobNameContains: 'Daily Usage',
        runStatus: ['queued', 'success'],
        sort: 'startedAt:desc',
      }),
    )
    const serialized = serializeInstancesQueryParams(
      toInstancesApiQueryParams(queryParams),
    )

    expect(serialized).toBe(
      'page=0&size=10&sortBy=startedAt&sortDir=desc&search=2026-11-26T17%3A00%3A00%2B00%3A00&jobNameContains=Daily%20Usage&runStatus=queued&runStatus=success',
    )

    const allStatuses = toInstancesApiQueryParams({
      page: 1,
      pageSize: 10,
      runStatus: ['queued', 'running', 'failed', 'success'],
    })
    const serializedAll = serializeInstancesQueryParams(allStatuses)
    expect(serializedAll).toBe('page=0&size=10')
    expect(serializedAll).not.toContain('runStatus=')
    expect(serializedAll).not.toContain('sortBy=')
    expect(serializedAll).not.toContain('sortDir=')
    expect(serializedAll).not.toContain('startedAtStart=')
    expect(serializedAll).not.toContain('startedAtEnd=')

    expect(
      toInstancesApiQueryParams({
        page: 1,
        pageSize: 10,
        sortField: 'jobName',
      }),
    ).toEqual({
      page: 0,
      size: 10,
      sortBy: 'jobName',
      sortDir: 'asc',
    })
  })

  it('counts active filters per field group cleanly', () => {
    expect(
      countActiveInstanceFilters(
        instancesRouteValidateSearch({
          jobNameContains: 'Daily Usage',
          runStatus: ['queued', 'running', 'failed', 'success'],
        }),
      ),
    ).toBe(1)

    expect(
      countActiveInstanceFilters(
        instancesRouteValidateSearch({
          jobNameContains: 'Daily',
          runStatus: ['failed'],
          triggeringUserNameContains: 'ops',
          startedAtStart: 1000,
          startedAtEnd: 2000,
        }),
      ),
    ).toBe(4)
  })

  it('serializes exact jobId + runCreatedAt and sorts Last 10 Instances locally with nulls last and airflowRunId tiebreaker', () => {
    const serialized = serializeInstancesQueryParams(
      toInstancesApiQueryParams({
        jobId: '69f0b789-470a-417a-beef-27bf2e93df01',
        page: 1,
        pageSize: 10,
        sortField: 'runCreatedAt',
        sortDir: 'desc',
      }),
    )
    expect(serialized).toBe(
      'jobId=69f0b789-470a-417a-beef-27bf2e93df01&page=0&size=10&sortBy=runCreatedAt&sortDir=desc',
    )

    const items = [
      {
        id: '1::b',
        jobId: '1',
        jobName: 'Job',
        jobVersion: 2,
        jobVersionDisplay: '2',
        airflowRunId: 'b_run',
        runStatus: 'success' as const,
        startedAt: '2026-12-02T03:00:00Z',
        durationSeconds: 120,
        durationDisplay: '00:02:00',
        triggerType: 'scheduled' as const,
        runningTypeDisplay: 'Scheduled' as const,
        triggeringUserName: null,
        triggeringUserDisplay: '-',
      },
      {
        id: '1::q',
        jobId: '1',
        jobName: 'Job',
        jobVersion: 2,
        jobVersionDisplay: '2',
        airflowRunId: 'q_run',
        runStatus: 'queued' as const,
        startedAt: null,
        durationSeconds: null,
        durationDisplay: '—',
        triggerType: 'scheduled' as const,
        runningTypeDisplay: 'Scheduled' as const,
        triggeringUserName: null,
        triggeringUserDisplay: '-',
      },
      {
        id: '1::a',
        jobId: '1',
        jobName: 'Job',
        jobVersion: 2,
        jobVersionDisplay: '2',
        airflowRunId: 'a_run',
        runStatus: 'failed' as const,
        startedAt: '2026-12-02T01:00:00Z',
        durationSeconds: 120,
        durationDisplay: '00:02:00',
        triggerType: 'manual' as const,
        runningTypeDisplay: 'Manual' as const,
        triggeringUserName: 'Alice',
        triggeringUserDisplay: 'Alice',
      },
      {
        id: '1::r',
        jobId: '1',
        jobName: 'Job',
        jobVersion: 2,
        jobVersionDisplay: '2',
        airflowRunId: 'r_run',
        runStatus: 'running' as const,
        startedAt: '2026-12-02T04:00:00Z',
        durationSeconds: 15,
        durationDisplay: '00:00:15',
        triggerType: 'scheduled' as const,
        runningTypeDisplay: 'Scheduled' as const,
        triggeringUserName: null,
        triggeringUserDisplay: '-',
      },
    ]

    expect(
      sortJobDetailInstances(items, {
        field: 'runStatus',
        direction: 'asc',
      }).map((i) => i.runStatus),
    ).toEqual(['failed', 'queued', 'running', 'success'])

    expect(
      sortJobDetailInstances(items, {
        field: 'runStatus',
        direction: 'desc',
      }).map((i) => i.runStatus),
    ).toEqual(['success', 'running', 'queued', 'failed'])

    expect(
      sortJobDetailInstances(items, {
        field: 'durationSeconds',
        direction: 'asc',
      }).map((i) => i.airflowRunId),
    ).toEqual(['r_run', 'a_run', 'b_run', 'q_run'])

    expect(
      sortJobDetailInstances(items, {
        field: 'durationSeconds',
        direction: 'desc',
      }).map((i) => i.airflowRunId),
    ).toEqual(['a_run', 'b_run', 'r_run', 'q_run'])

    expect(
      sortJobDetailInstances(items, {
        field: 'startedAt',
        direction: 'desc',
      }).map((i) => i.airflowRunId),
    ).toEqual(['r_run', 'b_run', 'a_run', 'q_run'])

    expect(
      sortJobDetailInstances(items, null).map((i) => i.airflowRunId),
    ).toEqual(['b_run', 'q_run', 'a_run', 'r_run'])
  })
})
