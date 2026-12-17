import { HttpResponse, http } from 'msw/http'
import { authFixtures } from './auth.fixtures'

const MSW_DEV_FEATURE_GRANTS = [
  'READ_HOME',
  'READ_PROFILE',
  'READ_USER',
  'CREATE_USER',
  'UPDATE_USER',
  'DELETE_USER',
  'READ_ROLE',
  'CREATE_ROLE',
  'UPDATE_ROLE',
  'DELETE_ROLE',
  'READ_MONITORING',
  'UPDATE_MONITORING_JOB',
]

export const authHandlers = [
  http.post('*/api/v2/user-management/public/login', async ({ request }) => {
    const body = (await request.json()) as Record<string, unknown>
    const username = typeof body.username === 'string' ? body.username : ''

    if (username === 'invalid') {
      return HttpResponse.json(authFixtures.invalidCredentials, { status: 401 })
    }
    if (username === 'rate-limited') {
      return HttpResponse.json(authFixtures.rateLimited, {
        status: 429,
        headers: { 'Retry-After': '60' },
      })
    }
    if (username === 'no-email') {
      return HttpResponse.json(authFixtures.loginChallengeWithoutEmail)
    }
    if (username === 'direct') {
      return HttpResponse.json({
        ...authFixtures.loginDirectSuccess,
        data: {
          ...authFixtures.loginDirectSuccess.data,
          features: MSW_DEV_FEATURE_GRANTS,
        },
      })
    }

    const specialOtpTokens: Record<string, string> = {
      'unknown-delivery': 'mock-unknown-delivery',
      'rate-limit-send': 'mock-rate-limit-send',
      expired: 'mock-expired-challenge',
    }
    const otpToken =
      specialOtpTokens[username] ?? authFixtures.loginChallenge.data.otpToken

    return HttpResponse.json({
      ...authFixtures.loginChallenge,
      data: { ...authFixtures.loginChallenge.data, otpToken },
    })
  }),
  http.post(
    '*/api/v2/user-management/public/auth/otp/send',
    async ({ request }) => {
      const body = (await request.json()) as Record<string, unknown>
      const otpToken = typeof body.otpToken === 'string' ? body.otpToken : ''

      if (otpToken === 'mock-unknown-delivery') {
        return HttpResponse.json(authFixtures.unknownDelivery)
      }
      if (otpToken === 'mock-rate-limit-send') {
        return HttpResponse.json(authFixtures.rateLimited, {
          status: 429,
          headers: { 'Retry-After': '120' },
        })
      }
      if (otpToken === 'mock-expired-challenge') {
        return HttpResponse.json(authFixtures.expiredChallenge, {
          status: 410,
        })
      }

      return HttpResponse.json(authFixtures.sendAccepted)
    },
  ),
  http.post(
    '*/api/v2/user-management/public/auth/otp/verify',
    async ({ request }) => {
      const body = (await request.json()) as Record<string, unknown>
      const otp = typeof body.otp === 'number' ? body.otp : Number.NaN

      if (otp === 111111) {
        return HttpResponse.json(authFixtures.invalidOtp, { status: 401 })
      }
      if (otp === 222222) {
        return HttpResponse.json(authFixtures.expiredChallenge, { status: 410 })
      }
      if (otp === 333333) {
        return HttpResponse.json(authFixtures.invalidOtp)
      }
      if (otp === 429000) {
        return HttpResponse.json(authFixtures.rateLimited, {
          status: 429,
          headers: { 'Retry-After': '120' },
        })
      }
      if (otp === 123 || otp === 123456) {
        return HttpResponse.json({
          ...authFixtures.verifySuccess,
          data: {
            ...authFixtures.verifySuccess.data,
            features: MSW_DEV_FEATURE_GRANTS,
          },
        })
      }

      return HttpResponse.json(authFixtures.invalidOtp, { status: 401 })
    },
  ),
  http.get('*/api/v2/user-management/public/check-session', ({ request }) => {
    const bearerToken = new URL(request.url).searchParams.get('bearerToken')
    if (!bearerToken || bearerToken === 'expired-access-token') {
      return HttpResponse.json(
        { code: 401, detail: 'Access token is invalid' },
        {
          status: 401,
          headers: { 'Content-Type': 'application/problem+json' },
        },
      )
    }
    return HttpResponse.json({
      ...authFixtures.checkSessionSuccess,
      data: {
        ...authFixtures.checkSessionSuccess.data,
        features: MSW_DEV_FEATURE_GRANTS,
      },
    })
  }),
  http.post('*/api/v2/user-management/public/refresh', ({ request }) => {
    const refreshToken = new URL(request.url).searchParams.get('refreshToken')
    if (!refreshToken || refreshToken === 'invalid-refresh-token') {
      return HttpResponse.json(authFixtures.refreshInvalid, {
        status: 401,
        headers: { 'Content-Type': 'application/problem+json' },
      })
    }
    return HttpResponse.json({
      ...authFixtures.refreshSuccess,
      data: {
        ...authFixtures.refreshSuccess.data,
        features: MSW_DEV_FEATURE_GRANTS,
      },
    })
  }),
  http.get('*/api/v2/user-management/profile', ({ request }) => {
    const authHeader = request.headers.get('Authorization')
    if (
      !authHeader ||
      !authHeader.startsWith('Bearer ') ||
      authHeader === 'Bearer expired-access-token'
    ) {
      return HttpResponse.json(
        { code: 401, detail: 'Unauthorized' },
        {
          status: 401,
          headers: { 'Content-Type': 'application/problem+json' },
        },
      )
    }
    return HttpResponse.json(authFixtures.profileSuccess)
  }),
  http.post('*/api/v2/user-management/public/logout', async ({ request }) => {
    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null
    const refreshToken =
      typeof body?.refreshToken === 'string' ? body.refreshToken.trim() : ''
    if (!refreshToken) {
      return HttpResponse.json(
        { message: 'refreshToken is required' },
        { status: 400 },
      )
    }
    if (refreshToken === 'fail-revocation') {
      return HttpResponse.json(
        { message: 'Revocation failed' },
        { status: 500 },
      )
    }
    return HttpResponse.json(authFixtures.logoutSuccess)
  }),
]
