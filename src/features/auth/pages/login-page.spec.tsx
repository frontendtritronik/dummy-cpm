import { QueryClientProvider } from '@tanstack/react-query'
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  redirect,
  RouterProvider,
} from '@tanstack/react-router'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw/http'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { toast } from 'sonner'
import { Route as LoginRouteImport } from '@/app/routes/login'
import { Route as ProfileRouteImport } from '@/app/routes/_protected/users/profile'
import '@/app/i18n'
import { queryClient } from '@/lib/query-client'
import { configureApiAuthAccess } from '@/lib/axios'
import { authFixtures } from '../mocks/auth.fixtures'
import { server } from '@/mocks/server'
import { authSession } from '../session/auth-session'

vi.mock('@/app/env', () => ({
  env: { VITE_API_URL: 'http://localhost:3000/api', VITE_AUTH_STRATEGY: 'jwt' },
  isMswEnabled: false,
}))
vi.mock('@tanstack/router-devtools', () => ({
  TanStackRouterDevtools: () => null,
}))
vi.mock('sonner', async (importOriginal) => ({
  ...(await importOriginal<typeof import('sonner')>()),
  toast: { success: vi.fn(), error: vi.fn() },
}))

const base = 'http://localhost:3000/api/v2/user-management/public'

const rootRoute = createRootRoute({ component: () => <Outlet /> })
const loginRoute = LoginRouteImport.update({
  id: '/login',
  path: '/login',
  getParentRoute: () => rootRoute,
} as never)
const protectedRoute = createRoute({
  id: '/_protected',
  getParentRoute: () => rootRoute,
  beforeLoad: async ({ location }) => {
    const session = authSession.getState()
    if (
      session.token &&
      !session.isSessionValidated &&
      !session.bootstrapAttempted
    ) {
      await authSession.ensureSession()
    }
    if (!authSession.getState().isAuthenticated) {
      throw redirect({
        to: '/login',
        search: { redirect: location.href },
      })
    }
  },
  component: () => <Outlet />,
})
const indexRoute = createRoute({
  getParentRoute: () => protectedRoute,
  path: '/',
  component: () => <div>Home Stub</div>,
})
const profileRoute = ProfileRouteImport.update({
  id: '/users/profile',
  path: '/users/profile',
  getParentRoute: () => protectedRoute,
} as never)
const routeTree = rootRoute.addChildren([
  loginRoute,
  protectedRoute.addChildren([indexRoute, profileRoute]),
])

async function renderLogin(entry = '/login?redirect=%2Fusers%2Fprofile') {
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [entry] }),
    defaultPendingMs: 0,
    defaultPendingMinMs: 0,
  })
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  await screen.findByRole('button', { name: 'Login' })
  return router
}

async function submitCredentials(identifier = 'synthetic.user') {
  const user = userEvent.setup({ delay: null })
  await user.type(screen.getByLabelText(/Email \/ Username/), identifier)
  await user.type(
    screen.getByLabelText(/^Password/, { selector: 'input' }),
    'synthetic-password',
  )
  await user.click(screen.getByRole('button', { name: 'Login' }))
  return user
}

async function enterOtp(
  user: ReturnType<typeof userEvent.setup>,
  value = '000123',
) {
  const input = await screen.findByRole('textbox', { name: 'Digit 1 of 6' })
  await user.click(input)
  await user.paste(value)
}

beforeEach(() => {
  vi.clearAllMocks()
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
  vi.useRealTimers()
})

