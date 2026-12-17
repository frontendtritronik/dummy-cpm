import { AxiosError, AxiosHeaders } from 'axios'
import { describe, expect, it } from 'vitest'
import {
  AuthFlowError,
  getAuthResponseError,
  toAuthFlowError,
} from './auth-errors'

const now = Date.UTC(2026, 10, 19, 10)

function responseError(status: number, data: unknown, retryAfter?: string) {
  const headers = new AxiosHeaders()
  if (retryAfter !== undefined) headers.set('Retry-After', retryAfter)
  return new AxiosError('Synthetic response', undefined, undefined, undefined, {
    status,
    data,
    headers,
    statusText: String(status),
    config: { headers: new AxiosHeaders() },
  })
}

describe('auth error policy', () => {
  it('accepts a success status in a valid JSON envelope', () => {
    expect(
      getAuthResponseError(
        { status: 200, data: { features: [] }, message: null },
        'check_session',
        true,
        'application/json',
      ),
    ).toBeUndefined()
  })

  it.each([
    [{ status: 401 }, 'application/json'],
    [{ status: 500 }, 'application/json'],
    [{ status: 200, detail: 'Session invalid' }, 'application/json'],
    [{ status: 200, title: 'Invalid session' }, 'application/json'],
    [{ status: 200, type: 'about:blank' }, 'application/json'],
    [{ status: 200, message: 'Invalid OTP' }, 'application/json'],
    [{ status: 200 }, 'application/problem+json'],
  ])(
    'rejects error signals even with success-shaped data: %j',
    (body, contentType) => {
      expect(
        getAuthResponseError(
          { ...body, data: { features: [] } },
          'check_session',
          true,
          contentType,
        ),
      ).toMatchObject({ code: 'invalid_response' })
    },
  )

  it.each([
    ['OTP expired', 'Invalid OTP'],
    ['Invalid OTP', 'OTP expired'],
    ['Invalid username or password', 'OTP expired'],
    ['Invalid OTP', 'Unrecognized result'],
  ])('uses the safe fallback for conflicting %s / %s', (message, detail) => {
    expect(
      toAuthFlowError(responseError(401, { message, detail }), 'verify').code,
    ).toBe('request_failed')
  })

  it('accepts two consistent signals and expiry aliases', () => {
    expect(
      toAuthFlowError(
        responseError(401, { message: ' Invalid OTP ', detail: 'Invalid OTP' }),
        'verify',
      ).code,
    ).toBe('invalid_otp')
    expect(
      toAuthFlowError(
        responseError(410, {
          message: 'OTP expired',
          detail: 'Challenge expired',
        }),
        'verify',
      ).code,
    ).toBe('challenge_expired')
  })

  it.each([
    [undefined, 60_000],
    ['1', 60_000],
    ['60', 60_000],
    ['120', 120_000],
    ['0', 60_000],
    ['-1', 60_000],
    ['1.5', 60_000],
    ['1e3', 60_000],
    ['invalid', 60_000],
    [new Date(now - 10_000).toUTCString(), 60_000],
    [new Date(now + 10_000).toUTCString(), 60_000],
    [new Date(now + 120_000).toUTCString(), 120_000],
  ])('applies the Retry-After policy for %s', (header, expected) => {
    expect(
      toAuthFlowError(
        responseError(429, '<html>limited</html>', header),
        'verify',
        now,
      ).retryAfterMs,
    ).toBe(expected)
  })

  it('keeps errors operation-specific and never displays a raw body', () => {
    const denied = responseError(401, {
      detail: 'Invalid username or password',
    })
    expect(toAuthFlowError(denied, 'login').code).toBe('invalid_credentials')
    expect(toAuthFlowError(denied, 'verify').code).toBe('request_failed')
    expect(
      toAuthFlowError(responseError(403, '<script>raw</script>'), 'send').code,
    ).toBe('unknown_delivery')
    expect(
      toAuthFlowError(responseError(503, 'raw backend details'), 'login')
        .message,
    ).not.toContain('raw backend details')
    expect(toAuthFlowError(new Error('offline'), 'login').code).toBe(
      'service_unavailable',
    )
    const known = new AuthFlowError('configuration')
    expect(toAuthFlowError(known, 'login')).toBe(known)
  })
})
