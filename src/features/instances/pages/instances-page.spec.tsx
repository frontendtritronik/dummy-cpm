import '@/app/i18n'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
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
import { useCallback, useState } from 'react'
import { toast } from 'sonner'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { authSession } from '@/features/auth'
import { configureApiAuthAccess } from '@/lib/axios'
import { server } from '@/mocks/server'

import {
  DEFAULT_INSTANCES_PAGE_SIZE,
  type InstancesSearchParams,
} from '../lib/instances-search.schema'
import {
  resetMockMonitoringInstancesStore,
  setMockMonitoringInstances,
} from '../mocks/instances.handlers'
import { InstancesPage } from './instances-page'

vi.mock('@/app/env', () => ({
  env: { VITE_API_URL: 'http://localhost:3000/api', VITE_AUTH_STRATEGY: 'jwt' },
  isMswEnabled: false,
}))

vi.mock('@tanstack/react-router', async () => {
  const actual = await vi.importActual<typeof import('@tanstack/react-router')>(
    '@tanstack/react-router',
  )
  return {
    ...actual,
    Link: ({
      to,
      children,
      ...props
    }: {
      to: string
      children?: React.ReactNode
    }) => (
      <a href={to} {...props}>
        {children}
      </a>
    ),
  }
})

vi.mock('sonner', async () => {
  const actual = await vi.importActual<typeof import('sonner')>('sonner')
  return {
    ...actual,
    toast: {
      ...actual.toast,
      success: vi.fn(),
      error: vi.fn(),
      dismiss: vi.fn(),
    },
  }
})

const DEFAULT_SEARCH_STATE: InstancesSearchParams = {
  page: 1,
  pageSize: DEFAULT_INSTANCES_PAGE_SIZE,
  q: undefined,
  jobNameContains: undefined,
  runStatus: undefined,
  triggeringUserNameContains: undefined,
  startedAtStart: undefined,
  startedAtEnd: undefined,
  sort: undefined,
}

function createHarnessClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  })
}

function InstancesHarness({
  initialState = DEFAULT_SEARCH_STATE,
  client,
}: Readonly<{
  initialState?: InstancesSearchParams
  client: QueryClient
}>) {
  const [searchState, setSearchState] =
    useState<InstancesSearchParams>(initialState)

  const handleSearchChange = useCallback(
    (updater: (prev: InstancesSearchParams) => InstancesSearchParams) => {
      setSearchState((prev) => updater(prev))
    },
    [],
  )

  return (
    <QueryClientProvider client={client}>
      <InstancesPage search={searchState} onSearchChange={handleSearchChange} />
    </QueryClientProvider>
  )
}

