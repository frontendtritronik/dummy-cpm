import { QueryClientProvider } from '@tanstack/react-query'
import {
  createMemoryHistory,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw/http'
import { toast } from 'sonner'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '@/app/i18n'
import { routeTree } from '@/app/routeTree.gen'
import { authSession } from '@/features/auth'
import {
  monitoringJobDetailsSeedFixtures,
  monitoringMetaFixture,
} from '@/features/jobs/mocks/jobs.fixtures'
import { resetMockMonitoringInstancesStore } from '@/features/instances/mocks/instances.handlers'
import { resetMockMonitoringJobsStore } from '@/features/jobs/mocks/jobs.handlers'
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

function renderAppMonitoringRouter(initialEntry: string) {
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

describe('/monitoring/jobs/$jobId route integration', () => {
  beforeEach(() => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    resetMockMonitoringJobsStore()
    resetMockMonitoringInstancesStore()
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
    resetMockMonitoringJobsStore()
    resetMockMonitoringInstancesStore()
    queryClient.clear()
    authSession.logout()
  })

  it('hands off View Detail from Job List preserving origin search params, shows Job Details breadcrumb & active Job List sidebar, and restores origin search on breadcrumb click (AC-01, AC-02)', async () => {
    const user = userEvent.setup({ delay: null })
    authSession.login({
      token: 'jwt-token',
      featureGrants: ['READ_MONITORING', 'UPDATE_MONITORING_JOB'],
      user: { name: 'Demo Operator' },
    })

    const router = renderAppMonitoringRouter(
      '/monitoring/jobs?page=1&pageSize=10&q=Daily%20Usage&sort=jobName:desc',
    )

    expect(
      await screen.findByRole('heading', { name: 'Job List' }),
    ).toBeInTheDocument()

    await user.click(
      await screen.findByRole('button', { name: 'Actions for Daily Usage' }),
    )
    const viewDetailItem = await screen.findByRole('menuitem', {
      name: 'View Detail',
    })
    expect(viewDetailItem).not.toHaveAttribute('aria-disabled', 'true')
    await user.click(viewDetailItem)

    await waitFor(() => {
      expect(router.state.location.pathname).toBe(
        '/monitoring/jobs/69f0b789-470a-417a-beef-27bf2e93df01',
      )
    })
    expect(router.state.location.search).toMatchObject({
      page: 1,
      pageSize: 10,
      q: 'Daily Usage',
      sort: 'jobName:desc',
    })

    expect(
      await screen.findByRole('heading', { name: 'Daily Usage' }),
    ).toBeInTheDocument()

    // Breadcrumb ends at Job Details and sidebar Job List stays active
    const breadcrumbNav = screen.getByRole('navigation', { name: 'Breadcrumb' })
    expect(within(breadcrumbNav).getByText('Job Details')).toBeInTheDocument()
    const sidebar = document.querySelector<HTMLElement>(
      '[data-slot="sidebar"]',
    )!
    expect(
      within(sidebar).getByRole('link', { name: 'Job List' }),
    ).toHaveAttribute('data-status', 'active')

    // Click Job List breadcrumb -> returns with origin search params intact
    await user.click(
      within(breadcrumbNav).getByRole('link', { name: 'Job List' }),
    )
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/monitoring/jobs')
    })
    expect(router.state.location.search).toMatchObject({
      page: 1,
      pageSize: 10,
      q: 'Daily Usage',
      sort: 'jobName:desc',
    })
  })

  it('redirects direct-link Back to Job List to default search and saves 200 back to list with updated row + single top-center Sonner (AC-02, AC-12, AC-15)', async () => {
    const user = userEvent.setup({ delay: null })
    const toastSpy = vi.spyOn(toast, 'success')

    authSession.login({
      token: 'jwt-token',
      featureGrants: ['READ_MONITORING', 'UPDATE_MONITORING_JOB'],
      user: { name: 'Demo Operator' },
    })

    // Direct 404 -> Back to Job List falls back to default /monitoring/jobs
    const directRouter = renderAppMonitoringRouter(
      '/monitoring/jobs/00000000-0000-4000-8000-000000000099',
    )
    expect(await screen.findByText('Job not found')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Back to Job List' }))
    await waitFor(() => {
      expect(directRouter.state.location.pathname).toBe('/monitoring/jobs')
    })
    expect(directRouter.state.location.search).toMatchObject({
      page: 1,
      pageSize: 10,
    })

    cleanup()

    // Operator navigates from Job List -> edits General Info -> Browser Back Blocked -> Keep editing -> Save 200 -> returns to origin list
    const router = renderAppMonitoringRouter(
      '/monitoring/jobs?page=1&pageSize=10&q=Daily%20Usage&sort=jobName:asc',
    )
    expect(await screen.findByText('Daily Usage')).toBeInTheDocument()
    await user.click(
      await screen.findByRole('button', { name: 'Actions for Daily Usage' }),
    )
    await user.click(
      await screen.findByRole('menuitem', { name: 'View Detail' }),
    )

    expect(
      await screen.findByRole('heading', { name: 'Daily Usage' }),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Configuration' }))

    const nameInput = screen.getByLabelText(/Job Name/i)
    await user.clear(nameInput)
    await user.type(nameInput, 'Daily Usage Route Saved')

    // In-app route navigation via breadcrumb triggers Discard dialog; Keep editing keeps draft
    const breadcrumbNav = screen.getByRole('navigation', { name: 'Breadcrumb' })
    await user.click(
      within(breadcrumbNav).getByRole('link', { name: 'Job List' }),
    )
    const dialog = await screen.findByRole('alertdialog')
    await user.click(
      within(dialog).getByRole('button', { name: 'Keep editing' }),
    )
    expect(router.state.location.pathname).toBe(
      '/monitoring/jobs/69f0b789-470a-417a-beef-27bf2e93df01',
    )
    expect(nameInput).toHaveValue('Daily Usage Route Saved')

    // Save 200 redirects once to /monitoring/jobs preserving origin q & sort and updated name
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/monitoring/jobs')
    })
    expect(router.state.location.search).toMatchObject({
      page: 1,
      pageSize: 10,
      q: 'Daily Usage',
      sort: 'jobName:asc',
    })
    expect(
      await screen.findByText('Daily Usage Route Saved'),
    ).toBeInTheDocument()
    expect(toastSpy).toHaveBeenCalledTimes(1)
    expect(toastSpy).toHaveBeenCalledWith(
      'Changes saved',
      expect.objectContaining({
        description: 'Your job configuration is up to date.',
        position: 'top-center',
      }),
    )
  })

  it('invalidates fresh Job List cache when disconnected PATCH is confirmed via GET refetch without issuing a second PATCH', async () => {
    const user = userEvent.setup({ delay: null })
    const toastSpy = vi.spyOn(toast, 'success')
    const baseDetail = monitoringJobDetailsSeedFixtures[0]!
    let committedOnServer = false
    let patchAttempts = 0

    server.use(
      http.get('*/api/v1/observability/jobs', () => {
        const currentName = committedOnServer
          ? 'Committed Before Disconnect'
          : 'Daily Usage'
        const currentActor = committedOnServer
          ? 'Server Synced Actor'
          : baseDetail.lastModifiedBy
        return HttpResponse.json({
          code: 'SUCCESS',
          message: 'OK',
          data: {
            content: [
              {
                jobId: baseDetail.jobId,
                jobName: currentName,
                ownerName: baseDetail.ownerName,
                scheduleStatus: baseDetail.scheduleStatus,
                scheduleType: baseDetail.scheduleType,
                lastModifiedBy: currentActor,
                lastRunStatus: baseDetail.lastRunStatus,
                lastRunStartedAt: baseDetail.lastRunStartedAt,
                nextRunAt: baseDetail.nextRunAt,
                tags: baseDetail.tags,
              },
            ],
            pageMeta: {
              page: 0,
              size: 10,
              totalElements: 1,
              totalPages: 1,
            },
          },
          meta: monitoringMetaFixture,
        })
      }),
      http.get('*/api/v1/observability/jobs/:jobId', () =>
        HttpResponse.json({
          code: 'SUCCESS',
          message: 'OK',
          data: committedOnServer
            ? {
                ...baseDetail,
                jobName: 'Committed Before Disconnect',
                lastModifiedBy: 'Server Synced Actor',
                metadataRevision: 'rev-2',
              }
            : baseDetail,
          meta: monitoringMetaFixture,
        }),
      ),
      http.patch('*/api/v1/observability/jobs/:jobId', () => {
        patchAttempts += 1
        committedOnServer = true
        return HttpResponse.error()
      }),
    )

    authSession.login({
      token: 'jwt-token',
      featureGrants: ['READ_MONITORING', 'UPDATE_MONITORING_JOB'],
      user: { name: 'Demo Operator' },
    })

    const router = renderAppMonitoringRouter('/monitoring/jobs')
    expect(await screen.findByText('Daily Usage')).toBeInTheDocument()

    await user.click(
      await screen.findByRole('button', { name: 'Actions for Daily Usage' }),
    )
    await user.click(
      await screen.findByRole('menuitem', { name: 'View Detail' }),
    )
    expect(
      await screen.findByRole('heading', { name: 'Daily Usage' }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: 'Configuration' }))
    const nameInput = screen.getByLabelText(/Job Name/i)
    await user.clear(nameInput)
    await user.type(nameInput, 'Committed Before Disconnect')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/monitoring/jobs')
    })
    expect(
      await screen.findByText('Committed Before Disconnect'),
    ).toBeInTheDocument()
    expect(await screen.findByText('Server Synced Actor')).toBeInTheDocument()
    expect(patchAttempts).toBe(1)
    expect(toastSpy).toHaveBeenCalledTimes(1)
  })
})
