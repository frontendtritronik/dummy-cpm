import { HttpResponse, http } from 'msw/http'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { server } from '@/mocks/server'
import { authFixtures } from '@/features/auth/mocks/auth.fixtures'
import { authSession } from '@/features/auth/session/auth-session'
import { toLoginSessionModel } from '@/features/auth/api/auth.adapter'
import { apiClient, configureApiAuthAccess } from './axios'

const transportEnv = vi.hoisted(() => ({
  VITE_API_URL: 'http://localhost:3000/api',
  VITE_AUTH_STRATEGY: 'jwt',
}))

vi.mock('@/app/env', () => ({
  env: transportEnv,
}))

beforeEach(() => {
  transportEnv.VITE_AUTH_STRATEGY = 'jwt'
  authSession.logout()
  configureApiAuthAccess({
    getToken: () => authSession.getToken(),
    expire: () => authSession.expire(),
  })
})
afterEach(() => {
  authSession.logout()
  transportEnv.VITE_AUTH_STRATEGY = 'jwt'
})

describe('protected transport session binding', () => {
  it('uses the verified accessToken, not the other token fields', async () => {
    authSession.login(toLoginSessionModel(authFixtures.verifySuccess))
    let bearer: string | null = null
    server.use(
      http.get('http://localhost:3000/api/protected', ({ request }) => {
        bearer = request.headers.get('Authorization')
        return HttpResponse.json({ ok: true })
      }),
    )
    await expect(apiClient.get('/protected')).resolves.toEqual({ ok: true })
    expect(bearer).toBe('Bearer synthetic-access-token')
  })

  it('expires the protected session on 401 and removes the stored token', async () => {
    authSession.login(toLoginSessionModel(authFixtures.verifySuccess))
    server.use(
      http.get(
        'http://localhost:3000/api/protected',
        () => new HttpResponse(null, { status: 401 }),
      ),
    )
    await expect(apiClient.get('/protected')).rejects.toMatchObject({
      response: { status: 401 },
    })
    expect(authSession.getState().isAuthenticated).toBe(false)
    expect(authSession.getToken()).toBeNull()
    expect(window.sessionStorage.getItem('jwt_token')).toBeNull()
  })

  it('preserves cookie transport without injecting a Bearer token', async () => {
    transportEnv.VITE_AUTH_STRATEGY = 'cookie'
    vi.resetModules()
    const cookieTransport = await import('./axios')
    const getToken = vi.fn(() => 'synthetic-token-that-must-not-be-sent')
    cookieTransport.configureApiAuthAccess({ getToken, expire: vi.fn() })
    let bearer: string | null = null
    server.use(
      http.get('http://localhost:3000/api/cookie-protected', ({ request }) => {
        bearer = request.headers.get('Authorization')
        return HttpResponse.json({ ok: true })
      }),
    )
    await expect(
      cookieTransport.apiClient.get('/cookie-protected'),
    ).resolves.toEqual({ ok: true })
    expect(cookieTransport.apiClient.defaults.withCredentials).toBe(true)
    expect(getToken).not.toHaveBeenCalled()
    expect(bearer).toBeNull()
  })

  it('coalesces concurrent 401s into one refresh request, retries once, and updates grants atomically', async () => {
    authSession.login(toLoginSessionModel(authFixtures.verifySuccess))
    configureApiAuthAccess({
      getToken: () => authSession.getToken(),
      refreshSession: () => authSession.refreshActiveSession(),
      expire: () => authSession.expire(),
    })

    let refreshCalls = 0
    const seenBearers: Array<string | null> = []
    server.use(
      http.post(
        'http://localhost:3000/api/v2/user-management/public/refresh',
        () => {
          refreshCalls += 1
          return HttpResponse.json(authFixtures.refreshSuccess)
        },
      ),
      http.get('http://localhost:3000/api/protected', ({ request }) => {
        const authHeader = request.headers.get('Authorization')
        seenBearers.push(authHeader)
        if (authHeader === 'Bearer synthetic-access-token') {
          return new HttpResponse(null, { status: 401 })
        }
        return HttpResponse.json({ ok: true })
      }),
    )

    await expect(
      Promise.all([apiClient.get('/protected'), apiClient.get('/protected')]),
    ).resolves.toEqual([{ ok: true }, { ok: true }])

    expect(refreshCalls).toBe(1)
    expect(seenBearers).toEqual([
      'Bearer synthetic-access-token',
      'Bearer synthetic-access-token',
      'Bearer synthetic-refreshed-access-token',
      'Bearer synthetic-refreshed-access-token',
    ])
    expect(authSession.getToken()).toBe('synthetic-refreshed-access-token')
    expect(authSession.getRefreshToken()).toBe('synthetic-refreshed-token')
    expect(authSession.getFeatureGrants()).toEqual([
      'SYNTHETIC_FEATURE',
      'READ_PROFILE',
    ])
  })

  it('expires session without looping when refresh returns 401', async () => {
    authSession.login(toLoginSessionModel(authFixtures.verifySuccess))
    configureApiAuthAccess({
      getToken: () => authSession.getToken(),
      refreshSession: () => authSession.refreshActiveSession(),
      expire: () => authSession.expire(),
    })

    let refreshCalls = 0
    let protectedCalls = 0
    server.use(
      http.post(
        'http://localhost:3000/api/v2/user-management/public/refresh',
        () => {
          refreshCalls += 1
          return HttpResponse.json(authFixtures.refreshInvalid, {
            status: 401,
            headers: { 'Content-Type': 'application/problem+json' },
          })
        },
      ),
      http.get('http://localhost:3000/api/protected', () => {
        protectedCalls += 1
        return new HttpResponse(null, { status: 401 })
      }),
    )

    await expect(apiClient.get('/protected')).rejects.toMatchObject({
      response: { status: 401 },
    })

    expect(protectedCalls).toBe(1)
    expect(refreshCalls).toBe(1)
    expect(authSession.getState().isAuthenticated).toBe(false)
    expect(authSession.getToken()).toBeNull()
    expect(authSession.getRefreshToken()).toBeNull()
    expect(authSession.getFeatureGrants()).toEqual([])
  })

  it('retries refresh max 3 times on 5xx/network failure and preserves stored tokens without looping', async () => {
    authSession.login(toLoginSessionModel(authFixtures.verifySuccess))
    configureApiAuthAccess({
      getToken: () => authSession.getToken(),
      refreshSession: () => authSession.refreshActiveSession(),
      expire: () => authSession.expire(),
    })

    let refreshCalls = 0
    server.use(
      http.post(
        'http://localhost:3000/api/v2/user-management/public/refresh',
        () => {
          refreshCalls += 1
          return new HttpResponse(null, { status: 503 })
        },
      ),
      http.get(
        'http://localhost:3000/api/protected',
        () => new HttpResponse(null, { status: 401 }),
      ),
    )

    await expect(apiClient.get('/protected')).rejects.toMatchObject({
      response: { status: 401 },
    })

    expect(refreshCalls).toBe(4)
    expect(authSession.getState().isAuthenticated).toBe(false)
    expect(authSession.getFeatureGrants()).toEqual([])
    expect(window.sessionStorage.getItem('jwt_token')).toBe(
      'synthetic-access-token',
    )
    expect(window.sessionStorage.getItem('refresh_token')).toBe(
      'ignored-synthetic-refresh-token',
    )
  })
})
