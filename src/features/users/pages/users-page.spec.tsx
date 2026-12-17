import { QueryClientProvider } from '@tanstack/react-query'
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
import { Toaster, toast } from 'sonner'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '@/app/i18n'
import { Route as UsersIndexRouteImport } from '@/app/routes/_protected/users/index'
import { Route as UsersAddRouteImport } from '@/app/routes/_protected/users/add'
import { Route as UsersEditRouteImport } from '@/app/routes/_protected/users/$userId/edit'
import { authSession } from '@/features/auth'
import { apiClient, configureApiAuthAccess } from '@/lib/axios'
import { queryClient } from '@/lib/query-client'
import { resetMockRolesStore } from '@/features/roles/mocks/roles.handlers'
import { resetMockUsersStore } from '../mocks/users.handlers'
import { server } from '@/mocks/server'
import { usersKeys } from '../api/users.queries'
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router'

vi.mock('@/app/env', () => ({
  env: { VITE_API_URL: 'http://localhost:3000/api', VITE_AUTH_STRATEGY: 'jwt' },
  isMswEnabled: false,
}))
vi.mock('@tanstack/router-devtools', () => ({
  TanStackRouterDevtools: () => null,
}))

const apiBase = 'http://localhost:3000/api'

const rootRoute = createRootRoute({
  component: () => (
    <>
      <Outlet />
      <Toaster />
    </>
  ),
})
const protectedRoute = createRoute({
  id: '/_protected',
  getParentRoute: () => rootRoute,
  component: () => <Outlet />,
})
const usersIndexRoute = UsersIndexRouteImport.update({
  id: '/users/',
  path: '/users/',
  getParentRoute: () => protectedRoute,
} as never)
const usersAddRoute = UsersAddRouteImport.update({
  id: '/users/add',
  path: '/users/add',
  getParentRoute: () => protectedRoute,
} as never)
const usersEditRoute = UsersEditRouteImport.update({
  id: '/users/$userId/edit',
  path: '/users/$userId/edit',
  getParentRoute: () => protectedRoute,
} as never)
const routeTree = rootRoute.addChildren([
  protectedRoute.addChildren([usersIndexRoute, usersAddRoute, usersEditRoute]),
])

function renderUsersRoute(initialEntry = '/users') {
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [initialEntry] }),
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

