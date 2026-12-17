import { HttpResponse, http } from 'msw/http'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { server } from '@/mocks/server'
import { authFixtures } from '../mocks/auth.fixtures'
import { configureApiAuthAccess } from '@/lib/axios'
import { authSession } from '../session/auth-session'
import {
  checkSession,
  getProfile,
  loginWithCredentials,
  logoutSession,
  refreshSession,
  sendLoginOtp,
  verifyLoginOtp,
} from './auth.api'

vi.mock('@/app/env', () => ({
  env: { VITE_API_URL: 'http://localhost:3000/api', VITE_AUTH_STRATEGY: 'jwt' },
}))

const credentials = {
  username: 'synthetic.user',
  password: 'synthetic-password',
}
const verifyPayload = { otpToken: 'synthetic-challenge', otp: 123 }
const sendPayload = {
  otpToken: 'synthetic-challenge',
  channel: 'EMAIL' as const,
}
const base = 'http://localhost:3000/api/v2/user-management/public'

beforeEach(() => authSession.logout())

describe('gateway auth HTTP boundary', () => {
  it('uses the exact gateway URLs and payloads without session Bearer headers', async () => {
    authSession.login({
      token: 'synthetic-old-session',
      user: { name: 'Previous user' },
    })
    const observed: Array<{
      url: string
      bearer: string | null
      body: unknown
    }> = []
    for (const [path, fixture] of [
      ['/login', authFixtures.loginChallenge],
      ['/auth/otp/send', authFixtures.sendAccepted],
      ['/auth/otp/verify', authFixtures.verifySuccess],
    ] as const) {
      server.use(
        http.post(base + path, async ({ request }) => {
          observed.push({
            url: request.url,
            bearer: request.headers.get('Authorization'),
            body: await request.json(),
          })
          return HttpResponse.json(fixture)
        }),
      )
    }
    await loginWithCredentials(credentials)
    await sendLoginOtp(sendPayload)
    await verifyLoginOtp(verifyPayload)
    expect(observed.map(({ bearer }) => bearer)).toEqual([null, null, null])
    expect(observed.map(({ body }) => body)).toEqual([
      credentials,
      sendPayload,
      verifyPayload,
    ])
    expect(observed.map(({ url }) => url)).toEqual([
      base + '/login',
      base + '/auth/otp/send',
      base + '/auth/otp/verify',
    ])
  })

  it.each(['Invalid OTP', 'OTP expired', 'Invalid username or password'])(
    'rejects %s together with successful verification data',
    async (message) => {
      server.use(
        http.post(base + '/auth/otp/verify', () =>
          HttpResponse.json({ ...authFixtures.verifySuccess, message }),
        ),
      )
      await expect(verifyLoginOtp(verifyPayload)).rejects.toMatchObject({
        code: 'invalid_response',
      })
      expect(authSession.getState().isAuthenticated).toBe(false)
    },
  )

  it.each([
    { detail: 'Invalid OTP' },
    { title: 'Rejected', status: 400, type: 'about:blank' },
    { message: 'Successfully verified OTP', detail: 'OTP expired' },
  ])(
    'rejects Problem Details/ambiguous verification envelopes: %j',
    async (fields) => {
      server.use(
        http.post(base + '/auth/otp/verify', () =>
          HttpResponse.json({ ...authFixtures.verifySuccess, ...fields }),
        ),
      )
      await expect(verifyLoginOtp(verifyPayload)).rejects.toMatchObject({
        code: 'invalid_response',
      })
    },
  )

  it('rejects problem media type even if the body has a success shape', async () => {
    server.use(
      http.post(
        base + '/auth/otp/verify',
        () =>
          new HttpResponse(JSON.stringify(authFixtures.verifySuccess), {
            headers: { 'Content-Type': 'application/problem+json' },
          }),
      ),
    )
    await expect(verifyLoginOtp(verifyPayload)).rejects.toMatchObject({
      code: 'invalid_response',
    })
  })

  it('rejects error signals and Problem Details on challenge/send success shapes', async () => {
    server.use(
      http.post(base + '/login', () =>
        HttpResponse.json({
          ...authFixtures.loginChallenge,
          message: 'Invalid username or password',
        }),
      ),
    )
    await expect(loginWithCredentials(credentials)).rejects.toMatchObject({
      code: 'invalid_response',
    })
    server.use(
      http.post(base + '/auth/otp/send', () =>
        HttpResponse.json({
          ...authFixtures.sendAccepted,
          detail: 'OTP expired',
          status: 400,
        }),
      ),
    )
    await expect(sendLoginOtp(sendPayload)).rejects.toMatchObject({
      code: 'unknown_delivery',
    })
  })

  it('keeps HTTP-200 invalid OTP specific only for an unambiguous error envelope', async () => {
    server.use(
      http.post(base + '/auth/otp/verify', () =>
        HttpResponse.json(authFixtures.invalidOtp),
      ),
    )
    await expect(verifyLoginOtp(verifyPayload)).rejects.toMatchObject({
      code: 'invalid_otp',
    })
    server.use(
      http.post(base + '/auth/otp/verify', () =>
        HttpResponse.json({ message: 'Invalid OTP', detail: 'OTP expired' }),
      ),
    )
    await expect(verifyLoginOtp(verifyPayload)).rejects.toMatchObject({
      code: 'invalid_response',
    })
  })

  it('requires accessToken and a backend identity; ignores HTTP error success bodies', async () => {
    server.use(
      http.post(base + '/auth/otp/verify', () =>
        HttpResponse.json({
          ...authFixtures.verifySuccess,
          data: { token: 'legacy-token', username: 'synthetic.user' },
        }),
      ),
    )
    await expect(verifyLoginOtp(verifyPayload)).rejects.toMatchObject({
      code: 'invalid_response',
    })
    server.use(
      http.post(base + '/auth/otp/verify', () =>
        HttpResponse.json(authFixtures.verifySuccess, { status: 500 }),
      ),
    )
    await expect(verifyLoginOtp(verifyPayload)).rejects.toMatchObject({
      code: 'service_unavailable',
    })
  })

  it('keeps public 401 isolated from an existing protected session', async () => {
    authSession.login({
      token: 'synthetic-old-session',
      user: { name: 'Previous user' },
    })
    server.use(
      http.post(base + '/login', () =>
        HttpResponse.json(authFixtures.invalidCredentials, { status: 401 }),
      ),
    )
    await expect(loginWithCredentials(credentials)).rejects.toMatchObject({
      code: 'invalid_credentials',
    })
    expect(authSession.getToken()).toBe('synthetic-old-session')
  })

  it('does not accept an unknown send outcome or malformed challenge', async () => {
    server.use(
      http.post(base + '/auth/otp/send', () =>
        HttpResponse.json(authFixtures.unknownDelivery),
      ),
    )
    await expect(sendLoginOtp(sendPayload)).rejects.toMatchObject({
      code: 'unknown_delivery',
    })
    server.use(
      http.post(base + '/login', () =>
        HttpResponse.json({ data: { otpToken: '' } }),
      ),
    )
    await expect(loginWithCredentials(credentials)).rejects.toMatchObject({
      code: 'invalid_response',
    })
  })

  it('accepts a valid direct-session /login response and rejects ambiguous or incomplete login payloads', async () => {
    server.use(
      http.post(base + '/login', () =>
        HttpResponse.json(authFixtures.loginDirectSuccess),
      ),
    )
    await expect(loginWithCredentials(credentials)).resolves.toEqual(
      authFixtures.loginDirectSuccess,
    )

    server.use(
      http.post(base + '/login', () =>
        HttpResponse.json({
          ...authFixtures.loginDirectSuccess,
          data: {
            ...authFixtures.loginDirectSuccess.data,
            fullname: 'Direct User',
            features: [],
          },
          meta: {
            timestamp: '2026-11-25T00:00:00Z',
            requestId: 'req-direct-1',
          },
        }),
      ),
    )
    await expect(loginWithCredentials(credentials)).resolves.toMatchObject({
      data: {
        accessToken: authFixtures.loginDirectSuccess.data.accessToken,
        fullname: 'Direct User',
        features: [],
      },
      meta: { requestId: 'req-direct-1' },
    })

    // Payload matching both challenge and direct session must be rejected.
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
    await expect(loginWithCredentials(credentials)).rejects.toMatchObject({
      code: 'invalid_response',
    })

    // Missing required direct-session fields or invalid envelope meta must be rejected.
    const {
      accessToken,
      refreshToken,
      username,
      fullname,
      role,
      token,
      features,
    } = authFixtures.loginDirectSuccess.data
    const withoutFullname = {
      accessToken,
      refreshToken,
      username,
      role,
      token,
      features,
    }
    const withoutRole = {
      accessToken,
      refreshToken,
      username,
      fullname,
      token,
      features,
    }
    for (const invalidEnvelope of [
      {},
      { ...authFixtures.loginDirectSuccess, data: withoutFullname },
      { ...authFixtures.loginDirectSuccess, data: withoutRole },
      { ...authFixtures.loginDirectSuccess, meta: null },
      { ...authFixtures.loginDirectSuccess, meta: [] },
      {
        ...authFixtures.loginDirectSuccess,
        message: 'Invalid username or password',
      },
      {
        ...authFixtures.loginChallenge,
        data: {
          otpToken: 'tok',
          availableChannels: [{ type: 'PUSH', value: 'x' }],
        },
      },
    ]) {
      server.use(
        http.post(base + '/login', () => HttpResponse.json(invalidEnvelope)),
      )
      await expect(loginWithCredentials(credentials)).rejects.toMatchObject({
        code: 'invalid_response',
      })
    }
  })

  it('validates features array and refreshToken on otp/verify, accepting empty features []', async () => {
    server.use(
      http.post(base + '/auth/otp/verify', () =>
        HttpResponse.json({
          ...authFixtures.verifySuccess,
          data: {
            ...authFixtures.verifySuccess.data,
            features: [],
          },
        }),
      ),
    )
    await expect(verifyLoginOtp(verifyPayload)).resolves.toMatchObject({
      data: { features: [] },
    })

    for (const invalidData of [
      { ...authFixtures.verifySuccess.data, features: 'READ_USER' },
      { ...authFixtures.verifySuccess.data, features: [123] },
      { ...authFixtures.verifySuccess.data, features: [''] },
      { ...authFixtures.verifySuccess.data, refreshToken: '' },
    ]) {
      server.use(
        http.post(base + '/auth/otp/verify', () =>
          HttpResponse.json({
            ...authFixtures.verifySuccess,
            data: invalidData,
          }),
        ),
      )
      await expect(verifyLoginOtp(verifyPayload)).rejects.toMatchObject({
        code: 'invalid_response',
      })
    }
  })

  it.each([
    { status: 200, message: null },
    { status: 200, message: 'Session is valid' },
    { message: null },
  ])('accepts check-session success envelope %j', async (envelope) => {
    const response = {
      ...envelope,
      data: authFixtures.checkSessionGatewaySuccess.data,
    }
    server.use(
      http.get(base + '/check-session', () => HttpResponse.json(response)),
    )

    await expect(checkSession('synthetic-access-token')).resolves.toMatchObject(
      {
        data: {
          accessToken: 'synthetic-access-token',
          refreshToken: null,
          features: ['READ_HOME', 'READ_PROFILE'],
        },
        message: envelope.message,
      },
    )
  })

  it('calls check-session without Bearer header and handles 200, invalid features, 401, and 5xx', async () => {
    let observedUrl = ''
    let observedBearer: string | null = 'unexpected'
    server.use(
      http.get(base + '/check-session', ({ request }) => {
        observedUrl = request.url
        observedBearer = request.headers.get('Authorization')
        return HttpResponse.json(authFixtures.checkSessionSuccess)
      }),
    )

    await expect(checkSession('access-123')).resolves.toEqual(
      authFixtures.checkSessionSuccess,
    )
    expect(observedUrl).toBe(base + '/check-session?bearerToken=access-123')
    expect(observedBearer).toBeNull()

    server.use(
      http.get(base + '/check-session', () =>
        HttpResponse.json({
          status: 200,
          data: {
            accessToken: 'access-123',
            token: 'access-123',
            refreshToken: null,
            username: 'paqih.local',
            fullname: null,
            role: 'admin',
            features: ['READ_USER', 'READ_PROFILE'],
          },
          message: null,
        }),
      ),
    )
    await expect(checkSession('access-123')).resolves.toEqual({
      data: {
        accessToken: 'access-123',
        refreshToken: null,
        features: ['READ_USER', 'READ_PROFILE'],
      },
      message: null,
    })

    server.use(
      http.get(base + '/check-session', () =>
        HttpResponse.json({
          data: { refreshToken: null, features: 'invalid' },
        }),
      ),
    )
    await expect(checkSession('access-123')).rejects.toMatchObject({
      code: 'invalid_response',
    })

    server.use(
      http.get(base + '/check-session', () =>
        HttpResponse.json({ detail: 'Malformed token' }, { status: 401 }),
      ),
    )
    await expect(checkSession('bad-token')).rejects.toMatchObject({
      code: 'unauthorized',
      status: 401,
    })

    server.use(
      http.get(base + '/check-session', () =>
        HttpResponse.json({ message: 'Downstream failure' }, { status: 503 }),
      ),
    )
    await expect(checkSession('access-123')).rejects.toMatchObject({
      code: 'service_unavailable',
      status: 503,
    })
  })

  it('calls refresh without Bearer header and validates tokens/features, 401 problem+json, and 5xx', async () => {
    let observedUrl = ''
    let observedBearer: string | null = 'unexpected'
    server.use(
      http.post(base + '/refresh', ({ request }) => {
        observedUrl = request.url
        observedBearer = request.headers.get('Authorization')
        return HttpResponse.json(authFixtures.refreshSuccess)
      }),
    )

    await expect(refreshSession('refresh-123')).resolves.toEqual(
      authFixtures.refreshSuccess,
    )
    expect(observedUrl).toBe(base + '/refresh?refreshToken=refresh-123')
    expect(observedBearer).toBeNull()

    server.use(
      http.post(
        base + '/refresh',
        () =>
          new HttpResponse(JSON.stringify(authFixtures.refreshInvalid), {
            status: 401,
            headers: { 'Content-Type': 'application/problem+json' },
          }),
      ),
    )
    await expect(refreshSession('expired-refresh')).rejects.toMatchObject({
      code: 'unauthorized',
      status: 401,
    })

    server.use(
      http.post(base + '/refresh', () =>
        HttpResponse.json({
          data: {
            accessToken: 'new-access',
            refreshToken: 'new-refresh',
            features: null,
          },
        }),
      ),
    )
    await expect(refreshSession('refresh-123')).rejects.toMatchObject({
      code: 'invalid_response',
    })

    server.use(http.post(base + '/refresh', () => HttpResponse.error()))
    await expect(refreshSession('refresh-123')).rejects.toMatchObject({
      code: 'service_unavailable',
    })
  })

  it('fetches profile with Bearer token via apiClient and maps HTML 401 without leaking raw HTML', async () => {
    configureApiAuthAccess({
      getToken: () => authSession.getToken(),
      expire: () => authSession.expire(),
    })
    authSession.login({
      token: 'bearer-profile-token',
      refreshToken: 'refresh-profile-token',
      featureGrants: ['READ_PROFILE'],
      user: { name: 'Aulia' },
    })

    let observedBearer: string | null = null
    server.use(
      http.get(
        'http://localhost:3000/api/v2/user-management/profile',
        ({ request }) => {
          observedBearer = request.headers.get('Authorization')
          return HttpResponse.json(authFixtures.profileSuccess)
        },
      ),
    )

    await expect(getProfile()).resolves.toEqual(authFixtures.profileSuccess)
    expect(observedBearer).toBe('Bearer bearer-profile-token')

    server.use(
      http.get('http://localhost:3000/api/v2/user-management/profile', () => {
        return new HttpResponse('<html><body>401 APISIX</body></html>', {
          status: 401,
          headers: { 'Content-Type': 'text/html' },
        })
      }),
    )

    await expect(getProfile()).rejects.toMatchObject({
      code: 'unauthorized',
      status: 401,
      message: 'Authentication session expired or invalid.',
    })
  })

  it('calls public/logout with JSON refreshToken and no Bearer header', async () => {
    authSession.login({
      token: 'bearer-should-not-send',
      refreshToken: 'ref-logout-1',
      featureGrants: [],
      user: { name: 'User' },
    })

    let observedBearer: string | null = 'unexpected'
    let observedBody: unknown = null
    server.use(
      http.post(base + '/logout', async ({ request }) => {
        observedBearer = request.headers.get('Authorization')
        observedBody = await request.json()
        return HttpResponse.json(authFixtures.logoutSuccess)
      }),
    )

    await expect(logoutSession('ref-logout-1')).resolves.toEqual(
      authFixtures.logoutSuccess,
    )
    expect(observedBearer).toBeNull()
    expect(observedBody).toEqual({ refreshToken: 'ref-logout-1' })

    server.use(
      http.post(base + '/logout', () =>
        HttpResponse.json({ message: 'Internal error' }, { status: 500 }),
      ),
    )
    await expect(logoutSession('ref-logout-1')).rejects.toMatchObject({
      code: 'service_unavailable',
      status: 500,
    })
  })
})
