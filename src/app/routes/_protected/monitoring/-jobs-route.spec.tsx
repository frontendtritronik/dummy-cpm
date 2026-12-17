import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  createMemoryHistory,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw/http'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '@/app/i18n'
import { routeTree } from '@/app/routeTree.gen'
import { authSession } from '@/features/auth'
import { monitoringKeys } from '@/features/jobs/api/jobs.queries'
import {
  monitoringJobsSeedFixtures,
  monitoringMetaFixture,
} from '@/features/jobs/mocks/jobs.fixtures'
import { configureApiAuthAccess } from '@/lib/axios'
import { queryClient } from '@/lib/query-client'
import { server } from '@/mocks/server'

vi.mock('@/app/env', () => ({
  env: {
    VITE_API_URL: 'http://localhost:3000/api',
    VITE_AUTH_STRATEGY: 'jwt',
  },
  isMswEnabled: false,
}))
vi.mock('@tanstack/router-devtools', () => ({
  TanStackRouterDevtools: () => null,
}))

function renderMonitoringRouter(initialEntry: string) {
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [initialEntry] }),
    context: { queryClient },
    defaultPendingMs: 0,
    defaultPendingMinMs: 0,
  })

  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )

  return router
}

describe('/monitoring/jobs route integration', () => {
  beforeEach(() => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    queryClient.clear()
    authSession.logout()
    configureApiAuthAccess({
      getToken: () => authSession.getToken(),
      refreshSession: () => authSession.refreshActiveSession(),
      expire: () => authSession.expire(),
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
    cleanup()
    queryClient.clear()
    authSession.logout()
  })

  it('renders restricted state when READ_MONITORING is missing', async () => {
    authSession.login({
      token: 'jwt-token',
      featureGrants: ['READ_USER'],
      user: { name: 'User Admin' },
    })

    renderMonitoringRouter('/monitoring/jobs')
    expect(await screen.findByText('Access restricted')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Back to Dashboard' }),
    ).toHaveAttribute('href', '/')
  })

  it('preserves query params, recovers malformed search, and hands off View Instances to /monitoring/instances (AC-07, AC-08)', async () => {
    const user = userEvent.setup({ delay: null })
    authSession.login({
      token: 'jwt-token',
      featureGrants: ['READ_MONITORING'],
      user: { name: 'Demo Operator' },
    })

    const router = renderMonitoringRouter(
      '/monitoring/jobs?page=-1&pageSize=999&q=Daily%20Usage&sort=invalid',
    )

    expect(
      await screen.findByRole('heading', { name: 'Job List' }),
    ).toBeInTheDocument()
    expect(await screen.findByText('Daily Usage')).toBeInTheDocument()

    expect(router.state.location.search).toMatchObject({
      page: 1,
      pageSize: 10,
      q: 'Daily Usage',
      sort: 'jobName:asc',
    })

    await user.click(
      screen.getByRole('button', { name: 'Actions for Daily Usage' }),
    )
    await user.click(
      await screen.findByRole('menuitem', { name: 'View Instances' }),
    )

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/monitoring/instances')
    })
    expect(router.state.location.search).toMatchObject({
      page: 1,
      jobNameContains: 'Daily Usage',
    })
    expect(
      (router.state.location.search as Record<string, unknown>).q,
    ).toBeUndefined()
    expect(
      await screen.findByRole('heading', { name: 'Instance List' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Filter (1)' }),
    ).toBeInTheDocument()
  })

  it('isolates Job List cache across two READ_MONITORING sessions on the same URL after expiry without rendering prior session data while pending', async () => {
    const sharedQueryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    const session1Payload = {
      code: 'SUCCESS',
      message: 'Records retrieved successfully',
      data: {
        content: [
          {
            ...monitoringJobsSeedFixtures[0]!,
            jobId: 's1-job-1',
            jobName: 'Session One Secret Job',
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
            jobId: 's2-job-1',
            jobName: 'Session Two Fresh Job',
          },
        ],
        pageMeta: { page: 0, size: 10, totalElements: 1, totalPages: 1 },
      },
      meta: monitoringMetaFixture,
    }

    let currentSession: 'one' | 'two' = 'one'
    let resolveSession2: ((value: Response) => void) | undefined

    server.use(
      http.get('*/api/v1/observability/jobs', () => {
        if (currentSession === 'one') {
          return HttpResponse.json(session1Payload)
        }
        return new Promise<Response>((resolve) => {
          resolveSession2 = resolve
        })
      }),
    )

    // Session 1 loads /monitoring/jobs?page=1&pageSize=10
    authSession.login({
      token: 'session-1-token',
      featureGrants: ['READ_MONITORING'],
      user: { name: 'Operator One' },
    })
    const router1 = createRouter({
      routeTree,
      history: createMemoryHistory({
        initialEntries: ['/monitoring/jobs?page=1&pageSize=10'],
      }),
      context: { queryClient: sharedQueryClient },
      defaultPendingMs: 0,
      defaultPendingMinMs: 0,
    })

    const firstRender = render(
      <QueryClientProvider client={sharedQueryClient}>
        <RouterProvider router={router1} />
      </QueryClientProvider>,
    )

    expect(
      await screen.findByText('Session One Secret Job'),
    ).toBeInTheDocument()

    // Session 1 expires and unmounts (redirect to login), then Session 2 logs in with READ_MONITORING
    act(() => {
      authSession.expire()
    })
    firstRender.unmount()

    currentSession = 'two'
    authSession.login({
      token: 'session-2-token',
      featureGrants: ['READ_MONITORING'],
      user: { name: 'Operator Two' },
    })

    // Same URL and same QueryClient in Session 2 while request is pending
    const router2 = createRouter({
      routeTree,
      history: createMemoryHistory({
        initialEntries: ['/monitoring/jobs?page=1&pageSize=10'],
      }),
      context: { queryClient: sharedQueryClient },
      defaultPendingMs: 0,
      defaultPendingMinMs: 0,
    })

    render(
      <QueryClientProvider client={sharedQueryClient}>
        <RouterProvider router={router2} />
      </QueryClientProvider>,
    )

    await waitFor(() => {
      expect(resolveSession2).toBeTypeOf('function')
    })
    expect(screen.queryByText('Session One Secret Job')).not.toBeInTheDocument()

    await act(async () => {
      resolveSession2?.(HttpResponse.json(session2Payload))
    })

    expect(await screen.findByText('Session Two Fresh Job')).toBeInTheDocument()
    expect(screen.queryByText('Session One Secret Job')).not.toBeInTheDocument()
  })

  it('aborts held Apply on Back navigation to another query on the same route and preserves latest URL and list', async () => {
    const user = userEvent.setup({ delay: null })
    authSession.login({
      token: 'jwt-token',
      featureGrants: ['READ_MONITORING'],
      user: { name: 'Demo Operator' },
    })

    let resolveHeldApply: ((value: Response) => void) | undefined

    server.use(
      http.get('*/api/v1/observability/jobs', ({ request }) => {
        const url = new URL(request.url)
        const owner = url.searchParams.get('ownerNameContains')
        const search = url.searchParams.get('search')

        if (owner === 'SlowOwner') {
          return new Promise<Response>((resolve) => {
            resolveHeldApply = resolve
          })
        }

        if (search === 'Beta') {
          return HttpResponse.json({
            code: 'SUCCESS',
            message: 'Records retrieved successfully',
            data: {
              content: [
                {
                  ...monitoringJobsSeedFixtures[0]!,
                  jobId: 'beta-job',
                  jobName: 'Beta Route Job',
                },
              ],
              pageMeta: { page: 0, size: 10, totalElements: 1, totalPages: 1 },
            },
            meta: monitoringMetaFixture,
          })
        }

        return HttpResponse.json({
          code: 'SUCCESS',
          message: 'Records retrieved successfully',
          data: {
            content: [
              {
                ...monitoringJobsSeedFixtures[0]!,
                jobId: 'alpha-job',
                jobName: 'Alpha Route Job',
              },
            ],
            pageMeta: { page: 0, size: 10, totalElements: 1, totalPages: 1 },
          },
          meta: monitoringMetaFixture,
        })
      }),
    )

    const router = renderMonitoringRouter('/monitoring/jobs')
    expect(await screen.findByText('Alpha Route Job')).toBeInTheDocument()

    // Navigate forward on the same route to ?q=Beta
    const searchInput = screen.getByRole('textbox', { name: 'Search by Name' })
    await user.type(searchInput, 'Beta')
    await user.keyboard('{Enter}')
    expect(await screen.findByText('Beta Route Job')).toBeInTheDocument()
    expect(router.state.location.search).toMatchObject({ q: 'Beta' })

    // Open Filter and submit Apply with held response
    await user.click(screen.getByRole('button', { name: 'Filter' }))
    await user.type(screen.getByRole('textbox', { name: 'Owner' }), 'SlowOwner')
    await user.click(screen.getByRole('button', { name: 'Apply' }))

    await waitFor(() => {
      expect(resolveHeldApply).toBeTypeOf('function')
    })

    // Navigate Back to the previous query on the same route while Apply is pending
    await act(async () => {
      router.history.back()
    })

    await waitFor(() => {
      expect(
        (router.state.location.search as Record<string, unknown>).q,
      ).toBeUndefined()
    })
    expect(await screen.findByText('Alpha Route Job')).toBeInTheDocument()

    // Settle the old held Apply response after Back navigation
    await act(async () => {
      resolveHeldApply?.(
        HttpResponse.json({
          code: 'SUCCESS',
          message: 'Records retrieved successfully',
          data: {
            content: [
              {
                ...monitoringJobsSeedFixtures[0]!,
                jobId: 'stale-apply-job',
                jobName: 'Stale Apply Job',
              },
            ],
            pageMeta: { page: 0, size: 10, totalElements: 1, totalPages: 1 },
          },
          meta: monitoringMetaFixture,
        }),
      )
    })

    expect(
      (router.state.location.search as Record<string, unknown>)
        .ownerNameContains,
    ).toBeUndefined()
    expect(
      (router.state.location.search as Record<string, unknown>).q,
    ).toBeUndefined()
    expect(screen.getByText('Alpha Route Job')).toBeInTheDocument()
    expect(screen.queryByText('Stale Apply Job')).not.toBeInTheDocument()
    expect(
      queryClient.getQueryData(
        monitoringKeys.jobsList({
          page: 1,
          pageSize: 10,
          q: 'Beta',
          ownerNameContains: 'SlowOwner',
          sortField: 'jobName',
          sortDir: 'asc',
        }),
      ),
    ).toBeUndefined()
  })
})
