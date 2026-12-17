import { AxiosError, AxiosHeaders } from 'axios'
import { describe, expect, it } from 'vitest'
import {
  extractUserFieldErrors,
  getUserApiErrorMessage,
  isTimeoutUserApiError,
  isUnauthorizedUserApiError,
} from './user-error'

function makeAxiosError(
  status: number,
  data: unknown,
  message = 'Request failed',
) {
  const headers = new AxiosHeaders()
  return new AxiosError(message, 'ERR_BAD_REQUEST', undefined, undefined, {
    status,
    statusText: String(status),
    headers,
    config: { headers },
    data,
  })
}

describe('user-error', () => {
  it('maps recognized HTTP 400 invalidParams fields (including role -> roleId) and ignores unknown or HTML messages', () => {
    const error = makeAxiosError(400, {
      type: '/validation-error',
      title: 'Bad Request',
      status: 400,
      detail: 'Invalid input',
      invalidParams: [
        { field: 'fullName', message: 'Field is required' },
        { field: 'role', message: 'Role does not exist' },
        { field: 'email', message: '<b>HTML error</b>' },
        { field: 'unrecognizedField', message: 'Should be ignored' },
      ],
    })

    expect(extractUserFieldErrors(error)).toEqual([
      { field: 'fullName', message: 'Field is required' },
      { field: 'roleId', message: 'Role does not exist' },
    ])
    expect(getUserApiErrorMessage(error, 'Fallback')).toBe('Invalid input')
  })

  it('detects 401 and strips raw HTML gateway error bodies to fallback', () => {
    const html401 = makeAxiosError(
      401,
      '<html><body>401 Unauthorized</body></html>',
      'Request failed with status code 401',
    )
    expect(isUnauthorizedUserApiError(html401)).toBe(true)
    expect(getUserApiErrorMessage(html401, 'Fallback error')).toBe(
      'Fallback error',
    )

    const html502 = makeAxiosError(
      502,
      '<!DOCTYPE html><html>Bad Gateway</html>',
      'Request failed with status code 502',
    )
    expect(isUnauthorizedUserApiError(html502)).toBe(false)
    expect(getUserApiErrorMessage(html502, 'Fallback error')).toBe(
      'Fallback error',
    )
  })

  it('detects timeout errors across HTTP 408/504, Axios timeout codes, and TimeoutError without matching ordinary HTTP failures', () => {
    expect(
      isTimeoutUserApiError(
        new AxiosError('timeout of 15000ms exceeded', 'ECONNABORTED'),
      ),
    ).toBe(true)
    expect(isTimeoutUserApiError(makeAxiosError(504, null))).toBe(true)
    expect(isTimeoutUserApiError(makeAxiosError(408, null))).toBe(true)
    expect(
      isTimeoutUserApiError(
        Object.assign(new Error('Aborted'), { name: 'TimeoutError' }),
      ),
    ).toBe(true)
    expect(isTimeoutUserApiError(makeAxiosError(500, { detail: 'Boom' }))).toBe(
      false,
    )
    expect(isTimeoutUserApiError(makeAxiosError(400, { detail: 'Bad' }))).toBe(
      false,
    )
  })
})
