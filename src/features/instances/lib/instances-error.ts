import {
  type ObservabilityFieldErrorDTO,
  type ProblemFieldErrorsResult,
  resolveProblemFieldErrors,
} from '@/lib/observability-problem'

const API_TO_FILTER_FIELD_MAP = {
  jobNameContains: 'jobNameContains',
  runStatus: 'runStatus',
  triggeringUserNameContains: 'triggeringUserNameContains',
  startedAtStart: 'startTimeRange',
  startedAtEnd: 'startTimeRange',
} as const satisfies Record<string, MonitoringFilterFieldKey>

export type MonitoringFilterFieldKey =
  | 'jobNameContains'
  | 'runStatus'
  | 'triggeringUserNameContains'
  | 'startTimeRange'

export type MonitoringFilterApplyErrors =
  ProblemFieldErrorsResult<MonitoringFilterFieldKey>

/**
 * Maps HTTP 400 `errors[].field` entries from the Instance List API to filter dialog field keys.
 */
export function resolveMonitoringFilterApplyErrors(
  error: unknown,
  fallbackBannerMessage: string,
  translateFieldError?: (
    entry: ObservabilityFieldErrorDTO,
  ) => string | undefined,
): MonitoringFilterApplyErrors {
  return resolveProblemFieldErrors(
    error,
    API_TO_FILTER_FIELD_MAP,
    fallbackBannerMessage,
    translateFieldError,
  )
}
