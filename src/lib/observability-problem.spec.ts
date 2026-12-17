import { AxiosError, AxiosHeaders } from 'axios'
import { describe, expect, it } from 'vitest'
import {
  getProblemDetailsPayload,
  isForbiddenApiError,
  isNotFoundApiError,
  isUnauthorizedApiError,
  isValidFieldErrorEntry,
  resolveProblemFieldErrors,
} from './observability-problem'

function makeAxiosError(status: number, data: unknown): AxiosError {
  return new AxiosError(
    `Request failed with status ${status}`,
    'ERR_BAD_REQUEST',
    undefined,
    undefined,
    {
      status,
      statusText: String(status),
      headers: new AxiosHeaders(),
      config: { headers: new AxiosHeaders() },
      data,
    },
  )
}

const FIELD_MAP = {
  ownerNameContains: 'owner',
  nextRunAtStart: 'range',
} as const

describe('observability-problem', () => {
  it('detects 401 HTML gateway errors, 403 forbidden and 404 not found', () => {
    const html401 = makeAxiosError(
      401,
      '<!DOCTYPE html><html><body>Unauthorized</body></html>',
    )
    expect(isUnauthorizedApiError(html401)).toBe(true)
    expect(isForbiddenApiError(html401)).toBe(false)
    expect(getProblemDetailsPayload(html401)).toBeNull()

    const forbidden403 = makeAxiosError(403, { status: 403, code: 'FORBIDDEN' })
    expect(isForbiddenApiError(forbidden403)).toBe(true)
    expect(isNotFoundApiError(makeAxiosError(404, { status: 404 }))).toBe(true)
  })

  it('reads problem details from non-Axios errors carrying a response object', () => {
    const error = { response: { data: { status: 400, code: 'BAD_REQUEST' } } }
    expect(getProblemDetailsPayload(error)).toEqual({
      status: 400,
      code: 'BAD_REQUEST',
    })
    expect(getProblemDetailsPayload({ response: { data: ['x'] } })).toBeNull()
  })

  it('validates field error entries', () => {
    expect(
      isValidFieldErrorEntry({ field: 'a', code: 'X', message: 'Invalid' }),
    ).toBe(true)
    expect(isValidFieldErrorEntry({ field: ' ', message: 'Invalid' })).toBe(
      false,
    )
    expect(isValidFieldErrorEntry(null)).toBe(false)
  })

  it('maps only 400 field errors listed in the field map, keeping the first message per key', () => {
    const error = makeAxiosError(400, {
      status: 400,
      errors: [
        { field: 'nextRunAtStart', code: 'INVALID_RANGE', message: 'First' },
        { field: 'nextRunAtStart', code: 'INVALID_RANGE', message: 'Second' },
        { field: 'toString', code: 'X', message: 'Prototype key' },
        { field: 'unknownField', code: 'X', message: 'Ignored' },
        { field: 'ownerNameContains', code: 'X', message: '' },
      ],
    })

    expect(resolveProblemFieldErrors(error, FIELD_MAP, 'Fallback')).toEqual({
      bannerMessage: 'Fallback',
      fieldErrors: { range: 'First' },
    })
    expect(
      resolveProblemFieldErrors(makeAxiosError(500, {}), FIELD_MAP, 'Fallback'),
    ).toEqual({ bannerMessage: 'Fallback', fieldErrors: {} })
  })
})
