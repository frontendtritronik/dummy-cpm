import axios from 'axios'

export type AuthOperation =
  | 'login'
  | 'send'
  | 'verify'
  | 'check_session'
  | 'refresh'
  | 'profile'
  | 'logout'

export type AuthFlowErrorCode =
  | 'invalid_credentials'
  | 'invalid_otp'
  | 'challenge_expired'
  | 'rate_limited'
  | 'unknown_delivery'
  | 'email_unavailable'
  | 'unauthorized'
  | 'service_unavailable'
  | 'invalid_response'
  | 'configuration'
  | 'request_failed'

export class AuthFlowError extends Error {
  readonly code: AuthFlowErrorCode
  readonly status?: number
  readonly retryAfterMs?: number

  constructor(
    code: AuthFlowErrorCode,
    message: string = code,
    status?: number,
    retryAfterMs?: number,
  ) {
    super(message)
    this.name = 'AuthFlowError'
    this.code = code
    this.status = status
    this.retryAfterMs = retryAfterMs
  }
}

const errorMessageCodes = new Map<string, AuthFlowErrorCode>([
  ['Invalid username or password', 'invalid_credentials'],
  ['Invalid OTP', 'invalid_otp'],
  ['OTP expired', 'challenge_expired'],
  ['Challenge expired', 'challenge_expired'],
])

function readResponseMessages(data: unknown): string[] {
  if (!data || typeof data !== 'object') return []
  const record = data as Record<string, unknown>
  return [record.message, record.detail].flatMap((value) =>
    typeof value === 'string' && value.trim() ? [value.trim()] : [],
  )
}

function getResponseMessage(data: unknown): string | undefined {
  const messages = readResponseMessages(data)
  const first = messages[0]
  if (!first) return undefined
  const code = errorMessageCodes.get(first)
  return messages.every(
    (message) =>
      message === first ||
      (code !== undefined && errorMessageCodes.get(message) === code),
  )
    ? first
    : undefined
}

// A success-shaped body must not hide an error envelope or an ambiguous result.
export function getAuthResponseError(
  data: unknown,
  operation: AuthOperation,
  hasSuccessData: boolean,
  contentType: unknown,
): AuthFlowError | undefined {
  const record =
    data && typeof data === 'object'
      ? (data as Record<string, unknown>)
      : undefined
  const problemDetails =
    (typeof contentType === 'string' &&
      /^application\/problem\+json(?:\s*;|$)/i.test(contentType)) ||
    (record !== undefined &&
      (typeof record.detail === 'string' ||
        typeof record.title === 'string' ||
        typeof record.type === 'string' ||
        (typeof record.status === 'number' &&
          (record.status < 200 || record.status >= 300))))
  const messages = readResponseMessages(data)
  const message = getResponseMessage(data)
  const hasKnownError = messages.some((value) => errorMessageCodes.has(value))
  const conflicting = messages.length > 1 && message === undefined

  if (!problemDetails && !hasKnownError && !conflicting) return undefined
  if (
    !problemDetails &&
    !conflicting &&
    !hasSuccessData &&
    operation === 'verify' &&
    message === 'Invalid OTP'
  ) {
    return new AuthFlowError('invalid_otp', 'Invalid OTP', 200)
  }
  return new AuthFlowError(
    operation === 'send' ? 'unknown_delivery' : 'invalid_response',
    'The authentication response was ambiguous or invalid.',
    200,
  )
}

function getRetryAfterMs(headers: unknown, now: number): number | undefined {
  if (!headers || typeof headers !== 'object') return undefined

  const headerRecord = headers as Record<string, unknown> & {
    get?: (name: string) => unknown
  }
  const raw =
    headerRecord.get?.('retry-after') ??
    headerRecord['retry-after'] ??
    headerRecord['Retry-After']

  if (typeof raw !== 'string' && typeof raw !== 'number') return undefined
  const value = String(raw).trim()
  if (!value) return undefined

  if (/^\d+$/.test(value)) {
    const milliseconds = Number(value) * 1000
    return milliseconds > 0 && Number.isSafeInteger(milliseconds)
      ? milliseconds
      : undefined
  }
  // Only accept a real HTTP-date, not Date.parse's numeric/relative shortcuts.
  const date = Date.parse(value)
  return Number.isFinite(date) &&
    date > now &&
    new Date(date).toUTCString() === value
    ? date - now
    : undefined
}

export function toAuthFlowError(
  error: unknown,
  operation: AuthOperation,
  now = Date.now(),
): AuthFlowError {
  if (error instanceof AuthFlowError) return error

  const response = axios.isAxiosError(error) ? error.response : undefined
  const status = response?.status
  const message = getResponseMessage(response?.data)
  const retryAfterMs = getRetryAfterMs(response?.headers, now)

  if (status === 429) {
    return new AuthFlowError(
      'rate_limited',
      'Too many attempts',
      status,
      Math.max(60_000, retryAfterMs ?? 60_000),
    )
  }

  if (
    [400, 401, 410].includes(status ?? 0) &&
    (message === 'OTP expired' || message === 'Challenge expired')
  ) {
    return new AuthFlowError('challenge_expired', message, status)
  }

  if (
    operation === 'login' &&
    [400, 401].includes(status ?? 0) &&
    message === 'Invalid username or password'
  ) {
    return new AuthFlowError('invalid_credentials', message, status)
  }

  if (
    operation === 'verify' &&
    [400, 401].includes(status ?? 0) &&
    message === 'Invalid OTP'
  ) {
    return new AuthFlowError('invalid_otp', message, status)
  }

  if (
    (operation === 'check_session' ||
      operation === 'refresh' ||
      operation === 'profile') &&
    status === 401
  ) {
    return new AuthFlowError(
      'unauthorized',
      message ?? 'Authentication session expired or invalid.',
      status,
    )
  }

  if (!response || (status !== undefined && status >= 500)) {
    return new AuthFlowError(
      'service_unavailable',
      'Authentication service is unavailable.',
      status,
    )
  }

  if (operation === 'send') {
    return new AuthFlowError(
      'unknown_delivery',
      'The OTP delivery result could not be confirmed.',
      status,
    )
  }

  return new AuthFlowError(
    'request_failed',
    'The authentication request failed.',
    status,
  )
}
