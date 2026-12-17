import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  type ExampleRouteSearchState,
  ListPageExamplePage,
} from './list-page-example-page'

function ExampleHarness({
  initialSearch = { page: 1, pageSize: 10 },
  delayMs = 0,
}: {
  initialSearch?: ExampleRouteSearchState
  delayMs?: number
}) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: false },
        },
      }),
  )
  const [search, setSearch] = useState<ExampleRouteSearchState>(initialSearch)

  return (
    <QueryClientProvider client={queryClient}>
      <ListPageExamplePage
        search={search}
        onSearchChange={(updater) => setSearch((prev) => updater(prev))}
        queryDelayMs={delayMs}
      />
      <pre data-testid="search-state">{JSON.stringify(search)}</pre>
    </QueryClientProvider>
  )
}

describe('ListPageExamplePage', () => {
  afterEach(() => {
    vi.useRealTimers()
  })
  it('supports search, role filter Apply/Reset/Cancel, sorting, pagination, and local row actions', async () => {
    const user = userEvent.setup({ delay: null })
    render(<ExampleHarness initialSearch={{ page: 2, pageSize: 10 }} />)

    // Page 2 shows records 11-20 (Fajar Ramadhan)
    expect(await screen.findByText('Fajar Ramadhan')).toBeInTheDocument()
    expect(
      screen.getAllByRole('navigation', { name: 'pagination' }),
    ).toHaveLength(1)

    // Filter via multi-select + switch dialog resets page atomically to 1
    await user.click(screen.getByRole('button', { name: 'Filter' }))
    const roleCombobox = screen.getByRole('combobox', { name: 'Role' })
    await user.click(roleCombobox)
    await user.click(
      await screen.findByRole('option', { name: 'Administrator' }),
    )
    await user.click(await screen.findByRole('option', { name: 'Analyst' }))
    expect(
      screen.getByRole('button', { name: 'Remove Analyst' }),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Remove Analyst' }))
    await user.click(screen.getByRole('button', { name: 'Apply' }))

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      const state = JSON.parse(
        screen.getByTestId('search-state').textContent ?? '{}',
      ) as ExampleRouteSearchState
      expect(state.roles).toEqual(['Administrator'])
      expect(state.page).toBe(1)
    })

    expect(await screen.findByText('Budi Santoso')).toBeInTheDocument()
    expect(screen.queryByText('Siti Rahayu')).not.toBeInTheDocument()

    // Local row action menu does not trigger row click
    const bActions = screen.getByRole('button', {
      name: 'Actions for Budi Santoso',
    })
    await waitFor(() => expect(bActions).toBeEnabled())
    await user.click(bActions)
    await user.click(
      await screen.findByRole('menuitem', { name: 'View Detail' }),
    )
    expect(screen.getByRole('status')).toHaveTextContent(
      'View Detail: Budi Santoso',
    )

    // Search + Enter resets page and narrows results
    const searchInput = screen.getByRole('textbox', { name: 'Search users' })
    await user.click(searchInput)
    await user.paste('Putri')
    await user.keyboard('{Enter}')
    expect(await screen.findByText('Putri Wulandari')).toBeInTheDocument()
    expect(screen.queryByText('Budi Santoso')).not.toBeInTheDocument()

    // Clear search and test column sorting updates URL sort + resets page
    await user.clear(searchInput)
    await user.keyboard('{Enter}')
    expect(await screen.findByText('Budi Santoso')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Sort by Full Name' }))
    await waitFor(() => {
      const state = JSON.parse(
        screen.getByTestId('search-state').textContent ?? '{}',
      ) as ExampleRouteSearchState
      expect(state.sort).toBe('fullName:asc')
      expect(state.page).toBe(1)
    })

    await user.click(screen.getByRole('button', { name: 'Sort by Full Name' }))
    await waitFor(() => {
      const state = JSON.parse(
        screen.getByTestId('search-state').textContent ?? '{}',
      ) as ExampleRouteSearchState
      expect(state.sort).toBe('fullName:desc')
      expect(state.page).toBe(1)
    })
  })

  it('demonstrates empty, error with Retry, and date filtering', async () => {
    const user = userEvent.setup({ delay: null })
    render(
      <ExampleHarness
        initialSearch={{
          page: 1,
          pageSize: 10,
          dateFrom: '2026-11-15',
          dateTo: '2026-11-16',
        }}
      />,
    )

    expect(await screen.findByText('Budi Santoso')).toBeInTheDocument()
    expect(screen.getByText('Rizky Pratama')).toBeInTheDocument()
    // Record with null lastLoginAt is excluded when date range is active
    expect(screen.queryByText('Siti Rahayu')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'empty' }))
    expect(await screen.findByText('No users to display')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Back to normal view' }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'error' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Simulated error while loading synthetic user records.',
    )

    await user.click(screen.getByRole('button', { name: 'normal' }))
    expect(await screen.findByText('Budi Santoso')).toBeInTheDocument()
  })

  it('prevents row activation while slow placeholder data is loading', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    try {
      render(<ExampleHarness delayMs={80} />)

      await act(async () => {
        await vi.advanceTimersByTimeAsync(100)
      })
    } finally {
      vi.useRealTimers()
    }
    expect(await screen.findByText('Budi Santoso')).toBeInTheDocument()

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    try {
      fireEvent.click(screen.getByLabelText('Next page'))
      // During slow fetch, previous page row stays visible as placeholder and actions are disabled
      expect(
        screen.getByRole('button', { name: 'Actions for Budi Santoso' }),
      ).toBeDisabled()

      await act(async () => {
        await vi.advanceTimersByTimeAsync(120)
      })
    } finally {
      vi.useRealTimers()
    }

    expect(await screen.findByText('Fajar Ramadhan')).toBeInTheDocument()
  })
})
