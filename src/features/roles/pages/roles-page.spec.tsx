import { QueryClientProvider } from '@tanstack/react-query'
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw/http'
import { toast } from 'sonner'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '@/app/i18n'
import { Route as RolesIndexRouteImport } from '@/app/routes/_protected/roles/index'
import { Route as RolesAddRouteImport } from '@/app/routes/_protected/roles/add'
import { Route as RolesEditRouteImport } from '@/app/routes/_protected/roles/$roleId/edit'
import { authSession } from '@/features/auth'
import { configureApiAuthAccess } from '@/lib/axios'
import { queryClient } from '@/lib/query-client'
import { resetMockRolesStore } from '../mocks/roles.handlers'
import { server } from '@/mocks/server'

vi.mock('sonner', () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
  Toaster: () => null,
}))

vi.mock('@/app/env', () => ({
  env: { VITE_API_URL: 'http://localhost:3000/api', VITE_AUTH_STRATEGY: 'jwt' },
  isMswEnabled: false,
}))
vi.mock('@tanstack/router-devtools', () => ({
  TanStackRouterDevtools: () => null,
}))

const apiBase = 'http://localhost:3000/api'

const rootRoute = createRootRoute({ component: () => <Outlet /> })
const protectedRoute = createRoute({
  id: '/_protected',
  getParentRoute: () => rootRoute,
  component: () => <Outlet />,
})
const rolesIndexRoute = RolesIndexRouteImport.update({
  id: '/roles/',
  path: '/roles/',
  getParentRoute: () => protectedRoute,
} as never)
const rolesAddRoute = RolesAddRouteImport.update({
  id: '/roles/add',
  path: '/roles/add',
  getParentRoute: () => protectedRoute,
} as never)
const rolesEditRoute = RolesEditRouteImport.update({
  id: '/roles/$roleId/edit',
  path: '/roles/$roleId/edit',
  getParentRoute: () => protectedRoute,
} as never)
const routeTree = rootRoute.addChildren([
  protectedRoute.addChildren([rolesIndexRoute, rolesAddRoute, rolesEditRoute]),
])

