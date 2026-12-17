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
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import '@/app/i18n'
// Muat chunk nyata sebelum assertion navigasi agar cold import tidak memakai timeout UI.
import '@/features/list-page-example'
import { routeTree } from '@/app/routeTree.gen'
import { authSession } from '@/features/auth'
import { configureApiAuthAccess } from '@/lib/axios'
import { queryClient } from '@/lib/query-client'

// Suite ini memakai fixture JWT; jangan bergantung pada .env mesin developer.
vi.mock('@/app/env', () => ({
  env: { VITE_API_URL: 'http://localhost:3000/api', VITE_AUTH_STRATEGY: 'jwt' },
  isMswEnabled: false,
}))

vi.mock('@tanstack/router-devtools', () => ({
  TanStackRouterDevtools: () => null,
}))

async function renderDevListPage(initialEntry = '/dev/list-page-example') {
  const history = createMemoryHistory({ initialEntries: [initialEntry] })
  const router = createRouter({
    routeTree,
    history,
    context: { queryClient },
    defaultPendingMs: 0,
    defaultPendingMinMs: 0,
  })

  await act(async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    )
    await router.load()
  })

  await screen.findByText('Budi Santoso')
  return { router, history }
}

describe('dev list-page-example route history navigation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    queryClient.clear()
    configureApiAuthAccess({
      getToken: () => authSession.getToken(),
      refreshSession: () => authSession.refreshActiveSession(),
      expire: () => authSession.expire(),
    })
    authSession.login({
      token: 'dev-route-test-token',
      user: { name: 'Dev Tester' },
    })
  })

  afterEach(() => {
    vi.useRealTimers()
    cleanup()
    queryClient.clear()
    authSession.logout()
  })

  it('restores applied list state on browser Back/Forward and cancels pending search debounce', async () => {
    const user = userEvent.setup({ delay: null })
    const { router } = await renderDevListPage()

    // 1. Pagination transition creates history entry (page=2)
    await user.click(screen.getByLabelText('Next page'))
    expect(await screen.findByText('Fajar Ramadhan')).toBeInTheDocument()
    await waitFor(() => {
      expect(router.state.location.searchStr).toContain('page=2')
    })

    // 2. Sorting transition creates history entry (sort=fullName:asc, resets page to 1)
    await user.click(screen.getByRole('button', { name: 'Sort by Full Name' }))
    expect(await screen.findByText('Agus Wijaya')).toBeInTheDocument()
    await waitFor(() => {
      expect(router.state.location.searchStr).toContain('sort=fullName%3Aasc')
    })

    // 3. Trigger pending search input change (300ms debounce still pending), then immediately navigate Back
    const searchBox = screen.getByRole('textbox', { name: 'Search users' })
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    try {
      fireEvent.change(searchBox, { target: { value: 'pending-debounce' } })
      expect(searchBox).toHaveValue('pending-debounce')

      await act(async () => {
        router.history.back()
      })

      // Pending debounce is cancelled so advancing past 300ms never commits it after Back
      await act(async () => {
        vi.advanceTimersByTime(400)
      })
    } finally {
      vi.useRealTimers()
    }

    // Returns to page=2 without sort, and pending debounce never committed
    expect(await screen.findByText('Fajar Ramadhan')).toBeInTheDocument()
    await waitFor(() => {
      expect(router.state.location.searchStr).toContain('page=2')
      expect(router.state.location.searchStr).not.toContain('sort=')
    })
    expect(router.state.location.searchStr).not.toContain('pending-debounce')
    expect(router.state.location.searchStr).toContain('page=2')
    expect(searchBox).toHaveValue('')

    // 4. Browser Forward restores sorted view (sort=fullName:asc)
    await act(async () => {
      router.history.forward()
    })

    expect(await screen.findByText('Agus Wijaya')).toBeInTheDocument()
    await waitFor(() => {
      expect(router.state.location.searchStr).toContain('sort=fullName%3Aasc')
    })

    // 5. Back twice returns to initial page=1 entry
    await act(async () => {
      router.history.back()
    })
    expect(await screen.findByText('Fajar Ramadhan')).toBeInTheDocument()

    await act(async () => {
      router.history.back()
    })
    expect(await screen.findByText('Budi Santoso')).toBeInTheDocument()
  })

  it('uses replace for debounced search typing without adding extra history entries between applied transitions', async () => {
    const user = userEvent.setup({ delay: null })
    const { router } = await renderDevListPage()

    // Apply Filter transition (pushes history entry #2)
    await user.click(screen.getByRole('button', { name: 'Filter' }))
    await user.click(screen.getByRole('combobox', { name: 'Role' }))
    await user.click(
      await screen.findByRole('option', { name: 'Administrator' }),
    )
    await user.keyboard('{Escape}')
    await user.click(screen.getByRole('button', { name: 'Apply' }))

    expect(await screen.findByText('Putri Wulandari')).toBeInTheDocument()
    await waitFor(() => {
      expect(router.state.location.searchStr).toContain('Administrator')
    })

    // Debounced typing replaces current search entry rather than pushing per burst
    const searchBox = screen.getByRole('textbox', { name: 'Search users' })
    await user.type(searchBox, 'Putri')

    await waitFor(() => {
      expect(router.state.location.searchStr).toContain('q=Putri')
      expect(screen.queryByText('Budi Santoso')).not.toBeInTheDocument()
    })

    // Single Back returns directly to initial page=1 entry because debounced search replaced entry #2
    await act(async () => {
      router.history.back()
    })

    expect(await screen.findByText('Budi Santoso')).toBeInTheDocument()
    expect(router.state.location.searchStr).not.toContain('q=Putri')
  })
})
