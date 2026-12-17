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
import { useState } from 'react'
import { toast } from 'sonner'
import i18n from 'i18next'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '@/app/i18n'
import { authSession } from '@/features/auth'
import { configureApiAuthAccess } from '@/lib/axios'
import { server } from '@/mocks/server'
import {
  jobsRouteValidateSearch,
  type JobsSearchParams,
} from '../lib/jobs-search.schema'
import {
  monitoringFixtures,
  monitoringJobsSeedFixtures,
  monitoringMetaFixture,
} from '../mocks/jobs.fixtures'
import type { ObservabilityJob } from '../types/domain.type'
import { JobsPage } from './jobs-page'

vi.mock('@/app/env', () => ({
  env: {
    VITE_API_URL: 'http://localhost:3000/api',
    VITE_AUTH_STRATEGY: 'jwt',
  },
  isMswEnabled: false,
}))

function renderJobsPageHarness(options?: {
  initialSearch?: Partial<JobsSearchParams>
  onViewInstances?: (job: ObservabilityJob) => void
  onViewDetail?: (job: ObservabilityJob) => void
}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const onViewInstances = options?.onViewInstances ?? vi.fn()

  function Harness() {
    const [search, setSearch] = useState<JobsSearchParams>(() =>
      jobsRouteValidateSearch(options?.initialSearch ?? {}),
    )
    return (
      <JobsPage
        search={search}
        onSearchChange={(updater) => setSearch((prev) => updater(prev))}
        onViewDetail={options?.onViewDetail}
        onViewInstances={onViewInstances}
      />
    )
  }

  const rootRoute = createRootRoute({ component: () => <Outlet /> })
  const indexRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/',
    component: Harness,
  })
  const router = createRouter({
    routeTree: rootRoute.addChildren([indexRoute]),
    history: createMemoryHistory({ initialEntries: ['/'] }),
    defaultPendingMs: 0,
    defaultPendingMinMs: 0,
  })

  const rendered = render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )

  return { ...rendered, queryClient, onViewInstances }
}

