export type TimestampDisplayMode = 'table' | 'detail'

/**
 * Formats an ISO 8601 timestamp using the active app locale and the browser's local timezone.
 * Returns `fallback` when the input is null, empty, or invalid.
 */
export function formatTimestamp(
  isoValue: string | null | undefined,
  mode: TimestampDisplayMode,
  locale = 'en',
  fallback = '—',
): string {
  if (!isoValue) return fallback
  const parsed = new Date(isoValue)
  if (Number.isNaN(parsed.getTime())) return fallback

  if (mode === 'table') {
    return new Intl.DateTimeFormat(
      locale.startsWith('id') ? 'id-ID' : 'en-US',
      {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      },
    ).format(parsed)
  }

  return new Intl.DateTimeFormat(locale.startsWith('id') ? 'id-ID' : 'en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(parsed)
}
