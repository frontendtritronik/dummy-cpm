import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { HttpResponse, http } from 'msw/http'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { authFixtures } from '../mocks/auth.fixtures'
import { server } from '@/mocks/server'
import { configureApiAuthAccess } from '@/lib/axios'
import { authKeys, useAuthProfile } from './auth.queries'
import { useLogoutMutation } from '../hooks/use-logout'
import { authSession } from '../session/auth-session'

vi.mock('@/app/env', () => ({
  env: { VITE_API_URL: 'http://localhost:3000/api', VITE_AUTH_STRATEGY: 'jwt' },
  isMswEnabled: false,
}))

const apiBase = 'http://localhost:3000/api'

function createWrapper(queryClient: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    )
  }
}

describe('auth.queries profile and logout', () => {
  beforeEach(() => {
    authSession.logout()
    configureApiAuthAccess({
      getToken: () => authSession.getToken(),
      refreshSession: () => authSession.refreshActiveSession(),
      expire: () => authSession.expire(),
    })
  })

  afterEach(() => {
    cleanup()
    authSession.logout()
  })

  it('loads and adapts profile and clears cache/tokens on single-flight logout', async () => {
    authSession.login({
      token: 'active-jwt-token',
      refreshToken: 'active-refresh-token',
      featureGrants: ['READ_PROFILE', 'READ_USER'],
      user: { name: 'Initial User' },
    })

    let logoutCalls = 0
    server.use(
      http.post(apiBase + '/v2/user-management/public/logout', async () => {
        logoutCalls += 1
        return HttpResponse.json(authFixtures.logoutSuccess)
      }),
    )

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const wrapper = createWrapper(queryClient)

    const { result: profileHook } = renderHook(() => useAuthProfile(), {
      wrapper,
    })

    await waitFor(() => expect(profileHook.current.isSuccess).toBe(true))
    expect(profileHook.current.data).toEqual({
      id: 'usr-1',
      name: 'Aulia Rahman',
      username: 'aulia.rahman',
      email: 'aulia.rahman@tritronik.com',
      role: 'Administrator',
    })

    const epochBeforeLogout = authSession.getEpoch()
    const { result: logoutHook } = renderHook(() => useLogoutMutation(), {
      wrapper,
    })

    let outcome: Awaited<ReturnType<typeof logoutHook.current.mutateAsync>>
    await act(async () => {
      outcome = await logoutHook.current.mutateAsync()
    })

    expect(outcome!).toEqual({
      revoked: true,
      missingRefreshToken: false,
      revocationFailed: false,
    })
    expect(logoutCalls).toBe(1)
    expect(authSession.getToken()).toBeNull()
    expect(authSession.getRefreshToken()).toBeNull()
    expect(authSession.getFeatureGrants()).toEqual([])
    expect(
      queryClient.getQueryData(authKeys.profile(epochBeforeLogout)),
    ).toBeUndefined()
  })

  it('ignores late profile responses when session logs out or changes in-flight', async () => {
    authSession.login({
      token: 'account-a-token',
      refreshToken: 'account-a-refresh',
      featureGrants: ['READ_PROFILE'],
      user: { name: 'Account A' },
    })
    const accountAEpoch = authSession.getEpoch()

    let resolveProfile!: () => void
    server.use(
      http.get(
        apiBase + '/v2/user-management/profile',
        async () => {
          await new Promise<void>((resolve) => {
            resolveProfile = resolve
          })
          return HttpResponse.json({
            data: {
              id: 'usr-old',
              fullName: 'Old Account Name',
              username: 'old.account',
              email: 'old@tritronik.com',
            },
          })
        },
        { once: true },
      ),
    )

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const wrapper = createWrapper(queryClient)

    const { result: profileHook } = renderHook(() => useAuthProfile(), {
      wrapper,
    })

    await waitFor(() => expect(resolveProfile).toBeTypeOf('function'))

    act(() => {
      authSession.logout()
    })
    resolveProfile()

    await waitFor(() => expect(profileHook.current.isFetching).toBe(false))
    expect(
      queryClient.getQueryData(authKeys.profile(accountAEpoch)),
    ).toBeUndefined()
    expect(profileHook.current.data).toBeUndefined()
  })

  it('isolates profile cache across account switches during loading and failure', async () => {
    authSession.login({
      token: 'account-a-token',
      refreshToken: 'account-a-refresh',
      featureGrants: ['READ_PROFILE'],
      user: { name: 'Aulia Rahman' },
    })

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const wrapper = createWrapper(queryClient)

    const { result: profileHook } = renderHook(() => useAuthProfile(), {
      wrapper,
    })

    await waitFor(() =>
      expect(profileHook.current.data?.name).toBe('Aulia Rahman'),
    )

    let resolveAccountBError!: () => void
    server.use(
      http.get(
        apiBase + '/v2/user-management/profile',
        async () => {
          await new Promise<void>((resolve) => {
            resolveAccountBError = resolve
          })
          return HttpResponse.json({ message: 'Server error' }, { status: 500 })
        },
        { once: true },
      ),
    )

    act(() => {
      authSession.login({
        token: 'account-b-token',
        refreshToken: 'account-b-refresh',
        featureGrants: ['READ_PROFILE'],
        user: { name: 'Budi Santoso' },
      })
    })

    // While Account B profile is loading, Account A cached data must not appear.
    await waitFor(() => expect(resolveAccountBError).toBeTypeOf('function'))
    expect(profileHook.current.data).toBeUndefined()

    resolveAccountBError()

    await waitFor(() => expect(profileHook.current.isError).toBe(true))
    expect(profileHook.current.data).toBeUndefined()
  })
})
