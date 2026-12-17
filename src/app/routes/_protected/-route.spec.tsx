import { QueryClientProvider } from '@tanstack/react-query'
import {
  createMemoryHistory,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw/http'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '@/app/i18n'
import { routeTree } from '@/app/routeTree.gen'
import { authSession, authSessionStore } from '@/features/auth'
import { configureApiAuthAccess } from '@/lib/axios'
import { queryClient } from '@/lib/query-client'
import { authFixtures } from '@/features/auth/mocks/auth.fixtures'
import { server } from '@/mocks/server'

vi.mock('@/app/env', () => ({
  env: { VITE_API_URL: 'http://localhost:3000/api', VITE_AUTH_STRATEGY: 'jwt' },
  isMswEnabled: false,
}))
vi.mock('@tanstack/router-devtools', () => ({
  TanStackRouterDevtools: () => null,
}))

const base = 'http://localhost:3000/api/v2/user-management/public'

async function mountHydratedRouter(initialEntry = '/users/profile') {
  const token = window.sessionStorage.getItem('jwt_token')
  const refreshToken = window.sessionStorage.getItem('refresh_token')

  authSession.logout()

  if (token) {
    window.sessionStorage.setItem('jwt_token', token)
  }
  if (refreshToken) {
    window.sessionStorage.setItem('refresh_token', refreshToken)
  }

  authSessionStore.setState({
    user: null,
    token,
    refreshToken,
    featureGrants: [],
    isAuthenticated: Boolean(token),
    isSessionValidated: false,
    sessionValidationStatus: 'idle',
    isLoggingOut: false,
    bootstrapAttempted: false,
    status: token ? 'authenticated' : 'unauthenticated',
  })

  configureApiAuthAccess({
    getToken: () => authSession.getToken(),
    refreshSession: () => authSession.refreshActiveSession(),
    expire: () => authSession.expire(),
  })
  queryClient.clear()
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

  return { router, authSession }
}

beforeEach(() => {
  window.sessionStorage.clear()
  authSession.logout()
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
})

afterEach(() => {
  cleanup()
  queryClient.clear()
  authSession.logout()
  window.sessionStorage.clear()
})

describe('protected route bootstrap with check-session', () => {
  it('restores a reloaded session from gateway HTTP 200 with status 200 and message null', async () => {
    window.sessionStorage.setItem('jwt_token', 'hydrated-access-token')
    window.sessionStorage.setItem('refresh_token', 'hydrated-refresh-token')

    let resolveCheck!: () => void
    const checkPending = new Promise<void>((resolve) => {
      resolveCheck = resolve
    })

    server.use(
      http.get(base + '/check-session', async () => {
        await checkPending
        return HttpResponse.json({
          ...authFixtures.checkSessionGatewaySuccess,
          data: {
            accessToken: 'hydrated-access-token',
            refreshToken: null,
            features: ['READ_DASHBOARD', 'READ_PROFILE'],
          },
        })
      }),
    )

    const { router, authSession } = await mountHydratedRouter('/users/profile')

    expect(
      screen.queryByRole('heading', { name: 'User Profile' }),
    ).not.toBeInTheDocument()

    resolveCheck()
    await act(async () => {
      await router.load()
    })

    await screen.findByRole('heading', { name: 'User Profile' })
    expect(router.state.location.pathname).toBe('/users/profile')
    expect(authSession.getState().isAuthenticated).toBe(true)
    expect(authSession.getState().isSessionValidated).toBe(true)
    expect(authSession.getFeatureGrants()).toEqual([
      'READ_DASHBOARD',
      'READ_PROFILE',
    ])
    expect(authSession.getRefreshToken()).toBe('hydrated-refresh-token')
    expect(window.sessionStorage.getItem('refresh_token')).toBe(
      'hydrated-refresh-token',
    )
  })

  it('stays in recoverable protected shell on check-session network/5xx failure, hides content/grants, and recovers on Retry', async () => {
    window.sessionStorage.setItem('jwt_token', 'hydrated-access-token')
    window.sessionStorage.setItem('refresh_token', 'hydrated-refresh-token')

    let checkCalls = 0
    server.use(
      http.get(base + '/check-session', () => {
        checkCalls += 1
        return new HttpResponse(null, { status: 503 })
      }),
    )

    const user = userEvent.setup({ delay: null })
    const { router, authSession } = await mountHydratedRouter('/users/profile')
    await act(async () => {
      await router.load()
    })

    await waitFor(() => expect(checkCalls).toBe(4))
    expect(authSession.getState().sessionValidationStatus).toBe('error')

    const retrySidebarBtn = await screen.findByRole('button', { name: 'Retry' })
    expect(retrySidebarBtn).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Retry session validation' }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/users/profile')
    expect(
      screen.queryByRole('heading', { name: 'User Profile' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: 'Users' }),
    ).not.toBeInTheDocument()

    expect(checkCalls).toBe(4)
    expect(authSession.getState().sessionValidationStatus).toBe('error')
    expect(authSession.getState().isSessionValidated).toBe(false)
    expect(authSession.getFeatureGrants()).toEqual([])
    expect(window.sessionStorage.getItem('jwt_token')).toBe(
      'hydrated-access-token',
    )
    expect(window.sessionStorage.getItem('refresh_token')).toBe(
      'hydrated-refresh-token',
    )

    server.use(
      http.get(base + '/check-session', () =>
        HttpResponse.json({
          status: 200,
          message: null,
          data: {
            accessToken: 'hydrated-access-token',
            refreshToken: null,
            features: ['READ_USER', 'READ_PROFILE'],
          },
        }),
      ),
    )

    await user.click(retrySidebarBtn)

    await screen.findByRole('heading', { name: 'User Profile' })
    const identityGroupBtn = screen.getByRole('button', {
      name: 'Identity & Access',
    })
    expect(identityGroupBtn).toBeInTheDocument()
    await user.click(identityGroupBtn)
    expect(screen.getByRole('link', { name: 'Users' })).toBeInTheDocument()
    expect(authSession.getState().sessionValidationStatus).toBe('success')
    expect(authSession.getState().isAuthenticated).toBe(true)
    expect(authSession.getFeatureGrants()).toEqual([
      'READ_USER',
      'READ_PROFILE',
    ])
  })

  it('clears tokens and grants and redirects to /login when check-session 401 and refresh 401', async () => {
    window.sessionStorage.setItem('jwt_token', 'expired-access-token')
    window.sessionStorage.setItem('refresh_token', 'invalid-refresh-token')

    const { router, authSession } = await mountHydratedRouter('/users/profile')
    await act(async () => {
      await router.load()
    })

    await screen.findByRole('button', { name: 'Login' })
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))

    expect(authSession.getState().isAuthenticated).toBe(false)
    expect(authSession.getFeatureGrants()).toEqual([])
    expect(window.sessionStorage.getItem('jwt_token')).toBeNull()
    expect(window.sessionStorage.getItem('refresh_token')).toBeNull()
  })
})
