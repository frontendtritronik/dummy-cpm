import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, renderHook, waitFor } from '@testing-library/react'
import { HttpResponse, http } from 'msw/http'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { authSession } from '@/features/auth'
import { server } from '@/mocks/server'
import {
  monitoringInstancesSeedFixtures,
  monitoringMetaFixture,
} from '../mocks/instances.fixtures'
import {
  buildJobDetailInstancesParams,
  useMonitoringJobInstancesDetailQuery,
} from './instances.queries'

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

const TARGET_JOB_ID = '69f0b789-470a-417a-beef-27bf2e93df01'

describe('instances.queries — job execution history', () => {
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    authSession.logout()
  })

  it('useMonitoringJobInstancesDetailQuery requests jobId, size=10, and sortBy=runCreatedAt desc', async () => {
    let capturedSearch = ''
    const matching = monitoringInstancesSeedFixtures
      .filter((item) => item.jobId === TARGET_JOB_ID)
      .sort(
        (a, b) =>
          Date.parse(b.runCreatedAt ?? b.startedAt ?? '') -
          Date.parse(a.runCreatedAt ?? a.startedAt ?? ''),
      )

    server.use(
      http.get('*/api/v1/observability/job-instances', ({ request }) => {
        capturedSearch = new URL(request.url).search
        return HttpResponse.json({
          code: 'SUCCESS',
          message: 'Records retrieved successfully',
          data: {
            content: matching.slice(0, 10),
            pageMeta: {
              page: 0,
              size: 10,
              totalElements: matching.length,
              totalPages: 2,
            },
          },
          meta: monitoringMetaFixture,
        })
      }),
    )

    expect(buildJobDetailInstancesParams(TARGET_JOB_ID)).toEqual({
      jobId: TARGET_JOB_ID,
      page: 1,
      pageSize: 10,
      sortField: 'runCreatedAt',
      sortDir: 'desc',
    })

    authSession.login({
      token: 'tok-1',
      featureGrants: ['READ_MONITORING'],
      user: { name: 'Demo Operator' },
    })

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    const { result } = renderHook(
      () => useMonitoringJobInstancesDetailQuery(TARGET_JOB_ID),
      { wrapper: createWrapper(queryClient) },
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    const capturedParams = new URLSearchParams(capturedSearch)
    expect(capturedParams.get('jobId')).toBe(TARGET_JOB_ID)
    expect(capturedParams.get('page')).toBe('0')
    expect(capturedParams.get('size')).toBe('10')
    expect(capturedParams.get('sortBy')).toBe('runCreatedAt')
    expect(capturedParams.get('sortDir')).toBe('desc')
    expect(result.current.data?.items).toHaveLength(10)
    expect(result.current.data?.items[0]?.airflowRunId).toBe(
      'scheduled__2026-12-02T03:00:00+00:00',
    )
  })
})
