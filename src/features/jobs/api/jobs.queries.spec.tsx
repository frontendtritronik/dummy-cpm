import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { HttpResponse, http } from 'msw/http'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { authSession } from '@/features/auth'
import { server } from '@/mocks/server'
import {
  monitoringFixtures,
  monitoringJobsSeedFixtures,
  monitoringMetaFixture,
} from '../mocks/jobs.fixtures'
import { fetchMonitoringJobs, serializeJobsQueryParams } from './jobs.api'
import {
  monitoringKeys,
  useMonitoringFilterApplyExecutor,
  useMonitoringJobsQuery,
} from './jobs.queries'

vi.mock('@/app/env', () => ({
  env: {
    VITE_API_URL: 'http://localhost:3000/api',
    VITE_AUTH_STRATEGY: 'cookie',
  },
  isMswEnabled: false,
}))

function createWrapper(client: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>
  }
}

describe('jobs.api & jobs.queries', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    authSession.logout()
  })

  it('serializes repeated scheduleStatus keys, trims strings, and forwards AbortSignal', async () => {
    expect(
      serializeJobsQueryParams({
        page: 0,
        size: 10,
        search: 'usage',
        ownerNameContains: 'ops',
        scheduleStatus: ['active', 'paused'],
        nextRunAtStart: 1795712400000,
        sortBy: 'jobName',
        sortDir: 'asc',
      }),
    ).toBe(
      'page=0&size=10&search=usage&ownerNameContains=ops&scheduleStatus=active&scheduleStatus=paused&nextRunAtStart=1795712400000&sortBy=jobName&sortDir=asc',
    )

    let capturedUrl = ''
    server.use(
      http.get('*/api/v1/observability/jobs', ({ request }) => {
        capturedUrl = request.url
        return HttpResponse.json(monitoringFixtures.emptySuccess)
      }),
    )

    const controller = new AbortController()
    await fetchMonitoringJobs(
      {
        page: 1,
        pageSize: 10,
        q: '  usage  ',
        ownerNameContains: '  ops ',
        scheduleStatus: ['active', 'paused'],
        sortField: 'jobName',
        sortDir: 'asc',
      },
      controller.signal,
    )

    const parsed = new URL(capturedUrl)
    expect(parsed.searchParams.get('page')).toBe('0')
    expect(parsed.searchParams.get('size')).toBe('10')
    expect(parsed.searchParams.get('search')).toBe('usage')
    expect(parsed.searchParams.get('ownerNameContains')).toBe('ops')
    expect(parsed.searchParams.getAll('scheduleStatus')).toEqual([
      'active',
      'paused',
    ])
    expect(parsed.searchParams.get('sortBy')).toBe('jobName')
    expect(parsed.searchParams.get('sortDir')).toBe('asc')

    expect(
      serializeJobsQueryParams({
        page: 0,
        size: 10,
      }),
    ).toBe('page=0&size=10')

    await fetchMonitoringJobs({
      page: 1,
      pageSize: 10,
    })
    const unsortedParsed = new URL(capturedUrl)
    expect(unsortedParsed.searchParams.get('sortBy')).toBeNull()
    expect(unsortedParsed.searchParams.get('sortDir')).toBeNull()
  })

  it('maps query data via pure adapter select and includes all applied params in monitoringKeys', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    const params = {
      page: 1,
      pageSize: 10,
      q: 'Daily Usage',
      sortField: 'jobName' as const,
      sortDir: 'asc' as const,
    }

    const currentEpoch = authSession.getEpoch()
    expect(monitoringKeys.jobsList(params)).toEqual([
      'monitoring',
      'jobs',
      'list',
      currentEpoch,
      {
        page: 1,
        pageSize: 10,
        q: 'Daily Usage',
        ownerNameContains: undefined,
        scheduleStatus: undefined,
        nextRunAtStart: undefined,
        nextRunAtEnd: undefined,
        sortField: 'jobName',
        sortDir: 'asc',
      },
    ])

    const { result } = renderHook(() => useMonitoringJobsQuery(params), {
      wrapper: createWrapper(queryClient),
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.items.length).toBeGreaterThan(0)
    expect(result.current.data?.items[0]?.jobName).toBe('Daily Usage')
  })

  it('aborts superseded filter apply requests so stale responses cannot overwrite the latest apply', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    let resolveFirst: ((value: Response) => void) | undefined
    server.use(
      http.get('*/api/v1/observability/jobs', ({ request }) => {
        const url = new URL(request.url)
        const owner = url.searchParams.get('ownerNameContains')
        if (owner === 'slow') {
          return new Promise<Response>((resolve) => {
            resolveFirst = resolve
          })
        }
        return HttpResponse.json(monitoringFixtures.emptySuccess)
      }),
    )

    const { result } = renderHook(() => useMonitoringFilterApplyExecutor(), {
      wrapper: createWrapper(queryClient),
    })

    let firstPromise: Promise<{ status: string }>
    let secondPromise: Promise<{ status: string }>

    await act(async () => {
      firstPromise = result.current.executeApply({
        page: 1,
        pageSize: 10,
        ownerNameContains: 'slow',
        sortField: 'jobName',
        sortDir: 'asc',
      })
      secondPromise = result.current.executeApply({
        page: 1,
        pageSize: 10,
        ownerNameContains: 'fast',
        sortField: 'jobName',
        sortDir: 'asc',
      })
    })

    const secondOutcome = await secondPromise!
    expect(secondOutcome.status).toBe('applied')

    await act(async () => {
      resolveFirst?.(HttpResponse.json(monitoringFixtures.emptySuccess))
    })
    const firstOutcome = await firstPromise!
    expect(firstOutcome.status).toBe('aborted')
  })

  it('isolates list and apply caches by session epoch and discards late responses after session change', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    const session1Payload = {
      code: 'SUCCESS',
      message: 'Records retrieved successfully',
      data: {
        content: [
          {
            ...monitoringJobsSeedFixtures[0]!,
            jobId: 'session-1-job',
            jobName: 'Session 1 Job',
          },
        ],
        pageMeta: { page: 0, size: 10, totalElements: 1, totalPages: 1 },
      },
      meta: monitoringMetaFixture,
    }
    const session2Payload = {
      code: 'SUCCESS',
      message: 'Records retrieved successfully',
      data: {
        content: [
          {
            ...monitoringJobsSeedFixtures[0]!,
            jobId: 'session-2-job',
            jobName: 'Session 2 Job',
          },
        ],
        pageMeta: { page: 0, size: 10, totalElements: 1, totalPages: 1 },
      },
      meta: monitoringMetaFixture,
    }

    let resolveLateApply: ((value: Response) => void) | undefined
    let resolveSession2List: ((value: Response) => void) | undefined
    let activeToken: string | null = null

    server.use(
      http.get('*/api/v1/observability/jobs', ({ request }) => {
        const url = new URL(request.url)
        if (url.searchParams.get('ownerNameContains') === 'late-apply') {
          return new Promise<Response>((resolve) => {
            resolveLateApply = resolve
          })
        }
        if (activeToken === 'token-session-2') {
          return new Promise<Response>((resolve) => {
            resolveSession2List = resolve
          })
        }
        return HttpResponse.json(session1Payload)
      }),
    )

    const params = { page: 1, pageSize: 10 }
    const applyParams = {
      page: 1,
      pageSize: 10,
      ownerNameContains: 'late-apply',
    }

    // Session 1
    authSession.login({
      token: 'token-session-1',
      featureGrants: ['READ_MONITORING'],
      user: { name: 'Operator One' },
    })
    activeToken = 'token-session-1'
    const session1Epoch = authSession.getEpoch()

    const queryHook = renderHook(() => useMonitoringJobsQuery(params), {
      wrapper: createWrapper(queryClient),
    })
    await waitFor(() => expect(queryHook.result.current.isSuccess).toBe(true))
    expect(queryHook.result.current.data?.items[0]?.jobName).toBe(
      'Session 1 Job',
    )

    const applyHook = renderHook(() => useMonitoringFilterApplyExecutor(), {
      wrapper: createWrapper(queryClient),
    })

    let lateApplyPromise: Promise<{ status: string }>
    await act(async () => {
      lateApplyPromise = applyHook.result.current.executeApply(applyParams)
    })

    // Session expires and Session 2 logs in with READ_MONITORING
    await act(async () => {
      authSession.expire()
      authSession.login({
        token: 'token-session-2',
        featureGrants: ['READ_MONITORING'],
        user: { name: 'Operator Two' },
      })
      activeToken = 'token-session-2'
    })
    const session2Epoch = authSession.getEpoch()
    expect(session2Epoch).not.toBe(session1Epoch)

    // While Session 2 request is still pending, Session 1 data must NEVER appear
    expect(queryHook.result.current.data).toBeUndefined()

    // Late Apply response from Session 1 finishes after session change
    await act(async () => {
      resolveLateApply?.(HttpResponse.json(session1Payload))
    })
    const lateApplyOutcome = await lateApplyPromise!
    expect(lateApplyOutcome.status).toBe('aborted')
    expect(
      queryClient.getQueryData(
        monitoringKeys.jobsList(applyParams, session2Epoch),
      ),
    ).toBeUndefined()
    expect(
      queryClient.getQueryData(
        monitoringKeys.jobsList(applyParams, session1Epoch),
      ),
    ).toBeUndefined()

    // Complete Session 2 request
    await act(async () => {
      resolveSession2List?.(HttpResponse.json(session2Payload))
    })
    await waitFor(() =>
      expect(queryHook.result.current.data?.items[0]?.jobName).toBe(
        'Session 2 Job',
      ),
    )
  })
})
