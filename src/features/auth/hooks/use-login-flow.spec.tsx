import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, renderHook } from '@testing-library/react'
import { HttpResponse, http } from 'msw/http'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { authFixtures } from '../mocks/auth.fixtures'
import { server } from '@/mocks/server'
import { authSession } from '../session/auth-session'
import { useLoginFlow } from './use-login-flow'

vi.mock('@/app/env', () => ({
  env: { VITE_API_URL: 'http://localhost:3000/api', VITE_AUTH_STRATEGY: 'jwt' },
}))

const credentials = {
  username: 'synthetic.user',
  password: 'synthetic-password',
}
const base = 'http://localhost:3000/api/v2/user-management/public'
const clients: QueryClient[] = []

function mountFlow() {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  })
  clients.push(client)
  return renderHook(() => useLoginFlow(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  })
}

function gate() {
  let release!: () => void
  const promise = new Promise<void>((resolve) => {
    release = resolve
  })
  return { promise, release }
}

beforeEach(() => authSession.logout())
afterEach(() => {
  cleanup()
  clients.splice(0).forEach((client) => client.clear())
  vi.useRealTimers()
})

describe('gateway login flow', () => {
  it('sends one EMAIL challenge, then authenticates only after verify; preserves leading zero payload', async () => {
    const bodies: unknown[] = []
    server.use(
      http.post(base + '/auth/otp/verify', async ({ request }) => {
        bodies.push(await request.json())
        return HttpResponse.json(authFixtures.verifySuccess)
      }),
    )
    const { result } = mountFlow()
    await act(async () => {
      expect(await result.current.startLogin(credentials)).toEqual({
        kind: 'otp_sent',
      })
    })
    expect(result.current.challenge?.maskedEmail).toBe('mu******@example.test')
    expect(authSession.getState().isAuthenticated).toBe(false)
    await act(async () => {
      expect((await result.current.verify('000123')).kind).toBe('verified')
    })
    expect(bodies).toEqual([
      { otpToken: authFixtures.loginChallenge.data.otpToken, otp: 123 },
    ])
    expect(authSession.getToken()).toBe(
      authFixtures.verifySuccess.data.accessToken,
    )
    expect(authSession.getRefreshToken()).toBe(
      authFixtures.verifySuccess.data.refreshToken,
    )
    expect(authSession.getFeatureGrants()).toEqual(
      authFixtures.verifySuccess.data.features,
    )
    expect(authSession.getState().user).toEqual({ name: 'demo.user' })
    expect(result.current.challenge).toBeNull()
  })

  it('prevents duplicate login before React renders the pending state', async () => {
    let requests = 0
    server.use(
      http.post(base + '/login', () => {
        requests += 1
        return HttpResponse.json(authFixtures.loginChallenge)
      }),
    )
    const { result } = mountFlow()
    await act(async () => {
      const first = result.current.startLogin(credentials)
      expect((await result.current.startLogin(credentials)).kind).toBe('failed')
      await first
    })
    expect(requests).toBe(1)
  })

  it('never sends through another channel when EMAIL is unavailable', async () => {
    let sends = 0
    server.use(
      http.post(base + '/login', () =>
        HttpResponse.json(authFixtures.loginChallengeWithoutEmail),
      ),
      http.post(base + '/auth/otp/send', () => {
        sends += 1
        return HttpResponse.json(authFixtures.sendAccepted)
      }),
    )
    const { result } = mountFlow()
    await act(async () => {
      expect(await result.current.startLogin(credentials)).toMatchObject({
        kind: 'failed',
        error: { code: 'email_unavailable' },
      })
    })
    expect(sends).toBe(0)
    expect(result.current.isOtpOpen).toBe(false)
    expect(result.current.canRetryInitialSend).toBe(false)
  })

  it('keeps login blocked for 60 seconds even when Retry-After is one second', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
    let requests = 0
    server.use(
      http.post(base + '/login', () => {
        requests += 1
        return HttpResponse.json(authFixtures.rateLimited, {
          status: 429,
          headers: { 'Retry-After': '1' },
        })
      }),
    )
    const { result } = mountFlow()
    await act(async () => {
      await result.current.startLogin(credentials)
    })
    expect(result.current.blockedSeconds).toBe(60)
    await act(async () => {
      vi.advanceTimersByTime(59_000)
      await result.current.startLogin(credentials)
    })
    expect(requests).toBe(1)
    expect(result.current.blockedSeconds).toBe(1)
    await act(async () => {
      vi.advanceTimersByTime(1000)
    })
    await act(async () => {
      await result.current.startLogin(credentials)
    })
    expect(requests).toBe(2)
  })

  it('blocks verify/send/login on the active challenge for a longer Retry-After deadline', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
    let verifies = 0
    server.use(
      http.post(base + '/auth/otp/verify', () => {
        verifies += 1
        return HttpResponse.json(authFixtures.rateLimited, {
          status: 429,
          headers: { 'Retry-After': '120' },
        })
      }),
    )
    const { result } = mountFlow()
    await act(async () => {
      await result.current.startLogin(credentials)
    })
    await act(async () => {
      await result.current.verify('429000')
    })
    expect(result.current.blockedSeconds).toBe(120)
    await act(async () => {
      expect((await result.current.verify('000123')).kind).toBe('stale')
      expect((await result.current.resend()).kind).toBe('stale')
      expect((await result.current.startLogin(credentials)).kind).toBe('failed')
      vi.advanceTimersByTime(119_000)
    })
    expect(verifies).toBe(1)
    expect(result.current.blockedSeconds).toBe(1)
    await act(async () => {
      vi.advanceTimersByTime(1000)
    })
    expect(result.current.blockedSeconds).toBe(0)
    expect(result.current.canResend).toBe(true)
  })

  it('uses an absolute send deadline and keeps the dialog after an unknown resend result', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
    const { result } = mountFlow()
    await act(async () => {
      await result.current.startLogin(credentials)
    })
    expect(result.current.canResend).toBe(false)
    await act(async () => {
      vi.setSystemTime(Date.now() + 90_000)
      vi.advanceTimersByTime(1000)
    })
    expect(result.current.canResend).toBe(true)
    server.use(
      http.post(base + '/auth/otp/send', () =>
        HttpResponse.json(authFixtures.unknownDelivery),
      ),
    )
    await act(async () => {
      expect(await result.current.resend()).toMatchObject({
        kind: 'failed',
        error: { code: 'unknown_delivery' },
      })
    })
    expect(result.current.isOtpOpen).toBe(true)
    expect(result.current.cooldownSeconds).toBe(60)
    expect(authSession.getState().isAuthenticated).toBe(false)
  })

  it('retries an initial send only after its deadline without repeating credentials', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
    let logins = 0
    let sends = 0
    server.use(
      http.post(base + '/login', () => {
        logins += 1
        return HttpResponse.json(authFixtures.loginChallenge)
      }),
      http.post(base + '/auth/otp/send', () => {
        sends += 1
        return HttpResponse.json(
          sends === 1
            ? authFixtures.unknownDelivery
            : authFixtures.sendAccepted,
        )
      }),
    )
    const { result } = mountFlow()
    await act(async () => {
      await result.current.startLogin(credentials)
    })
    expect(result.current.initialSendFailed).toBe(true)
    expect(result.current.isOtpOpen).toBe(false)
    await act(async () => {
      expect((await result.current.retryInitialSend()).kind).toBe('stale')
      vi.advanceTimersByTime(60_000)
    })
    expect(result.current.canRetryInitialSend).toBe(true)
    await act(async () => {
      expect((await result.current.retryInitialSend()).kind).toBe('otp_sent')
    })
    expect(result.current.isOtpOpen).toBe(true)
    expect(result.current.initialSendFailed).toBe(false)
    expect(logins).toBe(1)
    expect(sends).toBe(2)
  })

  it('holds send retries for the full server limit and never retries automatically', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
    let sends = 0
    server.use(
      http.post(base + '/auth/otp/send', () => {
        sends += 1
        return HttpResponse.json(authFixtures.rateLimited, {
          status: 429,
          headers: { 'Retry-After': '120' },
        })
      }),
    )
    const { result } = mountFlow()
    await act(async () => {
      await result.current.startLogin(credentials)
    })
    expect(result.current.blockedSeconds).toBe(120)
    expect(result.current.cooldownSeconds).toBe(120)
    await act(async () => {
      vi.advanceTimersByTime(119_000)
      expect((await result.current.retryInitialSend()).kind).toBe('stale')
    })
    expect(sends).toBe(1)
    await act(async () => {
      vi.advanceTimersByTime(1000)
    })
    expect(result.current.canRetryInitialSend).toBe(true)
    expect(sends).toBe(1)
  })

  it('does not resend or verify concurrently while an earlier send is pending past its cooldown', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
    const responseGate = gate()
    const requestGate = gate()
    const { result } = mountFlow()
    await act(async () => {
      await result.current.startLogin(credentials)
    })
    await act(async () => {
      vi.advanceTimersByTime(60_000)
    })
    let sends = 0
    server.use(
      http.post(base + '/auth/otp/send', async () => {
        sends += 1
        requestGate.release()
        await responseGate.promise
        return HttpResponse.json(authFixtures.sendAccepted)
      }),
    )
    let pending!: ReturnType<typeof result.current.resend>
    await act(async () => {
      pending = result.current.resend()
      await requestGate.promise
      vi.advanceTimersByTime(61_000)
    })
    expect(result.current.cooldownSeconds).toBe(0)
    expect(result.current.canResend).toBe(false)
    await act(async () => {
      expect((await result.current.resend()).kind).toBe('stale')
      expect((await result.current.verify('000123')).kind).toBe('stale')
      responseGate.release()
      expect((await pending).kind).toBe('otp_sent')
    })
    expect(sends).toBe(1)
    expect(authSession.getState().isAuthenticated).toBe(false)
  })

  it('keeps a conflicting expiry response recoverable and clears only a confirmed expired challenge', async () => {
    const { result } = mountFlow()
    await act(async () => {
      await result.current.startLogin(credentials)
    })
    server.use(
      http.post(base + '/auth/otp/verify', () =>
        HttpResponse.json(
          {
            message: 'OTP expired',
            detail: 'Invalid OTP',
          },
          { status: 401 },
        ),
      ),
    )
    await act(async () => {
      expect(await result.current.verify('111111')).toMatchObject({
        kind: 'failed',
        error: { code: 'request_failed' },
      })
    })
    expect(result.current.isOtpOpen).toBe(true)
    expect(result.current.challenge).not.toBeNull()
    server.use(
      http.post(base + '/auth/otp/verify', () =>
        HttpResponse.json(authFixtures.expiredChallenge, { status: 410 }),
      ),
    )
    await act(async () => {
      expect(await result.current.verify('222222')).toMatchObject({
        kind: 'failed',
        error: { code: 'challenge_expired' },
      })
    })
    expect(result.current.isOtpOpen).toBe(false)
    expect(result.current.challenge).toBeNull()
    expect(authSession.getState().isAuthenticated).toBe(false)
  })

  it('does not authenticate from an ambiguous verification response', async () => {
    server.use(
      http.post(base + '/auth/otp/verify', () =>
        HttpResponse.json({
          ...authFixtures.verifySuccess,
          message: 'Invalid OTP',
        }),
      ),
    )
    const { result } = mountFlow()
    await act(async () => {
      await result.current.startLogin(credentials)
    })
    await act(async () => {
      expect(await result.current.verify('000123')).toMatchObject({
        kind: 'failed',
        error: { code: 'invalid_response' },
      })
    })
    expect(authSession.getState().isAuthenticated).toBe(false)
    expect(result.current.isOtpOpen).toBe(true)
  })

  it('aborts a cancelled verify and ignores its late response after a new challenge', async () => {
    const responseGate = gate()
    const requestGate = gate()
    let signal: AbortSignal | undefined
    server.use(
      http.post(base + '/auth/otp/verify', async ({ request }) => {
        signal = request.signal
        requestGate.release()
        await responseGate.promise
        return HttpResponse.json(authFixtures.verifySuccess)
      }),
    )
    const { result } = mountFlow()
    await act(async () => {
      await result.current.startLogin(credentials)
    })
    let pending!: ReturnType<typeof result.current.verify>
    await act(async () => {
      pending = result.current.verify('000123')
      await requestGate.promise
    })
    act(() => result.current.cancel())
    expect(signal?.aborted).toBe(true)
    await act(async () => {
      await result.current.startLogin(credentials)
      responseGate.release()
      expect((await pending).kind).toBe('stale')
    })
    expect(authSession.getState().isAuthenticated).toBe(false)
    expect(result.current.isOtpOpen).toBe(true)
  })

  it('discards a cancelled initial send and does not persist the challenge across remount', async () => {
    const responseGate = gate()
    const requestGate = gate()
    server.use(
      http.post(base + '/auth/otp/send', async () => {
        requestGate.release()
        await responseGate.promise
        return HttpResponse.json(authFixtures.sendAccepted)
      }),
    )
    const first = mountFlow()
    let pending!: ReturnType<typeof first.result.current.startLogin>
    await act(async () => {
      pending = first.result.current.startLogin(credentials)
      await requestGate.promise
    })
    first.unmount()
    responseGate.release()
    await act(async () => {
      expect((await pending).kind).toBe('stale')
    })
    const second = mountFlow()
    expect(second.result.current.challenge).toBeNull()
    expect(second.result.current.isOtpOpen).toBe(false)
    expect(authSession.getState().isAuthenticated).toBe(false)
  })

  it('authenticates directly from /login session response without calling OTP endpoints', async () => {
    let sends = 0
    let verifies = 0
    server.use(
      http.post(base + '/login', () =>
        HttpResponse.json(authFixtures.loginDirectSuccess),
      ),
      http.post(base + '/auth/otp/send', () => {
        sends += 1
        return HttpResponse.json(authFixtures.sendAccepted)
      }),
      http.post(base + '/auth/otp/verify', () => {
        verifies += 1
        return HttpResponse.json(authFixtures.verifySuccess)
      }),
    )

    const { result } = mountFlow()
    await act(async () => {
      expect(await result.current.startLogin(credentials)).toEqual({
        kind: 'authenticated',
        username: 'direct.user',
      })
    })
    expect(sends).toBe(0)
    expect(verifies).toBe(0)
    expect(result.current.isOtpOpen).toBe(false)
    expect(result.current.challenge).toBeNull()
    expect(authSession.getState().isAuthenticated).toBe(true)
    expect(authSession.getToken()).toBe(
      authFixtures.loginDirectSuccess.data.accessToken,
    )
    expect(authSession.getRefreshToken()).toBe(
      authFixtures.loginDirectSuccess.data.refreshToken,
    )
    expect(authSession.getFeatureGrants()).toEqual(
      authFixtures.loginDirectSuccess.data.features,
    )
    expect(authSession.getState().user).toEqual({ name: 'direct.user' })
  })

  it('does not create a session or send OTP when /login returns an ambiguous payload', async () => {
    let sends = 0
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
      http.post(base + '/auth/otp/send', () => {
        sends += 1
        return HttpResponse.json(authFixtures.sendAccepted)
      }),
    )

    const { result } = mountFlow()
    await act(async () => {
      expect(await result.current.startLogin(credentials)).toMatchObject({
        kind: 'failed',
        error: { code: 'invalid_response' },
      })
    })
    expect(sends).toBe(0)
    expect(result.current.isOtpOpen).toBe(false)
    expect(result.current.challenge).toBeNull()
    expect(authSession.getState().isAuthenticated).toBe(false)
  })
})
