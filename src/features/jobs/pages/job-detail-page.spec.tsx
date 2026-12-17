import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router'
import {
  act,
  cleanup,
  fireEvent,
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
import { authSession } from '@/features/auth'
import { configureApiAuthAccess } from '@/lib/axios'
import { server } from '@/mocks/server'
import { monitoringInstancesSeedFixtures } from '@/features/instances/mocks/instances.fixtures'
import { resetMockMonitoringInstancesStore } from '@/features/instances/mocks/instances.handlers'
import {
  monitoringJobDetailsSeedFixtures,
  monitoringMetaFixture,
} from '../mocks/jobs.fixtures'
import { resetMockMonitoringJobsStore } from '../mocks/jobs.handlers'
import { JobDetailPage } from './job-detail-page'

vi.mock('@/app/env', () => ({
  env: {
    VITE_API_URL: 'http://localhost:3000/api',
    VITE_AUTH_STRATEGY: 'jwt',
  },
  isMswEnabled: false,
}))

const VALID_JOB_ID = '69f0b789-470a-417a-beef-27bf2e93df01'

function renderJobDetailHarness(options?: {
  jobId?: string
  onBackToJobList?: () => void
}) {
  const jobId = options?.jobId ?? VALID_JOB_ID
  const onBackToJobList = options?.onBackToJobList ?? vi.fn()
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        staleTime: 5 * 60 * 1000,
      },
    },
  })

  const rootRoute = createRootRoute({
    component: () => <Outlet />,
  })

  const detailRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/monitoring/jobs/$jobId',
    component: () => (
      <JobDetailPage jobId={jobId} onBackToJobList={onBackToJobList} />
    ),
  })

  const otherRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/other',
    component: () => <div>Other Route</div>,
  })

  const routeTree = rootRoute.addChildren([detailRoute, otherRoute])
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({
      initialEntries: [`/monitoring/jobs/${jobId}`],
    }),
    defaultPendingMs: 0,
    defaultPendingMinMs: 0,
  })

  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )

  return { queryClient, router, onBackToJobList }
}

