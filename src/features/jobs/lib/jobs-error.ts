import { isAxiosError } from 'axios'
import { getApiErrorStatus, getSafeApiErrorMessage } from '@/lib/api-error'
import {
  getProblemDetailsPayload,
  isValidFieldErrorEntry,
  type ObservabilityFieldErrorDTO,
  type ProblemFieldErrorsResult,
  resolveProblemFieldErrors,
} from '@/lib/observability-problem'
import { nonEmptyString } from '@/lib/utils'

const API_TO_FILTER_FIELD_MAP = {
  ownerNameContains: 'ownerNameContains',
  scheduleStatus: 'scheduleStatus',
  nextRunAtStart: 'nextRunRange',
  nextRunAtEnd: 'nextRunRange',
} as const satisfies Record<string, MonitoringFilterFieldKey>

export type MonitoringFilterFieldKey =
  'ownerNameContains' | 'scheduleStatus' | 'nextRunRange'

export type MonitoringFilterApplyErrors =
  ProblemFieldErrorsResult<MonitoringFilterFieldKey>

/**
 * Maps HTTP 400 `errors[].field` entries from the Job List API to filter dialog field keys.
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

export type JobConfigurationFieldKey = 'jobName' | 'description' | 'tags'

export type MonitoringJobSaveErrorResolution =
  | { kind: 'unauthorized' }
  | { kind: 'forbidden'; bannerMessage: string }
  | { kind: 'not_found'; bannerMessage: string }
  | { kind: 'conflict'; bannerMessage: string }
  | {
      kind: 'validation'
      fieldErrors: Partial<Record<JobConfigurationFieldKey, string>>
      bannerMessage?: string
    }
  | {
      kind: 'generic'
      bannerMessage: string
      isCommitOutcomeUnknown: boolean
    }

export interface MonitoringJobSaveErrorMessages {
  generic: string
  forbiddenEdit: string
  notFound: string
  conflict: string
}

function mapJobConfigurationApiField(
  rawField: string,
): JobConfigurationFieldKey | null {
  const trimmed = rawField.trim()
  if (trimmed === 'jobName') return 'jobName'
  if (trimmed === 'description') return 'description'
  if (trimmed === 'tags' || /^tags\[\d+\]$/.test(trimmed)) return 'tags'
  return null
}

function isUnknownCommitTransportError(
  error: unknown,
  status: number | null | undefined,
): boolean {
  if (status === 502 || status === 503 || status === 504) {
    return true
  }
  if (!isAxiosError(error)) {
    return false
  }
  if (!error.response) {
    return true
  }
  return error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT'
}

function extractJobConfigurationFieldErrors(
  error: unknown,
  fallbackMessage: string,
  translateFieldError?: (
    field: JobConfigurationFieldKey,
    entry: ObservabilityFieldErrorDTO,
  ) => string | undefined,
): Partial<Record<JobConfigurationFieldKey, string>> {
  const problem = getProblemDetailsPayload(error)
  const rawErrors = Array.isArray(problem?.errors) ? problem.errors : []
  const fieldErrors: Partial<Record<JobConfigurationFieldKey, string>> = {}

  for (const item of rawErrors) {
    if (!isValidFieldErrorEntry(item)) continue
    const mappedKey = mapJobConfigurationApiField(item.field)
    if (!mappedKey || fieldErrors[mappedKey]) continue

    const localized = translateFieldError?.(mappedKey, item)
    const safeServerMessage = getSafeApiErrorMessage(
      new Error(item.message),
      fallbackMessage,
    )
    fieldErrors[mappedKey] = nonEmptyString(localized) ?? safeServerMessage
  }

  return fieldErrors
}

export function resolveMonitoringJobSaveError(
  error: unknown,
  messages: MonitoringJobSaveErrorMessages,
  translateFieldError?: (
    field: JobConfigurationFieldKey,
    entry: ObservabilityFieldErrorDTO,
  ) => string | undefined,
): MonitoringJobSaveErrorResolution {
  const status = getApiErrorStatus(error)

  if (status === 401) return { kind: 'unauthorized' }
  if (status === 403) {
    return { kind: 'forbidden', bannerMessage: messages.forbiddenEdit }
  }
  if (status === 404) {
    return { kind: 'not_found', bannerMessage: messages.notFound }
  }
  if (status === 409) {
    return { kind: 'conflict', bannerMessage: messages.conflict }
  }

  if (status === 422 || status === 400) {
    const fieldErrors = extractJobConfigurationFieldErrors(
      error,
      messages.generic,
      translateFieldError,
    )
    if (Object.keys(fieldErrors).length > 0) {
      return { kind: 'validation', fieldErrors }
    }
    return {
      kind: 'generic',
      bannerMessage: messages.generic,
      isCommitOutcomeUnknown: false,
    }
  }

  return {
    kind: 'generic',
    bannerMessage: messages.generic,
    isCommitOutcomeUnknown: isUnknownCommitTransportError(error, status),
  }
}
