import { describe, expect, it } from 'vitest'
import {
  epochMsToGmt7DateTimeParts,
  formatGmt7Timestamp,
  gmt7DateTimePartsToEpochMs,
} from './format-gmt7-timestamp'

describe('formatGmt7Timestamp', () => {
  it('converts UTC midnight rollover 2026-11-26T17:00:00Z to 27 Nov 2026 00:00:00 GMT+7', () => {
    expect(formatGmt7Timestamp('2026-11-26T17:00:00Z', 'en')).toEqual({
      dateText: 'Nov 27, 2026',
      timeText: '00:00:00 GMT+7',
      fullText: 'Nov 27, 2026 00:00:00 GMT+7',
    })

    expect(formatGmt7Timestamp('2026-11-26T17:00:00Z', 'id')).toEqual({
      dateText: '27 Nov 2026',
      timeText: '00:00:00 GMT+7',
      fullText: '27 Nov 2026 00:00:00 GMT+7',
    })

    expect(formatGmt7Timestamp('2026-12-02T03:00:00Z', 'en')).toEqual({
      dateText: 'Dec 02, 2026',
      timeText: '10:00:00 GMT+7',
      fullText: 'Dec 02, 2026 10:00:00 GMT+7',
    })
  })

  it('returns null for nullish, empty, or invalid timestamps', () => {
    expect(formatGmt7Timestamp(null)).toBeNull()
    expect(formatGmt7Timestamp(undefined)).toBeNull()
    expect(formatGmt7Timestamp('')).toBeNull()
    expect(formatGmt7Timestamp('not-a-timestamp')).toBeNull()
  })

  it('round-trips GMT+7 wall-clock parts and UTC epoch milliseconds accurately', () => {
    const epochMs = gmt7DateTimePartsToEpochMs({
      year: 2026,
      month: 11,
      day: 27,
      hours: 0,
      minutes: 0,
      seconds: 0,
    })

    expect(epochMs).toBe(Date.parse('2026-11-26T17:00:00Z'))
    expect(epochMsToGmt7DateTimeParts(epochMs)).toEqual({
      year: 2026,
      month: 11,
      day: 27,
      hours: 0,
      minutes: 0,
      seconds: 0,
    })
    expect(epochMsToGmt7DateTimeParts(Number.NaN)).toBeNull()
  })
})