describe('gateway login page with the application router', () => {
  it('requires both fields and toggles password visibility', async () => {
    await renderLogin()
    const user = userEvent.setup({ delay: null })
    const password = screen.getByLabelText(/^Password/, { selector: 'input' })
    expect(screen.getByRole('button', { name: 'Login' })).toBeDisabled()
    await user.type(
      screen.getByLabelText(/Email \/ Username/),
      'synthetic.user',
    )
    expect(screen.getByRole('button', { name: 'Login' })).toBeDisabled()
    await user.type(password, 'synthetic-password')
    expect(password).toHaveAttribute('type', 'password')
    await user.click(screen.getByRole('button', { name: 'Show password' }))
    expect(password).toHaveAttribute('type', 'text')
    expect(screen.getByRole('button', { name: 'Login' })).toBeEnabled()
  })

  it.each(['synthetic.user', 'synthetic@example.test'])(
    'logs in with %s via EMAIL and returns to path/query/hash once',
    async (identifier) => {
      const seen: unknown[] = []
      server.use(
        http.post(base + '/login', async ({ request }) => {
          seen.push(await request.json())
          return HttpResponse.json(authFixtures.loginChallenge)
        }),
        http.post(base + '/auth/otp/verify', () =>
          HttpResponse.json({
            ...authFixtures.verifySuccess,
            data: {
              ...authFixtures.verifySuccess.data,
              features: ['SYNTHETIC_FEATURE', 'READ_PROFILE'],
            },
          }),
        ),
        http.get(base + '/check-session', () =>
          HttpResponse.json({
            ...authFixtures.checkSessionSuccess,
            data: {
              ...authFixtures.checkSessionSuccess.data,
              features: ['SYNTHETIC_FEATURE', 'READ_PROFILE'],
            },
          }),
        ),
      )
      const router = await renderLogin('/users/profile?tab=security#otp')
      const user = await submitCredentials(identifier)
      await screen.findByRole('dialog')
      expect(authSession.getState().isAuthenticated).toBe(false)
      expect(screen.getByText('mu******@example.test')).toBeVisible()
      expect(screen.queryByText(/TELEGRAM/)).not.toBeInTheDocument()
      expect(
        screen.getByLabelText(/^Password/, { selector: 'input' }),
      ).toHaveValue('')
      await enterOtp(user)
      expect(screen.getByRole('textbox', { name: 'Digit 1 of 6' })).toHaveValue(
        '0',
      )
      expect(authSession.getState().isAuthenticated).toBe(false)
      await user.click(screen.getByRole('button', { name: 'Submit OTP' }))
      await waitFor(() =>
        expect(router.state.location.pathname).toBe('/users/profile'),
      )
      expect(router.state.location.search).toMatchObject({ tab: 'security' })
      expect(router.state.location.hash).toBe('otp')
      expect(authSession.getToken()).toBe(
        authFixtures.verifySuccess.data.accessToken,
      )
      expect(seen).toEqual([
        { username: identifier, password: 'synthetic-password' },
      ])
      await waitFor(() => expect(toast.success).toHaveBeenCalledTimes(1))
      expect(toast.success).toHaveBeenCalledWith(
        'You’re logged in. Hey, demo.user!',
        expect.objectContaining({ position: 'top-center' }),
      )
      await act(async () => {
        await router.invalidate()
      })
      expect(toast.success).toHaveBeenCalledTimes(1)
      // A page reload creates a fresh router without replaying the login toast.
      cleanup()
      const reloaded = createRouter({
        routeTree,
        history: createMemoryHistory({
          initialEntries: ['/users/profile?tab=security#otp'],
        }),
        context: { queryClient },
      })
      render(
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={reloaded} />
        </QueryClientProvider>,
      )
      await screen.findByRole('heading', { name: 'User Profile' })
      expect(reloaded.state.location.search).toMatchObject({ tab: 'security' })
      expect(toast.success).toHaveBeenCalledTimes(1)
    },
    10_000,
  )

  it('shows one credential error and does not authenticate on public 401', async () => {
    await renderLogin()
    await submitCredentials('invalid')
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'Authentication Failed',
        expect.objectContaining({
          description: 'Please check your username or password.',
          position: 'top-center',
        }),
      ),
    )
    expect(toast.error).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(authSession.getState().isAuthenticated).toBe(false)
  })

  it('does not open a dialog for an unconfirmed send result or unavailable EMAIL', async () => {
    await renderLogin()
    const user = await submitCredentials('unknown-delivery')
    await screen.findByRole('alert')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(toast.success).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Return to login' }))
    await user.clear(screen.getByLabelText(/Email \/ Username/))
    await user.type(screen.getByLabelText(/Email \/ Username/), 'no-email')
    await user.type(
      screen.getByLabelText(/^Password/, { selector: 'input' }),
      'synthetic-password',
    )
    await user.click(screen.getByRole('button', { name: 'Login' }))
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'Email verification unavailable',
        expect.any(Object),
      ),
    )
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('preserves wrong digits, announces the error and focuses the first slot; editing clears invalid state', async () => {
    await renderLogin()
    const user = await submitCredentials()
    await enterOtp(user, '111111')
    await user.click(screen.getByRole('button', { name: 'Submit OTP' }))
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('That code didn’t work')
    const input = screen.getByRole('textbox', { name: 'Digit 1 of 6' })
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveValue('1')
    expect(input).toHaveFocus()
    expect(toast.error).toHaveBeenCalledTimes(1)
    await user.clear(input)
    expect(input).not.toHaveAttribute('aria-invalid')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('resends only after cooldown, clears the old digits and announces success once', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
    let sends = 0
    server.use(
      http.post(base + '/auth/otp/send', () => {
        sends += 1
        return HttpResponse.json(authFixtures.sendAccepted)
      }),
    )
    await renderLogin()
    const user = await submitCredentials()
    await enterOtp(user, '111111')
    expect(
      screen.queryByRole('button', { name: 'Resend OTP' }),
    ).not.toBeInTheDocument()
    expect(sends).toBe(1)
    await act(async () => {
      vi.advanceTimersByTime(60_000)
    })
    await user.click(screen.getByRole('button', { name: 'Resend OTP' }))
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(
        'Fresh code coming your way!',
        expect.objectContaining({
          description: 'We’ve sent you a new code.',
          position: 'top-center',
        }),
      ),
    )
    expect(sends).toBe(2)
    expect(toast.success).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('textbox', { name: 'Digit 1 of 6' })).toHaveValue(
      '',
    )
    expect(screen.getByRole('textbox', { name: 'Digit 1 of 6' })).toHaveFocus()
    expect(screen.getByRole('button', { name: 'Submit OTP' })).toBeDisabled()
  })

  it('preserves digits and has no success toast when a resend outcome is unknown', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
    await renderLogin()
    const user = await submitCredentials()
    await enterOtp(user)
    await act(async () => {
      vi.advanceTimersByTime(60_000)
    })
    server.use(
      http.post(base + '/auth/otp/send', () =>
        HttpResponse.json(authFixtures.unknownDelivery),
      ),
    )
    await user.click(screen.getByRole('button', { name: 'Resend OTP' }))
    await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1))
    expect(screen.getByRole('dialog')).toBeVisible()
    expect(screen.getByRole('textbox', { name: 'Digit 1 of 6' })).toHaveValue(
      '0',
    )
    expect(toast.success).not.toHaveBeenCalled()
  })

  it('keeps protected navigation guarded while the challenge is unverified', async () => {
    const router = await renderLogin()
    await submitCredentials()
    await screen.findByRole('dialog')
    expect(authSession.getState().isAuthenticated).toBe(false)
    await act(async () => {
      await router.navigate({ to: '/users/profile' })
    })
    expect(router.state.location.pathname).toBe('/login')
    expect(router.state.location.search).toMatchObject({
      redirect: '/users/profile',
    })
    expect(
      screen.queryByRole('heading', { name: 'User Profile' }),
    ).not.toBeInTheDocument()
  })

  it('never navigates or announces success for a contradictory verify response', async () => {
    server.use(
      http.post(base + '/auth/otp/verify', () =>
        HttpResponse.json({
          ...authFixtures.verifySuccess,
          message: 'Invalid OTP',
        }),
      ),
    )
    const router = await renderLogin()
    const user = await submitCredentials()
    await enterOtp(user)
    await user.click(screen.getByRole('button', { name: 'Submit OTP' }))
    await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1))
    expect(authSession.getState().isAuthenticated).toBe(false)
    expect(router.state.location.pathname).toBe('/login')
    expect(toast.success).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog')).toBeVisible()
  })

  it('cancels on Escape and preserves identifier/return target without persisting a challenge', async () => {
    const router = await renderLogin()
    const user = await submitCredentials()
    await enterOtp(user)
    await user.keyboard('{Escape}')
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    expect(screen.getByLabelText(/Email \/ Username/)).toHaveValue(
      'synthetic.user',
    )
    expect(
      screen.getByLabelText(/^Password/, { selector: 'input' }),
    ).toHaveValue('')
    expect(router.state.location.search).toMatchObject({
      redirect: '/users/profile',
    })
    expect(authSession.getState().isAuthenticated).toBe(false)
    expect(window.sessionStorage.getItem('jwt_token')).toBeNull()
    await waitFor(() =>
      expect(
        screen.getByLabelText(/^Password/, { selector: 'input' }),
      ).toHaveFocus(),
    )
  })

  it('uses the fallback destination for an external redirect', async () => {
    const router = await renderLogin(
      '/login?redirect=https%3A%2F%2Foutside.example.test%2F',
    )
    const user = await submitCredentials()
    await enterOtp(user)
    await user.click(screen.getByRole('button', { name: 'Submit OTP' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
    await waitFor(() => expect(toast.success).toHaveBeenCalledTimes(1))
  })

  it('completes direct login without OTP dialog or OTP endpoint calls and honors allowed redirect', async () => {
    let sends = 0
    let verifies = 0
    server.use(
      http.post(base + '/login', () =>
        HttpResponse.json({
          ...authFixtures.loginDirectSuccess,
          data: {
            ...authFixtures.loginDirectSuccess.data,
            features: ['SYNTHETIC_FEATURE', 'READ_PROFILE'],
          },
        }),
      ),
      http.post(base + '/auth/otp/send', () => {
        sends += 1
        return HttpResponse.json(authFixtures.sendAccepted)
      }),
      http.post(base + '/auth/otp/verify', () => {
        verifies += 1
        return HttpResponse.json(authFixtures.verifySuccess)
      }),
      http.get(base + '/check-session', () =>
        HttpResponse.json({
          ...authFixtures.checkSessionSuccess,
          data: {
            ...authFixtures.checkSessionSuccess.data,
            features: ['SYNTHETIC_FEATURE', 'READ_PROFILE'],
          },
        }),
      ),
    )

    const router = await renderLogin(
      '/login?redirect=%2Fusers%2Fprofile%3Ftab%3Dsecurity%23otp',
    )
    await submitCredentials('direct.user')

    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/users/profile'),
    )
    expect(router.state.location.search).toMatchObject({ tab: 'security' })
    expect(router.state.location.hash).toBe('otp')
    expect(sends).toBe(0)
    expect(verifies).toBe(0)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(authSession.getState().isAuthenticated).toBe(true)
    expect(authSession.getToken()).toBe(
      authFixtures.loginDirectSuccess.data.accessToken,
    )
    expect(authSession.getRefreshToken()).toBe(
      authFixtures.loginDirectSuccess.data.refreshToken,
    )
    expect(authSession.getFeatureGrants()).toEqual([
      'SYNTHETIC_FEATURE',
      'READ_PROFILE',
    ])
    await waitFor(() => expect(toast.success).toHaveBeenCalledTimes(1))
    expect(toast.success).toHaveBeenCalledWith(
      'You’re logged in. Hey, direct.user!',
      expect.objectContaining({ position: 'top-center' }),
    )
  })

  it('uses fallback / on direct login with external redirect and blocks navigation on invalid /login payloads', async () => {
    const router = await renderLogin(
      '/login?redirect=https%3A%2F%2Foutside.example.test%2F',
    )
    server.use(
      http.post(base + '/login', () =>
        HttpResponse.json({
          ...authFixtures.loginDirectSuccess,
          data: {
            ...authFixtures.loginDirectSuccess.data,
            ...authFixtures.loginChallenge.data,
          },
        }),
      ),
    )
    await submitCredentials('ambiguous.user')
    await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1))
    expect(router.state.location.pathname).toBe('/login')
    expect(authSession.getState().isAuthenticated).toBe(false)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    server.use(
      http.post(base + '/login', () =>
        HttpResponse.json(authFixtures.loginDirectSuccess),
      ),
    )
    await submitCredentials('direct.user')
    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
    await waitFor(() => expect(toast.success).toHaveBeenCalledTimes(1))
  })

  it('redirects already-authenticated users away from /login to / and ignores non-string redirect params', async () => {
    authSession.login({
      token: 'active-token',
      refreshToken: 'active-refresh',
      featureGrants: ['READ_HOME'],
      user: { name: 'Active User' },
    })

    const router = createRouter({
      routeTree,
      history: createMemoryHistory({
        initialEntries: ['/login?redirect=123'],
      }),
      defaultPendingMs: 0,
      defaultPendingMinMs: 0,
    })

    render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    )

    expect(await screen.findByText('Home Stub')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/')
  })
})
