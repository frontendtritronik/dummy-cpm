import { AxiosError, AxiosHeaders } from 'axios'
import { describe, expect, it } from 'vitest'
import {
  resolveMonitoringFilterApplyErrors,
  resolveMonitoringJobSaveError,
} from './jobs-error'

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

describe('jobs-error', () => {
  it('maps recognized 400 errors[].field entries to filter field keys with localized messages', () => {
    const error = makeAxiosError(400, {
      type: '/validation-error',
      title: 'Bad Request',
      status: 400,
      detail: 'Invalid filter parameters',
      instance: '/api/v1/observability/jobs',
      code: 'BAD_REQUEST',
      meta: {
        timestamp: '2026-11-27T01:00:00Z',
        requestId: '91850efb-a495-46fd-a368-fbd93eb8be4a',
      },
      errors: [
        {
          field: 'nextRunAtStart',
          code: 'INVALID_RANGE',
          message: 'nextRunAtStart must be <= nextRunAtEnd',
        },
        {
          field: 'ownerNameContains',
          code: 'INVALID_VALUE',
          message: 'Owner filter is invalid',
        },
        {
          field: 'unknownField',
          code: 'INVALID',
          message: 'Should be ignored',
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
        nextRunRange: 'Start date & time must be on or before end date & time.',
        ownerNameContains: 'Owner filter is invalid',
      },
    })
  })

  it('ignores instance filter fields and non-400 HTML gateway errors', () => {
    const instanceField400 = makeAxiosError(400, {
      status: 400,
      errors: [
        {
          field: 'jobNameContains',
          code: 'INVALID_VALUE',
          message: 'Belongs to the Instance List filter',
        },
      ],
    })
    expect(
      resolveMonitoringFilterApplyErrors(
        instanceField400,
        'Unable to apply filters. Please try again.',
      ).fieldErrors,
    ).toEqual({})

    const html401 = makeAxiosError(
      401,
      '<!DOCTYPE html><html><body>Unauthorized</body></html>',
    )
    expect(
      resolveMonitoringFilterApplyErrors(
        html401,
        'Unable to apply filters. Please try again.',
      ),
    ).toEqual({
      bannerMessage: 'Unable to apply filters. Please try again.',
      fieldErrors: {},
    })
  })

  it('resolves PATCH 422/400 field errors, 409/403/404, and unknown-commit timeouts', () => {
    const messages = {
      generic: 'Failed to save changes. Please try again.',
      forbiddenEdit: 'You no longer have permission to edit this job.',
      notFound: 'This job is no longer available.',
      conflict:
        'Job configuration changed. Review the latest values before saving again.',
    }

    const err422 = makeAxiosError(422, {
      status: 422,
      code: 'VALIDATION_FAILED',
      errors: [
        { field: 'jobName', code: 'REQUIRED', message: 'Enter job name' },
        { field: 'tags[1]', code: 'DUPLICATE', message: 'Duplicate tag' },
      ],
    })
    expect(
      resolveMonitoringJobSaveError(err422, messages, (field, entry) =>
        field === 'jobName' && entry.code === 'REQUIRED'
          ? 'Enter a job name.'
          : undefined,
      ),
    ).toEqual({
      kind: 'validation',
      fieldErrors: {
        jobName: 'Enter a job name.',
        tags: 'Duplicate tag',
      },
    })

    expect(
      resolveMonitoringJobSaveError(makeAxiosError(409, {}), messages),
    ).toEqual({
      kind: 'conflict',
      bannerMessage: messages.conflict,
    })

    expect(
      resolveMonitoringJobSaveError(makeAxiosError(403, {}), messages),
    ).toEqual({
      kind: 'forbidden',
      bannerMessage: messages.forbiddenEdit,
    })

    expect(
      resolveMonitoringJobSaveError(makeAxiosError(404, {}), messages),
    ).toEqual({
      kind: 'not_found',
      bannerMessage: messages.notFound,
    })

    const timeoutErr = new AxiosError(
      'timeout of 5000ms exceeded',
      'ECONNABORTED',
    )
    expect(resolveMonitoringJobSaveError(timeoutErr, messages)).toEqual({
      kind: 'generic',
      bannerMessage: messages.generic,
      isCommitOutcomeUnknown: true,
    })

    expect(
      resolveMonitoringJobSaveError(makeAxiosError(500, {}), messages),
    ).toEqual({
      kind: 'generic',
      bannerMessage: messages.generic,
      isCommitOutcomeUnknown: false,
    })
  })
})
