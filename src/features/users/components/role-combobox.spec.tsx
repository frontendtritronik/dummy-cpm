import {
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw/http'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import '@/app/i18n'
import { server } from '@/mocks/server'
import { RoleCombobox } from './role-combobox'

vi.mock('@/app/env', () => ({
  env: { VITE_API_URL: 'http://localhost:3000/api', VITE_AUTH_STRATEGY: 'jwt' },
  isMswEnabled: false,
}))

const apiBase = 'http://localhost:3000/api'

function Harness({
  onForbiddenChange,
  searchDebounceMs = 0,
}: {
  onForbiddenChange?: (forbidden: boolean) => void
  searchDebounceMs?: number
}) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { retry: false } },
      }),
  )
  const [roleId, setRoleId] = useState('')

  return (
    <QueryClientProvider client={queryClient}>
      <div>
        <label htmlFor="role-picker">Role</label>
        <RoleCombobox
          id="role-picker"
          value={roleId}
          onChange={(nextId) => setRoleId(nextId)}
          onForbiddenChange={onForbiddenChange}
          searchDebounceMs={searchDebounceMs}
        />
        <output data-testid="selected-role-id">{roleId}</output>
      </div>
    </QueryClientProvider>
  )
}

describe('RoleCombobox', () => {
  afterEach(() => {
    cleanup()
  })

  it('supports server pagination, search, empty state, and retains selected label across searches', async () => {
    const user = userEvent.setup({ delay: null })

    server.use(
      http.get(`${apiBase}/v2/user-management/roles`, ({ request }) => {
        const params = new URL(request.url).searchParams
        const page = Number(params.get('page') ?? 0)
        const search = (params.get('search') ?? '').trim().toLowerCase()

        if (search === 'missing') {
          return HttpResponse.json({
            data: {
              content: [],
              pageMeta: { page: 0, size: 10, totalElements: 0, totalPages: 0 },
            },
            meta: { timestamp: '2026-11-26T00:00:00Z' },
          })
        }

        if (page === 1) {
          return HttpResponse.json({
            data: {
              content: [{ id: 1011, name: 'Pipeline Operator', status: true }],
              pageMeta: { page: 1, size: 10, totalElements: 11, totalPages: 2 },
            },
            meta: { timestamp: '2026-11-26T00:00:00Z' },
          })
        }

        return HttpResponse.json({
          data: {
            content: [{ id: 1001, name: 'System Admin', status: true }],
            pageMeta: { page: 0, size: 10, totalElements: 11, totalPages: 2 },
          },
          meta: { timestamp: '2026-11-26T00:00:00Z' },
        })
      }),
    )

    render(<Harness />)

    const trigger = await screen.findByLabelText('Role')
    await waitFor(() => expect(trigger).toBeEnabled())

    await user.click(trigger)
    expect(await screen.findByText('System Admin')).toBeInTheDocument()
    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(await screen.findByText('Pipeline Operator')).toBeInTheDocument()

    await user.click(screen.getByRole('option', { name: 'Pipeline Operator' }))
    expect(screen.getByTestId('selected-role-id')).toHaveTextContent('1011')
    expect(trigger).toHaveTextContent('Pipeline Operator')

    await user.click(trigger)
    const searchInput = await screen.findByLabelText('Search roles')
    await user.click(searchInput)
    await user.paste('missing')

    expect(
      await screen.findByText('No matching roles found.'),
    ).toBeInTheDocument()
    expect(trigger).toHaveTextContent('Pipeline Operator')
  })

  it('hides stale placeholder options while new search/page is loading and prevents selecting them', async () => {
    const user = userEvent.setup({ delay: null })
    let resolvePageTwo: ((res: Response) => void) | undefined

    server.use(
      http.get(`${apiBase}/v2/user-management/roles`, ({ request }) => {
        const page = new URL(request.url).searchParams.get('page')
        if (page === '1') {
          return new Promise<Response>((resolve) => {
            resolvePageTwo = resolve
          })
        }

        return HttpResponse.json({
          data: {
            content: [{ id: 1001, name: 'System Admin', status: true }],
            pageMeta: { page: 0, size: 10, totalElements: 12, totalPages: 2 },
          },
          meta: { timestamp: '2026-11-26T00:00:00Z' },
        })
      }),
    )

    render(<Harness />)

    const trigger = await screen.findByLabelText('Role')
    await user.click(trigger)
    expect(await screen.findByText('System Admin')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Next' }))

    expect(await screen.findByText('Loading roles...')).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'System Admin' })).toBeNull()

    await waitFor(() => expect(resolvePageTwo).toBeDefined())
    resolvePageTwo?.(
      HttpResponse.json({
        data: {
          content: [{ id: 1011, name: 'Pipeline Operator', status: true }],
          pageMeta: { page: 1, size: 10, totalElements: 12, totalPages: 2 },
        },
        meta: { timestamp: '2026-11-26T00:00:00Z' },
      }),
    )

    expect(await screen.findByText('Pipeline Operator')).toBeInTheDocument()
  })

  it('shows Retry on non-403 lookup error and disables selection on 403', async () => {
    const user = userEvent.setup({ delay: null })
    let failCount = 0

    server.use(
      http.get(`${apiBase}/v2/user-management/roles`, () => {
        failCount += 1
        if (failCount === 1) {
          return HttpResponse.json(
            { detail: 'Role service unavailable' },
            { status: 500 },
          )
        }
        return HttpResponse.json({
          data: {
            content: [{ id: 1001, name: 'System Admin', status: true }],
            pageMeta: { page: 0, size: 10, totalElements: 1, totalPages: 1 },
          },
          meta: { timestamp: '2026-11-26T00:00:00Z' },
        })
      }),
    )

    render(<Harness />)

    const trigger = await screen.findByLabelText('Role')
    await user.click(trigger)

    expect(
      await screen.findByText('Role service unavailable'),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retry' }))

    expect(await screen.findByText('System Admin')).toBeInTheDocument()

    cleanup()

    const onForbiddenChange = vi.fn()
    server.use(
      http.get(`${apiBase}/v2/user-management/roles`, () =>
        HttpResponse.json({ detail: 'Forbidden' }, { status: 403 }),
      ),
    )

    render(<Harness onForbiddenChange={onForbiddenChange} />)

    expect(
      await screen.findByText('You do not have permission to view roles.'),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Role')).toBeDisabled()
    expect(onForbiddenChange).toHaveBeenCalledWith(true)
  })

  it('hides and rejects isPlaceholderData options even when fetchStatus is paused while keeping selected role label', async () => {
    const user = userEvent.setup({ delay: null })

    server.use(
      http.get(`${apiBase}/v2/user-management/roles`, ({ request }) => {
        const params = new URL(request.url).searchParams
        const page = Number(params.get('page') ?? 0)
        const search = (params.get('search') ?? '').trim().toLowerCase()

        if (search === 'pipe' || page === 1) {
          return HttpResponse.json({
            data: {
              content: [{ id: 1011, name: 'Pipeline Operator', status: true }],
              pageMeta: { page: 1, size: 10, totalElements: 12, totalPages: 2 },
            },
            meta: { timestamp: '2026-11-27T00:00:00Z' },
          })
        }

        return HttpResponse.json({
          data: {
            content: [{ id: 1001, name: 'System Admin', status: true }],
            pageMeta: { page: 0, size: 10, totalElements: 12, totalPages: 2 },
          },
          meta: { timestamp: '2026-11-27T00:00:00Z' },
        })
      }),
    )

    try {
      render(<Harness />)

      const trigger = await screen.findByLabelText('Role')
      await user.click(trigger)
      const initialOption = await screen.findByRole('option', {
        name: 'System Admin',
      })
      await user.click(initialOption)

      expect(trigger).toHaveTextContent('System Admin')
      expect(screen.getByTestId('selected-role-id')).toHaveTextContent('1001')

      // Pause network so TanStack Query transitions new search/page into isPlaceholderData + fetchStatus: 'paused'
      onlineManager.setOnline(false)

      await user.click(trigger)
      const searchInput = await screen.findByLabelText('Search roles')
      await user.click(searchInput)
      await user.paste('pipe')

      // Old option from placeholder data must stay hidden & unselectable while paused, and selected label persists
      expect(await screen.findByText('Loading roles...')).toBeInTheDocument()
      expect(
        screen.queryByRole('option', { name: 'System Admin' }),
      ).not.toBeInTheDocument()
      expect(trigger).toHaveTextContent('System Admin')

      // Resume network -> fresh results for new parameter arrive and become selectable
      onlineManager.setOnline(true)
      const freshOption = await screen.findByRole('option', {
        name: 'Pipeline Operator',
      })
      await user.click(freshOption)
      expect(screen.getByTestId('selected-role-id')).toHaveTextContent('1011')
      expect(trigger).toHaveTextContent('Pipeline Operator')
    } finally {
      onlineManager.setOnline(true)
    }
  })
})