function renderRolesRoute(initialEntry = '/roles') {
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

describe('/roles route and RolesPage integration', () => {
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
    cleanup()
    queryClient.clear()
    authSession.logout()
    resetMockRolesStore()
    vi.clearAllMocks()
  })

  it('denies /roles inside protected shell when READ_ROLE is missing', async () => {
    authSession.login({
      token: 'user-token',
      refreshToken: 'user-refresh',
      featureGrants: ['READ_HOME', 'READ_USER'],
      user: { name: 'Aulia Rahman' },
    })

    renderRolesRoute('/roles')

    const deniedHeading = await screen.findByRole('heading', {
      name: 'Access Denied',
    })
    expect(deniedHeading).toBeInTheDocument()
    const deniedAlert = deniedHeading.closest('[role="alert"]')
    expect(deniedAlert?.className).toContain('max-w-[28rem]')
    expect(deniedAlert?.className).not.toContain('max-w-md')
  })

  it('opens RoleDetailDrawer from Actions -> View Detail without mutation or sort controls and restores focus on close', async () => {
    const user = userEvent.setup({ delay: null })
    authSession.login({
      token: 'admin-token',
      refreshToken: 'admin-refresh',
      featureGrants: ['READ_ROLE', 'READ_USER'],
      user: { name: 'Aulia Rahman' },
    })

    renderRolesRoute('/roles')

    expect(
      await screen.findByRole('heading', { name: 'Roles' }),
    ).toBeInTheDocument()
    expect(await screen.findByText('System Admin')).toBeInTheDocument()
    expect(screen.getByText('Read-Only Viewer')).toBeInTheDocument()
    // Nullable description & status render cleanly as "—"
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(2)

    // Mutation controls and table sort controls stay disabled/omitted in this slice
    expect(
      screen.queryByRole('button', { name: /add role/i }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /Sort by/i }),
    ).not.toBeInTheDocument()

    // Open row Actions menu -> only View Detail -> opens drawer
    const viewerActionsButton = screen.getByRole('button', {
      name: 'Actions for Read-Only Viewer',
    })
    await waitFor(() => expect(viewerActionsButton).toBeEnabled())
    await user.click(viewerActionsButton)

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
    expect(await screen.findByText('Viewer Contoh 1')).toBeInTheDocument()

    await user.keyboard('{Escape}')
    await waitFor(() => {
      expect(
        screen.queryByRole('heading', { name: 'Details' }),
      ).not.toBeInTheDocument()
    })
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Actions for Read-Only Viewer' }),
      ).toHaveFocus()
    })
  })

  it('filters via /roles/filters draft lifecycle, searches, clears empty results (totalPages=0), and paginates with URL sync', async () => {
    const user = userEvent.setup({ delay: null })
    authSession.login({
      token: 'admin-token',
      refreshToken: 'admin-refresh',
      featureGrants: ['READ_ROLE', 'READ_USER'],
      user: { name: 'Aulia Rahman' },
    })

    const router = renderRolesRoute('/roles')
    expect(await screen.findByText('System Admin')).toBeInTheDocument()

    // Draft filter Reset does not apply until Apply; Apply triggers query
    await user.click(screen.getByRole('button', { name: 'Filter' }))
    const statusTrigger = await screen.findByRole('combobox', {
      name: 'Status',
    })
    await user.click(statusTrigger)
    await user.click(await screen.findByRole('option', { name: 'INACTIVE' }))
    await user.click(screen.getByRole('button', { name: 'Reset' }))
    expect(router.state.location.search.status).toBeUndefined()

    await user.click(await screen.findByRole('combobox', { name: 'Status' }))
    await user.click(await screen.findByRole('option', { name: 'INACTIVE' }))
    await user.click(screen.getByRole('button', { name: 'Apply' }))

    await waitFor(() => {
      expect(router.state.location.search).toMatchObject({ status: 'INACTIVE' })
      expect(screen.getByText('Regional Manager')).toBeInTheDocument()
      expect(screen.queryByText('System Admin')).not.toBeInTheDocument()
    })

    // Search producing totalPages=0 shows empty state cleanly with clear filters
    const searchInput = screen.getByRole('textbox', { name: 'Search roles' })
    await user.type(searchInput, 'nonexistent-role{enter}')

    expect(await screen.findByText('No matching roles')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Clear all filters' }))
    expect(await screen.findByText('System Admin')).toBeInTheDocument()

    // Paginate to page 2 and verify URL sync
    await user.click(screen.getByLabelText('Next page'))
    await waitFor(() => {
      expect(router.state.location.search).toMatchObject({ page: 2 })
      expect(screen.getByText('Pipeline Operator')).toBeInTheDocument()
    })
  })

  it('recovers from malformed URL search params and clamps oversized page to totalPages', async () => {
    let capturedUrl = ''
    server.use(
      http.get(`${apiBase}/v2/user-management/roles`, ({ request }) => {
        capturedUrl = request.url
        return HttpResponse.json({
          data: {
            content: [
              {
                id: 1001,
                name: 'System Admin',
                description: 'Full access role example',
                assignedUsers: 3,
                featureCount: 10,
                status: true,
                lastModifiedDate: '2026-11-24T01:00:00Z',
              },
            ],
            pageMeta: { page: 0, size: 10, totalElements: 12, totalPages: 2 },
          },
        })
      }),
    )

    authSession.login({
      token: 'admin-token',
      refreshToken: 'admin-refresh',
      featureGrants: ['READ_ROLE'],
      user: { name: 'Aulia Rahman' },
    })

    const router = renderRolesRoute(
      '/roles?page=-3&pageSize=999&sort=hacked:asc&status=BOGUS',
    )

    expect(await screen.findByText('System Admin')).toBeInTheDocument()
    expect(router.state.location.search.page).toBe(1)
    expect(router.state.location.search.pageSize).toBe(10)
    expect(router.state.location.search.q).toBeUndefined()
    expect(router.state.location.search.status).toBeUndefined()

    const parsedUrl = new URL(capturedUrl)
    expect(parsedUrl.searchParams.get('page')).toBe('0')
    expect(parsedUrl.searchParams.get('size')).toBe('10')
    expect(parsedUrl.searchParams.get('sort')).toBeNull()
    expect(parsedUrl.searchParams.get('status')).toBeNull()

    cleanup()
    queryClient.clear()
    server.resetHandlers()

    // Oversized page clamps down to last page (2) without infinite loop
    const routerOversized = renderRolesRoute('/roles?page=99&pageSize=10')
    expect(await screen.findByText('Pipeline Operator')).toBeInTheDocument()
    await waitFor(() => {
      expect(routerOversized.state.location.search.page).toBe(2)
    })
  })

  it('distinguishes HTTP 403 forbidden from empty list and recovers 500 via Retry', async () => {
    const user = userEvent.setup({ delay: null })
    server.use(
      http.get(`${apiBase}/v2/user-management/roles`, () =>
        HttpResponse.json({ message: 'Forbidden' }, { status: 403 }),
      ),
    )

    authSession.login({
      token: 'admin-token',
      refreshToken: 'admin-refresh',
      featureGrants: ['READ_ROLE'],
      user: { name: 'Aulia Rahman' },
    })

    renderRolesRoute('/roles')

    expect(await screen.findByText('Access denied')).toBeInTheDocument()
    expect(screen.queryByText('No roles found')).not.toBeInTheDocument()

    cleanup()
    queryClient.clear()

    let failRolesList = true
    server.use(
      http.get(`${apiBase}/v2/user-management/roles`, () => {
        if (failRolesList) {
          failRolesList = false
          return HttpResponse.json(
            { message: 'Gateway timeout' },
            { status: 500 },
          )
        }
        return HttpResponse.json({
          data: {
            content: [
              {
                id: 9001,
                name: 'Recovered Role',
                description: null,
                assignedUsers: 0,
                featureCount: 1,
                status: null,
                lastModifiedDate: null,
              },
            ],
            pageMeta: { page: 0, size: 10, totalElements: 1, totalPages: 1 },
          },
        })
      }),
    )

    renderRolesRoute('/roles')

    expect(
      await screen.findByText('Unable to load records'),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retry' }))

    expect(await screen.findByText('Recovered Role')).toBeInTheDocument()
  })

  it('shows Add Role, Edit, and Delete actions per permission, preserves search on Cancel, and deletes role cleanly', async () => {
    const user = userEvent.setup({ delay: null })
    authSession.login({
      token: 'admin-token',
      refreshToken: 'admin-refresh',
      featureGrants: ['READ_ROLE', 'CREATE_ROLE', 'UPDATE_ROLE', 'DELETE_ROLE'],
      user: { name: 'Aulia Rahman' },
    })

    const router = renderRolesRoute('/roles?q=Read-Only')

    expect(
      await screen.findByRole('button', { name: 'Add Role' }),
    ).toBeInTheDocument()
    expect(await screen.findByText('Read-Only Viewer')).toBeInTheDocument()

    // Navigate to Add Role and Cancel back preserving search query
    await user.click(screen.getByRole('button', { name: 'Add Role' }))
    expect(
      await screen.findByRole('heading', { name: 'Add Role' }),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/roles')
      expect(router.state.location.search.q).toBe('Read-Only')
    })

    // Navigate to Edit Role via row action and Cancel back preserving search query
    const viewerActionsBtn = await screen.findByRole('button', {
      name: 'Actions for Read-Only Viewer',
    })
    await user.click(viewerActionsBtn)
    await user.click(await screen.findByRole('menuitem', { name: 'Edit' }))

    expect(
      await screen.findByDisplayValue('Read-Only Viewer'),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Edit Role' }),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/roles')
      expect(router.state.location.search.q).toBe('Read-Only')
    })

    // Delete role via row action -> dialog -> confirm -> list updates & toast shown
    await user.click(
      await screen.findByRole('button', {
        name: 'Actions for Read-Only Viewer',
      }),
    )
    await user.click(await screen.findByRole('menuitem', { name: 'Delete' }))
    expect(await screen.findByText('Delete Role')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Delete' }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith('Role deleted.')
      expect(screen.queryByText('Read-Only Viewer')).not.toBeInTheDocument()
    })
  })
})
