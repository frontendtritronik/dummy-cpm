export const GMT7_TIME_ZONE = 'Asia/Jakarta'
export const GMT7_OFFSET_MS = 7 * 60 * 60 * 1000
export const GMT7_TIME_SUFFIX = 'GMT+7'

export interface FormattedGmt7Timestamp {
  dateText: string
  timeText: string
  fullText: string
}

export interface Gmt7DateTimeParts {
  year: number
  month: number
  day: number
  hours: number
  minutes: number
  seconds: number
}

function getTimePartMap(
  date: Date,
  locale: string,
): Record<Intl.DateTimeFormatPartTypes, string> {
  const formatter = new Intl.DateTimeFormat(locale, {
    timeZone: GMT7_TIME_ZONE,
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    hourCycle: 'h23',
  })

  const map = {} as Record<Intl.DateTimeFormatPartTypes, string>
  for (const part of formatter.formatToParts(date)) {
    map[part.type] = part.value
  }
  return map
}

/**
 * Formats an ISO 8601 timestamp strictly in `Asia/Jakarta` (GMT+7) into separate
 * date and `HH:mm:ss GMT+7` time lines. Returns `null` when nullish or invalid.
 */
export function formatGmt7Timestamp(
  isoValue: string | null | undefined,
  locale = 'en',
): FormattedGmt7Timestamp | null {
  if (!isoValue) return null
  const parsed = new Date(isoValue)
  if (Number.isNaN(parsed.getTime())) return null

  const isIndonesian = locale.startsWith('id')
  const parts = getTimePartMap(parsed, isIndonesian ? 'id-ID' : 'en-US')

  const dateText = isIndonesian
    ? `${parts.day} ${parts.month} ${parts.year}`
    : `${parts.month} ${parts.day}, ${parts.year}`
  const timeText = `${parts.hour}:${parts.minute}:${parts.second} ${GMT7_TIME_SUFFIX}`

  return {
    dateText,
    timeText,
    fullText: `${dateText} ${timeText}`,
  }
}

/**
 * Converts GMT+7 wall-clock date/time components into UTC epoch milliseconds.
 */
export function gmt7DateTimePartsToEpochMs(parts: Gmt7DateTimeParts): number {
  return (
    Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hours,
      parts.minutes,
      parts.seconds,
      0,
    ) - GMT7_OFFSET_MS
  )
}

/**
 * Converts UTC epoch milliseconds into GMT+7 wall-clock date/time components.
 */
export function epochMsToGmt7DateTimeParts(
  epochMs: number,
): Gmt7DateTimeParts | null {
  if (!Number.isFinite(epochMs)) return null
  const shifted = new Date(epochMs + GMT7_OFFSET_MS)
  if (Number.isNaN(shifted.getTime())) return null

  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hours: shifted.getUTCHours(),
    minutes: shifted.getUTCMinutes(),
    seconds: shifted.getUTCSeconds(),
  }
}
