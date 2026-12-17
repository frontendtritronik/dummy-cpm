import { isAxiosError } from 'axios'
import { getApiErrorStatus, getSafeApiErrorMessage } from '@/lib/api-error'
import type { UserProblemDetailsDTO } from '../types/api.type'
import type { UserFormValues } from '../types/domain.type'

export type UserFormErrorField = keyof UserFormValues

export interface UserFieldErrorItem {
  field: UserFormErrorField
  message: string
}

const RECOGNIZED_INVALID_PARAM_FIELDS: Record<string, UserFormErrorField> = {
  username: 'username',
  loginMethod: 'loginMethod',
  login_method: 'loginMethod',
  role: 'roleId',
  roleId: 'roleId',
  role_id: 'roleId',
  fullName: 'fullName',
  full_name: 'fullName',
  email: 'email',
  phone: 'phone',
  organization: 'organization',
  department: 'department',
  position: 'position',
}

function toSafeText(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed) return null
  const sanitized = getSafeApiErrorMessage(new Error(trimmed), '')
  return sanitized.length > 0 ? sanitized : null
}

export function getUserApiErrorData(
  error: unknown,
): UserProblemDetailsDTO | null {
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

  return responseData as UserProblemDetailsDTO
}

export function isUnauthorizedUserApiError(error: unknown): boolean {
  return getApiErrorStatus(error) === 401
}

export function isTimeoutUserApiError(error: unknown): boolean {
  const status = getApiErrorStatus(error)
  if (status === 408 || status === 504) {
    return true
  }

  if (isAxiosError(error)) {
    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
      return true
    }
    return /\b(?:timeout|timed out)\b/i.test(error.message)
  }

  if (error && typeof error === 'object') {
    const record = error as {
      code?: unknown
      name?: unknown
      message?: unknown
    }
    if (record.code === 'ECONNABORTED' || record.code === 'ETIMEDOUT') {
      return true
    }
    if (record.name === 'TimeoutError') {
      return true
    }
    if (
      typeof record.message === 'string' &&
      /\b(?:timeout|timed out)\b/i.test(record.message)
    ) {
      return true
    }
  }

  return false
}

export function extractUserFieldErrors(error: unknown): UserFieldErrorItem[] {
  if (getApiErrorStatus(error) !== 400) {
    return []
  }

  const data = getUserApiErrorData(error)
  if (!data || !Array.isArray(data.invalidParams)) {
    return []
  }

  const seenFields = new Set<UserFormErrorField>()
  const result: UserFieldErrorItem[] = []

  for (const param of data.invalidParams) {
    if (!param || typeof param !== 'object') continue
    const rawField = typeof param.field === 'string' ? param.field.trim() : ''
    const mappedField = RECOGNIZED_INVALID_PARAM_FIELDS[rawField]
    if (!mappedField || seenFields.has(mappedField)) {
      continue
    }
    const safeMessage = toSafeText(param.message)
    if (!safeMessage) {
      continue
    }
    seenFields.add(mappedField)
    result.push({
      field: mappedField,
      message: safeMessage,
    })
  }

  return result
}

export function getUserApiErrorMessage(
  error: unknown,
  fallback: string,
): string {
  if (isUnauthorizedUserApiError(error)) {
    return fallback
  }

  const data = getUserApiErrorData(error)
  const problemMessage =
    toSafeText(data?.detail) ??
    toSafeText(data?.message) ??
    toSafeText(data?.title)

  if (problemMessage) {
    return problemMessage
  }

  if (
    error instanceof Error &&
    /^Request failed with status code \d+$/i.test(error.message.trim())
  ) {
    return fallback
  }

  return getSafeApiErrorMessage(error, fallback)
}