describe('InstancesPage integration (AC-01 through AC-09)', () => {
  let client: QueryClient

  beforeEach(() => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    client = createHarnessClient()
    authSession.login({
      token: 'monitor-token',
      refreshToken: 'monitor-refresh',
      featureGrants: ['READ_MONITORING'],
      user: { name: 'Monitor Operator' },
    })
    configureApiAuthAccess({
      getToken: () => authSession.getToken(),
      expire: () => authSession.expire(),
    })
    resetMockMonitoringInstancesStore()
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.useRealTimers()
    cleanup()
    client.clear()
    authSession.logout()
    resetMockMonitoringInstancesStore()
    vi.restoreAllMocks()
  })

  it('AC-01 & AC-03: loads page=1 size=10 startedAt desc with 6 skeletons while pending and renders GMT+7, durations, Queued, +00:00, and Job Version', async () => {
    let resolveDelayed: (() => void) | undefined
    const observedUrls: string[] = []

    server.use(
      http.get('*/api/v1/observability/job-instances', async ({ request }) => {
        observedUrls.push(request.url)
        await new Promise<void>((resolve) => {
          resolveDelayed = resolve
        })
        return HttpResponse.json({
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
                jobName: 'Zero Dur',
                jobVersion: null,
                airflowRunId: 'manual__2026-11-27T01:00:00+00:00',
                runStatus: 'running',
                startedAt: '2026-11-27T01:00:00Z',
                durationSeconds: 0,
                triggerType: 'manual',
                triggeringUserName: null,
              },
              {
                jobId: 'job-3',
                jobName: 'Queued Task',
                jobVersion: 1,
                airflowRunId: 'manual__2026-11-27T02:00:00+00:00',
                runStatus: 'queued',
                startedAt: null,
                durationSeconds: null,
                triggerType: 'manual',
                triggeringUserName: 'Demo Operator',
              },
            ],
            pageMeta: { page: 0, size: 10, totalElements: 3, totalPages: 1 },
          },
        })
      }),
    )

    render(<InstancesHarness client={client} />)

    await waitFor(() => {
      expect(
        document.querySelectorAll('[data-slot="list-table-skeleton-row"]'),
      ).toHaveLength(6)
    })
    expect(
      screen.getByRole('button', { name: 'Refresh instance list' }),
    ).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Filter' })).toBeDisabled()
    expect(screen.getByRole('combobox')).toBeDisabled()

    await act(async () => {
      resolveDelayed?.()
    })

    expect(
      await screen.findByText('scheduled__2026-11-26T17:00:00+00:00'),
    ).toBeInTheDocument()
    expect(observedUrls[0]).toContain('page=0')
    expect(observedUrls[0]).toContain('size=10')
    expect(observedUrls[0]).not.toContain('sortBy=')
    expect(observedUrls[0]).not.toContain('sortDir=')
    expect(observedUrls[0]).not.toContain('startedAtStart=')
    expect(observedUrls[0]).not.toContain('startedAtEnd=')

    const headers = screen
      .getAllByRole('columnheader')
      .map((el) => el.textContent?.trim())
    expect(headers).toEqual([
      'Instance ID',
      'Status',
      'Job Name',
      'Running Type',
      'Triggering User',
      'Start Time',
      'Duration',
      'Job Version',
    ])

    expect(screen.getAllByText('Nov 27, 2026')).toHaveLength(2)
    expect(screen.getByText('00:00:00 GMT+7')).toBeInTheDocument()
    expect(screen.getByText('08:00:00 GMT+7')).toBeInTheDocument()
    expect(screen.getByText('00:02:05')).toBeInTheDocument()
    expect(screen.getByText('00:00:00')).toBeInTheDocument()
    expect(screen.getByText('-')).toBeInTheDocument()
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(4)
  })

  it('AC-02 & AC-03: prefills View Instances jobNameContains with Filter (1), debounces trimmed search with %2B encoding, and clears via clear button', async () => {
    const user = userEvent.setup({ delay: null })
    const observedUrls: string[] = []
    server.use(
      http.get('*/api/v1/observability/job-instances', ({ request }) => {
        observedUrls.push(request.url)
        const url = new URL(request.url)
        const hasSearch = Boolean(url.searchParams.get('search'))
        return HttpResponse.json({
          code: 'SUCCESS',
          message: 'Records retrieved successfully',
          meta: { timestamp: '2026-11-27T01:00:00Z', requestId: 'req-2' },
          data: {
            content: [],
            pageMeta: hasSearch
              ? { page: 0, size: 10, totalElements: 0, totalPages: 0 }
              : { page: 1, size: 10, totalElements: 15, totalPages: 2 },
          },
        })
      }),
    )

    render(
      <InstancesHarness
        client={client}
        initialState={{
          ...DEFAULT_SEARCH_STATE,
          page: 2,
          jobNameContains: 'Daily Usage',
        }}
      />,
    )

    const filterButton = await screen.findByRole('button', {
      name: 'Filter (1)',
    })
    await waitFor(() => expect(filterButton).toBeEnabled())
    const searchInput = screen.getByPlaceholderText('Search by Instance ID')
    expect(searchInput).toHaveValue('')

    await user.click(filterButton)
    expect(await screen.findByLabelText('Job Name')).toHaveValue('Daily Usage')
    await user.keyboard('{Escape}')

    const callCountBeforeTyping = observedUrls.length
    await user.type(searchInput, '  2026-11-26T17:00:00+00:00  ')

    await waitFor(() => {
      expect(observedUrls.length).toBeGreaterThan(callCountBeforeTyping)
      const last = observedUrls.at(-1)!
      expect(last).toContain('search=2026-11-26T17%3A00%3A00%2B00%3A00')
      expect(last).toContain('page=0')
    })

    await user.click(screen.getByTestId('input-clear-button'))
    await waitFor(() => {
      expect(observedUrls.at(-1)).not.toContain('search=')
    })

    const countBeforeEnter = observedUrls.length
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    try {
      fireEvent.change(searchInput, { target: { value: '  run-enter  ' } })
      fireEvent.keyDown(searchInput, { key: 'Enter', code: 'Enter' })
      await act(async () => {
        await vi.advanceTimersByTimeAsync(350)
      })
    } finally {
      vi.useRealTimers()
    }
    await waitFor(() => {
      expect(observedUrls).toHaveLength(countBeforeEnter + 1)
      expect(observedUrls.at(-1)).toContain('search=run-enter')
    })
    expect(observedUrls).toHaveLength(countBeforeEnter + 1)
  })

  it('AC-04: sorts Status asc (Failed -> Queued -> Running -> Success), desc, null last on both directions, and tiebreaker ordering', async () => {
    const user = userEvent.setup({ delay: null })
    setMockMonitoringInstances([
      {
        jobId: 'job-b',
        jobName: 'Same Time B',
        jobVersion: 1,
        airflowRunId: 'run-b',
        runStatus: 'success',
        startedAt: '2026-11-26T10:00:00Z',
        durationSeconds: 30,
        triggerType: 'scheduled',
        triggeringUserName: null,
      },
      {
        jobId: 'job-a',
        jobName: 'Same Time A',
        jobVersion: 1,
        airflowRunId: 'run-a2',
        runStatus: 'failed',
        startedAt: '2026-11-26T10:00:00Z',
        durationSeconds: 10,
        triggerType: 'scheduled',
        triggeringUserName: null,
      },
      {
        jobId: 'job-c',
        jobName: 'Pending Task',
        jobVersion: 1,
        airflowRunId: 'run-q',
        runStatus: 'queued',
        startedAt: null,
        durationSeconds: null,
        triggerType: 'manual',
        triggeringUserName: null,
      },
      {
        jobId: 'job-d',
        jobName: 'Active Task',
        jobVersion: 1,
        airflowRunId: 'run-r',
        runStatus: 'running',
        startedAt: '2026-11-26T12:00:00Z',
        durationSeconds: 20,
        triggerType: 'scheduled',
        triggeringUserName: null,
      },
    ])

    render(<InstancesHarness client={client} />)

    await screen.findByText('run-r')
    let rows = screen.getAllByRole('row').slice(1)
    expect(within(rows[rows.length - 1]).getByText('run-q')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Start Time/i }))
    await waitFor(() => {
      const updatedRows = screen.getAllByRole('row').slice(1)
      expect(within(updatedRows[0]).getByText('run-a2')).toBeInTheDocument()
      expect(within(updatedRows[1]).getByText('run-b')).toBeInTheDocument()
      expect(
        within(updatedRows[updatedRows.length - 1]).getByText('run-q'),
      ).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: /Status/i }))
    await waitFor(() => {
      rows = screen.getAllByRole('row').slice(1)
      expect(
        rows.map(
          (r) => r.querySelector('[data-slot="badge"]')?.textContent ?? '',
        ),
      ).toEqual(['Failed', 'Queued', 'Running', 'Success'])
    })

    await user.click(screen.getByRole('button', { name: /Status/i }))
    await waitFor(() => {
      rows = screen.getAllByRole('row').slice(1)
      expect(
        rows.map(
          (r) => r.querySelector('[data-slot="badge"]')?.textContent ?? '',
        ),
      ).toEqual(['Success', 'Running', 'Queued', 'Failed'])
    })
  })

  it('AC-05a: holds draft and shows inline/field error on Filter Apply 500 & 400, then closes modal with single toast on 200', async () => {
    const user = userEvent.setup({ delay: null })
    let mode: 'fail500' | 'fail400' | 'ok' = 'fail500'

    server.use(
      http.get('*/api/v1/observability/job-instances', ({ request }) => {
        const url = new URL(request.url)
        if (url.searchParams.get('jobNameContains') === 'Broken') {
          if (mode === 'fail500') {
            return HttpResponse.json(
              { status: 500, detail: 'Internal failure' },
              { status: 500 },
            )
          }
          if (mode === 'fail400') {
            return HttpResponse.json(
              {
                status: 400,
                code: 'BAD_REQUEST',
                errors: [
                  {
                    field: 'jobNameContains',
                    code: 'INVALID',
                    message: 'Bad job name',
                  },
                ],
              },
              { status: 400 },
            )
          }
        }
        return HttpResponse.json({
          code: 'SUCCESS',
          message: 'OK',
          meta: { timestamp: '2026-11-27T01:00:00Z', requestId: 'req-3' },
          data: {
            content: [],
            pageMeta: { page: 0, size: 10, totalElements: 0, totalPages: 0 },
          },
        })
      }),
    )

    render(<InstancesHarness client={client} />)
    await screen.findByText('No instance found')

    await user.click(screen.getByRole('button', { name: 'Filter' }))
    const applyButton = screen.getByRole('button', { name: 'Apply' })
    expect(applyButton).toBeDisabled()

    await user.type(screen.getByLabelText('Job Name'), 'Broken')
    expect(applyButton).toBeEnabled()

    await user.click(applyButton)
    expect(
      await screen.findByText('Unable to apply filters. Please try again.'),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Job Name')).toHaveValue('Broken')
    expect(
      screen.getByRole('button', { name: 'Filter', hidden: true }),
    ).toBeInTheDocument()

    mode = 'fail400'
    await user.click(applyButton)
    expect(
      await screen.findByText('Please review the filter value and try again.'),
    ).toBeInTheDocument()

    mode = 'ok'
    await user.click(applyButton)
    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: 'Filter' }),
      ).not.toBeInTheDocument()
    })
    expect(toast.success).toHaveBeenCalledTimes(1)
    expect(toast.success).toHaveBeenCalledWith('Filters applied successfully', {
      description: 'The instance list is up to date.',
      position: 'top-center',
    })
    expect(
      screen.getByRole('button', { name: 'Filter (1)' }),
    ).toBeInTheDocument()
  })

  it('AC-05b: Reset updates draft without fetching, empty Status disables Apply, and dirty close confirms Keep editing / Discard', async () => {
    const user = userEvent.setup({ delay: null })

    render(
      <InstancesHarness
        client={client}
        initialState={{ ...DEFAULT_SEARCH_STATE, jobNameContains: 'Broken' }}
      />,
    )
    const filterButton = await screen.findByRole('button', {
      name: 'Filter (1)',
    })
    await waitFor(() => expect(filterButton).toBeEnabled())

    await user.click(filterButton)
    expect(await screen.findByLabelText('Job Name')).toHaveValue('Broken')

    await user.click(screen.getByRole('button', { name: 'Reset' }))
    expect(screen.getByLabelText('Job Name')).toHaveValue('')
    expect(toast.success).not.toHaveBeenCalled()

    await user.keyboard('{Escape}')
    expect(
      await screen.findByText('Discard unsaved changes?'),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Keep editing' }))
    expect(screen.getByLabelText('Job Name')).toHaveValue('')

    await user.click(screen.getByRole('button', { name: 'Remove Queued' }))
    await user.click(screen.getByRole('button', { name: 'Remove Running' }))
    await user.click(screen.getByRole('button', { name: 'Remove Failed' }))
    await user.click(screen.getByRole('button', { name: 'Remove Success' }))
    expect(screen.getByRole('button', { name: 'Apply' })).toBeDisabled()

    await user.keyboard('{Escape}')
    await user.click(screen.getByRole('button', { name: 'Discard' }))
    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: 'Filter' }),
      ).not.toBeInTheDocument()
    })
    expect(
      screen.getByRole('button', { name: 'Filter (1)' }),
    ).toBeInTheDocument()
  })

  it('AC-06 & AC-07: handles Empty, Reset Filters, Try Again, 403 restricted state, and Refresh out-of-range page recovery', async () => {
    const user = userEvent.setup({ delay: null })
    let scenario:
      | 'error'
      | 'filtered-empty'
      | 'page-shrink'
      | 'zero-after-refresh'
      | 'forbidden' = 'error'

    server.use(
      http.get('*/api/v1/observability/job-instances', ({ request }) => {
        const url = new URL(request.url)
        const page = Number(url.searchParams.get('page') ?? '0')
        if (scenario === 'forbidden') {
          return HttpResponse.json({ status: 403 }, { status: 403 })
        }
        if (scenario === 'error') {
          return HttpResponse.json({ status: 500 }, { status: 500 })
        }
        if (scenario === 'filtered-empty') {
          return HttpResponse.json({
            code: 'SUCCESS',
            message: 'OK',
            meta: { timestamp: '2026-11-27T01:00:00Z', requestId: 'req-4' },
            data: {
              content: [],
              pageMeta: { page: 0, size: 10, totalElements: 0, totalPages: 0 },
            },
          })
        }
        if (scenario === 'zero-after-refresh') {
          return HttpResponse.json({
            code: 'SUCCESS',
            message: 'OK',
            meta: { timestamp: '2026-11-27T01:00:00Z', requestId: 'req-5' },
            data: {
              content: [],
              pageMeta: { page, size: 10, totalElements: 0, totalPages: 0 },
            },
          })
        }
        if (page > 0) {
          return HttpResponse.json({
            code: 'SUCCESS',
            message: 'OK',
            meta: { timestamp: '2026-11-27T01:00:00Z', requestId: 'req-6' },
            data: {
              content: [],
              pageMeta: { page, size: 10, totalElements: 3, totalPages: 1 },
            },
          })
        }
        return HttpResponse.json({
          code: 'SUCCESS',
          message: 'OK',
          meta: { timestamp: '2026-11-27T01:00:00Z', requestId: 'req-7' },
          data: {
            content: [
              {
                jobId: 'job-1',
                jobName: 'Recovered Job',
                jobVersion: 1,
                airflowRunId: 'recovered-run',
                runStatus: 'success',
                startedAt: '2026-11-26T17:00:00Z',
                durationSeconds: 10,
                triggerType: 'scheduled',
                triggeringUserName: null,
              },
            ],
            pageMeta: { page: 0, size: 10, totalElements: 1, totalPages: 1 },
          },
        })
      }),
    )

    render(
      <InstancesHarness
        client={client}
        initialState={{
          ...DEFAULT_SEARCH_STATE,
          page: 1,
          jobNameContains: 'Missing',
        }}
      />,
    )

    expect(
      await screen.findByText('Unable to load instances'),
    ).toBeInTheDocument()
    expect(screen.getByRole('combobox')).toBeDisabled()

    scenario = 'filtered-empty'
    await user.click(screen.getByRole('button', { name: 'Try Again' }))
    await waitFor(() => {
      expect(screen.getByText('No matching instances')).toBeInTheDocument()
      expect(
        screen.getByRole('button', { name: 'Refresh instance list' }),
      ).toBeEnabled()
    })

    scenario = 'page-shrink'
    await user.click(screen.getByRole('button', { name: 'Reset Filters' }))
    expect(await screen.findByText('recovered-run')).toBeInTheDocument()

    scenario = 'zero-after-refresh'
    await user.click(
      screen.getByRole('button', { name: 'Refresh instance list' }),
    )
    expect(await screen.findByText('No instance found')).toBeInTheDocument()

    scenario = 'forbidden'
    await user.click(
      screen.getByRole('button', { name: 'Refresh instance list' }),
    )
    expect(await screen.findByText('Access restricted')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Back to Dashboard' }),
    ).toHaveAttribute('href', '/')

    cleanup()
    scenario = 'page-shrink'
    render(
      <InstancesHarness
        client={
          new QueryClient({
            defaultOptions: { queries: { retry: false, gcTime: 0 } },
          })
        }
        initialState={{
          ...DEFAULT_SEARCH_STATE,
          page: 2,
        }}
      />,
    )
    expect(await screen.findByText('recovered-run')).toBeInTheDocument()
  })

  it('AC-07 & AC-06: resets to Page 1 when changing pageSize to 25 and triggers session expire cleanly on 401', async () => {
    const user = userEvent.setup({ delay: null })
    const observedSizes: string[] = []
    const expireSpy = vi.spyOn(authSession, 'expire')

    server.use(
      http.get('*/api/v1/observability/job-instances', ({ request }) => {
        const url = new URL(request.url)
        observedSizes.push(
          `page=${url.searchParams.get('page')}&size=${url.searchParams.get('size')}`,
        )
        return HttpResponse.json({
          code: 'SUCCESS',
          message: 'OK',
          meta: { timestamp: '2026-11-27T01:00:00Z', requestId: 'req-8' },
          data: {
            content: [
              {
                jobId: 'job-1',
                jobName: 'Page Test Job',
                jobVersion: 1,
                airflowRunId: 'run-page-1',
                runStatus: 'success',
                startedAt: '2026-11-26T17:00:00Z',
                durationSeconds: 10,
                triggerType: 'scheduled',
                triggeringUserName: null,
              },
            ],
            pageMeta: { page: 1, size: 10, totalElements: 15, totalPages: 2 },
          },
        })
      }),
    )

    render(
      <InstancesHarness
        client={client}
        initialState={{ ...DEFAULT_SEARCH_STATE, page: 2 }}
      />,
    )

    await screen.findByText('run-page-1')
    expect(observedSizes).toContain('page=1&size=10')

    await user.click(screen.getByRole('combobox'))
    await user.click(await screen.findByRole('option', { name: '25' }))
    await waitFor(() => {
      expect(observedSizes).toContain('page=0&size=25')
    })

    server.use(
      http.get('*/api/v1/observability/job-instances', () =>
        HttpResponse.html('<p>Unauthorized</p>', { status: 401 }),
      ),
    )
    await user.click(
      screen.getByRole('button', { name: 'Refresh instance list' }),
    )
    await waitFor(() => {
      expect(expireSpy).toHaveBeenCalled()
    })
    expect(
      screen.queryByText('Unable to load instances'),
    ).not.toBeInTheDocument()
  })

  it('AC-09: cycles Job Name 3-state sort (asc -> desc -> none) from Page 2 preserving search and filter while clearing sortBy/sortDir on 3rd click', async () => {
    const user = userEvent.setup({ delay: null })
    const observedUrls: string[] = []
    server.use(
      http.get('*/api/v1/observability/job-instances', ({ request }) => {
        observedUrls.push(request.url)
        return HttpResponse.json({
          code: 'SUCCESS',
          message: 'OK',
          meta: { timestamp: '2026-11-27T01:00:00Z', requestId: 'req-9' },
          data: {
            content: [
              {
                jobId: 'job-1',
                jobName: 'Billing Cycle',
                jobVersion: 1,
                airflowRunId: 'run-sort-1',
                runStatus: 'success',
                startedAt: '2026-11-26T17:00:00Z',
                durationSeconds: 15,
                triggerType: 'scheduled',
                triggeringUserName: null,
              },
            ],
            pageMeta: { page: 1, size: 10, totalElements: 15, totalPages: 2 },
          },
        })
      }),
    )

    render(
      <InstancesHarness
        client={client}
        initialState={{
          ...DEFAULT_SEARCH_STATE,
          page: 2,
          q: 'run-sort',
          jobNameContains: 'Billing',
        }}
      />,
    )

    await screen.findByText('run-sort-1')

    await user.click(screen.getByRole('button', { name: /Job Name/i }))
    await waitFor(() => {
      const url = new URL(observedUrls.at(-1)!)
      expect(url.searchParams.get('sortBy')).toBe('jobName')
      expect(url.searchParams.get('sortDir')).toBe('asc')
      expect(url.searchParams.get('page')).toBe('0')
      expect(url.searchParams.get('search')).toBe('run-sort')
      expect(url.searchParams.get('jobNameContains')).toBe('Billing')
    })

    await user.click(await screen.findByRole('button', { name: /Job Name/i }))
    await waitFor(() => {
      const url = new URL(observedUrls.at(-1)!)
      expect(url.searchParams.get('sortBy')).toBe('jobName')
      expect(url.searchParams.get('sortDir')).toBe('desc')
      expect(url.searchParams.get('page')).toBe('0')
      expect(url.searchParams.get('search')).toBe('run-sort')
      expect(url.searchParams.get('jobNameContains')).toBe('Billing')
    })

    await user.click(await screen.findByRole('button', { name: /Job Name/i }))
    await waitFor(() => {
      const url = new URL(observedUrls.at(-1)!)
      expect(url.searchParams.get('sortBy')).toBeNull()
      expect(url.searchParams.get('sortDir')).toBeNull()
      expect(url.searchParams.get('page')).toBe('0')
      expect(url.searchParams.get('search')).toBe('run-sort')
      expect(url.searchParams.get('jobNameContains')).toBe('Billing')
    })
  })

  it('suppresses global QueryCache error toast metadata and avoids applyError banner on Filter Apply 401', async () => {
    const user = userEvent.setup({ delay: null })
    const expireSpy = vi.spyOn(authSession, 'expire')
    let requestIndex = 0
    server.use(
      http.get('*/api/v1/observability/job-instances', () => {
        requestIndex += 1
        if (requestIndex === 1) {
          return HttpResponse.json({
            code: 'SUCCESS',
            message: 'OK',
            meta: { timestamp: '2026-11-27T01:00:00Z', requestId: 'req-10' },
            data: {
              content: [],
              pageMeta: { page: 0, size: 10, totalElements: 0, totalPages: 0 },
            },
          })
        }
        return HttpResponse.html('<p>Unauthorized</p>', { status: 401 })
      }),
    )

    render(<InstancesHarness client={client} />)
    await screen.findByText('No instance found')
    const cachedQueries = client.getQueryCache().findAll()
    expect(cachedQueries[0]?.meta).toEqual({ suppressErrorToast: true })

    await user.click(screen.getByRole('button', { name: 'Filter' }))
    await user.type(screen.getByLabelText('Job Name'), 'Billing')
    await user.click(screen.getByRole('button', { name: 'Apply' }))

    await waitFor(() => {
      expect(expireSpy).toHaveBeenCalled()
    })
    expect(
      screen.queryByText('Unable to apply filters. Please try again.'),
    ).not.toBeInTheDocument()
  })

  it('AC-07 regression: refetches fresh target page on Refresh out-of-range recovery even when Page 1 is fresh inside 5-minute staleTime', async () => {
    const user = userEvent.setup({ delay: null })
    const staleClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, staleTime: 5 * 60 * 1000 },
      },
    })
    let shrunk = false
    const observedUrls: string[] = []

    server.use(
      http.get('*/api/v1/observability/job-instances', ({ request }) => {
        observedUrls.push(request.url)
        const url = new URL(request.url)
        const page = Number(url.searchParams.get('page') ?? '0')

        if (!shrunk) {
          if (page === 0) {
            return HttpResponse.json({
              code: 'SUCCESS',
              message: 'OK',
              meta: {
                timestamp: '2026-11-27T01:00:00Z',
                requestId: 'req-p1-old',
              },
              data: {
                content: [
                  {
                    jobId: 'job-1',
                    jobName: 'Billing Cycle',
                    jobVersion: 1,
                    airflowRunId: 'stale-page-1-row',
                    runStatus: 'success',
                    startedAt: '2026-11-26T17:00:00Z',
                    durationSeconds: 10,
                    triggerType: 'scheduled',
                    triggeringUserName: null,
                  },
                ],
                pageMeta: {
                  page: 0,
                  size: 10,
                  totalElements: 12,
                  totalPages: 2,
                },
              },
            })
          }

          return HttpResponse.json({
            code: 'SUCCESS',
            message: 'OK',
            meta: {
              timestamp: '2026-11-27T01:00:00Z',
              requestId: 'req-p2-old',
            },
            data: {
              content: [
                {
                  jobId: 'job-2',
                  jobName: 'Billing Cycle',
                  jobVersion: 2,
                  airflowRunId: 'page-2-row',
                  runStatus: 'success',
                  startedAt: '2026-11-26T18:00:00Z',
                  durationSeconds: 20,
                  triggerType: 'scheduled',
                  triggeringUserName: null,
                },
              ],
              pageMeta: { page: 1, size: 10, totalElements: 12, totalPages: 2 },
            },
          })
        }

        if (page > 0) {
          return HttpResponse.json({
            code: 'SUCCESS',
            message: 'OK',
            meta: {
              timestamp: '2026-11-27T01:00:00Z',
              requestId: 'req-p2-shrunk',
            },
            data: {
              content: [],
              pageMeta: { page: 1, size: 10, totalElements: 1, totalPages: 1 },
            },
          })
        }

        return HttpResponse.json({
          code: 'SUCCESS',
          message: 'OK',
          meta: {
            timestamp: '2026-11-27T01:00:00Z',
            requestId: 'req-p1-fresh',
          },
          data: {
            content: [
              {
                jobId: 'job-1',
                jobName: 'Billing Cycle',
                jobVersion: 3,
                airflowRunId: 'fresh-page-1-row',
                runStatus: 'success',
                startedAt: '2026-11-26T19:00:00Z',
                durationSeconds: 30,
                triggerType: 'scheduled',
                triggeringUserName: null,
              },
            ],
            pageMeta: { page: 0, size: 10, totalElements: 1, totalPages: 1 },
          },
        })
      }),
    )

    render(
      <InstancesHarness
        client={staleClient}
        initialState={{
          ...DEFAULT_SEARCH_STATE,
          page: 1,
          pageSize: 10,
          q: 'row',
          jobNameContains: 'Billing',
          sort: 'jobName:asc',
        }}
      />,
    )

    expect(await screen.findByText('stale-page-1-row')).toBeInTheDocument()

    await user.click(screen.getByLabelText('Next page'))
    expect(await screen.findByText('page-2-row')).toBeInTheDocument()

    shrunk = true
    const countBeforeRefresh = observedUrls.length
    await user.click(
      screen.getByRole('button', { name: 'Refresh instance list' }),
    )

    expect(await screen.findByText('fresh-page-1-row')).toBeInTheDocument()
    expect(screen.queryByText('stale-page-1-row')).not.toBeInTheDocument()

    const urlsAfterRefresh = observedUrls.slice(countBeforeRefresh)
    expect(
      urlsAfterRefresh.some((rawUrl) => {
        const url = new URL(rawUrl)
        return (
          url.searchParams.get('page') === '0' &&
          url.searchParams.get('size') === '10' &&
          url.searchParams.get('search') === 'row' &&
          url.searchParams.get('jobNameContains') === 'Billing' &&
          url.searchParams.get('sortBy') === 'jobName' &&
          url.searchParams.get('sortDir') === 'asc'
        )
      }),
    ).toBe(true)
  })

  it('AC-05 & AC-08 regression: keeps Filter modal and draft open when debounced search commits q, aborts stale Apply, uses latest q on next Apply, and still cancels on session change', async () => {
    const user = userEvent.setup({ delay: null })
    const observedApplyUrls: string[] = []
    const deferredApply: { release: (() => void) | null } = { release: null }
    let holdNextJobNameApply = false

    server.use(
      http.get('*/api/v1/observability/job-instances', async ({ request }) => {
        const url = new URL(request.url)
        if (url.searchParams.get('jobNameContains') === 'Billing') {
          observedApplyUrls.push(request.url)
          if (holdNextJobNameApply) {
            holdNextJobNameApply = false
            await new Promise<void>((resolve) => {
              deferredApply.release = resolve
            })
          }
        }
        return HttpResponse.json({
          code: 'SUCCESS',
          message: 'OK',
          meta: { timestamp: '2026-11-27T01:00:00Z', requestId: 'req-11' },
          data: {
            content: [],
            pageMeta: { page: 0, size: 10, totalElements: 0, totalPages: 0 },
          },
        })
      }),
    )

    render(<InstancesHarness client={client} />)
    await screen.findByText('No instance found')

    const searchInput = screen.getByPlaceholderText('Search by Instance ID')
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    try {
      fireEvent.change(searchInput, { target: { value: 'run-alpha' } })
      fireEvent.click(screen.getByRole('button', { name: 'Filter' }))

      const jobNameInput = screen.getByLabelText('Job Name')
      fireEvent.change(jobNameInput, { target: { value: 'Billing' } })
      expect(searchInput).toHaveValue('run-alpha')

      await act(async () => {
        await vi.advanceTimersByTimeAsync(400)
      })
    } finally {
      vi.useRealTimers()
    }

    expect(screen.getByRole('dialog', { name: 'Filter' })).toBeInTheDocument()
    expect(screen.getByLabelText('Job Name')).toHaveValue('Billing')
    expect(
      screen.queryByText('Discard unsaved changes?'),
    ).not.toBeInTheDocument()

    holdNextJobNameApply = true
    await user.click(screen.getByRole('button', { name: 'Apply' }))
    await waitFor(() => {
      expect(observedApplyUrls).toHaveLength(1)
    })

    await user.type(searchInput, '-v2')
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Apply' })).toBeEnabled()
    })
    deferredApply.release?.()

    expect(screen.getByRole('dialog', { name: 'Filter' })).toBeInTheDocument()
    expect(screen.getByLabelText('Job Name')).toHaveValue('Billing')

    await user.click(screen.getByRole('button', { name: 'Apply' }))
    await waitFor(() => {
      expect(observedApplyUrls.length).toBeGreaterThanOrEqual(2)
      const latestApply = new URL(observedApplyUrls.at(-1)!)
      expect(latestApply.searchParams.get('search')).toBe('run-alpha-v2')
      expect(latestApply.searchParams.get('jobNameContains')).toBe('Billing')
    })

    await user.click(await screen.findByRole('button', { name: 'Filter (1)' }))
    await user.type(screen.getByLabelText('Triggering User'), 'ops-temp')
    expect(screen.getByLabelText('Triggering User')).toHaveValue('ops-temp')

    act(() => {
      authSession.login({
        token: 'next-session-token',
        featureGrants: ['READ_MONITORING'],
        user: { name: 'Second Operator' },
      })
    })
    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: 'Filter' }),
      ).not.toBeInTheDocument()
    })
  })
})