describe('JobsPage', () => {
  beforeEach(() => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    toast.dismiss()
    authSession.logout()
    authSession.login({
      token: 'jwt-token',
      featureGrants: ['READ_MONITORING'],
      user: { name: 'Demo Operator' },
    })
    configureApiAuthAccess({
      getToken: () => authSession.getToken(),
      refreshSession: () => authSession.refreshActiveSession(),
      expire: () => authSession.expire(),
    })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    toast.dismiss()
    cleanup()
    authSession.logout()
  })

  it('shows skeleton rows during initial load, formats GMT+7 timestamps, handles Queued/Paused/null fields, and pins Actions (AC-01, AC-02, AC-08)', async () => {
    let releaseRequest: (() => void) | undefined
    server.use(
      http.get('*/api/v1/observability/jobs', () => {
        return new Promise<Response>((resolve) => {
          releaseRequest = () => {
            resolve(
              HttpResponse.json({
                code: 'SUCCESS',
                message: 'Records retrieved successfully',
                data: {
                  content: monitoringJobsSeedFixtures.slice(0, 4),
                  pageMeta: {
                    page: 0,
                    size: 10,
                    totalElements: 4,
                    totalPages: 1,
                  },
                },
                meta: monitoringMetaFixture,
              }),
            )
          }
        })
      }),
    )

    const { container } = renderJobsPageHarness()

    await waitFor(() => {
      expect(
        container.querySelectorAll('[data-slot="list-table-skeleton-row"]'),
      ).toHaveLength(10)
    })
    expect(screen.getByRole('button', { name: 'Filter' })).toBeDisabled()
    expect(
      screen.getByRole('button', { name: 'Refresh job list' }),
    ).toBeDisabled()

    await act(async () => {
      releaseRequest?.()
    })

    const dailyUsageRow = (await screen.findByText('Daily Usage')).closest(
      'tr',
    )!
    expect(
      within(dailyUsageRow).getByText('Every 30 Minutes'),
    ).toBeInTheDocument()
    expect(within(dailyUsageRow).getByText('Demo Operator')).toBeInTheDocument()
    expect(within(dailyUsageRow).getByText('Nov 27, 2026')).toBeInTheDocument()
    expect(
      within(dailyUsageRow).getByText('00:00:00 GMT+7'),
    ).toBeInTheDocument()
    expect(screen.getByText('Queued')).toBeInTheDocument()

    // Null fields and Paused/Stopped/Queued timestamps render "—"
    const archiveRow = screen
      .getByText('Legacy CDR Archive Cleanup')
      .closest('tr')!
    expect(within(archiveRow).getAllByText('—').length).toBeGreaterThanOrEqual(
      5,
    )

    // Pinned right Actions header
    const actionsHeader = screen
      .getByText('Actions')
      .closest('th') as HTMLElement
    expect(actionsHeader.style.position).toBe('sticky')
  })

  it('debounces trimmed search, supports 3-state single sort (asc -> desc -> none), and resets page on pageSize change (AC-03)', async () => {
    const user = userEvent.setup({ delay: null })
    const requests: string[] = []
    server.use(
      http.get('*/api/v1/observability/jobs', ({ request }) => {
        requests.push(request.url)
        return HttpResponse.json({
          code: 'SUCCESS',
          message: 'Records retrieved successfully',
          data: {
            content: monitoringJobsSeedFixtures.slice(0, 10),
            pageMeta: {
              page: Number(new URL(request.url).searchParams.get('page') ?? 0),
              size: Number(new URL(request.url).searchParams.get('size') ?? 10),
              totalElements: 12,
              totalPages: 2,
            },
          },
          meta: monitoringMetaFixture,
        })
      }),
    )

    renderJobsPageHarness({ initialSearch: { page: 2, pageSize: 10 } })
    await screen.findByText('Daily Usage')

    const initialCount = requests.length
    const searchInput = screen.getByRole('textbox', { name: 'Search by Name' })
    await user.type(searchInput, '  Daily Usage  ')

    await waitFor(() => {
      expect(requests.length).toBeGreaterThan(initialCount)
      const searchUrl = new URL(requests.at(-1)!)
      expect(searchUrl.searchParams.get('search')).toBe('Daily Usage')
      expect(searchUrl.searchParams.get('page')).toBe('0')
    })

    // Clear search
    await user.click(screen.getByTestId('input-clear-button'))
    await waitFor(() => {
      expect(new URL(requests.at(-1)!).searchParams.get('search')).toBeNull()
    })

    // Sort by Next Run: asc -> desc -> none
    const nextRunSortButton = screen.getByRole('button', { name: /Next Run/i })
    await user.click(nextRunSortButton)
    await waitFor(() => {
      const sortUrl = new URL(requests.at(-1)!)
      expect(sortUrl.searchParams.get('sortBy')).toBe('nextRunAt')
      expect(sortUrl.searchParams.get('sortDir')).toBe('asc')
      expect(sortUrl.searchParams.get('page')).toBe('0')
    })

    await user.click(nextRunSortButton)
    await waitFor(() => {
      const sortUrl = new URL(requests.at(-1)!)
      expect(sortUrl.searchParams.get('sortBy')).toBe('nextRunAt')
      expect(sortUrl.searchParams.get('sortDir')).toBe('desc')
      expect(sortUrl.searchParams.get('page')).toBe('0')
    })

    await user.click(nextRunSortButton)
    await waitFor(() => {
      const sortUrl = new URL(requests.at(-1)!)
      expect(sortUrl.searchParams.get('sortBy')).toBeNull()
      expect(sortUrl.searchParams.get('sortDir')).toBeNull()
      expect(sortUrl.searchParams.get('page')).toBe('0')
    })

    // Change page size -> page resets to 1 (API page=0)
    await waitFor(() => {
      expect(screen.getByRole('combobox')).toBeEnabled()
    })
    await user.click(screen.getByRole('combobox'))
    await user.click(await screen.findByRole('option', { name: '25' }))
    await waitFor(() => {
      const sizeUrl = new URL(requests.at(-1)!)
      expect(sizeUrl.searchParams.get('size')).toBe('25')
      expect(sizeUrl.searchParams.get('page')).toBe('0')
    })
  })

  it('commits pending search immediately on Enter without duplicate debounce and cycles Name sort from Page 2 (AC-03, AC-09)', async () => {
    const user = userEvent.setup({ delay: null })
    const requests: string[] = []
    server.use(
      http.get('*/api/v1/observability/jobs', ({ request }) => {
        requests.push(request.url)
        return HttpResponse.json({
          code: 'SUCCESS',
          message: 'Records retrieved successfully',
          data: {
            content: monitoringJobsSeedFixtures.slice(0, 10),
            pageMeta: {
              page: Number(new URL(request.url).searchParams.get('page') ?? 0),
              size: Number(new URL(request.url).searchParams.get('size') ?? 10),
              totalElements: 12,
              totalPages: 2,
            },
          },
          meta: monitoringMetaFixture,
        })
      }),
    )

    const firstHarness = renderJobsPageHarness({
      initialSearch: { page: 2, pageSize: 10, ownerNameContains: 'Ops' },
    })
    await screen.findByText('Daily Usage')

    const countBeforeSearch = requests.length
    const searchInput = screen.getByRole('textbox', { name: 'Search by Name' })
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    try {
      fireEvent.change(searchInput, { target: { value: '  Billing  ' } })
      fireEvent.keyDown(searchInput, { key: 'Enter', code: 'Enter' })
      // Advance past debounce window while timer is faked to prove cancelled timer does not double-fire
      await act(async () => {
        await vi.advanceTimersByTimeAsync(400)
      })
    } finally {
      vi.useRealTimers()
    }

    await waitFor(() => {
      expect(requests).toHaveLength(countBeforeSearch + 1)
      const enterUrl = new URL(requests.at(-1)!)
      expect(enterUrl.searchParams.get('search')).toBe('Billing')
      expect(enterUrl.searchParams.get('page')).toBe('0')
    })

    expect(requests).toHaveLength(countBeforeSearch + 1)
    firstHarness.unmount()

    // AC-09: starts at default jobName:asc and from Page 2 cycles Name desc -> none -> asc
    const secondHarness = renderJobsPageHarness({
      initialSearch: {
        page: 2,
        pageSize: 10,
        q: 'Billing',
        ownerNameContains: 'Ops',
      },
    })
    await screen.findByText('Daily Usage')
    await waitFor(() => {
      const initialUrl = new URL(requests.at(-1)!)
      expect(initialUrl.searchParams.get('sortBy')).toBe('jobName')
      expect(initialUrl.searchParams.get('sortDir')).toBe('asc')
    })

    const nameSortButton = screen.getByRole('button', {
      name: /Sort by Name/i,
    })

    await user.click(nameSortButton)
    await waitFor(() => {
      const url = new URL(requests.at(-1)!)
      expect(url.searchParams.get('sortBy')).toBe('jobName')
      expect(url.searchParams.get('sortDir')).toBe('desc')
      expect(url.searchParams.get('page')).toBe('0')
      expect(url.searchParams.get('search')).toBe('Billing')
      expect(url.searchParams.get('ownerNameContains')).toBe('Ops')
    })

    await user.click(nameSortButton)
    await waitFor(() => {
      const url = new URL(requests.at(-1)!)
      expect(url.searchParams.get('sortBy')).toBeNull()
      expect(url.searchParams.get('sortDir')).toBeNull()
      expect(url.searchParams.get('page')).toBe('0')
      expect(url.searchParams.get('search')).toBe('Billing')
      expect(url.searchParams.get('ownerNameContains')).toBe('Ops')
    })

    await user.click(nameSortButton)
    await waitFor(() => {
      const url = new URL(requests.at(-1)!)
      expect(url.searchParams.get('sortBy')).toBe('jobName')
      expect(url.searchParams.get('sortDir')).toBe('asc')
      expect(url.searchParams.get('page')).toBe('0')
      expect(url.searchParams.get('search')).toBe('Billing')
      expect(url.searchParams.get('ownerNameContains')).toBe('Ops')
    })
    secondHarness.unmount()
  })

  it('handles Filter Reset, async Apply success without Sonner, 400/500 failure, and Discard confirmation (AC-04, AC-05)', async () => {
    const user = userEvent.setup({ delay: null })
    const toastSuccessSpy = vi.spyOn(toast, 'success')
    let mode: 'ok' | '400' | '500' = 'ok'

    server.use(
      http.get('*/api/v1/observability/jobs', ({ request }) => {
        const url = new URL(request.url)
        if (url.searchParams.get('ownerNameContains') === 'bad') {
          if (mode === '400') {
            return HttpResponse.json(
              {
                ...monitoringFixtures.badRequestOwner,
                errors: [
                  {
                    field: 'ownerNameContains',
                    code: 'INVALID_VALUE',
                    message: 'Owner filter contains unsupported characters.',
                  },
                ],
              },
              { status: 400 },
            )
          }
          if (mode === '500') {
            return HttpResponse.json(monitoringFixtures.internalError, {
              status: 500,
            })
          }
        }
        return HttpResponse.json({
          code: 'SUCCESS',
          message: 'Records retrieved successfully',
          data: {
            content: [monitoringJobsSeedFixtures[0]!],
            pageMeta: { page: 0, size: 10, totalElements: 1, totalPages: 1 },
          },
          meta: monitoringMetaFixture,
        })
      }),
    )

    renderJobsPageHarness()
    await screen.findByText('Daily Usage')

    await user.click(screen.getByRole('button', { name: 'Filter' }))
    const applyButton = screen.getByRole('button', { name: 'Apply' })
    expect(applyButton).toBeDisabled()

    const ownerInput = screen.getByRole('textbox', { name: 'Owner' })
    await user.type(ownerInput, 'bad')
    expect(applyButton).toBeEnabled()

    // 400 failure preserves modal, shows banner + field error, no Sonner
    mode = '400'
    await user.click(applyButton)
    expect(
      await screen.findByText('Unable to apply filters. Please try again.'),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Owner filter contains unsupported characters.'),
    ).toBeInTheDocument()
    expect(toastSuccessSpy).not.toHaveBeenCalled()
    expect(ownerInput).toHaveValue('bad')

    // 500 failure preserves modal, draft, and inline banner
    mode = '500'
    await user.click(applyButton)
    expect(
      await screen.findByText('Unable to apply filters. Please try again.'),
    ).toBeInTheDocument()
    expect(ownerInput).toHaveValue('bad')
    expect(toastSuccessSpy).not.toHaveBeenCalled()

    // Manual revert back to clean state allows immediate close without Discard confirmation
    await user.clear(ownerInput)
    await user.click(screen.getByRole('button', { name: 'Close' }))
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    // Reopen, edit, test Discard confirmation -> Keep editing -> Discard
    await user.click(screen.getByRole('button', { name: 'Filter' }))
    await user.type(screen.getByRole('textbox', { name: 'Owner' }), 'ops')
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(
      await screen.findByText('Discard unsaved changes?'),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Keep editing' }))
    expect(screen.getByRole('textbox', { name: 'Owner' })).toHaveValue('ops')
    await user.click(screen.getByRole('button', { name: 'Close' }))
    await user.click(await screen.findByRole('button', { name: 'Discard' }))
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    // Reopen, apply successfully -> updates Filter (1), closes modal without Sonner toast
    await user.click(screen.getByRole('button', { name: 'Filter' }))
    await user.type(screen.getByRole('textbox', { name: 'Owner' }), 'Mediation')
    await user.click(screen.getByRole('button', { name: 'Apply' }))

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
    expect(
      screen.getByRole('button', { name: 'Filter (1)' }),
    ).toBeInTheDocument()
    expect(toastSuccessSpy).not.toHaveBeenCalled()
  })

  it('renders No Data, No Filter Results + Reset Filters, Fetch Error + Try Again, 403 restricted, and 401 HTML expiry (AC-06)', async () => {
    const user = userEvent.setup({ delay: null })
    let scenario: 'empty' | 'error' | '403' | '401' | 'data' = 'empty'

    server.use(
      http.get('*/api/v1/observability/jobs', () => {
        if (scenario === 'empty') {
          return HttpResponse.json(monitoringFixtures.emptySuccess)
        }
        if (scenario === 'error') {
          return HttpResponse.json(monitoringFixtures.internalError, {
            status: 500,
          })
        }
        if (scenario === '403') {
          return HttpResponse.json(monitoringFixtures.forbidden, {
            status: 403,
          })
        }
        if (scenario === '401') {
          return new HttpResponse('<html><body>Unauthorized</body></html>', {
            status: 401,
            headers: {
              'Content-Type': 'text/html',
              'WWW-Authenticate': 'Bearer',
            },
          })
        }
        return HttpResponse.json({
          code: 'SUCCESS',
          message: 'Records retrieved successfully',
          data: {
            content: [monitoringJobsSeedFixtures[0]!],
            pageMeta: { page: 0, size: 10, totalElements: 1, totalPages: 1 },
          },
          meta: monitoringMetaFixture,
        })
      }),
    )

    // 1. No Data (no filters)
    const first = renderJobsPageHarness()
    expect(await screen.findByText('No jobs found')).toBeInTheDocument()
    expect(
      screen.getByText(
        'There are no scheduled jobs configured in this workspace yet.',
      ),
    ).toBeInTheDocument()
    first.unmount()

    // 2. No Filter Results + Reset Filters
    const second = renderJobsPageHarness({ initialSearch: { q: 'missing' } })
    expect(await screen.findByText('No matching jobs')).toBeInTheDocument()
    scenario = 'data'
    await user.click(screen.getByRole('button', { name: 'Reset Filters' }))
    expect(await screen.findByText('Daily Usage')).toBeInTheDocument()
    second.unmount()

    // 3. Fetch error + Try Again
    scenario = 'error'
    const third = renderJobsPageHarness()
    expect(await screen.findByText('Unable to load jobs')).toBeInTheDocument()
    scenario = 'data'
    await user.click(screen.getByRole('button', { name: 'Try Again' }))
    expect(await screen.findByText('Daily Usage')).toBeInTheDocument()
    third.unmount()

    // 4. 403 Forbidden
    scenario = '403'
    const fourth = renderJobsPageHarness()
    expect(await screen.findByText('Access restricted')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Back to Dashboard' }),
    ).toHaveAttribute('href', '/')
    fourth.unmount()

    // 5. 401 HTML expires session
    scenario = '401'
    const expireSpy = vi.spyOn(authSession, 'expire')
    renderJobsPageHarness()
    await waitFor(() => {
      expect(expireSpy).toHaveBeenCalled()
    })
    expect(screen.queryByText(/<html>/i)).not.toBeInTheDocument()
  })

  it('auto-clamps out-of-range page and supports Refresh and row actions (AC-07, AC-08)', async () => {
    const user = userEvent.setup({ delay: null })
    const onViewInstances = vi.fn()
    const requestedPages: number[] = []

    server.use(
      http.get('*/api/v1/observability/jobs', ({ request }) => {
        const page = Number(new URL(request.url).searchParams.get('page') ?? 0)
        requestedPages.push(page)
        if (page > 0) {
          return HttpResponse.json(monitoringFixtures.outOfRangePage1)
        }
        return HttpResponse.json({
          code: 'SUCCESS',
          message: 'Records retrieved successfully',
          data: {
            content: [monitoringJobsSeedFixtures[0]!],
            pageMeta: { page: 0, size: 10, totalElements: 1, totalPages: 1 },
          },
          meta: monitoringMetaFixture,
        })
      }),
    )

    renderJobsPageHarness({
      initialSearch: { page: 2 },
      onViewInstances,
    })

    await waitFor(() => {
      expect(requestedPages).toContain(1)
      expect(requestedPages).toContain(0)
    })
    expect(await screen.findByText('Daily Usage')).toBeInTheDocument()

    // Refresh re-runs query
    const countBeforeRefresh = requestedPages.length
    await user.click(screen.getByRole('button', { name: 'Refresh job list' }))
    await waitFor(() => {
      expect(requestedPages.length).toBeGreaterThan(countBeforeRefresh)
    })

    // Row actions: View Detail disabled with description, View Instances fires callback
    await user.click(
      screen.getByRole('button', { name: 'Actions for Daily Usage' }),
    )
    const viewDetail = await screen.findByRole('menuitem', {
      name: /View Detail/i,
    })
    expect(viewDetail).toHaveAttribute('aria-disabled', 'true')
    expect(viewDetail).toHaveTextContent('Job details are not available yet.')

    await user.click(screen.getByRole('menuitem', { name: 'View Instances' }))
    expect(onViewInstances).toHaveBeenCalledWith(
      expect.objectContaining({
        jobId: '69f0b789-470a-417a-beef-27bf2e93df01',
        jobName: 'Daily Usage',
      }),
    )
  })

  it('transitions to Access restricted on Apply 403, hides rows and modal, and renders Back to Dashboard', async () => {
    const user = userEvent.setup({ delay: null })

    server.use(
      http.get('*/api/v1/observability/jobs', ({ request }) => {
        const url = new URL(request.url)
        if (url.searchParams.get('ownerNameContains') === 'Ops') {
          return HttpResponse.json(monitoringFixtures.forbidden, {
            status: 403,
          })
        }
        return HttpResponse.json({
          code: 'SUCCESS',
          message: 'Records retrieved successfully',
          data: {
            content: [monitoringJobsSeedFixtures[0]!],
            pageMeta: { page: 0, size: 10, totalElements: 1, totalPages: 1 },
          },
          meta: monitoringMetaFixture,
        })
      }),
    )

    renderJobsPageHarness()
    expect(await screen.findByText('Daily Usage')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Filter' }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    await user.type(screen.getByRole('textbox', { name: 'Owner' }), 'Ops')
    await user.click(screen.getByRole('button', { name: 'Apply' }))

    expect(await screen.findByText('Access restricted')).toBeInTheDocument()
    expect(screen.queryByText('Daily Usage')).not.toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Back to Dashboard' }),
    ).toHaveAttribute('href', '/')
  })

  it('gives Schedule Type column 205px width and clean truncation for Indonesian runPeriodically label', async () => {
    server.use(
      http.get('*/api/v1/observability/jobs', () =>
        HttpResponse.json({
          code: 'SUCCESS',
          message: 'Records retrieved successfully',
          data: {
            content: [monitoringJobsSeedFixtures[0]!],
            pageMeta: { page: 0, size: 10, totalElements: 1, totalPages: 1 },
          },
          meta: monitoringMetaFixture,
        }),
      ),
    )

    const previousLocale = i18n.language
    await i18n.changeLanguage('id')
    let rendered: ReturnType<typeof renderJobsPageHarness> | undefined

    try {
      rendered = renderJobsPageHarness()

      const periodicLabel = await screen.findByText('Berjalan secara berkala')
      expect(periodicLabel).toHaveClass('truncate')

      const scheduleHeader = screen
        .getByText('Schedule Type')
        .closest('th') as HTMLElement
      expect(scheduleHeader.style.width).toBe('205px')
      expect(scheduleHeader.style.minWidth).toBe('205px')
    } finally {
      rendered?.unmount()
      await i18n.changeLanguage(previousLocale)
    }
  })
})