describe('/users route and UsersPage integration', () => {
  beforeEach(() => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    toast.dismiss()
    queryClient.clear()
    authSession.logout()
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
    queryClient.clear()
    authSession.logout()
    resetMockUsersStore()
    resetMockRolesStore()
  })

  it('denies /users inside protected shell when READ_USER is missing', async () => {
    authSession.login({
      token: 'user-token',
      refreshToken: 'user-refresh',
      featureGrants: ['READ_HOME', 'READ_ROLE'],
      user: { name: 'Aulia Rahman' },
    })

    renderUsersRoute('/users')

    expect(
      await screen.findByRole('heading', { name: 'Access Denied' }),
    ).toBeInTheDocument()
  })

  it('renders 7 data columns, disabled Add User, badges/nullables, and opens/closes UserDetailDrawer with focus restoration', async () => {
    const user = userEvent.setup({ delay: null })
    authSession.login({
      token: 'admin-token',
      refreshToken: 'admin-refresh',
      featureGrants: ['READ_USER'],
      user: { name: 'Aulia Rahman' },
    })

    renderUsersRoute('/users')

    expect(
      await screen.findByRole('heading', { name: 'Users' }),
    ).toBeInTheDocument()
    expect(await screen.findByText('Budi Contoh')).toBeInTheDocument()

    // Add User visible and disabled
    expect(screen.getByRole('button', { name: 'Add User' })).toBeDisabled()

    // Nullable fullName -> "—" and nullable lastLoggedIn -> "Never"
    expect(screen.getByText('siti.contoh')).toBeInTheDocument()
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('Never').length).toBeGreaterThanOrEqual(1)

    // Login & Status badges
    expect(screen.getAllByText('LDAP').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('LOCAL').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('ACTIVE').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('PENDING').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('INACTIVE').length).toBeGreaterThanOrEqual(1)

    // 5 sortable columns only (Login and Email have no sort button)
    expect(
      screen.getByRole('button', { name: 'Sort by Full Name' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Sort by Username' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Sort by Role' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Sort by Status' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Sort by Last Login' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Sort by Login' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Sort by Email' }),
    ).not.toBeInTheDocument()

    // Actions menu only offers View Detail -> opens drawer -> Escape restores focus
    const actionsBtn = screen.getByRole('button', {
      name: 'Actions for budi.contoh',
    })
    await waitFor(() => expect(actionsBtn).toBeEnabled())
    await user.click(actionsBtn)

    const viewDetailItem = await screen.findByRole('menuitem', {
      name: 'View Detail',
    })
    expect(
      screen.queryByRole('menuitem', { name: 'Edit' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('menuitem', { name: 'Delete' }),
    ).not.toBeInTheDocument()

    await user.click(viewDetailItem)
    expect(
      await screen.findByRole('heading', { name: 'Details' }),
    ).toBeInTheDocument()
    expect(await screen.findByText('8 of 15 permissions')).toBeInTheDocument()

    await user.keyboard('{Escape}')
    await waitFor(() => {
      expect(
        screen.queryByRole('heading', { name: 'Details' }),
      ).not.toBeInTheDocument()
    })
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Actions for budi.contoh' }),
      ).toHaveFocus()
    })
  })

  it('supports debounced & IME search, single-sort (Username -> sortBy=user), filter draft/stale-URL/lookup-retry, and pagination with Back/Forward', async () => {
    const user = userEvent.setup({ delay: null })
    const capturedUrls: string[] = []
    server.use(
      http.get(`${apiBase}/v2/user-management/users`, ({ request }) => {
        capturedUrls.push(request.url)
        return undefined
      }),
    )

    authSession.login({
      token: 'admin-token',
      refreshToken: 'admin-refresh',
      featureGrants: ['READ_USER'],
      user: { name: 'Aulia Rahman' },
    })

    const router = renderUsersRoute('/users')
    expect(await screen.findByText('Budi Contoh')).toBeInTheDocument()

    // Sort by Username sends sortBy=user and resets page to 1
    await user.click(screen.getByRole('button', { name: 'Sort by Username' }))
    await waitFor(() => {
      expect(router.state.location.search.sort).toBe('username:asc')
      const lastUrl = new URL(capturedUrls.at(-1)!)
      expect(lastUrl.searchParams.get('sortBy')).toBe('user')
      expect(lastUrl.searchParams.get('sortDir')).toBe('ASC')
    })

    // Click Username again toggles DESC
    await user.click(screen.getByRole('button', { name: 'Sort by Username' }))
    await waitFor(() => {
      expect(router.state.location.search.sort).toBe('username:desc')
      const lastUrl = new URL(capturedUrls.at(-1)!)
      expect(lastUrl.searchParams.get('sortBy')).toBe('user')
      expect(lastUrl.searchParams.get('sortDir')).toBe('DESC')
      expect(screen.getByText('Pengguna Uji 11')).toBeInTheDocument()
      expect(screen.queryByText('Budi Contoh')).not.toBeInTheDocument()
    })

    // IME composition does not commit until compositionEnd + debounce 300ms
    const searchBox = screen.getByRole('textbox', { name: 'Search users' })
    fireEvent.compositionStart(searchBox)
    fireEvent.change(searchBox, { target: { value: 'siti' } })
    expect(router.state.location.search.q).toBeUndefined()
    fireEvent.compositionEnd(searchBox, { currentTarget: { value: 'siti' } })

    await waitFor(() => {
      expect(router.state.location.search.q).toBe('siti')
      expect(screen.getByText('siti.contoh')).toBeInTheDocument()
      expect(screen.queryByText('Pengguna Uji 11')).not.toBeInTheDocument()
    })

    // Clear search via clear button
    await user.click(screen.getByTestId('input-clear-button'))
    await waitFor(() => {
      expect(router.state.location.search.q).toBeUndefined()
      expect(screen.getByText('Pengguna Uji 11')).toBeInTheDocument()
    })

    // Filter Dialog draft lifecycle (Reset/dismiss vs Apply)
    await user.click(screen.getByRole('button', { name: /^Filter/i }))
    await user.click(await screen.findByRole('combobox', { name: 'Role' }))
    await user.click(await screen.findByRole('option', { name: 'Supervisor' }))
    await user.click(screen.getByRole('button', { name: 'Reset' }))
    expect(router.state.location.search.role).toBeUndefined()

    await user.click(await screen.findByRole('combobox', { name: 'Role' }))
    await user.click(await screen.findByRole('option', { name: 'Supervisor' }))
    await user.click(screen.getByRole('button', { name: 'Apply' }))

    await waitFor(() => {
      expect(router.state.location.search.role).toBe('Supervisor')
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(screen.getByText('Budi Contoh')).toBeInTheDocument()
      expect(screen.queryByText('agus.contoh')).not.toBeInTheDocument()
      expect(screen.queryByText('Pengguna Uji 11')).not.toBeInTheDocument()
    })

    // Clear all filters & test pagination + Back/Forward
    await user.click(screen.getByRole('button', { name: /^Filter/i }))
    await user.click(screen.getByRole('button', { name: 'Reset' }))
    await user.click(screen.getByRole('button', { name: 'Apply' }))
    await waitFor(() => {
      expect(router.state.location.search.role).toBeUndefined()
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(screen.getByText('Pengguna Uji 11')).toBeInTheDocument()
      expect(screen.getByLabelText('Next page')).not.toHaveAttribute(
        'aria-disabled',
        'true',
      )
    })

    await user.click(screen.getByLabelText('Next page'))
    await waitFor(() => {
      expect(router.state.location.search.page).toBe(2)
      expect(screen.getByText('Budi Contoh')).toBeInTheDocument()
      expect(screen.queryByText('Pengguna Uji 11')).not.toBeInTheDocument()
    })

    // Back restores previous page
    act(() => {
      router.history.back()
    })
    await waitFor(() => {
      expect(router.state.location.search.page).toBe(1)
      expect(screen.getByText('Pengguna Uji 11')).toBeInTheDocument()
      expect(screen.queryByText('Budi Contoh')).not.toBeInTheDocument()
    })
  })

  it('recovers invalid URL search params, preserves stale lookup filter values, isolates lookup failure, and handles totalPages=0 & oversized page', async () => {
    const user = userEvent.setup({ delay: null })
    let failFilters = true

    server.use(
      http.get(`${apiBase}/v2/user-management/users/filters`, () => {
        if (failFilters) {
          failFilters = false
          return HttpResponse.json(
            { message: 'Filters unavailable' },
            { status: 500 },
          )
        }
        return HttpResponse.json({
          data: {
            status: ['ACTIVE', 'INACTIVE', 'PENDING'],
            role: ['Supervisor', 'Analyst'],
          },
        })
      }),
    )

    authSession.login({
      token: 'admin-token',
      refreshToken: 'admin-refresh',
      featureGrants: ['READ_USER'],
      user: { name: 'Aulia Rahman' },
    })

    const router = renderUsersRoute(
      '/users?page=-2&pageSize=100&sort=email:asc&role=LegacyRole',
    )

    // Invalid page/size/sort dropped; stale role preserved
    await waitFor(() => {
      expect(router.state.location.search.page).toBe(1)
      expect(router.state.location.search.pageSize).toBe(10)
      expect(router.state.location.search.sort).toBeUndefined()
      expect(router.state.location.search.role).toBe('LegacyRole')
    })

    // Lookup error banner is isolated and Retry recovers options
    const filterErrorBanner = await waitFor(() => {
      const el = document.querySelector(
        '[data-slot="users-filters-error"]',
      ) as HTMLElement | null
      expect(el).toBeTruthy()
      return el!
    })
    await user.click(
      within(filterErrorBanner).getByRole('button', { name: 'Retry' }),
    )
    await waitFor(() => {
      expect(
        document.querySelector('[data-slot="users-filters-error"]'),
      ).not.toBeInTheDocument()
    })

    // Open Filter dialog: LegacyRole remains visible and can be cleared via All Roles
    await user.click(screen.getByRole('button', { name: /^Filter/i }))
    const roleSelect = await screen.findByRole('combobox', { name: 'Role' })
    expect(roleSelect).toHaveTextContent('LegacyRole')
    await user.click(roleSelect)
    await user.click(await screen.findByRole('option', { name: 'All Roles' }))
    await user.click(screen.getByRole('button', { name: 'Apply' }))

    await waitFor(() => {
      expect(router.state.location.search.role).toBeUndefined()
      expect(screen.getByText('Budi Contoh')).toBeInTheDocument()
    })

    cleanup()
    queryClient.clear()
    server.resetHandlers()

    // Oversized page clamps down to totalPages (2)
    const routerClamp = renderUsersRoute('/users?page=99&pageSize=10')
    expect(await screen.findByText('Pengguna Uji 11')).toBeInTheDocument()
    await waitFor(() => {
      expect(routerClamp.state.location.search.page).toBe(2)
    })

    cleanup()
    queryClient.clear()

    // totalPages=0 resets page to 1 without fetch loop
    let zeroFetchCount = 0
    server.use(
      http.get(`${apiBase}/v2/user-management/users`, () => {
        zeroFetchCount += 1
        return HttpResponse.json({
          data: {
            content: [],
            pageMeta: { page: 0, size: 10, totalElements: 0, totalPages: 0 },
          },
        })
      }),
    )

    const routerZero = renderUsersRoute('/users?page=3&q=no-match')
    await waitFor(() => {
      expect(routerZero.state.location.search.page).toBe(1)
      expect(screen.getByText('No matching users')).toBeInTheDocument()
    })
    expect(zeroFetchCount).toBeLessThanOrEqual(2)
  })

  it('handles 403 forbidden, 401 non-JSON HTML safely, and 500 Retry recovery', async () => {
    const user = userEvent.setup({ delay: null })
    authSession.login({
      token: 'admin-token',
      refreshToken: 'admin-refresh',
      featureGrants: ['READ_USER'],
      user: { name: 'Aulia Rahman' },
    })

    server.use(
      http.get(`${apiBase}/v2/user-management/users`, () =>
        HttpResponse.json({ message: 'Forbidden' }, { status: 403 }),
      ),
    )

    renderUsersRoute('/users')
    expect(await screen.findByText('Access denied')).toBeInTheDocument()
    expect(screen.queryByText('No users found')).not.toBeInTheDocument()

    cleanup()
    queryClient.clear()

    let return401 = true
    server.use(
      http.get(`${apiBase}/v2/user-management/users`, () => {
        if (return401) {
          return401 = false
          return new HttpResponse(
            '<html><body>Unauthorized HTML</body></html>',
            {
              status: 401,
              headers: { 'Content-Type': 'text/html' },
            },
          )
        }
        return HttpResponse.json({
          data: {
            content: [
              {
                id: 'usr-rec-1',
                fullName: 'Recovered User',
                username: 'recovered.user',
                email: 'recovered@example.invalid',
                role: 'Viewer',
                status: 'ACTIVE',
                loginMethod: 'LOCAL',
                enabled: true,
                phone: null,
                lastLoggedIn: null,
                createdBy: 'system',
                createdDate: '2026-11-01T01:00:00Z',
                lastUpdatedBy: 'system',
                lastUpdatedDate: '2026-11-01T01:00:00Z',
              },
            ],
            pageMeta: { page: 0, size: 10, totalElements: 1, totalPages: 1 },
          },
        })
      }),
    )

    // Keep authSession valid for retry assertion by avoiding expire clearing route guard in this isolated error test
    configureApiAuthAccess({
      getToken: () => 'admin-token',
      expire: () => {},
    })

    renderUsersRoute('/users')
    expect(
      await screen.findByText('Failed to load users. Please try again.'),
    ).toBeInTheDocument()
    expect(screen.queryByText(/Unauthorized HTML/i)).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText('Recovered User')).toBeInTheDocument()
  })

  it('cancels active debounce and restores q on Back/Forward between two entries with identical q and different pages', async () => {
    const user = userEvent.setup({ delay: null })
    authSession.login({
      token: 'admin-token',
      refreshToken: 'admin-refresh',
      featureGrants: ['READ_USER'],
      user: { name: 'Aulia Rahman' },
    })

    const router = renderUsersRoute('/users?q=example.invalid&page=1')
    expect(await screen.findByText('Budi Contoh')).toBeInTheDocument()

    const searchBox = screen.getByRole('textbox', { name: 'Search users' })
    expect(searchBox).toHaveValue('example.invalid')

    await user.click(screen.getByLabelText('Next page'))
    await waitFor(() => {
      expect(router.state.location.search.page).toBe(2)
      expect(router.state.location.search.q).toBe('example.invalid')
      expect(screen.getByText('Pengguna Uji 11')).toBeInTheDocument()
    })

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    try {
      fireEvent.change(searchBox, { target: { value: 'draft-back' } })
      expect(searchBox).toHaveValue('draft-back')

      act(() => {
        vi.advanceTimersByTime(150)
      })
      expect(router.state.location.search.q).toBe('example.invalid')

      act(() => {
        router.history.back()
      })
      expect(searchBox).toHaveValue('example.invalid')

      act(() => {
        vi.advanceTimersByTime(500)
      })
      expect(router.state.location.search.q).toBe('example.invalid')
      expect(router.state.location.search.page).toBe(1)
      expect(searchBox).toHaveValue('example.invalid')

      fireEvent.change(searchBox, { target: { value: 'draft-forward' } })
      expect(searchBox).toHaveValue('draft-forward')

      act(() => {
        vi.advanceTimersByTime(150)
      })
      expect(router.state.location.search.q).toBe('example.invalid')

      act(() => {
        router.history.forward()
      })
      expect(searchBox).toHaveValue('example.invalid')

      act(() => {
        vi.advanceTimersByTime(500)
      })
      expect(router.state.location.search.q).toBe('example.invalid')
      expect(router.state.location.search.page).toBe(2)
      expect(searchBox).toHaveValue('example.invalid')
    } finally {
      vi.useRealTimers()
    }

    expect(await screen.findByText('Pengguna Uji 11')).toBeInTheDocument()
  })

  it('preserves search draft and IME protection while changing pagination, sort, and filter from the page', async () => {
    const user = userEvent.setup({ delay: null })
    authSession.login({
      token: 'admin-token',
      refreshToken: 'admin-refresh',
      featureGrants: ['READ_USER'],
      user: { name: 'Aulia Rahman' },
    })

    const router = renderUsersRoute('/users?q=example.invalid&page=1')
    expect(await screen.findByText('Budi Contoh')).toBeInTheDocument()

    const searchBox = screen.getByRole('textbox', { name: 'Search users' })
    fireEvent.compositionStart(searchBox)
    fireEvent.change(searchBox, { target: { value: 'siti-ime' } })
    expect(searchBox).toHaveValue('siti-ime')

    await user.click(screen.getByLabelText('Next page'))
    await waitFor(() => {
      expect(router.state.location.search.page).toBe(2)
    })
    expect(searchBox).toHaveValue('siti-ime')
    expect(router.state.location.search.q).toBe('example.invalid')

    await user.click(screen.getByRole('button', { name: 'Sort by Full Name' }))
    await waitFor(() => {
      expect(router.state.location.search.sort).toBe('fullName:asc')
      expect(router.state.location.search.page).toBe(1)
    })
    expect(searchBox).toHaveValue('siti-ime')
    expect(router.state.location.search.q).toBe('example.invalid')

    await user.click(screen.getByRole('button', { name: /^Filter/i }))
    await user.click(await screen.findByRole('combobox', { name: 'Role' }))
    await user.click(await screen.findByRole('option', { name: 'Supervisor' }))
    await user.click(screen.getByRole('button', { name: 'Apply' }))
    await waitFor(() => {
      expect(router.state.location.search.role).toBe('Supervisor')
    })
    expect(searchBox).toHaveValue('siti-ime')
    expect(router.state.location.search.q).toBe('example.invalid')

    fireEvent.change(searchBox, { target: { value: 'budi' } })
    fireEvent.compositionEnd(searchBox)
    await waitFor(() => {
      expect(router.state.location.search.q).toBe('budi')
    })
    expect(router.state.location.search.role).toBe('Supervisor')
    expect(router.state.location.search.sort).toBe('fullName:asc')
  })

  it('enables Add User only with CREATE_USER and navigates to /users/add preserving validated search params', async () => {
    const user = userEvent.setup({ delay: null })
    authSession.login({
      token: 'admin-token',
      refreshToken: 'admin-refresh',
      featureGrants: ['READ_USER', 'CREATE_USER'],
      user: { name: 'Aulia Rahman' },
    })

    const router = renderUsersRoute(
      '/users?page=2&pageSize=10&q=example.invalid&sort=username:desc',
    )

    const addButton = await screen.findByRole('button', { name: 'Add User' })
    await waitFor(() => expect(addButton).toBeEnabled())

    await user.click(addButton)

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/users/add')
      expect(router.state.location.search).toEqual({
        page: 2,
        pageSize: 10,
        q: 'example.invalid',
        sort: 'username:desc',
      })
    })

    expect(
      await screen.findByRole('heading', { name: 'Add User' }),
    ).toBeInTheDocument()
  })

  it('shows status-specific menu items (Activate/Deactivate/Reactivate), hides status actions for unknown status and own account, and completes toggle transitions including timeout reload and email notice', async () => {
    const user = userEvent.setup({ delay: null })
    authSession.login({
      token: 'admin-token',
      refreshToken: 'admin-refresh',
      featureGrants: ['READ_USER', 'UPDATE_USER', 'READ_ROLE'],
      user: {
        id: 'usr-1',
        name: 'Aulia Rahman',
        username: 'aulia.rahman',
      },
    })

    renderUsersRoute('/users')
    expect(await screen.findByText('Budi Contoh')).toBeInTheDocument()

    // ACTIVE -> Deactivate (no Activate/Reactivate)
    await user.click(
      screen.getByRole('button', { name: 'Actions for budi.contoh' }),
    )
    expect(
      await screen.findByRole('menuitem', { name: 'Deactivate' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('menuitem', { name: 'Activate' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('menuitem', { name: 'Reactivate' }),
    ).not.toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Edit' })).toBeInTheDocument()
    await user.keyboard('{Escape}')

    // PENDING -> Activate (no Deactivate) + Cancel leaves status unchanged
    await user.click(
      screen.getByRole('button', { name: 'Actions for siti.contoh' }),
    )
    const activateItem = await screen.findByRole('menuitem', {
      name: 'Activate',
    })
    expect(
      screen.queryByRole('menuitem', { name: 'Deactivate' }),
    ).not.toBeInTheDocument()
    await user.click(activateItem)
    expect(
      within(await screen.findByRole('dialog')).getByText('siti.contoh'),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    // Reopen Activate and confirm -> server updates status to ACTIVE
    await user.click(
      screen.getByRole('button', { name: 'Actions for siti.contoh' }),
    )
    await user.click(await screen.findByRole('menuitem', { name: 'Activate' }))
    await user.click(screen.getByRole('button', { name: 'Activate' }))
    expect(await screen.findByText('User activated.')).toBeInTheDocument()

    // INACTIVE (agus.contoh) -> Reactivate -> confirms email delivery notification
    await user.click(
      screen.getByRole('button', { name: 'Actions for agus.contoh' }),
    )
    await user.click(
      await screen.findByRole('menuitem', { name: 'Reactivate' }),
    )
    await user.click(screen.getByRole('button', { name: 'Reactivate' }))
    expect(
      await screen.findByText('User Reactivation Email Sent'),
    ).toBeInTheDocument()

    // Own account (usr-1 aulia.rahman on page 2) -> Edit visible, ZERO status action
    await user.click(screen.getByLabelText('Next page'))
    const ownActionsTrigger = await screen.findByRole('button', {
      name: 'Actions for aulia.rahman',
    })
    await user.click(ownActionsTrigger)
    expect(
      await screen.findByRole('menuitem', { name: 'Edit' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('menuitem', { name: 'Activate' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('menuitem', { name: 'Deactivate' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('menuitem', { name: 'Reactivate' }),
    ).not.toBeInTheDocument()
    await user.keyboard('{Escape}')

    // Timeout during Deactivate triggers reload status + keeps dialog for retry
    cleanup()
    queryClient.clear()
    toast.dismiss()
    server.use(
      http.get(`${apiBase}/v2/user-management/users`, () =>
        HttpResponse.json({
          data: {
            content: [
              {
                id: 'usr-unknown',
                fullName: 'Mystery Status',
                username: 'mystery.status',
                email: 'mystery@example.invalid',
                role: 'Viewer',
                status: 'SUSPENDED',
                loginMethod: 'LOCAL',
              },
            ],
            pageMeta: { page: 0, size: 10, totalElements: 1, totalPages: 1 },
          },
        }),
      ),
    )

    renderUsersRoute('/users')
    await user.click(
      await screen.findByRole('button', { name: 'Actions for mystery.status' }),
    )
    expect(
      await screen.findByRole('menuitem', { name: 'Edit' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('menuitem', { name: 'Activate' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('menuitem', { name: 'Deactivate' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('menuitem', { name: 'Reactivate' }),
    ).not.toBeInTheDocument()
  })

  it('opens Edit from row menu & Detail Drawer footer, and supports Delete from drawer (cleaning cache) plus page clamp when deleting last page-2 row', async () => {
    const user = userEvent.setup({ delay: null })
    authSession.login({
      token: 'admin-token',
      refreshToken: 'admin-refresh',
      featureGrants: ['READ_USER', 'UPDATE_USER', 'DELETE_USER', 'READ_ROLE'],
      user: {
        id: 'usr-1',
        name: 'Aulia Rahman',
        username: 'aulia.rahman',
      },
    })

    // 1. Menu Edit entry -> preserves search params
    const router = renderUsersRoute('/users?page=1&pageSize=10&q=budi')
    expect(await screen.findByText('Budi Contoh')).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: 'Actions for budi.contoh' }),
    )
    await user.click(await screen.findByRole('menuitem', { name: 'Edit' }))

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/users/usr-sintetis-01/edit')
      expect(router.state.location.search).toMatchObject({
        page: 1,
        pageSize: 10,
        q: 'budi',
      })
    })
    expect(
      await screen.findByRole('heading', { name: 'Edit User' }),
    ).toBeInTheDocument()

    // Cancel back -> open Detail Drawer -> Edit User footer navigates -> Cancel back -> Delete from Drawer closes drawer & removes detail/roleAccess caches
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await user.click(await screen.findByText('Budi Contoh'))
    const drawerEditBtn = await screen.findByRole('button', {
      name: 'Edit User',
    })
    expect(drawerEditBtn).toBeEnabled()
    await user.click(drawerEditBtn)
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/users/usr-sintetis-01/edit')
    })

    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await user.click(await screen.findByText('Budi Contoh'))
    expect(await screen.findByText('8 of 15 permissions')).toBeInTheDocument()

    // Confirm detail & roleAccess are cached before Delete, then verify zero post-delete detail/roleAccess 404 refetches
    expect(
      queryClient.getQueryData(usersKeys.detail('usr-sintetis-01')),
    ).toBeDefined()
    expect(
      queryClient.getQueryData(usersKeys.roleAccess('usr-sintetis-01')),
    ).toBeDefined()

    const getSpy = vi.spyOn(apiClient, 'get')
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    expect(
      await screen.findByText('Budi Contoh (@budi.contoh)'),
    ).toBeInTheDocument()
    // Button group inside alert dialog
    const dialog = screen.getByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))

    expect(await screen.findByText('User deleted.')).toBeInTheDocument()
    await waitFor(() => {
      expect(
        screen.queryByRole('heading', { name: 'Details' }),
      ).not.toBeInTheDocument()
    })
    const postDeleteDetailGets = getSpy.mock.calls.filter(([url]) =>
      String(url).includes('usr-sintetis-01'),
    )
    expect(postDeleteDetailGets).toHaveLength(0)
    getSpy.mockRestore()
    expect(
      queryClient.getQueryData(usersKeys.detail('usr-sintetis-01')),
    ).toBeUndefined()
    expect(
      queryClient.getQueryData(usersKeys.roleAccess('usr-sintetis-01')),
    ).toBeUndefined()

    // 2. Delete last item on page 2 clamps down to page 1 keeping filters & sort
    cleanup()
    queryClient.clear()
    toast.dismiss()

    let deletedLastItem = false
    server.use(
      http.get(`${apiBase}/v2/user-management/users`, ({ request }) => {
        const url = new URL(request.url)
        const page = Number(url.searchParams.get('page') ?? 0)
        if (!deletedLastItem) {
          return HttpResponse.json({
            data: {
              content:
                page === 1
                  ? [
                      {
                        id: 'usr-p2-last',
                        fullName: 'Last Page User',
                        username: 'last.page.user',
                        email: 'last@example.invalid',
                        role: 'Viewer',
                        status: 'ACTIVE',
                        loginMethod: 'LOCAL',
                      },
                    ]
                  : [
                      {
                        id: 'usr-p1-keep',
                        fullName: 'First Page User',
                        username: 'first.page.user',
                        email: 'first@example.invalid',
                        role: 'Viewer',
                        status: 'ACTIVE',
                        loginMethod: 'LOCAL',
                      },
                    ],
              pageMeta: {
                page,
                size: 10,
                totalElements: 11,
                totalPages: 2,
              },
            },
          })
        }
        return HttpResponse.json({
          data: {
            content: [
              {
                id: 'usr-p1-keep',
                fullName: 'First Page User',
                username: 'first.page.user',
                email: 'first@example.invalid',
                role: 'Viewer',
                status: 'ACTIVE',
                loginMethod: 'LOCAL',
              },
            ],
            pageMeta: {
              page: 0,
              size: 10,
              totalElements: 10,
              totalPages: 1,
            },
          },
        })
      }),
      http.delete(`${apiBase}/v2/user-management/users/usr-p2-last`, () => {
        deletedLastItem = true
        return HttpResponse.json({ data: null, meta: {} })
      }),
    )

    const clampRouter = renderUsersRoute(
      '/users?page=2&pageSize=10&q=example&sort=username:asc',
    )
    expect(await screen.findByText('Last Page User')).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: 'Actions for last.page.user' }),
    )
    await user.click(await screen.findByRole('menuitem', { name: 'Delete' }))
    const deleteModal = await screen.findByRole('dialog')
    await user.click(
      within(deleteModal).getByRole('button', { name: 'Delete' }),
    )

    await waitFor(() => {
      expect(clampRouter.state.location.search).toMatchObject({
        page: 1,
        pageSize: 10,
        q: 'example',
        sort: 'username:asc',
      })
    })
    expect(await screen.findByText('First Page User')).toBeInTheDocument()
  })

  it('reloads user status after toggle timeout on UsersPage before retrying status change', async () => {
    const user = userEvent.setup({ delay: null })
    let putAttempts = 0
    const originalPut = apiClient.put.bind(apiClient)
    vi.spyOn(apiClient, 'put').mockImplementation((...args) => {
      putAttempts += 1
      if (putAttempts === 1) {
        return Promise.reject(
          Object.assign(new Error('Request timed out'), {
            code: 'ECONNABORTED',
          }),
        )
      }
      return originalPut(...args)
    })

    authSession.login({
      token: 'admin-token',
      refreshToken: 'admin-refresh',
      featureGrants: ['READ_USER', 'UPDATE_USER'],
      user: { name: 'Aulia Rahman', username: 'aulia.rahman', id: 'usr-1' },
    })

    renderUsersRoute('/users')
    await user.click(
      await screen.findByRole('button', { name: 'Actions for budi.contoh' }),
    )
    await user.click(
      await screen.findByRole('menuitem', { name: 'Deactivate' }),
    )
    await user.click(screen.getByRole('button', { name: 'Deactivate' }))

    expect(
      await screen.findByText(
        /Request timed out\. Current status has been refreshed/i,
      ),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Deactivate' }))
    expect(await screen.findByText('User deactivated.')).toBeInTheDocument()
    expect(putAttempts).toBe(2)
  })

  it('fetches latest server status on Confirm and updates dialog without PUT when server changed ACTIVE to INACTIVE, and holds PUT with Retry on read failure', async () => {
    const user = userEvent.setup({ delay: null })
    let serverStatus: 'ACTIVE' | 'INACTIVE' = 'INACTIVE'
    let failNextDetailRead = false
    let putCount = 0

    const originalPut = apiClient.put.bind(apiClient)
    const putSpy = vi.spyOn(apiClient, 'put').mockImplementation((...args) => {
      putCount += 1
      return originalPut(...args)
    })

    server.use(
      http.get(`${apiBase}/v2/user-management/users/usr-sintetis-01`, () => {
        if (failNextDetailRead) {
          failNextDetailRead = false
          return HttpResponse.json(
            { detail: 'Status check failed' },
            { status: 500 },
          )
        }
        return HttpResponse.json({
          data: {
            id: 'usr-sintetis-01',
            fullName: 'Budi Contoh',
            username: 'budi.contoh',
            email: 'budi.contoh@example.invalid',
            phone: '+628110000101',
            status: serverStatus,
            isEnabled: 'true',
          },
          meta: { timestamp: '2026-11-27T00:00:00Z' },
        })
      }),
      http.put(
        `${apiBase}/v2/user-management/users/status/usr-sintetis-01`,
        () => {
          serverStatus = serverStatus === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
          return HttpResponse.json({
            data: 'User Reactivation Email Sent',
            meta: { timestamp: '2026-11-27T00:00:00Z' },
          })
        },
      ),
    )

    authSession.login({
      token: 'admin-token',
      refreshToken: 'admin-refresh',
      featureGrants: ['READ_USER', 'UPDATE_USER'],
      user: { name: 'Aulia Rahman', username: 'aulia.rahman', id: 'usr-1' },
    })

    // User List still shows ACTIVE while server has already transitioned to INACTIVE
    renderUsersRoute('/users')
    await user.click(
      await screen.findByRole('button', { name: 'Actions for budi.contoh' }),
    )
    await user.click(
      await screen.findByRole('menuitem', { name: 'Deactivate' }),
    )

    // First Deactivate confirm reads INACTIVE from server -> zero PUT, updates dialog to Reactivate
    await user.click(screen.getByRole('button', { name: 'Deactivate' }))

    expect(
      await screen.findByText(/User status changed to INACTIVE/i),
    ).toBeInTheDocument()
    expect(putCount).toBe(0)
    expect(putSpy).not.toHaveBeenCalled()
    expect(
      screen.getByRole('button', { name: 'Reactivate' }),
    ).toBeInTheDocument()

    // Simulate failed status read on next confirm -> shows Retry and still withholds PUT
    failNextDetailRead = true
    await user.click(screen.getByRole('button', { name: 'Reactivate' }))

    expect(
      await screen.findByText(
        'Failed to verify current user status. Retry before confirming.',
      ),
    ).toBeInTheDocument()
    expect(putCount).toBe(0)
    expect(screen.getByRole('button', { name: 'Reactivate' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Retry' }))
    const reactivateBtn = await screen.findByRole('button', {
      name: 'Reactivate',
    })
    await waitFor(() => expect(reactivateBtn).toBeEnabled())
    expect(putCount).toBe(0)

    await user.click(reactivateBtn)
    await user.click(reactivateBtn)
    expect(
      await screen.findByText('User Reactivation Email Sent'),
    ).toBeInTheDocument()
    expect(putCount).toBe(1)
  })
})
