import { isAxiosError } from 'axios'
import { getApiErrorStatus, getSafeApiErrorMessage } from '@/lib/api-error'
import { nonEmptyString } from './utils'

export interface ObservabilityMetaDTO {
  timestamp: string
  requestId: string
}

export interface ObservabilityFieldErrorDTO {
  field: string
  code: string
  message: string
}

export interface ObservabilityProblemDTO {
  type: string
  title: string
  status: number
  detail: string
  instance: string
  code: string
  meta: ObservabilityMetaDTO
  errors?: ObservabilityFieldErrorDTO[]
}

export interface ProblemFieldErrorsResult<TFieldKey extends string> {
  bannerMessage: string
  fieldErrors: Partial<Record<TFieldKey, string>>
}

export function getProblemDetailsPayload(
  error: unknown,
): Partial<ObservabilityProblemDTO> | null {
  if (!isAxiosError(error)) {
    if (error && typeof error === 'object' && 'response' in error) {
      const response = (error as { response?: { data?: unknown } }).response
      if (
        response?.data &&
        typeof response.data === 'object' &&
        !Array.isArray(response.data)
      ) {
        return response.data as Partial<ObservabilityProblemDTO>
      }
    }
    return null
  }

  const data = error.response?.data
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    return data as Partial<ObservabilityProblemDTO>
  }
  return null
}

export function isValidFieldErrorEntry(
  entry: unknown,
): entry is ObservabilityFieldErrorDTO {
  if (!entry || typeof entry !== 'object') return false
  const record = entry as Partial<ObservabilityFieldErrorDTO>
  return (
    typeof record.field === 'string' &&
    record.field.trim().length > 0 &&
    typeof record.message === 'string' &&
    record.message.trim().length > 0
  )
}

export function isUnauthorizedApiError(error: unknown): boolean {
  return getApiErrorStatus(error) === 401
}

export function isForbiddenApiError(error: unknown): boolean {
  return getApiErrorStatus(error) === 403
}

export function isNotFoundApiError(error: unknown): boolean {
  return getApiErrorStatus(error) === 404
}

/**
 * Extracts recognized HTTP 400 `errors[].field` entries into UI field keys
 * while filtering raw HTML (e.g. non-JSON 401 gateway pages) and keeping a localized banner.
 * `fieldMap` maps API field names to the consumer's field keys; unknown fields are ignored.
 */
export function resolveProblemFieldErrors<TFieldKey extends string>(
  error: unknown,
  fieldMap: Readonly<Record<string, TFieldKey>>,
  fallbackBannerMessage: string,
  translateFieldError?: (
    entry: ObservabilityFieldErrorDTO,
  ) => string | undefined,
): ProblemFieldErrorsResult<TFieldKey> {
  const status = getApiErrorStatus(error)
  const fieldErrors: Partial<Record<TFieldKey, string>> = {}

  if (status === 400) {
    const problem = getProblemDetailsPayload(error)
    const rawErrors = Array.isArray(problem?.errors) ? problem.errors : []

    for (const item of rawErrors) {
      if (!isValidFieldErrorEntry(item)) continue
      const field = item.field.trim()
      if (!Object.hasOwn(fieldMap, field)) continue
      const mappedKey = fieldMap[field]
      if (fieldErrors[mappedKey]) continue

      const localizedMessage = translateFieldError?.(item)
      const safeServerMessage = getSafeApiErrorMessage(
        new Error(item.message),
        fallbackBannerMessage,
      )
      fieldErrors[mappedKey] =
        nonEmptyString(localizedMessage) ?? safeServerMessage
    }
  }

  return {
    bannerMessage: fallbackBannerMessage,
    fieldErrors,
  }
}
