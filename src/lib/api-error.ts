import { isAxiosError } from 'axios'

export function getApiErrorStatus(error: unknown): number | null {
  if (!error) return null
  if (isAxiosError(error)) {
    if (typeof error.response?.status === 'number') {
      return error.response.status
    }
    return typeof error.status === 'number' ? error.status : null
  }
  if (typeof error === 'object') {
    const record = error as {
      status?: unknown
      response?: { status?: unknown }
    }
    if (typeof record.response?.status === 'number') {
      return record.response.status
    }
    if (typeof record.status === 'number') {
      return record.status
    }
  }
  return null
}

const HTML_TAG_PATTERN = /<\/?[a-z][\s\S]*>/i

function looksLikeHtml(value: string): boolean {
  const trimmed = value.trim()
  return (
    trimmed.startsWith('<!') ||
    trimmed.startsWith('<html') ||
    HTML_TAG_PATTERN.test(trimmed)
  )
}

function pickNonHtmlText(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed || looksLikeHtml(trimmed)) return null
  return trimmed
}

function extractAxiosErrorMessage(error: unknown, fallback: string): string {
  if (!isAxiosError(error)) return fallback

  const responseData = error.response?.data as
    { detail?: unknown; message?: unknown } | string | undefined

  if (typeof responseData === 'string') {
    return pickNonHtmlText(responseData) ?? fallback
  }

  if (responseData && typeof responseData === 'object') {
    const structuredMessage =
      pickNonHtmlText(responseData.detail) ??
      pickNonHtmlText(responseData.message)
    if (structuredMessage) {
      return structuredMessage
    }
  }

  return pickNonHtmlText(error.message) ?? fallback
}

/**
 * Extracts a safe user-facing error message without surfacing raw HTML payloads
 * (such as non-JSON HTTP 401 gateway responses).
 */
export function getSafeApiErrorMessage(
  error: unknown,
  fallback: string,
): string {
  if (getApiErrorStatus(error) === 401) {
    return fallback
  }

  if (isAxiosError(error)) {
    return extractAxiosErrorMessage(error, fallback)
  }

  if (error instanceof Error) {
    return pickNonHtmlText(error.message) ?? fallback
  }

  return fallback
}
