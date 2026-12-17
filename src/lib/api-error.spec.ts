import { AxiosError, AxiosHeaders } from 'axios'
import { describe, expect, it } from 'vitest'
import { getApiErrorStatus, getSafeApiErrorMessage } from './api-error'

function createAxiosError(
  status: number | undefined,
  data: unknown,
  message = 'Request failed',
) {
  const error = new AxiosError(
    message,
    'ERR_BAD_RESPONSE',
    undefined,
    undefined,
    {
      data,
      status: status ?? 500,
      statusText: 'Error',
      headers: new AxiosHeaders(),
      config: { headers: new AxiosHeaders() },
    },
  )
  if (status === undefined) {
    error.response = undefined
  }
  return error
}

describe('api-error', () => {
  it('extracts status from AxiosError and plain objects safely', () => {
    expect(getApiErrorStatus(null)).toBeNull()
    expect(getApiErrorStatus(createAxiosError(403, {}))).toBe(403)
    expect(getApiErrorStatus({ response: { status: 404 } })).toBe(404)
    expect(getApiErrorStatus({ status: 500 })).toBe(500)
    expect(getApiErrorStatus('unknown')).toBeNull()
  })

  it('masks 401 and HTML payloads while extracting safe detail/message strings', () => {
    const fallback = 'Unable to load records'

    expect(
      getSafeApiErrorMessage(
        createAxiosError(401, { detail: 'Token expired' }),
        fallback,
      ),
    ).toBe(fallback)
    expect(
      getSafeApiErrorMessage(
        createAxiosError(
          502,
          '<!doctype html><html><body>Bad Gateway</body></html>',
        ),
        fallback,
      ),
    ).toBe(fallback)
    expect(
      getSafeApiErrorMessage(
        createAxiosError(500, '  Service temporarily unavailable  '),
        fallback,
      ),
    ).toBe('Service temporarily unavailable')
    expect(
      getSafeApiErrorMessage(
        createAxiosError(400, {
          detail: '  Invalid role filter  ',
          message: 'Bad',
        }),
        fallback,
      ),
    ).toBe('Invalid role filter')
    expect(
      getSafeApiErrorMessage(
        createAxiosError(500, {
          detail: '<p>Error</p>',
          message: 'Upstream timeout',
        }),
        fallback,
      ),
    ).toBe('Upstream timeout')
    expect(getSafeApiErrorMessage(new Error('Network offline'), fallback)).toBe(
      'Network offline',
    )
    expect(
      getSafeApiErrorMessage(new Error('<html>oops</html>'), fallback),
    ).toBe(fallback)
    expect(getSafeApiErrorMessage(null, fallback)).toBe(fallback)
  })
})
