import { isAxiosError } from 'axios'
import { getApiErrorStatus, getSafeApiErrorMessage } from '@/lib/api-error'
import type { RoleProblemDetailsDTO } from '../types/api.type'

const DUPLICATE_ROLE_NAME_PATTERNS: readonly RegExp[] = [
  /already\s+exists/i,
  /duplicate/i,
  /role\s+name\s+(?:is\s+)?(?:already\s+)?taken/i,
  /nama\s+(?:peran\s+|role\s+)?sudah\s+(?:ada|digunakan)/i,
]

const DUPLICATE_ROLE_CODE_PATTERN =
  /(?:DUPLICATE|ALREADY_EXISTS|ROLE_EXISTS|ROLE_NAME_EXISTS)/i

function toTrimmedString(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

export function getRoleApiErrorData(
  error: unknown,
): RoleProblemDetailsDTO | null {
  if (!error || typeof error !== 'object') return null

  const responseData = isAxiosError(error)
    ? error.response?.data
    : (error as { response?: { data?: unknown } }).response?.data

  if (
    !responseData ||
    typeof responseData !== 'object' ||
    Array.isArray(responseData)
  ) {
    return null
  }

  return responseData as RoleProblemDetailsDTO
}

export function isDuplicateRoleNameError(error: unknown): boolean {
  const status = getApiErrorStatus(error)
  if (status !== 400) {
    return false
  }

  const data = getRoleApiErrorData(error)
  if (!data) {
    return false
  }

  const code =
    typeof data.code === 'string' || typeof data.code === 'number'
      ? String(data.code).trim()
      : ''
  if (code && DUPLICATE_ROLE_CODE_PATTERN.test(code)) {
    return true
  }

  const candidateTexts = [
    toTrimmedString(data.detail),
    toTrimmedString(data.title),
    toTrimmedString(data.message),
  ].filter((item): item is string => Boolean(item))

  return candidateTexts.some((text) =>
    DUPLICATE_ROLE_NAME_PATTERNS.some((pattern) => pattern.test(text)),
  )
}

export function getRoleApiErrorMessage(
  error: unknown,
  fallback: string,
): string {
  if (getApiErrorStatus(error) === 401) {
    return fallback
  }

  const data = getRoleApiErrorData(error)
  const problemMessage =
    toTrimmedString(data?.detail) ??
    toTrimmedString(data?.message) ??
    toTrimmedString(data?.title)

  if (problemMessage) {
    return getSafeApiErrorMessage(new Error(problemMessage), fallback)
  }

  if (
    error instanceof Error &&
    /^Request failed with status code \d+$/i.test(error.message.trim())
  ) {
    return fallback
  }

  return getSafeApiErrorMessage(error, fallback)
}
