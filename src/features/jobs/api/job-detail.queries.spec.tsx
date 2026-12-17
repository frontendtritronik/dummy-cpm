import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { HttpResponse, http } from 'msw/http'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { authSession } from '@/features/auth'
import { server } from '@/mocks/server'
import {
  monitoringFixtures,
  monitoringJobDetailsSeedFixtures,
  monitoringMetaFixture,
} from '../mocks/jobs.fixtures'
import {
  fetchMonitoringJobDetail,
  patchMonitoringJobDetail,
} from './job-detail.api'
import {
  useMonitoringJobDetailQuery,
  useUpdateMonitoringJobMutation,
} from './job-detail.queries'
import { monitoringKeys } from './jobs.queries'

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

describe('job-detail.api & job-detail.queries', () => {
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    authSession.logout()
  })

  it('fetches and patches job detail with encoded jobId and AbortSignal', async () => {
    const seed = monitoringJobDetailsSeedFixtures[0]!
    let capturedGetUrl = ''
    let capturedPatchMethod = ''
    let capturedPatchBody: unknown = null

    server.use(
      http.get('*/api/v1/observability/jobs/:jobId', ({ request }) => {
        capturedGetUrl = request.url
        return HttpResponse.json({
          code: 'SUCCESS',
          message: 'Record retrieved successfully',
          data: seed,
          meta: monitoringMetaFixture,
        })
      }),
      http.patch('*/api/v1/observability/jobs/:jobId', async ({ request }) => {
        capturedPatchMethod = request.method
        capturedPatchBody = await request.json()
        return HttpResponse.json({
          code: 'SUCCESS',
          message: 'Updated',
          data: {
            ...seed,
            jobName: 'Daily Usage Updated',
            metadataRevision: 'rev-2',
          },
          meta: monitoringMetaFixture,
        })
      }),
    )

    const getController = new AbortController()
    const detailRes = await fetchMonitoringJobDetail(
      TARGET_JOB_ID,
      getController.signal,
    )
    expect(capturedGetUrl).toContain(
      `/api/v1/observability/jobs/${TARGET_JOB_ID}`,
    )
    expect(detailRes.data.metadataRevision).toBe('rev-1')

    const patchController = new AbortController()
    const patchRes = await patchMonitoringJobDetail(
      TARGET_JOB_ID,
      {
        expectedMetadataRevision: 'rev-1',
        jobName: 'Daily Usage Updated',
      },
      patchController.signal,
    )
    expect(capturedPatchMethod).toBe('PATCH')
    expect(capturedPatchBody).toEqual({
      expectedMetadataRevision: 'rev-1',
      jobName: 'Daily Usage Updated',
    })
    expect(patchRes.data.metadataRevision).toBe('rev-2')
  })

  it('useMonitoringJobDetailQuery selects domain model and drops prior session caches', async () => {
    const seed = monitoringJobDetailsSeedFixtures[0]!
    server.use(
      http.get('*/api/v1/observability/jobs/:jobId', () =>
        HttpResponse.json({
          code: 'SUCCESS',
          message: 'Record retrieved successfully',
          data: seed,
          meta: monitoringMetaFixture,
        }),
      ),
    )

    authSession.login({
      token: 'tok-1',
      featureGrants: ['READ_MONITORING'],
      user: { name: 'Demo Operator' },
    })

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    const { result } = renderHook(
      () => useMonitoringJobDetailQuery(TARGET_JOB_ID),
      { wrapper: createWrapper(queryClient) },
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toMatchObject({
      jobId: TARGET_JOB_ID,
      jobName: 'Daily Usage',
      metadataRevision: 'rev-1',
      jobVersion: 1,
    })

    const epochBeforeLogout = authSession.getEpoch()
    expect(
      queryClient.getQueryData(
        monitoringKeys.jobDetail(TARGET_JOB_ID, epochBeforeLogout),
      ),
    ).toBeDefined()

    act(() => {
      authSession.login({
        token: 'tok-2',
        featureGrants: ['READ_MONITORING'],
        user: { name: 'Demo Operator 2' },
      })
    })

    await waitFor(() => {
      expect(
        queryClient.getQueryData(
          monitoringKeys.jobDetail(TARGET_JOB_ID, epochBeforeLogout),
        ),
      ).toBeUndefined()
    })
  })

  it('useUpdateMonitoringJobMutation updates detail cache and invalidates job lists on 200', async () => {
    const seed = monitoringJobDetailsSeedFixtures[0]!
    const updatedSeed = {
      ...seed,
      jobName: 'Daily Usage Refactored',
      description: null,
      tags: ['usage', 'v2'],
      metadataRevision: 'rev-2',
    }

    server.use(
      http.patch('*/api/v1/observability/jobs/:jobId', () =>
        HttpResponse.json({
          code: 'SUCCESS',
          message: 'Updated',
          data: updatedSeed,
          meta: monitoringMetaFixture,
        }),
      ),
    )

    authSession.login({
      token: 'tok-1',
      featureGrants: ['READ_MONITORING', 'UPDATE_MONITORING_JOB'],
      user: { name: 'Demo Operator' },
    })
    const epoch = authSession.getEpoch()

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    queryClient.setQueryData(monitoringKeys.jobDetail(TARGET_JOB_ID, epoch), {
      code: 'SUCCESS',
      message: 'Seed',
      data: seed,
      meta: monitoringMetaFixture,
    })
    queryClient.setQueryData(
      monitoringKeys.jobsList({ page: 1, pageSize: 10 }, epoch),
      monitoringFixtures.emptySuccess,
    )

    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')

    const { result } = renderHook(() => useUpdateMonitoringJobMutation(), {
      wrapper: createWrapper(queryClient),
    })

    await act(async () => {
      await result.current.mutateAsync({
        jobId: TARGET_JOB_ID,
        payload: {
          expectedMetadataRevision: 'rev-1',
          jobName: 'Daily Usage Refactored',
          description: null,
          tags: ['usage', 'v2'],
        },
        sessionEpoch: epoch,
      })
    })

    const cachedDetail = queryClient.getQueryData<{
      data: { jobName: string; metadataRevision: string }
    }>(monitoringKeys.jobDetail(TARGET_JOB_ID, epoch))
    expect(cachedDetail?.data.jobName).toBe('Daily Usage Refactored')
    expect(cachedDetail?.data.metadataRevision).toBe('rev-2')
    expect(invalidateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        queryKey: monitoringKeys.jobsLists(),
      }),
    )
  })

  it('aborts useUpdateMonitoringJobMutation before sending PATCH when sessionEpoch already changed', async () => {
    let patchCallCount = 0
    server.use(
      http.patch('*/api/v1/observability/jobs/:jobId', () => {
        patchCallCount += 1
        return HttpResponse.json({ code: 'SUCCESS', message: 'OK', data: {} })
      }),
    )

    authSession.login({
      token: 'tok-1',
      featureGrants: ['READ_MONITORING', 'UPDATE_MONITORING_JOB'],
      user: { name: 'Demo Operator' },
    })
    const staleEpoch = authSession.getEpoch()

    authSession.login({
      token: 'tok-2',
      featureGrants: ['READ_MONITORING', 'UPDATE_MONITORING_JOB'],
      user: { name: 'Other Operator' },
    })

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    const { result } = renderHook(() => useUpdateMonitoringJobMutation(), {
      wrapper: createWrapper(queryClient),
    })

    await expect(
      result.current.mutateAsync({
        jobId: TARGET_JOB_ID,
        payload: {
          expectedMetadataRevision: 'rev-1',
          jobName: 'Should Not Send',
        },
        sessionEpoch: staleEpoch,
      }),
    ).rejects.toThrow('Session changed before updating job metadata.')

    expect(patchCallCount).toBe(0)
  })
})
