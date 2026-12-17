import { AxiosError, AxiosHeaders } from 'axios'
import { describe, expect, it } from 'vitest'
import { resolveMonitoringFilterApplyErrors } from './instances-error'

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

describe('instances-error', () => {
  it('maps recognized 400 errors[].field entries to instance filter field keys', () => {
    const error = makeAxiosError(400, {
      status: 400,
      code: 'BAD_REQUEST',
      errors: [
        {
          field: 'startedAtStart',
          code: 'INVALID_RANGE',
          message: 'startedAtStart must be <= startedAtEnd',
        },
        {
          field: 'triggeringUserNameContains',
          code: 'INVALID_VALUE',
          message: 'Triggering user filter is invalid',
        },
        {
          field: 'ownerNameContains',
          code: 'INVALID_VALUE',
          message: 'Belongs to the Job List filter',
        },
      ],
    })

    const resolved = resolveMonitoringFilterApplyErrors(
      error,
      'Unable to apply filters. Please try again.',
      (entry) =>
        entry.code === 'INVALID_RANGE'
          ? 'Start date & time must be on or before end date & time.'
          : undefined,
    )

    expect(resolved).toEqual({
      bannerMessage: 'Unable to apply filters. Please try again.',
      fieldErrors: {
        startTimeRange:
          'Start date & time must be on or before end date & time.',
        triggeringUserNameContains: 'Triggering user filter is invalid',
      },
    })
  })
})
