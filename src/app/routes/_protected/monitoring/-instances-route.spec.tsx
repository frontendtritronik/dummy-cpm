import '@/app/i18n'
import { QueryClientProvider } from '@tanstack/react-query'
import {
  createMemoryHistory,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { HttpResponse, http } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { routeTree } from '@/app/routeTree.gen'
import { authSession } from '@/features/auth'
import { resetMockMonitoringInstancesStore } from '@/features/instances/mocks/instances.handlers'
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

describe('/monitoring/instances protected route integration', () => {
  beforeEach(() => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    queryClient.clear()
    authSession.logout()
    configureApiAuthAccess({
      getToken: () => authSession.getToken(),
      expire: () => authSession.expire(),
    })
    resetMockMonitoringInstancesStore()
  })

  afterEach(() => {
    vi.useRealTimers()
    cleanup()
    queryClient.clear()
    authSession.logout()
    resetMockMonitoringInstancesStore()
    vi.restoreAllMocks()
  })

  it('denies /monitoring/instances with Access restricted state when READ_MONITORING is missing', async () => {
    authSession.login({
      token: 'user-token',
      refreshToken: 'user-refresh',
      featureGrants: ['READ_HOME', 'READ_USER'],
      user: { name: 'Non Monitoring User' },
    })

    renderMonitoringRouter('/monitoring/instances')

    expect(await screen.findByText('Access restricted')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Back to Dashboard' }),
    ).toHaveAttribute('href', '/')
  })

  it('renders Governance sidebar, Instance List breadcrumbs, and reads View Instances jobNameContains param', async () => {
    authSession.login({
      token: 'monitor-token',
      refreshToken: 'monitor-refresh',
      featureGrants: ['READ_MONITORING'],
      user: { name: 'Telkomsel Viewer' },
    })

    renderMonitoringRouter(
      '/monitoring/instances?jobNameContains=Daily%20Usage',
    )

    expect(
      await screen.findByRole('heading', { name: 'Instance List' }),
    ).toBeInTheDocument()
    expect(screen.getAllByText('Governance').length).toBeGreaterThanOrEqual(1)
    expect(
      screen.getByRole('button', { name: 'Filter (1)' }),
    ).toBeInTheDocument()
    expect(
      await screen.findByText('scheduled__2026-11-26T17:00:00+00:00'),
    ).toBeInTheDocument()
  })

  it('AC-06 regression: Reset Filters clears typed search draft, cancels pending debounce, and clears filter in one navigation when q was initially empty', async () => {
    const observedUrls: string[] = []
    server.use(
      http.get('*/api/v1/observability/job-instances', ({ request }) => {
        observedUrls.push(request.url)
        return HttpResponse.json({
          code: 'SUCCESS',
          message: 'OK',
          meta: { timestamp: '2026-11-27T01:00:00Z', requestId: 'req-reset' },
          data: {
            content: [],
            pageMeta: { page: 0, size: 10, totalElements: 0, totalPages: 0 },
          },
        })
      }),
    )

    authSession.login({
      token: 'monitor-token',
      refreshToken: 'monitor-refresh',
      featureGrants: ['READ_MONITORING'],
      user: { name: 'Telkomsel Viewer' },
    })

    const router = renderMonitoringRouter(
      '/monitoring/instances?jobNameContains=NonExistentJob',
    )

    expect(await screen.findByText('No matching instances')).toBeInTheDocument()

    const searchInput = screen.getByPlaceholderText('Search by Instance ID')
    expect(searchInput).toHaveValue('')

    const countBeforeReset = observedUrls.length
    const historyLengthBeforeReset = router.history.length
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    try {
      fireEvent.change(searchInput, { target: { value: 'pending-text' } })
      expect(searchInput).toHaveValue('pending-text')

      fireEvent.click(screen.getByRole('button', { name: 'Reset Filters' }))

      expect(searchInput).toHaveValue('')
      await act(async () => {
        vi.advanceTimersByTime(400)
      })
    } finally {
      vi.useRealTimers()
    }

    await waitFor(() => {
      expect(router.state.location.search.jobNameContains).toBeUndefined()
      expect(router.state.location.search.q).toBeUndefined()
      expect(router.state.location.search.page).toBe(1)
    })
    expect(router.history.length).toBe(historyLengthBeforeReset + 1)

    const urlsAfterReset = observedUrls.slice(countBeforeReset)
    expect(urlsAfterReset.some((url) => url.includes('pending-text'))).toBe(
      false,
    )
  })
})