describe('JobDetailPage', () => {
  beforeEach(() => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    resetMockMonitoringJobsStore()
    resetMockMonitoringInstancesStore()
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
    authSession.logout()
  })

  it('renders Access restricted without fetching when READ_MONITORING is missing and 404 UI for invalid UUID (AC-02, AC-03)', async () => {
    const requestSpy = vi.fn()
    server.use(
      http.get('*/api/v1/observability/jobs/:jobId', () => {
        requestSpy()
        return HttpResponse.json({ code: 'OK' })
      }),
    )

    authSession.login({
      token: 'jwt-tok',
      featureGrants: ['READ_USER'],
      user: { name: 'No Access' },
    })

    renderJobDetailHarness()
    expect(await screen.findByText('Access restricted')).toBeInTheDocument()
    expect(requestSpy).not.toHaveBeenCalled()

    cleanup()

    authSession.login({
      token: 'jwt-tok',
      featureGrants: ['READ_MONITORING'],
      user: { name: 'Viewer' },
    })

    const onBack = vi.fn()
    renderJobDetailHarness({ jobId: 'invalid-uuid', onBackToJobList: onBack })

    expect(await screen.findByText('Job not found')).toBeInTheDocument()
    expect(requestSpy).not.toHaveBeenCalled()
    await userEvent
      .setup({ delay: null })
      .click(screen.getByRole('button', { name: 'Back to Job List' }))
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it('shows header and 6-row table skeleton, formats GMT+7 2-digit date, handles fallbacks, queued latest run, null status, and keyboard owner tooltip (AC-04, AC-07)', async () => {
    const user = userEvent.setup({ delay: null })
    let resolveDetail: ((res: Response) => void) | undefined

    server.use(
      http.get('*/api/v1/observability/jobs/:jobId', () => {
        return new Promise<Response>((resolve) => {
          resolveDetail = resolve
        })
      }),
    )

    authSession.login({
      token: 'jwt-tok',
      featureGrants: ['READ_MONITORING'],
      user: { name: 'Viewer' },
    })

    renderJobDetailHarness()

    await waitFor(() => expect(resolveDetail).toBeTypeOf('function'))
    expect(screen.getByTestId('job-header-title-skeleton')).toBeInTheDocument()
    expect(screen.getByText('Schedule')).toBeInTheDocument()
    expect(screen.getByText('Owner')).toBeInTheDocument()
    expect(screen.getByText('Next Run')).toBeInTheDocument()
    expect(screen.getByText('Latest Run')).toBeInTheDocument()
    expect(
      screen.getAllByTestId('job-detail-instances-skeleton-row'),
    ).toHaveLength(6)

    await act(async () => {
      resolveDetail?.(
        HttpResponse.json({
          code: 'SUCCESS',
          message: 'OK',
          data: {
            ...monitoringJobDetailsSeedFixtures[0]!,
            jobName: 'Timezone Precision Job',
            jobVersion: 2,
            ownerName: 'Fajar Wijaya',
            scheduleStatus: 'active',
            scheduleType: 'Every 30 Minutes',
            nextRunAt: '2026-12-02T03:00:00Z',
            lastRunStatus: 'success',
            lastRunStartedAt: '2026-12-02T02:00:00Z',
            description: 'Main daily usage summary.',
          },
          meta: monitoringMetaFixture,
        }),
      )
    })

    expect(
      await screen.findByRole('heading', { name: 'Timezone Precision Job' }),
    ).toBeInTheDocument()
    expect(screen.getByTestId('job-header-version-badge')).toHaveTextContent(
      'V2',
    )
    expect(
      screen.getByText('Run periodically every 30 minutes'),
    ).toBeInTheDocument()
    expect(screen.getByText('Dec 02, 2026 10:00:00 GMT+7')).toBeInTheDocument()
    expect(screen.getByText('Dec 02, 2026 09:00:00 GMT+7')).toBeInTheDocument()

    // Keyboard focus reveals owner tooltip
    const ownerTrigger = screen.getByTestId('job-header-owner-trigger')
    expect(ownerTrigger).toHaveTextContent('FW')
    act(() => {
      ownerTrigger.focus()
    })
    expect(await screen.findByText('Fajar Wijaya')).toBeInTheDocument()
    await user.keyboard('{Escape}')

    cleanup()

    // Nullable / paused / queued latest / null status fallbacks
    server.use(
      http.get('*/api/v1/observability/jobs/:jobId', () =>
        HttpResponse.json({
          code: 'SUCCESS',
          message: 'OK',
          data: {
            ...monitoringJobDetailsSeedFixtures[3]!,
            jobVersion: null,
            ownerName: null,
            scheduleType: null,
            scheduleStatus: 'paused',
            nextRunAt: '2026-12-02T04:00:00Z',
            lastRunStatus: 'queued',
            lastRunStartedAt: '2026-12-02T03:00:00Z',
            description: null,
          },
          meta: monitoringMetaFixture,
        }),
      ),
    )

    renderJobDetailHarness({
      jobId: monitoringJobDetailsSeedFixtures[3]!.jobId,
    })
    expect(
      await screen.findByRole('heading', {
        name: 'Legacy CDR Archive Cleanup',
      }),
    ).toBeInTheDocument()
    expect(
      screen.queryByTestId('job-header-version-badge'),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByTestId('job-header-owner-trigger'),
    ).not.toBeInTheDocument()
    const latestRunBlock = screen.getByTestId('job-header-latest-run')
    expect(within(latestRunBlock).getByText('—')).toBeInTheDocument()
    expect(within(latestRunBlock).getByText('Queued')).toBeInTheDocument()
    const nextRunBlock = screen.getByTestId('job-header-next-run')
    expect(within(nextRunBlock).getByText('—')).toBeInTheDocument()
  })

  it('fetches exact jobId 10-run slice, performs 3-state local sort preserving sort across tabs, renders truncation tooltip only on overflow, and isolates instance error (AC-05, AC-06, AC-07, AC-08)', async () => {
    const user = userEvent.setup({ delay: null })
    let instanceRequestCount = 0
    let lastCapturedQuery = ''
    let shouldFailInstances = false

    server.use(
      http.get('*/api/v1/observability/job-instances', ({ request }) => {
        instanceRequestCount += 1
        const url = new URL(request.url)
        lastCapturedQuery = url.search
        if (shouldFailInstances) {
          return HttpResponse.json(
            { title: 'Error', status: 500 },
            { status: 500 },
          )
        }
        const matching = monitoringInstancesSeedFixtures
          .filter((item) => item.jobId === url.searchParams.get('jobId'))
          .sort(
            (a, b) =>
              Date.parse(b.runCreatedAt ?? b.startedAt ?? '') -
              Date.parse(a.runCreatedAt ?? a.startedAt ?? ''),
          )
        const topTen = matching
          .slice(0, 10)
          .map((item, idx) =>
            idx === 5 ? { ...item, runStatus: 'failed' as const } : item,
          )
        return HttpResponse.json({
          code: 'SUCCESS',
          message: 'OK',
          data: {
            content: topTen,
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

    authSession.login({
      token: 'jwt-tok',
      featureGrants: ['READ_MONITORING'],
      user: { name: 'Viewer' },
    })

    renderJobDetailHarness()

    const rows = await screen.findAllByTestId('job-detail-instances-row')
    expect(rows).toHaveLength(10)
    expect(instanceRequestCount).toBe(1)

    const params = new URLSearchParams(lastCapturedQuery)
    expect(params.get('jobId')).toBe(VALID_JOB_ID)
    expect(params.get('page')).toBe('0')
    expect(params.get('size')).toBe('10')
    expect(params.get('sortBy')).toBe('runCreatedAt')
    expect(params.get('sortDir')).toBe('desc')

    // Initial Start Time DESC puts non-null startedAt first and queued null startedAt last (AC-05, AC-06)
    expect(rows[0]).toHaveTextContent('manual__2026-12-01T10:00:00+00:00')
    expect(rows[9]).toHaveTextContent('scheduled__2026-12-02T03:00:00+00:00')
    expect(rows[9]).toHaveTextContent('Queued')

    // Initial active sort is Start Time DESC
    const startTimeTh = screen
      .getByRole('button', { name: 'Start Time' })
      .closest('th')!
    expect(startTimeTh).toHaveAttribute('aria-sort', 'descending')

    // Click Status: 1st ASC (failed -> queued -> running -> success), no network call
    const statusButton = screen.getByRole('button', { name: 'Status' })
    await user.click(statusButton)
    expect(instanceRequestCount).toBe(1)
    expect(statusButton.closest('th')).toHaveAttribute('aria-sort', 'ascending')
    const ascRows = screen.getAllByTestId('job-detail-instances-row')
    expect(ascRows[0]).toHaveTextContent('Failed')

    // 2nd click Status -> DESC (success -> running -> queued -> failed)
    await user.click(statusButton)
    expect(statusButton.closest('th')).toHaveAttribute(
      'aria-sort',
      'descending',
    )
    const descRows = screen.getAllByTestId('job-detail-instances-row')
    expect(descRows[0]).toHaveTextContent('Success')

    // Switch to Configuration & back preserves local sort state (Status DESC) without extra fetch
    await user.click(screen.getByRole('tab', { name: 'Configuration' }))
    expect(
      screen.getByRole('heading', { name: 'General Info' }),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Last 10 Instances' }))
    expect(
      screen.getByRole('button', { name: 'Status' }).closest('th'),
    ).toHaveAttribute('aria-sort', 'descending')
    expect(instanceRequestCount).toBe(1)

    // 3rd click Status -> none (unsorted, restores server runCreatedAt DESC order with queued first)
    await user.click(screen.getByRole('button', { name: 'Status' }))
    expect(
      screen.getByRole('button', { name: 'Status' }).closest('th'),
    ).toHaveAttribute('aria-sort', 'none')
    const unsortedRows = screen.getAllByTestId('job-detail-instances-row')
    expect(unsortedRows[0]).toHaveTextContent(
      'scheduled__2026-12-02T03:00:00+00:00',
    )

    // Switching to Duration follows 3-state cycle: ASC -> DESC -> none (no network call)
    const durationButton = screen.getByRole('button', { name: 'Duration' })
    await user.click(durationButton)
    expect(durationButton.closest('th')).toHaveAttribute(
      'aria-sort',
      'ascending',
    )
    await user.click(durationButton)
    expect(durationButton.closest('th')).toHaveAttribute(
      'aria-sort',
      'descending',
    )
    await user.click(durationButton)
    expect(durationButton.closest('th')).toHaveAttribute('aria-sort', 'none')
    expect(instanceRequestCount).toBe(1)

    // Truncation tooltip only when scrollWidth > clientWidth
    const longIdSpan = screen.getByText('scheduled__2026-12-02T03:00:00+00:00')
    Object.defineProperty(longIdSpan, 'clientWidth', {
      configurable: true,
      value: 120,
    })
    Object.defineProperty(longIdSpan, 'scrollWidth', {
      configurable: true,
      value: 320,
    })
    const longIdButton = longIdSpan.closest('button')!
    act(() => {
      longIdButton.focus()
    })
    expect(await screen.findByTestId('tooltip-content')).toHaveTextContent(
      'scheduled__2026-12-02T03:00:00+00:00',
    )

    await user.keyboard('{Escape}')
    await waitFor(() => {
      expect(screen.queryByTestId('tooltip-content')).not.toBeInTheDocument()
    })

    // Non-truncated ID does not show tooltip
    const shortIdSpan = screen.getByText('manual__2026-12-01T10:00:00+00:00')
    Object.defineProperty(shortIdSpan, 'clientWidth', {
      configurable: true,
      value: 300,
    })
    Object.defineProperty(shortIdSpan, 'scrollWidth', {
      configurable: true,
      value: 200,
    })
    const shortIdButton = shortIdSpan.closest('button')!
    act(() => {
      shortIdButton.focus()
    })
    expect(screen.queryByTestId('tooltip-content')).not.toBeInTheDocument()

    cleanup()

    // Instance-only failure keeps header & Configuration usable; Try Again only retries instances
    let detailCallCount = 0
    shouldFailInstances = true
    server.use(
      http.get('*/api/v1/observability/jobs/:jobId', () => {
        detailCallCount += 1
        return HttpResponse.json({
          code: 'SUCCESS',
          message: 'OK',
          data: monitoringJobDetailsSeedFixtures[0]!,
          meta: monitoringMetaFixture,
        })
      }),
    )

    renderJobDetailHarness()
    expect(
      await screen.findByText('Unable to load instances'),
    ).toBeInTheDocument()
    expect(screen.getAllByRole('columnheader')).toHaveLength(7)
    expect(
      screen.getByRole('heading', { name: 'Daily Usage' }),
    ).toBeInTheDocument()

    // Configuration still works cleanly
    await user.click(screen.getByRole('tab', { name: 'Configuration' }))
    expect(screen.getByLabelText('Job Name')).toHaveValue('Daily Usage')
    await user.click(screen.getByRole('tab', { name: 'Last 10 Instances' }))

    const tryAgainButton = await screen.findByRole('button', {
      name: 'Try Again',
    })
    shouldFailInstances = false
    await user.click(tryAgainButton)
    expect(
      await screen.findAllByTestId('job-detail-instances-row'),
    ).toHaveLength(10)
    expect(detailCallCount).toBe(1)
  })

  it('shows empty instances with 7-column header intact and clears old data on GET 403 (AC-03, AC-07, AC-08)', async () => {
    const user = userEvent.setup({ delay: null })
    let failMode: 'none' | '500' | '404' | '403' = 'none'

    server.use(
      http.get('*/api/v1/observability/jobs/:jobId', () => {
        if (failMode === '403') {
          return HttpResponse.json({ status: 403 }, { status: 403 })
        }
        if (failMode === '404') {
          return HttpResponse.json({ status: 404 }, { status: 404 })
        }
        if (failMode === '500') {
          return HttpResponse.json({ status: 500 }, { status: 500 })
        }
        return HttpResponse.json({
          code: 'SUCCESS',
          message: 'OK',
          data: monitoringJobDetailsSeedFixtures[0]!,
          meta: monitoringMetaFixture,
        })
      }),
      http.get('*/api/v1/observability/job-instances', () =>
        HttpResponse.json({
          code: 'SUCCESS',
          message: 'OK',
          data: {
            content: [],
            pageMeta: { page: 0, size: 10, totalElements: 0, totalPages: 0 },
          },
          meta: monitoringMetaFixture,
        }),
      ),
    )

    authSession.login({
      token: 'jwt-tok',
      featureGrants: ['READ_MONITORING'],
      user: { name: 'Viewer' },
    })

    const { queryClient } = renderJobDetailHarness()

    expect(await screen.findByText('No instances yet')).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'Instance ID' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'Job Version' }),
    ).toBeInTheDocument()

    // Refetch 403 clears old job name immediately
    failMode = '403'
    await act(async () => {
      await queryClient.invalidateQueries()
    })
    expect(await screen.findByText('Access restricted')).toBeInTheDocument()
    expect(screen.queryByText('Daily Usage')).not.toBeInTheDocument()

    cleanup()

    // Initial GET 500 -> Try Again -> recovers
    failMode = '500'
    renderJobDetailHarness()
    expect(
      await screen.findByText('Failed to load job details'),
    ).toBeInTheDocument()
    failMode = 'none'
    await user.click(screen.getByRole('button', { name: 'Try Again' }))
    expect(
      await screen.findByRole('heading', { name: 'Daily Usage' }),
    ).toBeInTheDocument()
  })

  it('enforces View-Only vs Operator General Info, tags rules, validation focus, dirty guard, and beforeunload (AC-09..AC-13)', async () => {
    const user = userEvent.setup({ delay: null })

    // View-Only user (no UPDATE_MONITORING_JOB)
    server.use(
      http.get('*/api/v1/observability/jobs/:jobId', () =>
        HttpResponse.json({
          code: 'SUCCESS',
          message: 'OK',
          data: {
            ...monitoringJobDetailsSeedFixtures[3]!,
            jobName: 'View Only Job',
            description: null,
            tags: [],
          },
          meta: monitoringMetaFixture,
        }),
      ),
    )

    authSession.login({
      token: 'jwt-tok',
      featureGrants: ['READ_MONITORING'],
      user: { name: 'View Only' },
    })

    renderJobDetailHarness({
      jobId: monitoringJobDetailsSeedFixtures[3]!.jobId,
    })
    await screen.findByRole('heading', { name: 'View Only Job' })

    await user.click(screen.getByRole('tab', { name: 'Configuration' }))
    const viewNameInput = screen.getByLabelText('Job Name')
    const viewDescInput = screen.getByLabelText('Job Description')
    expect(viewNameInput).toBeDisabled()
    expect(viewDescInput).toBeDisabled()
    expect(viewDescInput).toHaveAttribute('placeholder', '—')
    expect(viewDescInput.className).toContain('resize-none')
    expect(screen.queryByText('*')).not.toBeInTheDocument()
    expect(screen.queryByPlaceholderText('Input tags')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Save' }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByTestId('job-configuration-tags-empty'),
    ).toHaveTextContent('—')

    // Switch back without prompt & no beforeunload cancellation
    const cleanUnloadEvent = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(cleanUnloadEvent)
    expect(cleanUnloadEvent.defaultPrevented).toBe(false)
    await user.click(screen.getByRole('tab', { name: 'Last 10 Instances' }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()

    cleanup()

    // Operator user (with UPDATE_MONITORING_JOB)
    server.resetHandlers()
    resetMockMonitoringJobsStore()
    resetMockMonitoringInstancesStore()
    authSession.login({
      token: 'jwt-tok',
      featureGrants: ['READ_MONITORING', 'UPDATE_MONITORING_JOB'],
      user: { name: 'Demo Operator' },
    })

    const patchSpy = vi.fn()
    server.use(
      http.patch('*/api/v1/observability/jobs/:jobId', () => {
        patchSpy()
        return HttpResponse.json({
          code: 'SUCCESS',
          message: 'OK',
          data: monitoringJobDetailsSeedFixtures[0]!,
          meta: monitoringMetaFixture,
        })
      }),
    )

    renderJobDetailHarness()
    await screen.findByRole('heading', { name: 'Daily Usage' })
    await user.click(screen.getByRole('tab', { name: 'Configuration' }))

    const nameInput = screen.getByLabelText(/Job Name/i)
    const tagsInput = screen.getByPlaceholderText('Input tags')
    const addButton = screen.getByRole('button', { name: 'Add' })
    const saveButton = screen.getByRole('button', { name: 'Save' })

    expect(addButton).toBeDisabled()
    expect(saveButton).toBeDisabled()

    // Whitespace / duplicate tag cleared cleanly; trimmed tag added once
    await user.type(tagsInput, '   ')
    expect(addButton).toBeDisabled()
    await user.keyboard('{Enter}')
    expect(tagsInput).toHaveValue('')
    expect(saveButton).toBeDisabled()

    await user.type(tagsInput, 'usage') // case-sensitive duplicate
    expect(addButton).toBeEnabled()
    await user.keyboard('{Enter}')
    expect(tagsInput).toHaveValue('')
    expect(addButton).toBeDisabled()
    expect(saveButton).toBeDisabled()

    await user.type(tagsInput, '  ops  ')
    expect(addButton).toBeEnabled()
    await user.click(addButton)
    expect(tagsInput).toHaveValue('')
    expect(addButton).toBeDisabled()
    expect(screen.getByText('ops')).toBeInTheDocument()
    expect(saveButton).toBeEnabled()

    // >64 tag keeps input and renders error
    const tooLongTag = 'a'.repeat(65)
    await user.type(tagsInput, tooLongTag)
    await user.click(addButton)
    expect(
      screen.getByText('Enter a tag with 64 characters or fewer.'),
    ).toBeInTheDocument()
    expect(tagsInput).toHaveValue(tooLongTag)

    // Clearing pending input restores clean after removing added tag
    await user.clear(tagsInput)
    await user.click(screen.getByRole('button', { name: 'Remove tag ops' }))
    expect(saveButton).toBeDisabled()

    // Pending draft tag on Save blocks submit & focuses Tags
    await user.type(tagsInput, 'pending-tag')
    expect(saveButton).toBeEnabled()
    await user.click(saveButton)
    expect(
      screen.getByText('Add the tag before saving or clear the field.'),
    ).toBeInTheDocument()
    expect(tagsInput).toHaveFocus()
    expect(patchSpy).not.toHaveBeenCalled()

    // Clear draft tag & set whitespace Job Name -> Save focuses Job Name
    await user.clear(tagsInput)
    await user.clear(nameInput)
    await user.type(nameInput, '   ')
    await user.click(saveButton)
    expect(screen.getByText('Enter a job name.')).toBeInTheDocument()
    expect(nameInput).toHaveFocus()
    expect(patchSpy).not.toHaveBeenCalled()

    // Non-whitespace removes required error
    await user.type(nameInput, 'Valid Name')
    expect(screen.queryByText('Enter a job name.')).not.toBeInTheDocument()

    // Dirty beforeunload cancels
    const dirtyUnloadEvent = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(dirtyUnloadEvent)
    expect(dirtyUnloadEvent.defaultPrevented).toBe(true)

    // Dirty tab switch opens Discard dialog with Keep editing focus, Esc preserves draft
    await user.click(screen.getByRole('tab', { name: 'Last 10 Instances' }))
    const dialog = await screen.findByRole('alertdialog')
    expect(
      within(dialog).getByText('Discard unsaved changes?'),
    ).toBeInTheDocument()
    expect(
      within(dialog).getByRole('button', { name: 'Keep editing' }),
    ).toHaveFocus()

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(nameInput).toHaveValue('   Valid Name')

    // Retry tab switch -> Discard resets draft and switches tab cleanly
    await user.click(screen.getByRole('tab', { name: 'Last 10 Instances' }))
    const dialog2 = await screen.findByRole('alertdialog')
    await user.click(within(dialog2).getByRole('button', { name: 'Discard' }))
    expect(
      await screen.findByTestId('job-detail-instances-table'),
    ).toBeInTheDocument()
  })

  it('handles pending Save lock/dedup, 422 mapping, 500, commitUnknown refetch, 409 reconcile, 403 edit lock, and 404 recovery (AC-14..AC-17)', async () => {
    const user = userEvent.setup({ delay: null })
    const onBack = vi.fn()
    const toastSuccessSpy = vi.spyOn(toast, 'success')

    authSession.login({
      token: 'jwt-tok',
      featureGrants: ['READ_MONITORING', 'UPDATE_MONITORING_JOB'],
      user: { name: 'Demo Operator' },
    })

    let resolvePendingPatch: ((res: Response) => void) | undefined
    const patchBodies: Array<Record<string, unknown>> = []
    let detailFetchMode:
      'normal' | 'conflict_updated' | 'commit_unknown_already_saved' = 'normal'
    let nextPatchResponse:
      'pending' | '422' | '500' | 'network' | '409' | '403' | '404' | '200' =
      'pending'

    server.use(
      http.get('*/api/v1/observability/jobs/:jobId', () => {
        const base = monitoringJobDetailsSeedFixtures[0]!
        if (detailFetchMode === 'conflict_updated') {
          return HttpResponse.json({
            code: 'SUCCESS',
            message: 'OK',
            data: {
              ...base,
              description: 'Updated by teammate on server',
              tags: ['server-tag'],
              lastModifiedBy: 'Teammate',
              metadataRevision: 'rev-2',
            },
            meta: monitoringMetaFixture,
          })
        }
        if (detailFetchMode === 'commit_unknown_already_saved') {
          return HttpResponse.json({
            code: 'SUCCESS',
            message: 'OK',
            data: {
              ...base,
              jobName: 'Recovered Job',
              metadataRevision: 'rev-2',
            },
            meta: monitoringMetaFixture,
          })
        }
        return HttpResponse.json({
          code: 'SUCCESS',
          message: 'OK',
          data: base,
          meta: monitoringMetaFixture,
        })
      }),
      http.patch('*/api/v1/observability/jobs/:jobId', async ({ request }) => {
        const body = (await request.json()) as Record<string, unknown>
        patchBodies.push(body)

        if (nextPatchResponse === 'pending') {
          return new Promise<Response>((resolve) => {
            resolvePendingPatch = resolve
          })
        }
        if (nextPatchResponse === '422') {
          return HttpResponse.json(
            {
              status: 422,
              errors: [
                { field: 'jobName', code: 'TOO_LONG', message: 'too long' },
              ],
            },
            { status: 422 },
          )
        }
        if (nextPatchResponse === '500') {
          return HttpResponse.json({ status: 500 }, { status: 500 })
        }
        if (nextPatchResponse === 'network') {
          return HttpResponse.error()
        }
        if (nextPatchResponse === '409') {
          return HttpResponse.json({ status: 409 }, { status: 409 })
        }
        if (nextPatchResponse === '403') {
          return HttpResponse.json({ status: 403 }, { status: 403 })
        }
        if (nextPatchResponse === '404') {
          return HttpResponse.json({ status: 404 }, { status: 404 })
        }
        return HttpResponse.json({
          code: 'SUCCESS',
          message: 'OK',
          data: {
            ...monitoringJobDetailsSeedFixtures[0]!,
            jobName: String(body.jobName ?? 'Daily Usage'),
            description:
              body.description === undefined
                ? monitoringJobDetailsSeedFixtures[0]!.description
                : (body.description as string | null),
            tags:
              (body.tags as string[]) ??
              monitoringJobDetailsSeedFixtures[0]!.tags,
            lastModifiedBy: 'Demo Operator',
            metadataRevision: 'rev-3',
          },
          meta: monitoringMetaFixture,
        })
      }),
    )

    renderJobDetailHarness({ onBackToJobList: onBack })
    await screen.findByRole('heading', { name: 'Daily Usage' })
    await user.click(screen.getByRole('tab', { name: 'Configuration' }))

    const nameInput = screen.getByLabelText(/Job Name/i)
    const descInput = screen.getByLabelText('Job Description')
    const saveButton = screen.getByRole('button', { name: 'Save' })

    // Dirty background refetch error preserves draft (AC-13)
    await user.clear(nameInput)
    await user.type(nameInput, 'My Edited Name')

    // Pending PATCH locks fields, Add, ×, and tab switch; deduplicates double click
    nextPatchResponse = 'pending'
    fireEvent.click(saveButton)
    fireEvent.click(saveButton)

    await waitFor(() => expect(resolvePendingPatch).toBeTypeOf('function'))
    expect(patchBodies).toHaveLength(1)
    expect(patchBodies[0]).toEqual({
      expectedMetadataRevision: 'rev-1',
      jobName: 'My Edited Name',
    })
    expect(screen.getByRole('button', { name: /Saving/ })).toBeDisabled()
    expect(nameInput).toBeDisabled()
    expect(descInput).toBeDisabled()

    // Trying to switch tab while Saving is silently blocked without dialog
    await user.click(screen.getByRole('tab', { name: 'Last 10 Instances' }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()

    // Complete pending with 422 -> maps field error & focuses Job Name
    await act(async () => {
      resolvePendingPatch?.(
        HttpResponse.json(
          {
            status: 422,
            errors: [
              { field: 'jobName', code: 'TOO_LONG', message: 'too long' },
            ],
          },
          { status: 422 },
        ),
      )
    })
    expect(
      await screen.findByText('Enter a job name with 128 characters or fewer.'),
    ).toBeInTheDocument()
    expect(nameInput).toHaveFocus()
    expect(toastSuccessSpy).not.toHaveBeenCalled()

    // Generic 500 keeps draft and displays generic banner
    nextPatchResponse = '500'
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(
      await screen.findByText('Failed to save changes. Please try again.'),
    ).toBeInTheDocument()
    expect(nameInput).toHaveValue('My Edited Name')

    // 409 Conflict -> Review latest values -> Continue editing preserves edited Job Name & adopts unedited Description + rev-2
    nextPatchResponse = '409'
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(
      await screen.findByText(
        'Job configuration changed. Review the latest values before saving again.',
      ),
    ).toBeInTheDocument()

    detailFetchMode = 'conflict_updated'
    await user.click(
      screen.getByRole('button', { name: 'Review latest values' }),
    )
    const reviewPanel = await screen.findByTestId(
      'job-configuration-conflict-review',
    )
    expect(
      within(reviewPanel).getByText('Updated by teammate on server'),
    ).toBeInTheDocument()
    expect(within(reviewPanel).getByText('Revision: rev-2')).toBeInTheDocument()

    await user.click(
      within(reviewPanel).getByRole('button', { name: 'Continue editing' }),
    )
    expect(nameInput).toHaveValue('My Edited Name')
    expect(descInput).toHaveValue('Updated by teammate on server')
    expect(screen.getByText('server-tag')).toBeInTheDocument()

    // Save with reconciled rev-2 -> PATCH sends expectedMetadataRevision: 'rev-2' & succeeds 200
    nextPatchResponse = '200'
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onBack).toHaveBeenCalledTimes(1))
    expect(patchBodies.at(-1)).toEqual({
      expectedMetadataRevision: 'rev-2',
      jobName: 'My Edited Name',
    })
    expect(toastSuccessSpy).toHaveBeenCalledWith(
      'Changes saved',
      expect.objectContaining({
        description: 'Your job configuration is up to date.',
        position: 'top-center',
      }),
    )

    cleanup()

    // Network commitUnknown -> refetches detail & detects committed change OR prompts
    toastSuccessSpy.mockClear()
    const onBackUnknown = vi.fn()
    detailFetchMode = 'normal'
    renderJobDetailHarness({ onBackToJobList: onBackUnknown })
    await screen.findByRole('heading', { name: 'Daily Usage' })
    await user.click(screen.getByRole('tab', { name: 'Configuration' }))
    const name2 = screen.getByLabelText(/Job Name/i)
    await user.clear(name2)
    await user.type(name2, 'Recovered Job')

    detailFetchMode = 'commit_unknown_already_saved'
    nextPatchResponse = 'network'
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onBackUnknown).toHaveBeenCalledTimes(1))
    expect(toastSuccessSpy).toHaveBeenCalledTimes(1)

    cleanup()

    // 403 PATCH edit locks Save with feedback; 404 PATCH shows Back to Job List
    detailFetchMode = 'normal'
    const onBack404 = vi.fn()
    renderJobDetailHarness({ onBackToJobList: onBack404 })
    await screen.findByRole('heading', { name: 'Daily Usage' })
    await user.click(screen.getByRole('tab', { name: 'Configuration' }))
    await user.type(screen.getByLabelText(/Job Name/i), ' X')

    nextPatchResponse = '403'
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(
      await screen.findByText(
        'You no longer have permission to edit this job.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()

    cleanup()

    renderJobDetailHarness({ onBackToJobList: onBack404 })
    await screen.findByRole('heading', { name: 'Daily Usage' })
    await user.click(screen.getByRole('tab', { name: 'Configuration' }))
    await user.type(screen.getByLabelText(/Job Name/i), ' Y')

    nextPatchResponse = '404'
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(
      await screen.findByText('This job is no longer available.'),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Back to Job List' }))
    expect(onBack404).toHaveBeenCalledTimes(1)
  })

  it('prevents duplicate PATCH when commitUnknown refetch errors, detects concurrent revision updates, locks UI during refetch, guards epoch change, and matches whitespace-only description commit', async () => {
    const user = userEvent.setup({ delay: null })
    const toastSuccessSpy = vi.spyOn(toast, 'success')
    const base = monitoringJobDetailsSeedFixtures[0]!

    authSession.login({
      token: 'jwt-tok',
      featureGrants: ['READ_MONITORING', 'UPDATE_MONITORING_JOB'],
      user: { name: 'Demo Operator' },
    })

    let detailGetMode:
      | 'initial'
      | 'error'
      | 'delayed_committed'
      | 'concurrent_rev'
      | 'whitespace_cleared' = 'initial'
    let resolveDelayedGet: ((res: Response) => void) | undefined
    let patchCount = 0

    server.use(
      http.get('*/api/v1/observability/jobs/:jobId', () => {
        if (detailGetMode === 'error') {
          return HttpResponse.json({ status: 500 }, { status: 500 })
        }
        if (detailGetMode === 'delayed_committed') {
          return new Promise<Response>((resolve) => {
            resolveDelayedGet = resolve
          })
        }
        if (detailGetMode === 'concurrent_rev') {
          return HttpResponse.json({
            code: 'SUCCESS',
            message: 'OK',
            data: {
              ...base,
              description: 'Teammate edit',
              metadataRevision: 'rev-9',
            },
            meta: monitoringMetaFixture,
          })
        }
        if (detailGetMode === 'whitespace_cleared') {
          return HttpResponse.json({
            code: 'SUCCESS',
            message: 'OK',
            data: {
              ...base,
              description: null,
              metadataRevision: 'rev-2',
            },
            meta: monitoringMetaFixture,
          })
        }
        return HttpResponse.json({
          code: 'SUCCESS',
          message: 'OK',
          data: base,
          meta: monitoringMetaFixture,
        })
      }),
      http.patch('*/api/v1/observability/jobs/:jobId', () => {
        patchCount += 1
        return HttpResponse.error()
      }),
    )

    // 1. Refetch error after commitUnknown preserves commitUnknownPending & blocks duplicate PATCH on retry
    const onBack1 = vi.fn()
    renderJobDetailHarness({ onBackToJobList: onBack1 })
    await screen.findByRole('heading', { name: 'Daily Usage' })
    await user.click(screen.getByRole('tab', { name: 'Configuration' }))
    await user.type(screen.getByLabelText(/Job Name/i), ' v2')

    detailGetMode = 'error'
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(
      await screen.findByText('Failed to save changes. Please try again.'),
    ).toBeInTheDocument()
    expect(patchCount).toBe(1)

    // Retry while GET still fails -> must NOT fire a 2nd PATCH
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(
      await screen.findByText('Failed to save changes. Please try again.'),
    ).toBeInTheDocument()
    expect(patchCount).toBe(1)

    // Retry when GET reveals concurrent revision change -> surfaces conflict banner
    detailGetMode = 'concurrent_rev'
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(
      await screen.findByText(
        'Job configuration changed. Review the latest values before saving again.',
      ),
    ).toBeInTheDocument()
    expect(patchCount).toBe(1)
    expect(onBack1).not.toHaveBeenCalled()

    cleanup()

    // 2. UI stays locked during async refetch & sessionEpoch change suppresses toast/redirect
    toastSuccessSpy.mockClear()
    const onBack2 = vi.fn()
    detailGetMode = 'initial'
    renderJobDetailHarness({ onBackToJobList: onBack2 })
    await screen.findByRole('heading', { name: 'Daily Usage' })
    await user.click(screen.getByRole('tab', { name: 'Configuration' }))
    const nameInput2 = screen.getByLabelText(/Job Name/i)
    await user.clear(nameInput2)
    await user.type(nameInput2, 'Epoch Check Job')

    detailGetMode = 'delayed_committed'
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(resolveDelayedGet).toBeTypeOf('function'))
    expect(nameInput2).toBeDisabled()
    expect(screen.getByRole('button', { name: /Saving/ })).toBeDisabled()

    act(() => {
      authSession.login({
        token: 'jwt-tok-new-session',
        featureGrants: ['READ_MONITORING', 'UPDATE_MONITORING_JOB'],
        user: { name: 'New Operator' },
      })
      resolveDelayedGet?.(
        HttpResponse.json({
          code: 'SUCCESS',
          message: 'OK',
          data: {
            ...base,
            jobName: 'Epoch Check Job',
            metadataRevision: 'rev-2',
          },
          meta: monitoringMetaFixture,
        }),
      )
    })

    await waitFor(() => {
      expect(toastSuccessSpy).not.toHaveBeenCalled()
    })
    expect(onBack2).not.toHaveBeenCalled()

    cleanup()

    // 3. Whitespace-only description cleared to null on server counts as alreadyCommitted
    toastSuccessSpy.mockClear()
    authSession.login({
      token: 'jwt-tok-3',
      featureGrants: ['READ_MONITORING', 'UPDATE_MONITORING_JOB'],
      user: { name: 'Demo Operator' },
    })
    const onBack3 = vi.fn()
    detailGetMode = 'initial'
    renderJobDetailHarness({ onBackToJobList: onBack3 })
    await screen.findByRole('heading', { name: 'Daily Usage' })
    await user.click(screen.getByRole('tab', { name: 'Configuration' }))
    const descInput3 = screen.getByLabelText('Job Description')
    await user.clear(descInput3)
    await user.type(descInput3, '   ')

    detailGetMode = 'whitespace_cleared'
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onBack3).toHaveBeenCalledTimes(1))
    expect(toastSuccessSpy).toHaveBeenCalledTimes(1)
  })

  it('hides job data with Access restricted on 403 from GET instances or GET conflict review, and syncs GET review cache so Discard uses latest revision', async () => {
    const user = userEvent.setup({ delay: null })
    const base = monitoringJobDetailsSeedFixtures[0]!

    // 1. GET job-instances 403 after GET detail 200 -> hides header, table, and Configuration
    server.use(
      http.get('*/api/v1/observability/jobs/:jobId', () =>
        HttpResponse.json({
          code: 'SUCCESS',
          message: 'OK',
          data: base,
          meta: monitoringMetaFixture,
        }),
      ),
      http.get('*/api/v1/observability/job-instances', () =>
        HttpResponse.json({ status: 403 }, { status: 403 }),
      ),
    )

    authSession.login({
      token: 'jwt-tok-inst-403',
      featureGrants: ['READ_MONITORING', 'UPDATE_MONITORING_JOB'],
      user: { name: 'Operator' },
    })

    renderJobDetailHarness()
    expect(await screen.findByText('Access restricted')).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: 'Daily Usage' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('tab', { name: 'Configuration' }),
    ).not.toBeInTheDocument()

    cleanup()

    // 2. GET Review latest values 403 -> hides header, Configuration, and draft
    let detailMode: 'initial' | 'review_403' | 'review_rev2' = 'initial'
    let patchMode: '409' | '200' = '409'
    const capturedPatchBodies: Array<Record<string, unknown>> = []

    server.use(
      http.get('*/api/v1/observability/jobs/:jobId', () => {
        if (detailMode === 'review_403') {
          return HttpResponse.json({ status: 403 }, { status: 403 })
        }
        if (detailMode === 'review_rev2') {
          return HttpResponse.json({
            code: 'SUCCESS',
            message: 'OK',
            data: {
              ...base,
              jobName: 'Server Updated Name Rev 2',
              description: 'Server Rev 2 Desc',
              metadataRevision: 'rev-2',
            },
            meta: monitoringMetaFixture,
          })
        }
        return HttpResponse.json({
          code: 'SUCCESS',
          message: 'OK',
          data: base,
          meta: monitoringMetaFixture,
        })
      }),
      http.get('*/api/v1/observability/job-instances', () =>
        HttpResponse.json({
          code: 'SUCCESS',
          message: 'OK',
          data: {
            content: [],
            pageMeta: { page: 0, size: 10, totalElements: 0, totalPages: 0 },
          },
          meta: monitoringMetaFixture,
        }),
      ),
      http.patch('*/api/v1/observability/jobs/:jobId', async ({ request }) => {
        const body = (await request.json()) as Record<string, unknown>
        capturedPatchBodies.push(body)
        if (patchMode === '409') {
          return HttpResponse.json({ status: 409 }, { status: 409 })
        }
        return HttpResponse.json({
          code: 'SUCCESS',
          message: 'OK',
          data: {
            ...base,
            jobName: String(body.jobName ?? 'Server Updated Name Rev 2'),
            metadataRevision: 'rev-3',
          },
          meta: monitoringMetaFixture,
        })
      }),
    )

    renderJobDetailHarness()
    await screen.findByRole('heading', { name: 'Daily Usage' })
    await user.click(screen.getByRole('tab', { name: 'Configuration' }))
    await user.clear(screen.getByLabelText(/Job Name/i))
    await user.type(screen.getByLabelText(/Job Name/i), 'Unsaved Draft')

    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(
      await screen.findByRole('button', { name: 'Review latest values' }),
    ).toBeInTheDocument()

    detailMode = 'review_403'
    await user.click(
      screen.getByRole('button', { name: 'Review latest values' }),
    )
    expect(await screen.findByText('Access restricted')).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: 'Daily Usage' }),
    ).not.toBeInTheDocument()
    expect(screen.queryByDisplayValue('Unsaved Draft')).not.toBeInTheDocument()

    cleanup()

    // 3. 409 -> Review rev-2 -> Continue editing -> switch tab & Discard -> re-open shows rev-2 & next Save uses rev-2
    detailMode = 'initial'
    patchMode = '409'
    capturedPatchBodies.length = 0
    const onBackAfterRev2 = vi.fn()

    renderJobDetailHarness({ onBackToJobList: onBackAfterRev2 })
    await screen.findByRole('heading', { name: 'Daily Usage' })
    await user.click(screen.getByRole('tab', { name: 'Configuration' }))
    await user.clear(screen.getByLabelText(/Job Name/i))
    await user.type(screen.getByLabelText(/Job Name/i), 'Draft Conflict Name')

    await user.click(screen.getByRole('button', { name: 'Save' }))
    detailMode = 'review_rev2'
    await user.click(
      await screen.findByRole('button', { name: 'Review latest values' }),
    )
    const reviewPanel = await screen.findByTestId(
      'job-configuration-conflict-review',
    )
    expect(within(reviewPanel).getByText('Revision: rev-2')).toBeInTheDocument()

    await user.click(
      within(reviewPanel).getByRole('button', { name: 'Continue editing' }),
    )
    // Switch tab -> Discard dirty draft
    await user.click(screen.getByRole('tab', { name: 'Last 10 Instances' }))
    const dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Discard' }))

    // Reopen Configuration: must display rev-2 saved values (not rev-1) and Save must send rev-2
    await user.click(screen.getByRole('tab', { name: 'Configuration' }))
    const nameAfterDiscard = screen.getByLabelText(/Job Name/i)
    expect(nameAfterDiscard).toHaveValue('Server Updated Name Rev 2')
    expect(screen.getByLabelText('Job Description')).toHaveValue(
      'Server Rev 2 Desc',
    )

    patchMode = '200'
    await user.clear(nameAfterDiscard)
    await user.type(nameAfterDiscard, 'Final Name From Rev 2')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(onBackAfterRev2).toHaveBeenCalledTimes(1))
    expect(capturedPatchBodies.at(-1)).toEqual({
      expectedMetadataRevision: 'rev-2',
      jobName: 'Final Name From Rev 2',
    })
  })

  it('loads execution history for the opened jobId via Instances and retries only the history request after a failure (issue #57 AC-04)', async () => {
    const user = userEvent.setup({ delay: null })
    const historyRequests: URLSearchParams[] = []
    const detailRequestSpy = vi.fn()

    server.use(
      http.get('*/api/v1/observability/jobs/:jobId', () => {
        detailRequestSpy()
        return undefined
      }),
      http.get('*/api/v1/observability/job-instances', ({ request }) => {
        historyRequests.push(new URL(request.url).searchParams)
        if (historyRequests.length === 1) {
          return HttpResponse.json(
            { status: 500, code: 'INTERNAL_ERROR' },
            { status: 500 },
          )
        }
        const content = monitoringInstancesSeedFixtures.filter(
          (item) => item.jobId === VALID_JOB_ID,
        )
        return HttpResponse.json({
          code: 'SUCCESS',
          message: 'Records retrieved successfully',
          data: {
            content,
            pageMeta: {
              page: 0,
              size: 10,
              totalElements: content.length,
              totalPages: 1,
            },
          },
          meta: monitoringMetaFixture,
        })
      }),
    )

    authSession.login({
      token: 'jwt-tok',
      featureGrants: ['READ_MONITORING'],
      user: { name: 'Demo Operator' },
    })

    renderJobDetailHarness()

    const errorState = await screen.findByTestId('job-detail-instances-error')
    expect(
      within(errorState).getByText('Unable to load instances'),
    ).toBeInTheDocument()
    expect(historyRequests).toHaveLength(1)
    expect(historyRequests[0]?.get('jobId')).toBe(VALID_JOB_ID)
    const detailRequestsBeforeRetry = detailRequestSpy.mock.calls.length

    await user.click(
      within(errorState).getByRole('button', { name: 'Try Again' }),
    )

    await waitFor(() => {
      expect(
        screen.queryByTestId('job-detail-instances-error'),
      ).not.toBeInTheDocument()
    })
    expect(historyRequests).toHaveLength(2)
    expect(historyRequests[1]?.get('jobId')).toBe(VALID_JOB_ID)
    expect(detailRequestSpy).toHaveBeenCalledTimes(detailRequestsBeforeRetry)
  })
})
