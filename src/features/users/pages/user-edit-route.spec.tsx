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
import { Toaster, toast } from 'sonner'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '@/app/i18n'
import { Route as UsersIndexRouteImport } from '@/app/routes/_protected/users/index'
import { Route as UsersEditRouteImport } from '@/app/routes/_protected/users/$userId/edit'
import { authSession } from '@/features/auth'
import { configureApiAuthAccess } from '@/lib/axios'
import { queryClient } from '@/lib/query-client'
import { resetMockRolesStore } from '@/features/roles/mocks/roles.handlers'
import { resetMockUsersStore } from '../mocks/users.handlers'
import { server } from '@/mocks/server'
import { usersKeys } from '../api/users.queries'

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
const usersEditRoute = UsersEditRouteImport.update({
  id: '/users/$userId/edit',
  path: '/users/$userId/edit',
  getParentRoute: () => protectedRoute,
} as never)
const routeTree = rootRoute.addChildren([
  protectedRoute.addChildren([usersIndexRoute, usersEditRoute]),
])

function renderEditUserRouter(initialEntry = '/users/usr-sintetis-01/edit') {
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

describe('/users/$userId/edit route and UserEditPage integration', () => {
  beforeEach(() => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    Element.prototype.scrollIntoView = vi.fn()
    toast.dismiss()
    queryClient.clear()
    authSession.logout()
    resetMockUsersStore()
    resetMockRolesStore()
    configureApiAuthAccess({
      getToken: () => authSession.getToken(),
      refreshSession: () => authSession.refreshActiveSession(),
      expire: () => authSession.expire(),
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
    toast.dismiss()
    cleanup()
    queryClient.clear()
    authSession.logout()
    resetMockUsersStore()
    resetMockRolesStore()
  })

  it('denies direct /users/$userId/edit access when READ_USER or UPDATE_USER is missing without calling API', async () => {
    let getCalled = 0
    let putCalled = 0

    server.use(
      http.get(`${apiBase}/v2/user-management/users/*`, () => {
        getCalled += 1
        return HttpResponse.json({ data: {} })
      }),
      http.put(`${apiBase}/v2/user-management/users/*`, () => {
        putCalled += 1
        return HttpResponse.json({ data: {}, meta: {} })
      }),
    )

    authSession.login({
      token: 'readonly-token',
      refreshToken: 'readonly-refresh',
      featureGrants: ['READ_USER'],
      user: { name: 'Aulia Rahman' },
    })

    renderEditUserRouter('/users/usr-sintetis-01/edit')
    expect(
      await screen.findByRole('heading', { name: 'Access Denied' }),
    ).toBeInTheDocument()
    expect(getCalled).toBe(0)
    expect(putCalled).toBe(0)

    cleanup()
    authSession.login({
      token: 'updateonly-token',
      refreshToken: 'updateonly-refresh',
      featureGrants: ['UPDATE_USER'],
      user: { name: 'Aulia Rahman' },
    })

    renderEditUserRouter('/users/usr-sintetis-01/edit')
    expect(
      await screen.findByRole('heading', { name: 'Access Denied' }),
    ).toBeInTheDocument()
    expect(getCalled).toBe(0)
    expect(putCalled).toBe(0)
  })

  it('shows 404 not found and recoverable load-error Retry before exposing Edit Save, then prefills direct URL via detail + roleAccess + list lookup and submits 6-field PUT', async () => {
    const user = userEvent.setup({ delay: null })
    authSession.login({
      token: 'admin-token',
      refreshToken: 'admin-refresh',
      featureGrants: ['READ_USER', 'UPDATE_USER', 'READ_ROLE'],
      user: { name: 'Aulia Rahman' },
    })

    // 1. 404 Not Found
    renderEditUserRouter('/users/nonexistent-id/edit?page=2&pageSize=25')
    expect(
      await screen.findByRole('heading', { name: 'User not found' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Save' }),
    ).not.toBeInTheDocument()

    cleanup()
    queryClient.clear()

    // 2. Role Access 500 -> Retry succeeds -> direct URL prefill (usr-sintetis-02 has null fullName & null phone)
    let failRoleAccessOnce = true
    const capturedPuts: Array<Record<string, unknown>> = []

    server.use(
      http.get(
        `${apiBase}/v2/user-management/users/role/usr-sintetis-02`,
        () => {
          if (failRoleAccessOnce) {
            failRoleAccessOnce = false
            return HttpResponse.json(
              { detail: 'Role service unavailable' },
              { status: 500 },
            )
          }
          return undefined
        },
      ),
      http.put(
        `${apiBase}/v2/user-management/users/usr-sintetis-02`,
        async ({ request }) => {
          const clone = request.clone()
          capturedPuts.push((await clone.json()) as Record<string, unknown>)
          return undefined
        },
      ),
    )

    const router = renderEditUserRouter(
      '/users/usr-sintetis-02/edit?page=2&pageSize=25&q=siti',
    )

    expect(
      await screen.findByText('Failed to load user data'),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Save' }),
    ).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Retry' }))

    expect(
      await screen.findByRole('heading', { name: 'Edit User' }),
    ).toBeInTheDocument()
    const usernameInput = screen.getByLabelText(/Username/i)
    const fullNameInput = screen.getByLabelText(/Full Name/i)
    const loginMethodCombo = screen.getByRole('combobox', {
      name: /Login Method/i,
    })

    expect(usernameInput).toBeDisabled()
    expect(usernameInput).toHaveValue('siti.contoh')
    expect(fullNameInput).toBeDisabled()
    expect(fullNameInput).toHaveValue('')
    expect(loginMethodCombo).toBeDisabled()
    expect(loginMethodCombo).toHaveTextContent('LOCAL')
    expect(screen.getByRole('combobox', { name: /Role/i })).toHaveTextContent(
      'Analyst',
    )
    expect(screen.getByLabelText(/Organization/i)).toHaveValue(
      'PT Cakra Mediasi',
    )
    expect(screen.getByLabelText(/Department/i)).toHaveValue('Data Analytics')
    expect(screen.getByLabelText(/Position/i)).toHaveValue('Data Analyst')

    // Pick new role and supply missing phone number + edited email/work details
    await user.click(screen.getByRole('combobox', { name: /Role/i }))
    await user.click(
      await screen.findByRole('option', { name: 'Regional Manager' }),
    )

    const emailInput = screen.getByLabelText(/Email/i)
    await user.clear(emailInput)
    await user.type(emailInput, 'siti.updated@example.invalid')
    await user.type(screen.getByLabelText(/Phone Number/i), '8123456789')
    const positionInput = screen.getByLabelText(/Position/i)
    await user.clear(positionInput)
    await user.type(positionInput, 'Senior Analyst')

    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/users')
      expect(router.state.location.search).toMatchObject({
        page: 1,
        pageSize: 25,
        q: 'siti',
      })
    })

    expect(capturedPuts).toHaveLength(1)
    expect(capturedPuts[0]).toEqual({
      role: 1002,
      email: 'siti.updated@example.invalid',
      phone: '+628123456789',
      organization: 'PT Cakra Mediasi',
      department: 'Data Analytics',
      position: 'Senior Analyst',
    })
    expect(Object.keys(capturedPuts[0]).sort()).toEqual([
      'department',
      'email',
      'organization',
      'phone',
      'position',
      'role',
    ])
    expect(await screen.findAllByText('User updated.')).toHaveLength(1)
    expect(
      await screen.findByText('siti.updated@example.invalid'),
    ).toBeInTheDocument()
  })

  it('preserves draft on PUT errors (400 invalidParams, 403 error toast, 401 session expiry) and Cancel returns without PUT', async () => {
    const user = userEvent.setup({ delay: null })
    let mode: '400' | '403' | '401' = '400'
    let putCount = 0

    server.use(
      http.put(`${apiBase}/v2/user-management/users/usr-sintetis-01`, () => {
        putCount += 1
        if (mode === '400') {
          return HttpResponse.json(
            {
              type: '/validation-error',
              status: 400,
              detail: 'Invalid input',
              invalidParams: [
                {
                  field: 'email',
                  message: 'Email already used by another account',
                },
              ],
            },
            {
              status: 400,
              headers: { 'Content-Type': 'application/problem+json' },
            },
          )
        }
        if (mode === '403') {
          return HttpResponse.json(
            {
              status: 403,
              detail: 'Cannot edit your own account.',
            },
            {
              status: 403,
              headers: { 'Content-Type': 'application/problem+json' },
            },
          )
        }
        return new HttpResponse('<html>401 Unauthorized</html>', {
          status: 401,
          headers: { 'Content-Type': 'text/html' },
        })
      }),
    )

    authSession.login({
      token: 'admin-token',
      refreshToken: 'admin-refresh',
      featureGrants: ['READ_USER', 'UPDATE_USER', 'READ_ROLE'],
      user: { name: 'Aulia Rahman' },
    })

    const router = renderEditUserRouter(
      '/users/usr-sintetis-01/edit?page=1&pageSize=10&q=budi',
    )

    const positionInput = await screen.findByLabelText(/Position/i)
    await user.clear(positionInput)
    await user.type(positionInput, 'Draft Position')

    // 400 invalidParams inline error + draft intact
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(
      await screen.findByText('Email already used by another account'),
    ).toBeInTheDocument()
    expect(positionInput).toHaveValue('Draft Position')
    expect(screen.queryByText('User updated.')).not.toBeInTheDocument()

    // 403 error toast + draft intact
    mode = '403'
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(
      await screen.findByText('Cannot edit your own account.'),
    ).toBeInTheDocument()
    expect(positionInput).toHaveValue('Draft Position')
    expect(router.state.location.pathname).toBe('/users/usr-sintetis-01/edit')

    // Cancel returns without PUT
    const countBeforeCancel = putCount
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/users')
      expect(router.state.location.search).toMatchObject({
        page: 1,
        pageSize: 10,
        q: 'budi',
      })
    })
    expect(putCount).toBe(countBeforeCancel)

    // HTTP 401 expires session without success/error toast
    cleanup()
    queryClient.clear()
    toast.dismiss()
    authSession.login({
      token: 'admin-token',
      refreshToken: 'admin-refresh',
      featureGrants: ['READ_USER', 'UPDATE_USER', 'READ_ROLE'],
      user: { name: 'Aulia Rahman' },
    })
    const expireSpy = vi.fn()
    configureApiAuthAccess({
      getToken: () => 'admin-token',
      expire: expireSpy,
    })

    mode = '401'
    renderEditUserRouter('/users/usr-sintetis-01/edit')
    await user.click(await screen.findByRole('button', { name: 'Save' }))
    await waitFor(() => expect(expireSpy).toHaveBeenCalledTimes(1))
    expect(screen.queryByText('User updated.')).not.toBeInTheDocument()
  })

  it('selects newest non-invalidated summary across two filter caches, falls back to lookup if all caches invalidated, and preserves user draft across invalidations', async () => {
    const user = userEvent.setup({ delay: null })
    const capturedPuts: Array<Record<string, unknown>> = []

    server.use(
      http.put(
        `${apiBase}/v2/user-management/users/usr-sintetis-01`,
        async ({ request }) => {
          const clone = request.clone()
          capturedPuts.push((await clone.json()) as Record<string, unknown>)
          return HttpResponse.json({
            data: {
              id: 'usr-sintetis-01',
              fullName: 'Budi Contoh',
              username: 'budi.contoh',
              email: 'budi.repaired@example.invalid',
              phone: '+628110000101',
              status: 'ACTIVE',
              isEnabled: 'true',
            },
            meta: { timestamp: '2026-11-27T00:00:00Z' },
          })
        },
      ),
    )

    authSession.login({
      token: 'admin-token',
      refreshToken: 'admin-refresh',
      featureGrants: ['READ_USER', 'UPDATE_USER', 'READ_ROLE'],
      user: { name: 'Aulia Rahman', username: 'aulia.rahman', id: 'usr-1' },
    })

    const baseItem = {
      id: 'usr-sintetis-01',
      fullName: 'Budi Contoh',
      username: 'budi.contoh',
      email: 'budi.contoh@example.invalid',
      role: 'System Admin',
      status: 'ACTIVE',
      loginMethod: 'LDAP',
      enabled: true,
      phone: '+628110000101',
      lastLoggedIn: null,
    }

    // Two valid filter caches + one newer invalidated entry for the same ID
    queryClient.setQueryData(
      usersKeys.list({ page: 1, pageSize: 10, q: 'old-filter' }),
      {
        data: {
          content: [
            {
              ...baseItem,
              organization: 'Old Org',
              department: 'Old Dept',
              position: 'Old Position',
            },
          ],
          pageMeta: { page: 0, size: 10, totalElements: 1, totalPages: 1 },
        },
      },
      { updatedAt: 1000 },
    )
    queryClient.setQueryData(
      usersKeys.list({ page: 1, pageSize: 10, role: 'System Admin' }),
      {
        data: {
          content: [
            {
              ...baseItem,
              organization: 'Latest Org',
              department: 'Latest Dept',
              position: 'Latest Lead',
            },
          ],
          pageMeta: { page: 0, size: 10, totalElements: 1, totalPages: 1 },
        },
      },
      { updatedAt: 2000 },
    )
    queryClient.setQueryData(
      usersKeys.list({ page: 1, pageSize: 10, q: 'invalidated-newest' }),
      {
        data: {
          content: [
            {
              ...baseItem,
              organization: 'Invalidated Org',
              department: 'Invalidated Dept',
              position: 'Invalidated Position',
            },
          ],
          pageMeta: { page: 0, size: 10, totalElements: 1, totalPages: 1 },
        },
      },
      { updatedAt: 3000 },
    )
    await queryClient.invalidateQueries({
      queryKey: usersKeys.list({
        page: 1,
        pageSize: 10,
        q: 'invalidated-newest',
      }),
      refetchType: 'none',
    })

    const router = renderEditUserRouter('/users/usr-sintetis-01/edit')

    expect(
      await screen.findByRole('heading', { name: 'Edit User' }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(/Organization/i)).toHaveValue('Latest Org')
    expect(screen.getByLabelText(/Department/i)).toHaveValue('Latest Dept')
    expect(screen.getByLabelText(/Position/i)).toHaveValue('Latest Lead')

    const emailInput = screen.getByLabelText(/Email/i)
    await user.clear(emailInput)
    await user.type(emailInput, 'budi.repaired@example.invalid')

    // Invalidating list & detail queries while user edits must preserve draft and never unmount form
    await queryClient.invalidateQueries({
      queryKey: ['users'],
      refetchType: 'none',
    })
    expect(emailInput).toHaveValue('budi.repaired@example.invalid')
    expect(screen.getByLabelText(/Position/i)).toHaveValue('Latest Lead')

    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/users')
    })
    expect(capturedPuts).toHaveLength(1)
    expect(capturedPuts[0]).toEqual({
      role: 1001,
      email: 'budi.repaired@example.invalid',
      phone: '+628110000101',
      organization: 'Latest Org',
      department: 'Latest Dept',
      position: 'Latest Lead',
    })
  })
})
