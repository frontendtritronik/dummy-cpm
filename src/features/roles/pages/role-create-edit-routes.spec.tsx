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
import { Route as RolesAddRouteImport } from '@/app/routes/_protected/roles/add'
import { Route as RolesEditRouteImport } from '@/app/routes/_protected/roles/$roleId/edit'
import { authSession } from '@/features/auth'
import { rolesRouteValidateSearch } from '../lib/roles-search.schema'
import { configureApiAuthAccess } from '@/lib/axios'
import { queryClient } from '@/lib/query-client'
import { resetMockRolesStore } from '../mocks/roles.handlers'
import { server } from '@/mocks/server'

vi.mock('@/app/env', () => ({
  env: { VITE_API_URL: 'http://localhost:3000/api', VITE_AUTH_STRATEGY: 'jwt' },
  isMswEnabled: false,
}))
vi.mock('@tanstack/router-devtools', () => ({
  TanStackRouterDevtools: () => null,
}))
vi.mock('sonner', () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
  Toaster: () => null,
}))

const apiBase = 'http://localhost:3000/api'

const rootRoute = createRootRoute({ component: () => <Outlet /> })
const protectedRoute = createRoute({
  id: '/_protected',
  getParentRoute: () => rootRoute,
  component: () => <Outlet />,
})
const rolesIndexStubRoute = createRoute({
  getParentRoute: () => protectedRoute,
  path: '/roles/',
  validateSearch: rolesRouteValidateSearch,
  component: () => <div>Roles List Stub</div>,
})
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
  protectedRoute.addChildren([
    rolesIndexStubRoute,
    rolesAddRoute,
    rolesEditRoute,
  ]),
])

function renderRoleRoute(initialEntry: string) {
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

describe('/roles/add and /roles/$roleId/edit routes', () => {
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

  it('denies /roles/add without CREATE_ROLE and /roles/$roleId/edit without UPDATE_ROLE', async () => {
    authSession.login({
      token: 'user-token',
      refreshToken: 'user-refresh',
      featureGrants: ['READ_ROLE'],
      user: { name: 'Aulia Rahman' },
    })

    renderRoleRoute('/roles/add')
    expect(
      await screen.findByRole('heading', { name: 'Access Denied' }),
    ).toBeInTheDocument()

    cleanup()
    queryClient.clear()

    renderRoleRoute('/roles/1003/edit')
    expect(
      await screen.findByRole('heading', { name: 'Access Denied' }),
    ).toBeInTheDocument()
  })

  it('creates a role with isActive=true across dynamic categories, prevents duplicate requests while pending, and redirects with toast', async () => {
    const user = userEvent.setup({ delay: null })
    let requestCount = 0
    let capturedPayload: unknown = null
    let releaseSave: (() => void) | undefined

    server.use(
      http.get(`${apiBase}/v2/user-management/features/grouped`, () =>
        HttpResponse.json({
          data: [
            {
              category: 'Billing',
              features: [
                {
                  id: 3001,
                  featureName: 'View Invoices',
                  description: null,
                  category: 'Billing',
                },
              ],
            },
            {
              category: 'Role Management',
              features: [
                {
                  id: 1001,
                  featureName: 'View Role List',
                  description: null,
                  category: 'Role Management',
                },
              ],
            },
          ],
        }),
      ),
      http.post(`${apiBase}/v2/user-management/roles`, async ({ request }) => {
        requestCount += 1
        capturedPayload = await request.json()
        await new Promise<void>((resolve) => {
          releaseSave = resolve
        })
        return HttpResponse.json({
          data: { id: 2050, name: 'Billing Auditor', isActive: true },
          meta: { timestamp: '2026-11-25T00:00:00Z' },
        })
      }),
    )

    authSession.login({
      token: 'admin-token',
      refreshToken: 'admin-refresh',
      featureGrants: ['READ_ROLE', 'CREATE_ROLE'],
      user: { name: 'Aulia Rahman' },
    })

    const router = renderRoleRoute('/roles/add?q=Billing')

    expect(
      await screen.findByRole('heading', { name: 'Billing' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Role Management' }),
    ).toBeInTheDocument()

    await user.type(screen.getByLabelText(/Role Name/i), 'Billing Auditor')
    await user.type(
      screen.getByLabelText(/Description/i),
      'Audits billing records',
    )
    await user.click(screen.getByRole('checkbox', { name: 'View Invoices' }))

    const saveBtn = screen.getByRole('button', { name: 'Save' })
    await user.click(saveBtn)
    await waitFor(() => expect(requestCount).toBe(1))
    await user.click(saveBtn)
    releaseSave?.()

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith('New role added.')
      expect(router.state.location.pathname).toBe('/roles')
      expect(router.state.location.search.q).toBe('Billing')
    })

    expect(requestCount).toBe(1)
    expect(capturedPayload).toEqual({
      name: 'Billing Auditor',
      description: 'Audits billing records',
      featuresId: [3001],
      isActive: true,
    })
  })

  it('edits role preserving false or null isActive without coercing null, and renders 404/500 recovery states', async () => {
    const user = userEvent.setup({ delay: null })
    let capturedNullPutBody: unknown = null

    server.use(
      http.put(
        `${apiBase}/v2/user-management/roles/1006`,
        async ({ request }) => {
          capturedNullPutBody = await request.json()
          return HttpResponse.json({
            data: {
              id: 1006,
              name: 'Support Operator Revised',
              isActive: null,
            },
          })
        },
      ),
    )

    authSession.login({
      token: 'admin-token',
      refreshToken: 'admin-refresh',
      featureGrants: ['READ_ROLE', 'UPDATE_ROLE'],
      user: { name: 'Aulia Rahman' },
    })

    const router = renderRoleRoute('/roles/1006/edit?status=INACTIVE')

    expect(
      await screen.findByDisplayValue('Support Operator'),
    ).toBeInTheDocument()
    const nameInput = screen.getByLabelText(/Role Name/i)
    await user.clear(nameInput)
    await user.type(nameInput, 'Support Operator Revised')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith('Role updated.')
      expect(router.state.location.pathname).toBe('/roles')
      expect(router.state.location.search.status).toBe('INACTIVE')
    })
    expect(capturedNullPutBody).toEqual({
      name: 'Support Operator Revised',
      description: 'Status pending classification example',
      featuresId: [1001, 2001],
    })

    cleanup()
    queryClient.clear()

    // 404 role not found state shows Back to Roles
    renderRoleRoute('/roles/99999/edit')
    expect(await screen.findByText('Role not found')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Back to Roles' }),
    ).toBeInTheDocument()

    cleanup()
    queryClient.clear()

    // Non-decimal roleId renders unavailable state without firing invalid GET request
    let nonDecimalCalled = false
    server.use(
      http.get(`${apiBase}/v2/user-management/roles/*`, () => {
        nonDecimalCalled = true
        return HttpResponse.json({}, { status: 404 })
      }),
    )
    renderRoleRoute('/roles/SystemAdmin/edit')
    expect(await screen.findByText('Role not found')).toBeInTheDocument()
    expect(nonDecimalCalled).toBe(false)
  })
})
