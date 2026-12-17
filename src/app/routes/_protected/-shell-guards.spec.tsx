import { QueryClientProvider } from '@tanstack/react-query'
import {
  createMemoryHistory,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '@/app/i18n'
import { routeTree } from '@/app/routeTree.gen'
import { authSession } from '@/features/auth'
import { configureApiAuthAccess } from '@/lib/axios'
import { queryClient } from '@/lib/query-client'

vi.mock('@/app/env', () => ({
  env: { VITE_API_URL: 'http://localhost:3000/api', VITE_AUTH_STRATEGY: 'jwt' },
  isMswEnabled: false,
}))
vi.mock('@tanstack/router-devtools', () => ({
  TanStackRouterDevtools: () => null,
}))

function renderAppRouter(initialEntry = '/users') {
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [initialEntry] }),
    context: { queryClient },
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

describe('protected shell route guards and navigation sync', () => {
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
  })

  it('redirects unauthenticated visitors from protected routes to /login without shell', async () => {
    const router = renderAppRouter('/users')

    await screen.findByRole('button', { name: 'Login' })
    expect(router.state.location.pathname).toBe('/login')
    expect(
      screen.queryByRole('button', { name: 'Open user menu' }),
    ).not.toBeInTheDocument()
  })

  it('enforces permission guards on /users, /roles, /users/profile, Back/Forward, and account switches', async () => {
    authSession.login({
      token: 'hydrated-access-token',
      refreshToken: 'hydrated-refresh-token',
      featureGrants: [
        'READ_USER',
        'READ_DASHBOARD',
        'READ_NEW_DASHBOARD',
        'CREATE_ROLE',
      ],
      user: { name: 'Aulia Rahman' },
    })

    const router = renderAppRouter('/users')

    expect(
      await screen.findByRole('heading', { name: 'Users' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Users' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(
      screen.queryByRole('link', { name: 'Roles' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: /Dashboard/i }),
    ).not.toBeInTheDocument()

    // Direct navigation to /roles with only CREATE_ROLE (no READ_ROLE) renders Access Denied inside shell.
    await act(async () => {
      await router.navigate({ to: '/roles' })
    })
    expect(
      await screen.findByRole('heading', { name: 'Access Denied' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Open user menu' }),
    ).toBeInTheDocument()

    // Direct navigation to /users/profile without READ_PROFILE is denied inside shell.
    await act(async () => {
      await router.navigate({ to: '/users/profile' })
    })
    expect(
      await screen.findByRole('heading', { name: 'Access Denied' }),
    ).toBeInTheDocument()

    // Back button returns to /roles and then /users with active state synced.
    await act(async () => {
      await router.history.back()
    })
    await waitFor(() => expect(router.state.location.pathname).toBe('/roles'))
    await act(async () => {
      await router.history.back()
    })
    await waitFor(() => expect(router.state.location.pathname).toBe('/users'))
    expect(screen.getByRole('link', { name: 'Users' })).toHaveAttribute(
      'aria-current',
      'page',
    )

    // Account switch updates menu and guards dynamically without stale account A access.
    act(() => {
      authSession.login({
        token: 'account-b-token',
        refreshToken: 'account-b-refresh',
        featureGrants: ['READ_ROLE', 'READ_PROFILE'],
        user: { name: 'Budi Santoso' },
      })
    })

    await waitFor(() =>
      expect(screen.getByRole('link', { name: 'Roles' })).toBeInTheDocument(),
    )
    expect(
      screen.queryByRole('link', { name: 'Users' }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Access Denied' }),
    ).toBeInTheDocument()

    // Visiting /users/profile now succeeds because account B holds READ_PROFILE, and Profile does not highlight Roles/Users or include Identity & Access in breadcrumb.
    await act(async () => {
      await router.navigate({ to: '/users/profile' })
    })
    expect(
      await screen.findByRole('heading', { name: 'User Profile' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Roles' })).not.toHaveAttribute(
      'aria-current',
    )
    expect(
      screen.getByRole('navigation', { name: 'Breadcrumb' }),
    ).not.toHaveTextContent('Identity & Access')
    expect(
      screen.getByRole('navigation', { name: 'Breadcrumb' }),
    ).toHaveTextContent('Profile')

    // Unauthenticated transition redirects to /login where shell does not appear.
    act(() => {
      authSession.logout()
    })
    await screen.findByRole('button', { name: 'Login' })
    expect(
      screen.queryByRole('button', { name: 'Open user menu' }),
    ).not.toBeInTheDocument()
  })

  it('enforces READ_MONITORING guard and Governance navigation on /monitoring/jobs', async () => {
    authSession.login({
      token: 'monitoring-token',
      refreshToken: 'monitoring-refresh',
      featureGrants: ['READ_MONITORING'],
      user: { name: 'Ops Monitor' },
    })

    const router = renderAppRouter('/monitoring/jobs')

    expect(
      await screen.findByRole('heading', { name: 'Job List' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Job List' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' })
    expect(breadcrumb).toHaveTextContent('Governance')
    expect(breadcrumb).toHaveTextContent('Job List')

    act(() => {
      authSession.login({
        token: 'no-monitoring-token',
        refreshToken: 'no-monitoring-refresh',
        featureGrants: ['READ_USER'],
        user: { name: 'No Monitoring' },
      })
    })

    expect(await screen.findByText('Access restricted')).toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: 'Job List' }),
    ).not.toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/monitoring/jobs')
  })

  it('renders Identity & Access > Users > Add User breadcrumbs on /users/add', async () => {
    authSession.login({
      token: 'admin-token',
      refreshToken: 'admin-refresh',
      featureGrants: ['READ_USER', 'CREATE_USER'],
      user: { name: 'Aulia Rahman' },
    })

    renderAppRouter('/users/add')

    expect(
      await screen.findByRole('heading', { name: 'Add User' }),
    ).toBeInTheDocument()
    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' })
    expect(breadcrumb).toHaveTextContent('Cakra Data')
    expect(breadcrumb).toHaveTextContent('Identity & Access')
    expect(breadcrumb).toHaveTextContent('Users')
    expect(breadcrumb).toHaveTextContent('Add User')
  })
})
