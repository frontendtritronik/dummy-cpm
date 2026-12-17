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
import { Route as UsersAddRouteImport } from '@/app/routes/_protected/users/add'
import { authSession } from '@/features/auth'
import { configureApiAuthAccess } from '@/lib/axios'
import { queryClient } from '@/lib/query-client'
import { resetMockRolesStore } from '@/features/roles/mocks/roles.handlers'
import { resetMockUsersStore } from '../mocks/users.handlers'
import { server } from '@/mocks/server'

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
const routeTree = rootRoute.addChildren([
  protectedRoute.addChildren([usersIndexRoute, usersAddRoute]),
])

function renderAddUserRouter(initialEntry = '/users/add') {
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

async function selectLoginMethod(
  user: ReturnType<typeof userEvent.setup>,
  method: 'LOCAL' | 'LDAP',
) {
  await user.click(screen.getByLabelText(/Login Method/i))
  await user.click(await screen.findByRole('option', { name: method }))
}

async function selectRoleFromSecondPage(
  user: ReturnType<typeof userEvent.setup>,
  roleName = 'Pipeline Operator',
) {
  await user.click(screen.getByLabelText(/Role/i))
  expect(
    await screen.findByRole('option', { name: 'System Admin' }),
  ).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Next' }))
  const targetOption = await screen.findByRole('option', { name: roleName })
  await user.click(targetOption)
}

describe('/users/add route and UserCreatePage integration', () => {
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

  it('denies direct /users/add URL access without both READ_USER and CREATE_USER and sends zero POST requests', async () => {
    let roleGetCount = 0
    let userPostCount = 0

    server.use(
      http.get(`${apiBase}/v2/user-management/roles`, () => {
        roleGetCount += 1
        return undefined
      }),
      http.post(`${apiBase}/v2/user-management/users`, () => {
        userPostCount += 1
        return undefined
      }),
    )

    authSession.login({
      token: 'user-token',
      refreshToken: 'user-refresh',
      featureGrants: ['READ_USER'],
      user: { name: 'Aulia Rahman' },
    })

    renderAddUserRouter('/users/add')
    expect(
      await screen.findByRole('heading', { name: 'Access Denied' }),
    ).toBeInTheDocument()
    expect(roleGetCount).toBe(0)
    expect(userPostCount).toBe(0)

    cleanup()
    authSession.login({
      token: 'user-token-2',
      refreshToken: 'user-refresh-2',
      featureGrants: ['CREATE_USER'],
      user: { name: 'Aulia Rahman' },
    })

    renderAddUserRouter('/users/add')
    expect(
      await screen.findByRole('heading', { name: 'Access Denied' }),
    ).toBeInTheDocument()
    expect(roleGetCount).toBe(0)
    expect(userPostCount).toBe(0)
  })

  it('validates invalid input inline, focuses invalid field without POST, and navigates back on Cancel keeping list search', async () => {
    const user = userEvent.setup({ delay: null })
    let postCount = 0
    server.use(
      http.post(`${apiBase}/v2/user-management/users`, () => {
        postCount += 1
        return undefined
      }),
    )

    authSession.login({
      token: 'admin-token',
      refreshToken: 'admin-refresh',
      featureGrants: ['READ_USER', 'CREATE_USER'],
      user: { name: 'Aulia Rahman' },
    })

    const router = renderAddUserRouter(
      '/users/add?page=1&pageSize=25&q=budi&role=Supervisor&status=ACTIVE&sort=fullName:desc',
    )

    expect(
      await screen.findByRole('heading', { name: 'Add User' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Save' }).closest('footer'),
    ).toHaveClass('sticky', '-bottom-6')

    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(
      await screen.findByText('Please enter a username.'),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(/Username/i)).toHaveFocus()
    expect(postCount).toBe(0)

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/users')
      expect(router.state.location.search).toEqual({
        page: 1,
        pageSize: 25,
        q: 'budi',
        role: 'Supervisor',
        status: 'ACTIVE',
        sort: 'fullName:desc',
      })
    })
    expect(postCount).toBe(0)
  })

  it('creates LOCAL and LDAP users, prevents parallel POST while pending, restores User List context, and renders one Sonner toast', async () => {
    const user = userEvent.setup({ delay: null })
    const capturedPayloads: Array<Record<string, unknown>> = []
    let releaseFirstPost: (() => void) | undefined

    server.use(
      http.post(`${apiBase}/v2/user-management/users`, async ({ request }) => {
        const clone = request.clone()
        capturedPayloads.push((await clone.json()) as Record<string, unknown>)
        if (capturedPayloads.length === 1) {
          await new Promise<void>((resolve) => {
            releaseFirstPost = resolve
          })
        }
        return undefined
      }),
    )

    authSession.login({
      token: 'admin-token',
      refreshToken: 'admin-refresh',
      featureGrants: ['READ_USER', 'CREATE_USER'],
      user: { name: 'Aulia Rahman' },
    })

    const router = renderAddUserRouter(
      '/users/add?page=1&pageSize=25&q=&sort=username:asc',
    )

    expect(
      await screen.findByRole('heading', { name: 'Add User' }),
    ).toBeInTheDocument()

    await user.type(screen.getByLabelText(/Username/i), 'demo.local')
    await selectLoginMethod(user, 'LOCAL')
    await selectRoleFromSecondPage(user, 'Pipeline Operator')
    await user.type(screen.getByLabelText(/Full Name/i), 'Demo Local User')
    await user.click(screen.getByLabelText(/Email/i))
    await user.paste('demo.local@example.invalid')
    await user.type(screen.getByLabelText(/Phone Number/i), '+62 812-3456-789')
    await user.click(screen.getByLabelText(/Organization/i))
    await user.paste('Example Org')
    await user.click(screen.getByLabelText(/Department/i))
    await user.paste('Operations')
    await user.click(screen.getByLabelText(/Position/i))
    await user.paste('Operator')

    const saveBtn = screen.getByRole('button', { name: 'Save' })
    await user.click(saveBtn)

    await waitFor(() => expect(saveBtn).toBeDisabled())
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled()
    await user.click(saveBtn)
    expect(capturedPayloads).toHaveLength(1)

    releaseFirstPost?.()

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/users')
      expect(router.state.location.search).toMatchObject({
        page: 1,
        pageSize: 25,
        sort: 'username:asc',
      })
    })

    expect(await screen.findAllByText('New user added.')).toHaveLength(1)
    expect(await screen.findByText('Demo Local User')).toBeInTheDocument()

    expect(capturedPayloads[0]).toEqual({
      username: 'demo.local',
      loginMethod: 'LOCAL',
      role: 1011,
      fullName: 'Demo Local User',
      email: 'demo.local@example.invalid',
      phone: '+628123456789',
      organization: 'Example Org',
      department: 'Operations',
      position: 'Operator',
      isSendActivationLink: true,
    })
    expect('password' in capturedPayloads[0]).toBe(false)

    // Verify LDAP payload on second creation from User List
    await user.click(screen.getByRole('button', { name: 'Add User' }))
    expect(
      await screen.findByRole('heading', { name: 'Add User' }),
    ).toBeInTheDocument()

    await user.type(screen.getByLabelText(/Username/i), 'demo.ldap')
    await selectLoginMethod(user, 'LDAP')
    await selectRoleFromSecondPage(user, 'Pipeline Operator')
    await user.click(screen.getByLabelText(/Full Name/i))
    await user.paste('Demo LDAP User')
    await user.click(screen.getByLabelText(/Email/i))
    await user.paste('demo.ldap@example.invalid')
    await user.type(screen.getByLabelText(/Phone Number/i), '8129998887')
    await user.click(screen.getByLabelText(/Organization/i))
    await user.paste('Example Org')
    await user.click(screen.getByLabelText(/Department/i))
    await user.paste('Engineering')
    await user.click(screen.getByLabelText(/Position/i))
    await user.paste('Engineer')

    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/users')
    })
    expect(capturedPayloads).toHaveLength(2)
    expect(capturedPayloads[1]?.loginMethod).toBe('LDAP')
    expect(capturedPayloads[1]?.isSendActivationLink).toBe(false)
    expect('password' in capturedPayloads[1]).toBe(false)
  })

  it('preserves draft on HTTP 400 invalidParams, handles HTTP 401 expiry without toast, and ignores stale Role placeholder options', async () => {
    const user = userEvent.setup({ delay: null })
    let return400 = true
    let resolveDelayedSearch: ((res: Response) => void) | undefined

    server.use(
      http.get(`${apiBase}/v2/user-management/roles`, ({ request }) => {
        const search = new URL(request.url).searchParams.get('search')
        if (search === 'SlowMatch') {
          return new Promise<Response>((resolve) => {
            resolveDelayedSearch = resolve
          })
        }
        return HttpResponse.json({
          data: {
            content: [{ id: 1001, name: 'System Admin', status: true }],
            pageMeta: { page: 0, size: 10, totalElements: 1, totalPages: 1 },
          },
          meta: { timestamp: '2026-11-26T00:00:00Z' },
        })
      }),
      http.post(`${apiBase}/v2/user-management/users`, () => {
        if (return400) {
          return400 = false
          return HttpResponse.json(
            {
              type: '/validation-error',
              title: 'Bad Request',
              status: 400,
              detail: 'Invalid input',
              invalidParams: [
                { field: 'email', message: 'Email already registered' },
              ],
            },
            {
              status: 400,
              headers: { 'Content-Type': 'application/problem+json' },
            },
          )
        }
        return new HttpResponse('<html><body>401 Unauthorized</body></html>', {
          status: 401,
          headers: { 'Content-Type': 'text/html' },
        })
      }),
    )

    authSession.login({
      token: 'admin-token',
      refreshToken: 'admin-refresh',
      featureGrants: ['READ_USER', 'CREATE_USER'],
      user: { name: 'Aulia Rahman' },
    })

    const router = renderAddUserRouter('/users/add')
    expect(
      await screen.findByRole('heading', { name: 'Add User' }),
    ).toBeInTheDocument()

    // Role Combobox: typing a new search hides stale placeholder options while loading
    const roleTrigger = screen.getByLabelText(/Role/i)
    await user.click(roleTrigger)
    expect(
      await screen.findByRole('option', { name: 'System Admin' }),
    ).toBeInTheDocument()

    await user.type(screen.getByLabelText('Search roles'), 'SlowMatch')
    expect(await screen.findByText('Loading roles...')).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'System Admin' })).toBeNull()

    await waitFor(() => expect(resolveDelayedSearch).toBeDefined())
    resolveDelayedSearch?.(
      HttpResponse.json({
        data: {
          content: [{ id: 1005, name: 'Report Analyst', status: true }],
          pageMeta: { page: 0, size: 10, totalElements: 1, totalPages: 1 },
        },
        meta: { timestamp: '2026-11-26T00:00:00Z' },
      }),
    )
    await user.click(
      await screen.findByRole('option', { name: 'Report Analyst' }),
    )
    expect(roleTrigger).toHaveTextContent('Report Analyst')

    // Complete form -> triggers 400 invalidParams
    await user.type(screen.getByLabelText(/Username/i), 'draft.user')
    await selectLoginMethod(user, 'LOCAL')
    await user.click(screen.getByLabelText(/Full Name/i))
    await user.paste('Draft User')
    await user.click(screen.getByLabelText(/Email/i))
    await user.paste('dup@example.invalid')
    await user.type(screen.getByLabelText(/Phone Number/i), '8123456789')
    await user.click(screen.getByLabelText(/Organization/i))
    await user.paste('Example Org')
    await user.click(screen.getByLabelText(/Department/i))
    await user.paste('Operations')
    await user.click(screen.getByLabelText(/Position/i))
    await user.paste('Operator')

    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(
      await screen.findByText('Email already registered'),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/users/add')
    expect(screen.queryByText('New user added.')).not.toBeInTheDocument()
    expect(screen.getByLabelText(/Username/i)).toHaveValue('draft.user')

    // Fix email and resubmit -> 401 expires session cleanly without HTML error or success toast
    await user.clear(screen.getByLabelText(/Email/i))
    await user.type(screen.getByLabelText(/Email/i), 'next@example.invalid')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(authSession.getState().isAuthenticated).toBe(false)
    })
    expect(screen.queryByText('New user added.')).not.toBeInTheDocument()
    expect(screen.queryByText(/401 Unauthorized/i)).not.toBeInTheDocument()
  })
})
